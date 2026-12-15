// The replica behind real HTTP, so you can curl it.  PORT=8787 npm run replica
// POST /ingestion-webhook/demo   GET /events   GET /entities
import http from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Replica } from './replica.mjs';
export function start({ port = 8787, apiKey = 'test-key', hmacSecret = null, runSeconds = 10 } = {}) {
  const eq = (a, b) => { const x = Buffer.from(a ?? ''), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
  const checkAuth = (h, raw) => hmacSecret ? eq(h['x-hub-signature-256'], 'sha256=' + createHmac('sha256', hmacSecret).update(raw).digest('hex')) : eq(h['x-api-key'], apiKey);
  const rep = new Replica({ runSeconds, checkAuth }); const t0 = Date.now();
  const server = http.createServer((req, res) => {
    const out = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.method === 'GET' && req.url === '/events') return out(200, rep.events);
    if (req.method === 'GET' && req.url === '/entities') return out(200, [...rep.stored.values()]);
    if (req.method !== 'POST' || req.url !== '/ingestion-webhook/demo') return out(404, { error: 'Webhook not found' });
    const chunks = []; req.on('data', (c) => chunks.push(c)); req.on('end', () => {
      try { const r = rep.receive({ raw: Buffer.concat(chunks).toString(), headers: req.headers, at: (Date.now() - t0) / 1000 }); out(r.status, r.body); }
      catch { out(500, { error: 'Internal server error' }); } });
  });
  return new Promise((ok) => server.listen(port, () => ok(server)));
}
if (process.argv[1]?.endsWith('server.mjs')) start({ port: +(process.env.PORT ?? 8787) }).then(() => console.log('Replica on http://localhost:8787/ingestion-webhook/demo  (X-Api-Key: test-key)'));
