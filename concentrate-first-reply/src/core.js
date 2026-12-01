// First reply: support triage for Concentrate AI.
// Paste what a customer dropped in Slack (an error, a curl, a code snippet) and get:
// what most likely went wrong, the reply to send, and a Linear ticket when it looks like ours.
// Every check is written from Concentrate's public docs (read 1 Dec 2026). No network calls.

(function (root) {
  'use strict';

  var DOCS = 'https://concentrate.ai/docs/';
  var D = {
    errors: DOCS + 'api-reference/endpoint/errors',
    routing: DOCS + 'api-reference/endpoint/auto-routing',
    onboarding: DOCS + 'getting-started/onboarding',
    openrouter: DOCS + 'migrations/openrouter',
    vercel: DOCS + 'migrations/vercel',
    zdr: DOCS + 'api-reference/endpoint/zero-data-retention',
    models: DOCS + 'api-reference/endpoint/list-models',
    providers: DOCS + 'api-reference/endpoint/list-providers',
    headers: DOCS + 'api-reference/endpoint/headers',
    tiers: DOCS + 'api-reference/endpoint/service-tiers',
    guardrails: DOCS + 'api-reference/endpoint/guardrails-redaction',
    holds: DOCS + 'api-reference/introduction#concurrency-and-holds',
    byok: DOCS + 'api-reference/endpoint/byok',
    claudeCode: DOCS + 'integrations/claude-code',
    chat: DOCS + 'api-reference/endpoint/chat-completions',
    status: 'https://status.concentrate.ai'
  };

  var KIND = {
    fix: 'Fix on their side',
    setting: 'Setting in their dashboard',
    risk: 'Works today, but flag it',
    ours: 'Possibly ours: file a ticket'
  };

  // ---------- redaction ----------

  var KEY_RE = /\b(sk-cn-v1-|sk-cn-|sk-or-v1-|sk-or-|vck_|sk-ant-api\d+-|sk-ant-|sk-proj-|sk-)([A-Za-z0-9_\-]{8,})/g;

  function redact(text) {
    return String(text || '').replace(KEY_RE, function (m, prefix, rest) {
      return prefix + '****' + rest.slice(-4);
    });
  }

  function keyPrefixes(text) {
    var out = [];
    String(text || '').replace(KEY_RE, function (m, prefix) {
      if (out.indexOf(prefix) < 0) out.push(prefix);
      return m;
    });
    return out;
  }

  // ---------- parsing ----------

  // Pull every balanced {...} block out of free text and keep the ones that parse as JSON.
  function jsonBlocks(text) {
    var blocks = [];
    for (var i = 0; i < text.length; i++) {
      if (text[i] !== '{') continue;
      var depth = 0, inStr = false, quote = '', esc = false;
      for (var j = i; j < text.length; j++) {
        var c = text[j];
        if (inStr) {
          if (esc) { esc = false; continue; }
          if (c === '\\') { esc = true; continue; }
          if (c === quote) inStr = false;
          continue;
        }
        if (c === '"') { inStr = true; quote = c; continue; }
        if (c === '{') depth++;
        if (c === '}') {
          depth--;
          if (depth === 0) {
            var raw = text.slice(i, j + 1);
            var val = tryJson(raw);
            if (val && typeof val === 'object') { blocks.push(val); i = j; }
            break;
          }
        }
      }
    }
    return blocks;
  }

  function tryJson(raw) {
    try { return JSON.parse(raw); } catch (e) {}
    // Python reprs and JS object literals pasted from code: single quotes, True/False/None, bare keys.
    try {
      var fixed = raw
        .replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')
        .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, function (m, s) { return JSON.stringify(s); })
        .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":')
        .replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(fixed);
    } catch (e) { return null; }
  }

  var STATUS_WORDS = {
    'bad request': 400, 'unauthorized': 401, 'payment required': 402, 'forbidden': 403,
    'not found': 404, 'unprocessable entity': 422, 'failed dependency': 424,
    'too many requests': 429, 'internal server error': 500, 'service unavailable': 503,
    'gateway timeout': 504
  };

  // Documented error codes -> status, so a pasted code alone still lands on the right rule.
  var CODE_STATUS = {
    previous_response_not_found: 400, setting_enforced: 400,
    invalid_api_key: 401, invalid_byok_credentials: 401,
    insufficient_credits: 402, byok_insufficient_credits: 402,
    model_not_allowed: 403, provider_not_allowed: 403,
    model_not_found: 404,
    rate_limit_exceeded: 429, flex_capacity_unavailable: 429
  };
  var LIMIT_RE = /\b(key|user|team|organization|organization_membership|team_membership)_(total|period)_limit_exceeded\b/;
  var OLD_LIMIT_RE = /\b(key|user|team|organization|organization_membership|team_membership)_credit_limit_exceeded\b/;

  function findStatus(text, errorBody) {
    var m;
    if ((m = text.match(/HTTP\/[\d.]+\s+(\d{3})/))) return +m[1];
    if ((m = text.match(/Error code:\s*(\d{3})/i))) return +m[1];           // OpenAI / Anthropic SDK exceptions
    if ((m = text.match(/status(?:[ _]?code)?["']?\s*[:=]\s*["']?(\d{3})\b/i))) return +m[1];
    if ((m = text.match(/\b([45]\d\d)\b[\s:-]+(bad request|unauthorized|payment required|forbidden|not found|unprocessable entity|failed dependency|too many requests|internal server error|service unavailable|gateway timeout)/i))) return +m[1];
    if (errorBody) {
      var code = errorCode(errorBody, text);
      if (code && CODE_STATUS[code]) return CODE_STATUS[code];
      if (code && LIMIT_RE.test(code)) return 402;
      var e = errorBody.error;
      var label = (typeof e === 'string' ? e : (e && (e.type || e.message)) || '').toLowerCase();
      for (var w in STATUS_WORDS) if (label.indexOf(w) >= 0) return STATUS_WORDS[w];
      if (/insufficient funds/.test(label)) return 402;
      if (/rate limit/.test(label)) return 429;
      if (/errored/.test(label) && errorBody.model) return 424;
    }
    if ((m = text.match(/\b(bad request|unauthorized|payment required|forbidden|unprocessable entity|failed dependency|too many requests|internal server error|service unavailable|gateway timeout)\b/i))) {
      return STATUS_WORDS[m[1].toLowerCase()];
    }
    if ((m = text.match(/\b(40[0-4]|42[249]|50[034])\b/))) return +m[1];
    return null;
  }

  function errorCode(body, text) {
    var codes = [];
    function scan(v) {
      if (!v) return;
      if (typeof v === 'string') { codes.push(v); return; }
      if (typeof v === 'object') for (var k in v) if (k === 'code' || k === 'type' || k === 'error') scan(v[k]);
    }
    scan(body);
    var all = codes.concat([text || '']).join(' ');
    var m = all.match(LIMIT_RE);
    if (m) return m[0];
    for (var c in CODE_STATUS) if (new RegExp('\\b' + c + '\\b').test(all)) return c;
    return null;
  }

  function get(obj, path) {
    var cur = obj;
    for (var i = 0; i < path.length; i++) { if (cur == null) return undefined; cur = cur[path[i]]; }
    return cur;
  }

  function parse(input) {
    var text = String(input || '');
    var blocks = jsonBlocks(text);
    var request = null, errorBody = null, okBody = null;
    blocks.forEach(function (b) {
      if (!request && b.model !== undefined && (b.input !== undefined || b.messages !== undefined || b.routing || b.stream !== undefined)) request = b;
      else if (!errorBody && (b.error !== undefined || b.type === 'error')) errorBody = b;
      else if (!okBody && (b.output || b.choices || b.content) && b.model) okBody = b;
    });
    // A curl body or SDK call often isn't strict JSON. Fall back to picking fields out of the text.
    var looseModel = (text.match(/\bmodel["']?\s*[:=]\s*["']([^"'\s]+)["']/) || [])[1] || null;
    if (!request && looseModel) request = { model: looseModel, _loose: true };
    if (request && !request.stream && /\bstream["']?\s*[:=]\s*(true|True)\b/.test(text)) request.stream = true;

    var urls = text.match(/https?:\/\/[^\s"'`)<>,]+/g) || [];
    var baseUrls = [];
    var reBase = /(base_?url|baseURL|api_base|ANTHROPIC_BASE_URL|OPENAI_BASE_URL|BASE_URL)["']?\s*[:=]\s*["']?(https?:\/\/[^\s"'`,)]+)/gi, mb;
    while ((mb = reBase.exec(text))) baseUrls.push({ name: mb[1], url: mb[2].replace(/\/+$/, '') });

    var auth = (text.match(/authorization["']?\s*[:=]\s*["']?([^\n"']*)/i) || [])[1];
    var sdk = {
      anthropic: /\bAnthropic\s*\(|@anthropic-ai\/sdk|from anthropic import|import anthropic|ANTHROPIC_BASE_URL|\/v1\/messages\b|messages\.create\s*\(/.test(text),
      openai: /\bOpenAI\s*\(|from openai import|import OpenAI|@ai-sdk\/openai|chat\.completions\.create|responses\.create/.test(text),
      vercelGateway: /@ai-sdk\/gateway|ai-gateway\.vercel\.sh|providerOptions\s*:\s*\{[\s\S]*?gateway|AI_GATEWAY_API_KEY|VERCEL_OIDC_TOKEN/.test(text),
      openrouter: /openrouter\.ai|OPENROUTER_API_KEY|sk-or-|openrouter\/auto/.test(text),
      claudeCode: /claude code|\/status\b|\/logout\b/i.test(text)
    };

    var endpoint = null;
    urls.concat(baseUrls.map(function (b) { return b.url; })).forEach(function (u) {
      if (/concentrate\.ai/.test(u) && !endpoint) endpoint = u;
    });

    var code = errorCode(errorBody, text);
    var status = findStatus(text, errorBody);
    var reqId = (text.match(/(?:x-request-id|request_id|X-Generation-Id)["']?\s*[:=]\s*["']?([A-Za-z0-9\-_]{8,})/i) || [])[1] || null;

    return {
      text: text,
      request: request,
      errorBody: errorBody,
      okBody: okBody,
      status: status,
      code: code,
      urls: urls,
      baseUrls: baseUrls,
      endpoint: endpoint,
      auth: auth ? auth.trim() : null,
      authRaw: auth || null,
      keyPrefixes: keyPrefixes(text),
      sdk: sdk,
      requestId: reqId,
      model: request ? request.model : null
    };
  }

  // ---------- checks ----------
  // Each check: id, kind, title, when(ctx) -> evidence string or false, plus what to say and do.

  function isPinned(model) {
    return typeof model === 'string' && model.indexOf('/') > 0 && model !== 'auto';
  }
  function hasProviderFallbacks(req) {
    return !!(get(req, ['routing', 'provider', 'fallbacks']) || get(req, ['routing', 'provider', 'whitelist']));
  }
  function hasModelFallbacks(req) {
    var f = get(req, ['routing', 'model', 'fallbacks']);
    return Array.isArray(f) && f.length > 0;
  }
  function mentions(ctx, re) { return re.test(ctx.text); }
  function errText(ctx) { return JSON.stringify(ctx.errorBody || {}) + ' ' + ctx.text; }

  var CHECKS = [
    {
      id: 'anthropic-double-v1',
      say: "The Anthropic SDK adds /v1/messages to the base URL by itself, so with https://api.concentrate.ai/v1 your calls are going to /v1/v1/messages, which is why they 404.",
      tell: "Change the base URL for the Anthropic client to https://api.concentrate.ai (drop the /v1). If you also use the OpenAI SDK, that one keeps /v1.",
      kind: 'fix', weight: 100,
      title: 'Anthropic SDK pointed at /v1, so the path becomes /v1/v1/messages',
      when: function (c) {
        if (/\/v1\/v1\//.test(c.text)) return 'The request path contains /v1/v1/.';
        var anthBase = c.baseUrls.filter(function (b) { return /concentrate\.ai\/v1$/.test(b.url); });
        if (c.sdk.anthropic && anthBase.length && (c.status === 404 || !c.sdk.openai)) {
          return 'Anthropic SDK in use with base URL ' + anthBase[0].url + '.';
        }
        return false;
      },
      why: 'The Anthropic SDK adds /v1/messages on its own. With https://api.concentrate.ai/v1 as the base URL, the request goes to /v1/v1/messages and comes back 404.',
      fix: 'Set the Anthropic base URL to https://api.concentrate.ai (no /v1). The OpenAI SDK keeps https://api.concentrate.ai/v1.',
      snippet: 'client = Anthropic(\n    base_url="https://api.concentrate.ai",\n    api_key=os.environ["CONCENTRATE_API_KEY"],\n)',
      docs: [D.vercel],
      product: 'This is a known migration trap (the Vercel guide calls it out). A 404 body that says "did you mean https://api.concentrate.ai?" on any /v1/v1/ path would close these tickets without a human.'
    },
    {
      id: 'wrong-host',
      say: "The requests are going to a Concentrate address that doesn't serve the API.",
      tell: "Point the client at https://api.concentrate.ai/v1 (or https://api.concentrate.ai for the Anthropic SDK). No /api segment.",
      kind: 'fix', weight: 95,
      title: 'Base URL is not https://api.concentrate.ai/v1',
      when: function (c) {
        var bad = c.urls.concat(c.baseUrls.map(function (b) { return b.url; })).filter(function (u) {
          return /concentrate\.ai/.test(u) && !/^https:\/\/api\.concentrate\.ai(\/|$)/.test(u) && !/concentrate\.ai\/docs|status\.concentrate|concentrate\.ai\/(models|billing|scripts)/.test(u);
        });
        var apiSeg = c.urls.filter(function (u) { return /api\.concentrate\.ai\/api\//.test(u); });
        if (apiSeg.length) return 'URL has an extra /api segment: ' + apiSeg[0];
        if (bad.length) return 'Request goes to ' + bad[0] + '.';
        return false;
      },
      why: 'The API lives on api.concentrate.ai. The dashboard host and the marketing site do not serve API traffic, and there is no /api segment (that one usually comes over from OpenRouter\'s https://openrouter.ai/api/v1).',
      fix: 'Use https://api.concentrate.ai/v1 for OpenAI-compatible clients and https://api.concentrate.ai for the Anthropic SDK.',
      docs: [D.openrouter]
    },
    {
      id: 'foreign-key',
      say: "The request is reaching us with a key that isn't a Concentrate key. Ours start with sk-cn, and anything else gets a 401. When one service works and another doesn't, it's usually an env var that was renamed in one place but not the other.",
      tell: "Set the Concentrate key (sk-cn-...) in every place the old key was read, including CI secrets and any second service, then redeploy.",
      kind: 'fix', weight: 96,
      title: 'Still sending another gateway\'s key',
      when: function (c) {
        var foreign = c.keyPrefixes.filter(function (p) { return /^(sk-or|vck_|sk-ant-|sk-proj-)/.test(p); });
        var concentrateCall = c.endpoint || /concentrate/i.test(c.text);
        if (foreign.length && concentrateCall) return 'Key prefix ' + foreign.join(', ') + ' in a Concentrate call.';
        if (c.status === 401 && /OPENROUTER_API_KEY|AI_GATEWAY_API_KEY|VERCEL_OIDC_TOKEN|PORTKEY_API_KEY/.test(c.text)) return 'A 401 while the code still reads an old gateway\'s env var.';
        return false;
      },
      why: 'Concentrate keys start with sk-cn. An OpenRouter (sk-or-), Vercel (vck_) or provider key gets a 401. Usually the env var name changed in one place and not in another (CI secrets, a second service, a .env.production).',
      fix: 'Swap in the Concentrate key (sk-cn-...) everywhere the old one was read, then redeploy. Check for stray spaces or quotes in the env var.',
      docs: [D.openrouter, D.vercel]
    },
    {
      id: 'bearer-format',
      say: "The Authorization header isn't quite in the format we expect, so the key is rejected even though it's valid.",
      tell: "It should be exactly: Authorization: Bearer sk-cn-... (no colon after Bearer, no quotes around the key). In a shell, use double quotes so $CONCENTRATE_API_KEY expands.",
      kind: 'fix', weight: 94,
      title: 'Authorization header is malformed',
      when: function (c) {
        if (/-H\s+'Authorization:\s*Bearer\s+\$\{?\w+/.test(c.text)) return 'The env var sits inside single quotes, so the shell never expands it.';
        if (!c.authRaw) return false;
        var a = c.authRaw;
        if (/^\s*bearer\s*:/i.test(a)) return 'Header reads "Bearer:" with a colon.';
        if (/^\s*sk-/.test(a)) return 'Header has the key without "Bearer ".';
        if (/^\s*bearer\s+["'`]/i.test(a)) return 'The key is wrapped in quotes inside the header.';
        if (/^\s*bearer\s{2,}/i.test(a)) return 'Two spaces after "Bearer".';
        return false;
      },
      why: 'The API expects exactly "Authorization: Bearer sk-cn-...". A colon after Bearer, a missing Bearer, or quotes around the key all fail as 401.',
      fix: 'Send: Authorization: Bearer $CONCENTRATE_API_KEY (double quotes in shell so the variable expands).',
      docs: [D.errors]
    },
    {
      id: 'expired-or-revoked-key',
      say: "When a key that used to work starts returning 401, it's usually been revoked or it had an expiration date set.",
      tell: "Could you check that key on the API Keys page? If it's revoked or expired, create a new one with the same owner and limits and swap it in.",
      kind: 'setting', weight: 60,
      title: '401 with a correctly formatted key: revoked or past its expiration date',
      when: function (c) {
        if (c.status !== 401 || c.code === 'invalid_byok_credentials') return false;
        if (/expir|contractor|trial|temporary|temp key|was working|worked yesterday|suddenly/i.test(c.text)) return 'A 401 on a key that used to work.';
        return c.code === 'invalid_api_key' ? 'invalid_api_key with no formatting problem found.' : false;
      },
      why: 'Keys can be given an expiration date (common for contractors and trial access) and stop working after it. A revoked key looks the same from the outside.',
      fix: 'Ask them to check the key on the API Keys page: is it revoked, or does it have an expiration date? If so, create a new key with the same owner and limits.',
      docs: [D.onboarding, D.errors]
    },
    {
      id: 'byok-credentials',
      say: "The provider rejected the key you saved with us under BYOK, most likely because it was rotated or deleted at the provider.",
      tell: "An Owner (or anyone with Manage provider keys) can update it on the BYOK page.",
      kind: 'setting', weight: 90,
      title: 'Their stored provider key (BYOK) was rejected',
      when: function (c) { return c.code === 'invalid_byok_credentials' ? 'Error code invalid_byok_credentials.' : false; },
      why: 'The provider refused the key they saved under BYOK, usually because it was rotated or deleted on the provider\'s side.',
      fix: 'An Owner (or a role with "Manage provider keys") updates the key on the BYOK page.',
      question: 'The onboarding guide says that if every BYOK key for a provider fails, the request falls back to Concentrate-managed capacity. When does a customer get invalid_byok_credentials instead of that fallback? (Low balance? HIPAA routes?) I would want this answer before replying.',
      docs: [D.byok, D.errors]
    },
    {
      id: 'spend-limit',
      say: "This isn't your balance. One of your spend limits stopped the request, and the error code names which one.",
      tell: "Raise or reset that limit, or wait for it to renew. Key limits are on the API Keys page, team limits in the team's Settings, and org limits with your Owner.",
      kind: 'setting', weight: 92,
      title: 'A spend limit stopped the request, not the balance',
      when: function (c) {
        var m = errText(c).match(LIMIT_RE);
        return m ? 'Error code ' + m[0] + '.' : false;
      },
      detail: function (c) {
        var m = errText(c).match(LIMIT_RE);
        var who = { key: 'the API key', user: 'the user', team: 'the team', organization: 'the organization', organization_membership: 'this member (organization level)', team_membership: 'this member (team level)' }[m[1]];
        var span = m[2] === 'total' ? 'lifetime limit (credits.total, never renews)' : 'recurring limit (credits.period, renews on its schedule)';
        return 'It is ' + who + '\'s ' + span + '.';
      },
      why: 'The 402 names the exact limit that refused the request. Their balance can be fine. When both of an entity\'s limits are short, the code names the one with less left.',
      fix: 'Raise or reset that limit, or wait for the period to renew. Keys are edited on API Keys; team limits in the team\'s Settings (Owners/Admins); organization limits by an Owner. If the org enforces a limit, a key can tighten it but not loosen it.',
      docs: [D.errors, D.onboarding],
      product: 'Worth pairing with the limit exhaustion alert during onboarding so they hear about it before production does.'
    },
    {
      id: 'old-limit-codes',
      say: "Your handler is matching key_credit_limit_exceeded, and we no longer return that code. Limit errors now come back as <entity>_total_limit_exceeded or <entity>_period_limit_exceeded, so they fell through to your retry branch.",
      tell: "Match the new codes, or any code ending in _limit_exceeded, and page someone instead of retrying.",
      kind: 'fix', weight: 88,
      title: 'Their code matches spend-limit codes that are no longer returned',
      when: function (c) {
        var m = c.text.match(OLD_LIMIT_RE);
        return m ? 'Their code or logs reference ' + m[0] + '.' : false;
      },
      why: 'The <entity>_credit_limit_exceeded codes were replaced by <entity>_total_limit_exceeded and <entity>_period_limit_exceeded. A handler matching the old names silently misses limit errors and treats them as generic failures.',
      fix: 'Match the new codes (or match the suffix _limit_exceeded) and decide per code whether to alert a human or fall back.',
      snippet: 'if code.endswith("_limit_exceeded"):\n    notify_owner(code)   # a limit, not an outage: do not retry',
      docs: [D.errors]
    },
    {
      id: 'insufficient-credits',
      say: "The request was refused because the available balance couldn't cover it.",
      tell: "Add credits, then turn on automatic top-up on the Billing page so this can't happen again in production, plus the low-balance alert.",
      kind: 'setting', weight: 86,
      title: 'Out of balance (or in-flight requests are holding it)',
      when: function (c) { return c.code === 'insufficient_credits' || (c.status === 402 && !LIMIT_RE.test(errText(c)) && c.code !== 'byok_insufficient_credits') ? '402 insufficient credits.' : false; },
      detail: function (c) {
        return /balance (is|shows)|we have \$|still have|\$\d[\d,]* (left|remaining|balance)/i.test(c.text)
          ? 'They say the balance is positive. Requests already in flight hold part of the balance, so under bursty load a request can be refused while the dashboard still shows money.'
          : '';
      },
      why: 'Requests are paid from the prepaid balance. Requests in flight hold capacity against it, and a request that doesn\'t fit is rejected, not queued.',
      fix: 'Add credits now, then turn on automatic top-up (threshold at least $5, top-up at least $25; for production the onboarding guide suggests topping up below about $1,000 by $5,000) plus the low-balance and balance-depletion alerts.',
      docs: [D.errors, D.holds, D.onboarding]
    },
    {
      id: 'byok-out-of-credits',
      say: "Your own account with the provider (the one behind your BYOK key) is out of credits, not your Concentrate balance.",
      tell: "Top up or raise the limit with that provider. It's also worth keeping some Concentrate balance, since fallback traffic is billed there.",
      kind: 'setting', weight: 85,
      title: 'Their own provider account is out of credits',
      when: function (c) { return c.code === 'byok_insufficient_credits' ? 'Error code byok_insufficient_credits.' : false; },
      why: 'This is the provider account behind their BYOK key, not their Concentrate balance.',
      fix: 'Add credits or raise the limit with that provider. Keep the Concentrate balance funded too: BYOK fallback traffic bills the balance.',
      docs: [D.errors, D.byok]
    },
    {
      id: 'openrouter-slug',
      say: "That model name is in OpenRouter's format. On our side the part before the slash is the host that serves the model, not who made it, and suffixes like :free don't exist.",
      tell: "Use the bare model name and let routing pick the provider. GET /v1/models lists the exact names.",
      kind: 'fix', weight: 84,
      title: 'Model name uses OpenRouter\'s format',
      when: function (c) {
        var m = c.model;
        if (typeof m !== 'string') return false;
        if (m === 'openrouter/auto') return 'model is openrouter/auto.';
        if (/:(free|nitro|floor|online|beta|extended|thinking)$/.test(m)) return 'model has an OpenRouter variant suffix (' + m.split(':').pop() + ').';
        if (/^(meta-llama|x-ai|mistralai|moonshotai|z-ai|qwen|nousresearch|cohere|deepseek|google)\//.test(m) && (c.status === 404 || c.code === 'model_not_found' || c.sdk.openrouter)) {
          return 'model prefix ' + m.split('/')[0] + '/ is the model\'s author. On Concentrate the prefix is the host that serves it.';
        }
        return false;
      },
      why: 'On OpenRouter the prefix is who made the model. On Concentrate the prefix is the provider that serves the request (for example ai-studio/gemini-3.5-flash or bedrock/llama-3-8b-instruct). Variant suffixes like :free don\'t exist, and openrouter/auto is just auto.',
      fix: 'Use the bare slug (routing then picks a provider) and check the exact name with GET /v1/models.',
      docs: [D.openrouter, D.models]
    },
    {
      id: 'model-not-found',
      say: "We don't have a model by that exact name. After a migration it's usually a version suffix.",
      tell: "Here's how to get the exact names:",
      kind: 'fix', weight: 70,
      title: 'Model slug not found',
      when: function (c) { return (c.code === 'model_not_found' || c.status === 404) && !/\/v1\/v1\//.test(c.text) ? (c.model ? 'Model ' + c.model + ' returned 404.' : '404 on a model.') : false; },
      why: 'Typo, retired version, or a slug from another gateway. Version suffixes are the usual culprit after a migration.',
      fix: 'Look the slug up with GET /v1/models (or the models page) and use the exact string.',
      snippet: 'curl https://api.concentrate.ai/v1/models -H "Authorization: Bearer $CONCENTRATE_API_KEY"',
      docs: [D.models, D.errors]
    },
    {
      id: 'pinned-no-failover',
      say: "When the model has a provider prefix (like anthropic/...), we send it to that provider only. It won't fail over to other hosts of the same model unless you list fallbacks. On OpenRouter the same string meant any host, so this one catches a lot of people after migrating.",
      tell: "Send the bare model name instead, like below, or keep the prefix and add routing.provider.fallbacks. A model fallback on top gives you a second line of defence.",
      kind: 'risk', weight: 80,
      title: 'Pinned to one provider, so there is no automatic failover',
      when: function (c) {
        var r = c.request;
        if (!r || !isPinned(r.model) || hasProviderFallbacks(r)) return false;
        if ([424, 429, 503, 504, 500].indexOf(c.status) >= 0) return 'model ' + r.model + ' is provider-pinned and the request failed with ' + c.status + '.';
        if (c.sdk.openrouter || /migrat|openrouter/i.test(c.text)) return 'model ' + r.model + ' is provider-pinned, likely carried over from OpenRouter.';
        return false;
      },
      why: 'provider/model sends the request only to that provider. It does not fall back to other providers serving the same model unless routing.provider.fallbacks or routing.provider.whitelist is set on the request or on the key. On OpenRouter the same string meant "this model, any host", so migrations quietly lose failover.',
      fix: 'Send the bare slug (the onboarding guide\'s recommendation), or keep the pin and list backups. Check the key\'s Routing & Rate Limits first: fallbacks set there also count.',
      snippet: '{\n  "model": "claude-sonnet-5",\n  "input": "...",\n  "routing": { "model": { "fallbacks": ["gpt-6.1-terra", "auto"] } }\n}',
      docs: [D.onboarding, D.routing],
      product: 'The OpenRouter migration guide\'s "after" examples keep anthropic/claude-opus-4-6. Customers who copy it lose cross-provider failover without knowing.'
    },
    {
      id: 'all-providers-failed',
      say: "Thanks for the request id and the timing. With your fallbacks in place this shouldn't be failing, so I'm treating it as something on our side rather than your setup.",
      tell: "Keep retrying with backoff for now. I'm checking the status of this model across providers and will update you here.",
      kind: 'ours', weight: 75,
      title: 'Every provider for this model failed (424)',
      when: function (c) {
        if (c.status !== 424) return false;
        var r = c.request;
        if (r && isPinned(r.model) && !hasProviderFallbacks(r)) return false; // the pin explains it
        return 'A 424 on ' + (r && r.model ? r.model : 'the request') + (r && hasModelFallbacks(r) ? ' even with model fallbacks set.' : '.');
      },
      detail: function (c) {
        return c.request && hasModelFallbacks(c.request)
          ? 'Model fallbacks were set and still everything failed. That points at us or a wide provider incident, not their config.'
          : 'No model fallbacks were set, so once the providers for this one model were exhausted there was nowhere else to go.';
      },
      why: 'Concentrate already retries across providers for a model. A 424 means all of them failed, and the API returns the last provider\'s error.',
      fix: 'Short term: retry with backoff and add routing.model.fallbacks (ending with "auto" for the widest pool). Meanwhile check status.concentrate.ai and the Errors view for this model/provider across accounts.',
      snippet: '"routing": { "model": { "fallbacks": ["claude-sonnet-5", "auto"] } }',
      docs: [D.routing, D.errors, D.status],
      ticket: true
    },
    {
      id: 'zdr-no-provider',
      say: "Because Zero Data Retention is on, we only route to providers that offer ZDR for that model. None of them supports this model with everything the request asks for, so you get a 422 instead of being sent to a non-ZDR provider. That's on purpose.",
      tell: "Pick a model that has a ZDR route (the ZDR page lists them), or drop streaming or structured output for this call, since those are hard requirements that narrow the options. Please don't turn ZDR off for this.",
      kind: 'setting', weight: 90,
      title: 'Zero Data Retention is on and no ZDR provider fits this request (422)',
      when: function (c) {
        if (c.status === 422) return 'A 422 Unprocessable Entity.';
        var body = JSON.stringify(c.errorBody || '');
        if (c.status !== 400 && /zdr|zero data retention/i.test(body)) return 'The error body mentions ZDR.';
        return false;
      },
      why: 'With ZDR on (key, team, org or the request), only ZDR-supporting model/provider pairs are considered. If none supports this model with the features the request uses, the API returns 422. It never falls back to a non-ZDR provider.',
      fix: 'Pick a model with a ZDR route (the ZDR page lists the pairs). Optional extras like temperature or web search can be dropped by routing; streaming, tools and structured output are never dropped, so removing one of those widens the pool. If ZDR is enforced (HIPAA orgs always), don\'t suggest turning it off.',
      docs: [D.zdr, D.routing]
    },
    {
      id: 'setting-enforced',
      say: "The request asks to turn off a setting your organization enforces (like ZDR or logging). A request can make itself stricter, but not looser.",
      tell: "Remove that field from the request. If you really need it off, that's a decision for your Owner in org Settings.",
      kind: 'fix', weight: 89,
      title: 'Request tries to loosen a setting their org enforces',
      when: function (c) {
        if (c.code === 'setting_enforced') return 'Error code setting_enforced.';
        if (get(c.request, ['zdr', 'enabled']) === false) return 'Request sends "zdr": {"enabled": false}.';
        return false;
      },
      why: 'An Owner or team manager enforced this setting (often ZDR or logging). A request can make itself stricter, never looser.',
      fix: 'Remove that field from the request. If they truly need it off, it is a conversation with their Owner, not a code change.',
      docs: [D.errors, D.zdr]
    },
    {
      id: 'not-allowed',
      say: "Your own routing settings block that model or provider. They can be set on the key, the team or the organization.",
      tell: "Check Routing & Rate Limits on the key first, then the team, then org Settings. An Owner or Admin can change them.",
      kind: 'setting', weight: 87,
      title: 'Model or provider blocked by their own routing settings (403)',
      when: function (c) {
        if (c.code === 'model_not_allowed' || c.code === 'provider_not_allowed') return 'Error code ' + c.code + '.';
        if (c.status === 403) return 'A 403.';
        return false;
      },
      why: 'Allowed and blocked models and providers can be set on the key, team or organization, and enforced settings act as a ceiling. A whitelist in the request can also exclude the pinned provider.',
      fix: 'Check Routing & Rate Limits on the key, then the team, then org Settings. Owners/Admins can change them.',
      docs: [D.errors, D.onboarding]
    },
    {
      id: 'flex-capacity',
      say: "Flex is the cheaper tier because it can run out of capacity. These 429s mean it's full right now, not that something is broken.",
      tell: "Retry after the Retry-After interval, or send time-sensitive jobs without service_tier: \"flex\".",
      kind: 'fix', weight: 91,
      title: 'Flex tier is at capacity',
      when: function (c) {
        if (c.code === 'flex_capacity_unavailable') return 'Error code flex_capacity_unavailable.';
        if (c.status === 429 && get(c.request, ['service_tier']) === 'flex') return 'A 429 on a service_tier: "flex" request.';
        return false;
      },
      why: 'Flex trades latency for price and can run out of capacity. That is expected behaviour, not an outage.',
      fix: 'Retry after the Retry-After interval, or resend without service_tier: "flex" when the job is time-sensitive.',
      docs: [D.errors, D.tiers]
    },
    {
      id: 'rate-limited',
      say: "You're hitting the rate limit on this key. Requests that are still in flight count against it too.",
      tell: "Back off and honour Retry-After. If this is real growth, tell me your expected TPM/RPM and which models, and we'll look at raising your limits.",
      kind: 'setting', weight: 65,
      title: 'Rate limited (429)',
      when: function (c) { return c.status === 429 || c.code === 'rate_limit_exceeded' ? 'A 429.' : false; },
      detail: function (c) { return /launch|ramp|batch|backfill|migrat|burst|spike/i.test(c.text) ? 'Sounds like a launch or batch job. Ramping very large workloads gradually (10–25M TPM every 5–10 minutes) is in the onboarding guide.' : ''; },
      why: 'RPM/TPM limits apply per key or overall, and requests in flight hold capacity against them. BYOK traffic uses the provider\'s token limits instead.',
      fix: 'Honour Retry-After with backoff. If this is real growth, get their expected TPM/RPM, model mix and burstiness, and we raise limits. Separate keys per workload so one job can\'t starve another.',
      docs: [D.errors, D.onboarding, D.holds]
    },
    {
      id: 'timeout-not-idempotent',
      say: "A 504 means the provider got the request but didn't answer in time, so it may already have run. That's how a retry can run a tool twice.",
      tell: "Before retrying anything with side effects, check Logs for the first attempt. Use an idempotency key on your own side for actions like refunds. To avoid the timeouts, stream long generations or lower max_output_tokens.",
      kind: 'risk', weight: 72,
      title: '504: careful retrying work that has side effects',
      when: function (c) {
        if (c.status !== 504) return false;
        var tools = c.request && (c.request.tools || c.request.tool_choice);
        return tools || /agent|tool|charge|send|email|webhook|twice|duplicate/i.test(c.text) ? 'A 504 on a request with tools or side effects.' : 'A 504.';
      },
      why: 'The provider got the request but didn\'t answer in time, so it may have been partly processed. A blind retry can run a tool call twice or bill twice.',
      fix: 'Check Logs for the first attempt (status and cost) before retrying anything non-idempotent. To avoid the timeout: stream long generations, lower max_output_tokens or trim the prompt, and add model fallbacks.',
      docs: [D.errors]
    },
    {
      id: 'service-unavailable',
      say: "A 503 means we were shedding load for a moment. The same request should go through shortly.",
      tell: "Retry with backoff and jitter, and honour Retry-After if it's there.",
      kind: 'fix', weight: 55,
      title: '503: load shedding, safe to retry',
      when: function (c) { return c.status === 503 ? 'A 503.' : false; },
      why: 'A capacity condition, not a failure. The same request usually succeeds shortly.',
      fix: 'Retry with exponential backoff and jitter, honouring Retry-After. If it lasts minutes, check status.concentrate.ai.',
      docs: [D.errors, D.status]
    },
    {
      id: 'server-error',
      say: "Thanks for the request id. Repeated 500s on one model aren't normal, so I'm taking this to our engineers.",
      tell: "Retrying should get some through in the meantime, and I'll update you here.",
      kind: 'ours', weight: 50,
      title: '500 that keeps happening',
      when: function (c) {
        if (c.status !== 500) return false;
        return /again|keeps|every|repeated|consistently|always|all day|since/i.test(c.text) ? 'Repeated 500s.' : false;
      },
      why: 'A one-off 500 is usually an upstream blip. Repeated 500s on the same model or provider deserve a ticket.',
      fix: 'Retry for now. Collect x-request-id, timestamps (UTC) and the model, and file it.',
      docs: [D.errors],
      ticket: true
    },
    {
      id: 'chat-body-on-responses',
      say: "That body is in the Chat Completions format (messages), but it's going to /v1/responses, which expects input.",
      tell: "Either send the same body to /v1/chat/completions, or rename messages to input and max_tokens to max_output_tokens.",
      kind: 'fix', weight: 93,
      title: 'Chat Completions body sent to /v1/responses',
      when: function (c) {
        var r = c.request;
        if (!r || r._loose) return false;
        var toResponses = /\/v1\/responses\b/.test(c.text) || /responses\.create/.test(c.text);
        if (toResponses && r.messages && r.input === undefined) return 'Body has messages and no input, sent to /v1/responses.';
        return false;
      },
      why: 'The Responses API takes input, not messages. Chat Completions bodies belong on /v1/chat/completions.',
      fix: 'Either send the same body to /v1/chat/completions, or rename messages to input for /v1/responses.',
      docs: [D.chat, D.errors]
    },
    {
      id: 'max-tokens-name',
      say: "On the Responses API the field is max_output_tokens. max_tokens is the Chat Completions name.",
      tell: "Rename it to max_output_tokens.",
      kind: 'fix', weight: 66,
      title: 'max_tokens on the Responses API',
      when: function (c) {
        var r = c.request;
        var toResponses = /\/v1\/responses\b|responses\.create/.test(c.text);
        return r && toResponses && r.max_tokens !== undefined && r.max_output_tokens === undefined ? 'Request sets max_tokens on /v1/responses.' : false;
      },
      why: 'Responses uses max_output_tokens. max_tokens is the Chat Completions name.',
      fix: 'Rename it to max_output_tokens (must be greater than 0).',
      docs: [D.errors]
    },
    {
      id: 'param-range',
      say: "One of the values is outside what the API accepts, so the request is rejected before it's routed.",
      tell: "temperature takes 0 to 2, top_p 0 to 1, max_output_tokens above 0, and model and input are both required.",
      kind: 'fix', weight: 82,
      title: 'A parameter is out of range',
      when: function (c) {
        var r = c.request || {};
        if (typeof r.temperature === 'number' && (r.temperature < 0 || r.temperature > 2)) return 'temperature is ' + r.temperature + ' (allowed 0 to 2).';
        if (typeof r.temperature === 'string') return 'temperature is sent as a string.';
        if (typeof r.top_p === 'number' && (r.top_p < 0 || r.top_p > 1)) return 'top_p is ' + r.top_p + ' (allowed 0 to 1).';
        if (typeof r.max_output_tokens === 'number' && r.max_output_tokens <= 0) return 'max_output_tokens is ' + r.max_output_tokens + '.';
        if (c.status === 400 && r && !r._loose && r.model !== undefined && r.input === undefined && r.messages === undefined) return 'No input in the body.';
        return false;
      },
      why: 'The API validates ranges and types before routing: temperature 0.0–2.0, top_p 0.0–1.0, max_output_tokens above 0; model and input are required.',
      fix: 'Fix the value and resend. This won\'t succeed on retry unchanged.',
      docs: [D.errors]
    },
    {
      id: 'previous-response',
      say: "We couldn't find a stored response with that previous_response_id.",
      tell: "Double-check the id, or send the whole conversation in input instead of chaining.",
      kind: 'fix', weight: 83,
      title: 'previous_response_id not found',
      when: function (c) { return c.code === 'previous_response_not_found' ? 'Error code previous_response_not_found.' : false; },
      why: 'No stored response matches that id. Typo, a different key or org, or a response that was never stored.',
      fix: 'Check the id, or send the full conversation in input instead of chaining.',
      question: 'Does Zero Data Retention (or logging off) stop responses from being stored? If yes, previous_response_id can\'t work on ZDR keys and the docs should say so on both pages.',
      docs: [D.errors]
    },
    {
      id: 'stream-skips-output-redaction',
      say: "One thing to know before you go live: output redaction isn't applied to streamed responses. Input redaction still works. So with stream=True, PHI in the model's output would reach the clinician UI unmasked.",
      tell: "Use non-streamed requests for anything where output redaction matters, or add masking on your side before display.",
      kind: 'risk', weight: 78,
      title: 'Streaming responses skip output redaction',
      when: function (c) {
        var streaming = (c.request && c.request.stream === true) || /stream["']?\s*[:=]\s*(true|True)/.test(c.text);
        return streaming && /redact|guardrail|phi\b|pii|hipaa|patient|mask/i.test(c.text) ? 'Streaming request from a customer relying on redaction.' : false;
      },
      why: 'Output redaction isn\'t applied to streamed responses. Input redaction still works. For a healthcare customer counting on output masking, streaming quietly removes that layer.',
      fix: 'Use non-streamed requests where output redaction matters, or redact on their side. Tell their account owner in writing; don\'t leave this to a Slack thread.',
      docs: [D.onboarding, D.guardrails]
    },
    {
      id: 'openrouter-headers',
      say: "Those are OpenRouter headers. They're harmless here, but they don't do anything.",
      tell: "You can drop HTTP-Referer and X-Title. If your code reads X-Generation-Id or X-Provider-Name, send x-concentrate-compat-headers: openrouter and we'll return them.",
      kind: 'fix', weight: 40,
      title: 'OpenRouter headers are still being sent or read',
      when: function (c) {
        var sends = /HTTP-Referer|X-Title/i.test(c.text);
        var reads = /X-Generation-Id|X-Provider-Name/i.test(c.text) && !/x-concentrate-compat-headers/i.test(c.text);
        if (reads) return 'Code reads X-Generation-Id / X-Provider-Name.';
        if (sends) return 'Request sends HTTP-Referer / X-Title.';
        return false;
      },
      why: 'HTTP-Referer and X-Title do nothing here (attribution is per key). If code reads X-Generation-Id or X-Provider-Name, those headers only come back when asked for.',
      fix: 'Drop the two request headers. To keep reading the response headers, send x-concentrate-compat-headers: openrouter. X-Generation-Id is then Concentrate\'s request id (same as x-request-id), not a gen-... id.',
      docs: [D.openrouter, D.headers]
    },
    {
      id: 'openrouter-body-params',
      say: "provider.order and models are OpenRouter's fields. They aren't part of our routing options, which would explain why the order you set isn't being followed.",
      tell: "Move them into routing: provider.order becomes routing.provider.fallbacks, and models becomes routing.model.fallbacks. Provider names can differ from OpenRouter's, so check GET /v1/providers.",
      kind: 'fix', weight: 79,
      title: 'OpenRouter-only routing fields in the body',
      when: function (c) {
        var r = c.request || {};
        var p = r.provider;
        var keys = [];
        if (p && typeof p === 'object') ['order', 'only', 'ignore', 'allow_fallbacks', 'sort', 'data_collection', 'zdr'].forEach(function (k) { if (p[k] !== undefined) keys.push('provider.' + k); });
        if (Array.isArray(r.models)) keys.push('models');
        if (r.route) keys.push('route');
        if (r.transforms) keys.push('transforms');
        return keys.length ? 'Body has ' + keys.join(', ') + '.' : false;
      },
      why: 'These are OpenRouter\'s fields. They aren\'t in Concentrate\'s routing reference, so the customer\'s carefully set fallback order may not be doing anything.',
      fix: 'Map them: provider.order -> routing.provider.fallbacks, provider.only -> routing.provider.whitelist, provider.ignore -> routing.provider.blacklist, models -> routing.model.fallbacks, data_collection "deny" / zdr -> "zdr": {"enabled": true} or the key\'s ZDR setting. Provider names can differ, so check GET /v1/providers.',
      question: 'What does the API do with unknown top-level fields like provider or models: ignore them silently, or reject? If silently, a warning header would save migrating customers a lot of confusion.',
      docs: [D.routing, D.providers]
    },
    {
      id: 'vercel-provider-options',
      say: "Settings under providerOptions.gateway are Vercel-specific and are ignored here.",
      tell: "Switch to @ai-sdk/openai pointed at https://api.concentrate.ai/v1 and put routing in the request body (order becomes routing.provider.fallbacks, models becomes routing.model.fallbacks).",
      kind: 'fix', weight: 79,
      title: 'Vercel providerOptions.gateway has no effect here',
      when: function (c) { return /providerOptions[\s\S]{0,40}gateway|@ai-sdk\/gateway/.test(c.text) ? 'Code uses providerOptions.gateway or @ai-sdk/gateway.' : false; },
      why: 'order, only, sort, models and providerTimeouts under providerOptions.gateway are ignored after the switch.',
      fix: 'Switch to @ai-sdk/openai pointed at https://api.concentrate.ai/v1 and move routing into the body: order -> routing.provider.fallbacks, only -> routing.provider.whitelist, models -> routing.model.fallbacks.',
      docs: [D.vercel]
    },
    {
      id: 'auto-expect-cheapest',
      say: "model: \"auto\" picks from a pool of high-capability models, and sorting by cost only ranks the providers for whichever model it picked. So auto won't lower the bill, and it can raise it.",
      tell: "For cost, choose a cheaper model by name and keep provider.sort: \"cost\". If you have logging on, the Model Optimizer can test cheaper models on your real traffic before you switch.",
      kind: 'risk', weight: 62,
      title: 'Expecting model: "auto" to pick the cheapest model',
      when: function (c) {
        var r = c.request || {};
        if (r.model !== 'auto') return false;
        if (get(r, ['routing', 'model', 'sort']) || get(r, ['routing', 'strategy'])) return 'auto with routing.model.sort / routing.strategy.';
        if (get(r, ['routing', 'provider', 'sort']) === 'cost' || /cheap|cost|save|bill/i.test(c.text)) return 'auto used as a way to save money.';
        return false;
      },
      why: 'auto picks a model from a curated pool of high-capability models. routing.provider.sort only ranks providers for whichever model was chosen, and model-based optimization is not currently applied. So auto is not a cost setting.',
      fix: 'For cost, pin a cheaper model and use routing.provider.sort: "cost". To find which jobs can move to a cheaper model, the Model Optimizer tests that on their own traffic (needs logging on; not available for HIPAA orgs).',
      docs: [D.routing],
      product: 'The errors page suggests routing: { strategy: "min", metric: "cost" }, and its 402 example falls back to auto to "try a cheaper model". Both point customers at auto for savings.'
    },
    {
      id: 'claude-code-still-anthropic',
      say: "If you were logged in to Anthropic in Claude Code before, that login takes priority over our settings.",
      tell: "Run /logout, then the setup script again. /status should show https://api.concentrate.ai as the endpoint.",
      kind: 'fix', weight: 45,
      title: 'Claude Code is still using the old Anthropic login',
      when: function (c) {
        return c.sdk.claudeCode && /anthropic\.com|subscription|still (billing|charging)|not (showing|using) concentrate|logged in/i.test(c.text) ? 'Claude Code setup question.' : false;
      },
      why: 'If they were logged in to Anthropic in Claude Code before, that login wins over the gateway settings.',
      fix: 'Run /logout, then the setup script (or cn claude from the Concentrate CLI). /status should show https://api.concentrate.ai as the API endpoint.',
      docs: [D.claudeCode, D.onboarding]
    }
  ];

  // ---------- compose ----------

  function curlFor(ctx) {
    var r = ctx.request && !ctx.request._loose ? ctx.request : null;
    if (!r) return null;
    var path = /\/v1\/messages/.test(ctx.text) || (ctx.sdk.anthropic && !ctx.sdk.openai) ? '/v1/messages'
      : /chat\/completions/.test(ctx.text) || r.messages ? '/v1/chat/completions' : '/v1/responses';
    var clean = JSON.parse(JSON.stringify(r));
    delete clean._loose;
    var body = redact(JSON.stringify(clean, null, 2)).replace(/'/g, "'\\''");
    return 'curl -i https://api.concentrate.ai' + path + ' \\\n  -H "Authorization: Bearer $CONCENTRATE_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d \'' + body + '\'';
  }

  function analyze(input, opts) {
    opts = opts || {};
    var ctx = parse(input);
    var findings = [];
    CHECKS.forEach(function (chk) {
      var ev;
      try { ev = chk.when(ctx); } catch (e) { ev = false; }
      if (!ev) return;
      var detail = chk.detail ? chk.detail(ctx) : '';
      findings.push({
        id: chk.id, kind: chk.kind, kindLabel: KIND[chk.kind], title: chk.title,
        evidence: ev, detail: detail, why: chk.why, fix: chk.fix, say: chk.say, tell: chk.tell, snippet: chk.snippet || null,
        docs: chk.docs || [], product: chk.product || null, question: chk.question || null,
        ticket: !!chk.ticket, weight: chk.weight
      });
    });
    findings.sort(function (a, b) { return b.weight - a.weight; });

    // Specific beats generic: drop the catch-all when a sharper check already explains the same thing.
    var ids = findings.map(function (f) { return f.id; });
    function drop(id, ifAny) { if (ids.indexOf(id) >= 0 && ifAny.some(function (x) { return ids.indexOf(x) >= 0; })) findings = findings.filter(function (f) { return f.id !== id; }); }
    drop('model-not-found', ['anthropic-double-v1', 'openrouter-slug', 'wrong-host']);
    drop('expired-or-revoked-key', ['foreign-key', 'bearer-format']);
    drop('rate-limited', ['flex-capacity']);
    drop('insufficient-credits', ['spend-limit', 'byok-out-of-credits']);
    drop('zdr-no-provider', ['setting-enforced']);

    var unexplained = !findings.length && ctx.status && ctx.status >= 500;
    var needsTicket = findings.some(function (f) { return f.ticket; }) || unexplained;

    return {
      parsed: {
        status: ctx.status, code: ctx.code, model: ctx.model, endpoint: ctx.endpoint ? redact(ctx.endpoint) : null,
        keyPrefixes: ctx.keyPrefixes, requestId: ctx.requestId,
        sdk: Object.keys(ctx.sdk).filter(function (k) { return ctx.sdk[k]; })
      },
      findings: findings,
      reply: composeReply(ctx, findings, opts),
      ticket: needsTicket ? composeTicket(ctx, findings, opts) : null,
      internal: composeInternal(ctx, findings),
      redacted: redact(ctx.text)
    };
  }

  function composeReply(ctx, findings, opts) {
    var hi = opts.customerName ? 'Hi ' + opts.customerName + ', t' : 'T';
    if (!findings.length) {
      return hi + 'hanks for flagging this. I couldn\'t pin it down from what\'s here yet. Could you send the x-request-id from the response headers, roughly when it happened (UTC), the model, and the name of the key (not the key itself)? I\'ll trace it on our side.';
    }
    var top = findings[0];
    var lines = [];
    var opener = top.kind === 'ours' ? '' : !ctx.status ? 'hanks for the details. ' : 'hanks, I think I see it. ';
    lines.push(opener ? hi + opener + top.say : (opts.customerName ? 'Hi ' + opts.customerName + '. ' : '') + top.say);
    lines.push('');
    lines.push(top.tell);
    var snip = top.id === 'pinned-no-failover' && ctx.request ? pinnedSnippet(ctx.request) : top.snippet;
    if (snip && top.kind !== 'ours') lines.push('```\n' + snip + '\n```');
    var others = findings.slice(1).filter(function (f) { return (f.kind === 'fix' || f.kind === 'risk') && f.weight >= 60; }).slice(0, 2);
    if (others.length) {
      lines.push('');
      lines.push(others.length === 1 ? 'Also, while I was looking:' : 'Two other things while I was looking:');
      others.forEach(function (f) { lines.push('- ' + f.say + ' ' + f.tell); });
    }
    lines.push('');
    if (top.kind === 'ours') lines.pop();
    else if (ctx.status) lines.push('If that doesn\'t sort it, send me the x-request-id from the response headers and I\'ll dig in.');
    else lines.push('Happy to jump on a quick call if it\'s easier to walk through.');
    return lines.join('\n');
  }

  function pinnedSnippet(req) {
    var bare = String(req.model).split('/').slice(1).join('/');
    return '{\n  "model": "' + bare + '",\n  "input": "...",\n  "routing": { "model": { "fallbacks": ["auto"] } }\n}';
  }

  function sentence(s) { s = String(s || '').trim(); return /[.!?]$/.test(s) ? s : s + '.'; }

  function composeTicket(ctx, findings, opts) {
    var top = findings[0];
    var area = /\/v1\/messages/.test(ctx.text) ? 'Messages' : /chat\/completions/.test(ctx.text) ? 'Chat Completions' : 'Responses';
    var title = '[' + area + '] ' + (ctx.status || '?') + (ctx.code ? ' ' + ctx.code : '') +
      (ctx.model ? ' on ' + ctx.model : '') + (top ? ': ' + top.title.toLowerCase() : ': unexplained failure');
    var curl = curlFor(ctx);
    var body = [];
    body.push('**Customer:** ' + (opts.customerName || '<account>') + '   **Plan:** <free / BAA / enterprise>   **Shared channel:** <link>');
    body.push('**Impact:** <how many requests, since when, production or not>');
    body.push('');
    body.push('**What happened**');
    body.push('Status ' + (ctx.status || 'unknown') + (ctx.code ? ', code `' + ctx.code + '`' : '') + (ctx.model ? ', model `' + ctx.model + '`' : '') + '.');
    if (ctx.requestId) body.push('Request id: `' + ctx.requestId + '`');
    else body.push('Request id: <ask for x-request-id>');
    body.push('');
    body.push('**Repro**');
    body.push(curl ? '```\n' + curl + '\n```' : '<no request body in the paste; ask for the exact body>');
    body.push('');
    body.push('**Expected:** 200, with routing falling back as configured.');
    body.push('**Actual:**');
    body.push('```\n' + redact(JSON.stringify(ctx.errorBody || { note: 'no error body pasted' }, null, 2)) + '\n```');
    body.push('');
    body.push('**Checked and ruled out on the customer side**');
    var fired = findings.map(function (f) { return f.id; });
    var groups = [
      ['base URL and key', ['anthropic-double-v1', 'wrong-host', 'foreign-key']],
      ['auth header format', ['bearer-format']],
      ['spend limits and balance', ['spend-limit', 'insufficient-credits', 'byok-out-of-credits']],
      ['ZDR and enforced settings', ['zdr-no-provider', 'setting-enforced', 'not-allowed']],
      ['provider pinned with no fallbacks', ['pinned-no-failover']],
      ['leftover OpenRouter / Vercel fields', ['openrouter-body-params', 'vercel-provider-options', 'openrouter-slug']],
      ['request shape and parameter ranges', ['chat-body-on-responses', 'param-range', 'max-tokens-name']]
    ];
    groups.forEach(function (g) {
      if (!g[1].some(function (id) { return fired.indexOf(id) >= 0; })) body.push('- ' + g[0]);
    });
    if (top && top.detail) { body.push(''); body.push('**Why I think it\'s ours:** ' + top.detail); }
    body.push('');
    body.push('**Suspected area:** routing / provider ' + (ctx.errorBody && ctx.errorBody.model ? '`' + ctx.errorBody.model + '`' : '<provider>'));
    return { title: title, body: body.join('\n') };
  }

  function composeInternal(ctx, findings) {
    var out = [];
    findings.forEach(function (f) {
      if (f.question) out.push({ type: 'Ask engineering', text: f.question });
      if (f.product) out.push({ type: 'Docs / product feedback', text: f.product });
    });
    return out;
  }

  var api = { analyze: analyze, parse: parse, redact: redact, CHECKS: CHECKS, KIND: KIND, DOCS: D };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FirstReply = api;
})(this);
