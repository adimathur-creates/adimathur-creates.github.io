// Build one self-contained index.html from src/ and samples/.
const fs = require('fs');
let html = fs.readFileSync('src/template.html', 'utf8');
const j = (f) => JSON.stringify(fs.readFileSync(f, 'utf8')).replace(/</g, '\\u003c');
html = html.replace('/*CORE*/', () => fs.readFileSync('src/core.js', 'utf8'))
  .replace('/*SAMPLE*/', () => j('samples/practice-interview.txt'))
  .replace('/*LEDGER*/', () => j('samples/practice-ledger.txt'));
fs.writeFileSync('index.html', html);
console.log('index.html', html.length, 'bytes');
