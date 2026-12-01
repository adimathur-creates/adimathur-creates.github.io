// Build one self-contained index.html from src/ and cases/.
const fs = require('fs');
const T = require('./src/core.js');
const labels = {
  '01-anthropic-v1.txt': 'Anthropic SDK 404s',
  '02-openrouter-pinned.txt': 'Failover didn\'t happen',
  '03-team-limit.txt': '402 but we have money',
  '04-bearer-colon.txt': 'Brand new key, 401',
  '05-zdr-422.txt': 'Healthcare, 422',
  '06-hipaa-streaming.txt': 'Pre-launch PHI question',
  '07-openrouter-body.txt': 'Fallback order ignored',
  '08-old-limit-codes.txt': 'Alert never fired',
  '09-424-with-fallbacks.txt': '424 even with fallbacks',
  '10-chat-body-responses.txt': '400 from old code',
  '11-504-agent.txt': 'Charged twice after 504',
  '12-auto-cheapest.txt': 'Bill went up on auto',
  '13-openrouter-key.txt': 'Worker 401s, web works',
  '14-flex.txt': 'Nightly batch 429s',
  '15-unknown-500.txt': '500s on one model'
};
const cases = fs.readdirSync('cases').filter((f) => f.endsWith('.txt')).sort().map((f) => ({
  label: labels[f] || f,
  text: fs.readFileSync('cases/' + f, 'utf8').replace(/^# expect:.*\n/, '')
}));
const n = (k) => String(T.CHECKS.filter((c) => c.kind === k).length);
let html = fs.readFileSync('src/template.html', 'utf8');
html = html.replace('/*CORE*/', () => fs.readFileSync('src/core.js', 'utf8'))
  .replace('/*CASES*/', () => JSON.stringify(cases).replace(/</g, '\\u003c'))
  .replace('/*N_fix*/', n('fix')).replace('/*N_setting*/', n('setting'))
  .replace('/*N_risk*/', n('risk')).replace('/*N_ours*/', n('ours'));
fs.writeFileSync('index.html', html);
console.log('index.html', html.length, 'bytes;', T.CHECKS.length, 'checks;', cases.length, 'cases');
