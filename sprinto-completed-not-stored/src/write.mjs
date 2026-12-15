// Turns a report into the two things support has to write: a reply and an internal note.
import { listHit } from './diagnose.mjs';
const list = (ids, n = 4) => ids.slice(0, n).join(', ') + (ids.length > n ? ` and ${ids.length - n} more` : '');
const s = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

const WHAT = {
  overlap: () => 'They reached Sprinto while an earlier run of the same plan was still going. Sprinto runs a plan once at a time and doesn’t queue the others. Those events still show Completed, so the log looked fine.',
  overlap_q: () => 'Sprinto accepted the requests, but a 202 only means “received”. The likely reason is that they arrived while an earlier run was still going. I’d like to confirm that before calling it.',
  swallowed: () => 'The request matched an earlier one exactly, so Sprinto treated it as a repeat and skipped it. This happens when a setting changes and then changes back, or when the same request is sent again.',
  filtered: (g, t) => listHit(t) ? 'The webhook has a filter that was written for one record. When it gets a list of two or more, it compares the whole list to one value, comes out false, and stops everything.' : 'The webhook’s filter stopped them, so the plan never ran.',
  run_failed: () => 'The plan ran, but one of its steps failed, so nothing was saved from that run.',
  evt_failed: () => 'The event failed before the plan could start. The usual reason is a required plan parameter that the request didn’t include.',
  http_401: () => 'The requests were turned away because the key or signature didn’t match.',
  http_404: () => 'The webhook URL wasn’t found. It’s either inactive, or its ID was rotated and the old URL stopped working.',
  http_413: () => 'The request was over the 500 KB limit, so it was turned away before Sprinto read it.',
  http_429: () => 'The requests came in faster than the webhook’s limit per minute.',
  http_500: () => 'Sprinto returned an error. That one is on our side and I’m raising it with engineering.',
  changed: (g, t) => textBool(t) ? 'Your system sends disk encryption as the text "false". The plan is most likely turning that into true, because any text that isn’t empty counts as true. So machines that are not encrypted show as encrypted.' : 'The records were saved, but with a different value from the one you sent. The plan’s mapping is the place to look.',
  no_reason: () => 'The run finished without an error, but the records aren’t there. I can’t explain that from the setup, so I’m taking it to engineering.',
};
const NEXT = {
  filtered: (t) => listHit(t) ? 'Change the filter to: $count($[environment = "production"]) > 0. It works for one record and for a list. A list that mixes environments will still pass in full, so keep other environments out of it.' : 'Check the filter against the payload shown in Recent Events. If these records should be let in, change the filter first.',
  run_failed: () => 'Open the plan run, find the failed step and send me its error message.',
  evt_failed: () => 'Add the missing value to the Runtime Params Mapping, or give that parameter a default in the plan.',
  http_401: () => 'Compare the header name and key with the webhook’s Auth Config. For signatures, sign the exact bytes you send.',
  http_404: () => 'Copy the URL again from the webhook page.',
  changed: (t) => textBool(t) ? 'In the plan, change the mapping to: "disk_encrypted": $d.disk_encrypted = "true".' : 'Compare the plan’s mapping with the entity type, field by field.',
  no_reason: () => 'Nothing for you to do yet.',
};
const textBool = (t) => t.sent.some((q) => /"(true|false)"/.test(q.raw));

export function reply(t, d, p) {
  if (!d.bad) return `Hi ${t.customer},\n\nI compared everything you sent with what’s in Sprinto. All ${d.sent} records match the latest version you sent, so nothing needs to be sent again.` +
    (d.doNotReplay ? `\n\nOne thing to avoid: ${s(d.doNotReplay, 'older event')} didn’t go through, and ${d.doNotReplay === 1 ? 'it has' : 'they have'} since been replaced by newer data. Please don’t resend ${d.doNotReplay === 1 ? 'it' : 'them'}, or the old values will overwrite the new ones.` : '') + `\n\nAdi`;
  const parts = [];
  if (d.missing) parts.push(`${s(d.missing, 'record')} never got saved`);
  if (d.old) parts.push(`${s(d.old, 'record')} still ${d.old === 1 ? 'shows an' : 'show'} old ${d.old === 1 ? 'value' : 'values'}`);
  if (d.wrong) parts.push(`${s(d.wrong, 'record')} ${d.wrong === 1 ? 'was' : 'were'} saved with the wrong value`);
  let out = `Hi ${t.customer},\n\nI checked the ${s(d.sent, 'record')} you sent against what’s in Sprinto: ${parts.join(', and ')}.${d.ok ? ` The other ${d.ok} ${d.ok === 1 ? 'matches' : 'match'} what you sent.` : ''}\n`;
  for (const g of d.groups) out += `\nWhat happened to ${list(g.ids)}:\n${WHAT[g.cause](g, t)}\n`;
  const steps = d.groups.filter((g) => NEXT[g.cause]).map((g) => NEXT[g.cause](t));
  if (d.groups.some((g) => g.cause === 'overlap_q')) steps.push('Ask an admin to open one of these events under Recent Events and send me a screenshot of its plan run. “Waiting for live progress” confirms it.');
  if (p.requests.length) {
    steps.push(p.oneAtATime ? `Send the attached ${s(p.requests.length, 'request')} one at a time, and wait for each plan run to finish.` :
      p.requests.length === 1 ? `Send the attached file as one request. It has the latest version of ${s(p.records, 'record')} and a new ID, so it won’t be skipped as a repeat.` :
      `Send the attached ${p.requests.length} files in order, and wait for each plan run to finish.`);
  }
  if (p.afterFix.length) steps.push(`After that, send the attached ${p.afterFix.length === 1 ? 'file as one request' : p.afterFix.length + ' files one at a time'}. It has the latest version of ${s(p.laterRecords, 'record')} and a new ID.`);
  if (p.requests.length || p.afterFix.length) steps.push('Please don’t resend the original requests. Sprinto may skip them as repeats.');
  out += `\nWhat to do next:\n` + steps.map((x, i) => `${i + 1}. ${x}`).join('\n') + '\n';
  if (d.doNotReplay) out += `\nI left ${s(d.doNotReplay, 'older event')} out on purpose. Newer data has replaced them.\n`;
  return out + `\nOnce that’s done I’ll check the records again and confirm with you.\n\nAdi`;
}

export function note(t, d, p) {
  const eng = d.groups.filter((g) => g.owner === 'Engineering');
  const times = d.rows.filter((r) => r.state !== 'ok').map((r) => r.at).sort((a, b) => a - b);
  return [
    `Title: ${t.title}`,
    `Goes to: ${eng.length ? 'Engineering, needs a look' : d.groups.some((g) => g.owner === 'Known limitation') ? 'Product, add to the known limitation (no new bug)' : d.groups.some((g) => !g.sure) ? 'Stays with support until the cause is confirmed' : d.bad ? 'Stays with support (setup)' : 'Nobody, closed by support'}`,
    ``, `Impact: ${d.bad} of ${d.sent} records wrong in Sprinto (${d.missing} missing, ${d.old} old value, ${d.wrong} wrong value). ${d.bad ? 'Checks on these records can’t be trusted until it’s fixed.' : ''}`,
    ...(times.length && times[0] !== times.at(-1) ? [`When: ${times[0]}s to ${times.at(-1)}s after the first request`] : []),
    ``, `Cause:`, ...(d.groups.length ? d.groups.map((g) => `- ${g.title}: ${g.count} (${g.sure ? 'confirmed from the log' : 'not confirmed'}). ${list(g.ids, 3)}`) : ['- No record is wrong right now.']),
    ...(d.bad ? [``, `Evidence:`] : []), ...d.rows.filter((r) => r.state !== 'ok').slice(0, 3).map((r) => `- ${r.id}: ${r.eventPk ?? 'no event'}, sent ${JSON.stringify(r.latest.disk_encrypted)}, stored ${r.now ? JSON.stringify(r.now.disk_encrypted) : 'nothing'}`),
    ``, `Recovery: ${p.requests.length ? `${s(p.records, 'record')} in ${s(p.requests.length, 'request')}${p.oneAtATime ? ', one at a time because of the filter' : ''}` : 'no resend yet'}${p.waiting.length ? `; ${s(p.waiting.length, 'record')} ready to send once the setup is fixed` : ''}${d.doNotReplay ? `; ${d.doNotReplay} old events left out on purpose` : ''}`,
  ].join('\n');
}
