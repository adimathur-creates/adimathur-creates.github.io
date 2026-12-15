const E=require('./engine.js');
for(const s of [7,11,23,42,99]){const l=E.makeList(s,1000);console.log('seed',s,'records',l.length);for(const m of ['link','name','nameEmployer','rules'])console.log('  ',m.padEnd(13),JSON.stringify(E.score(l,m)));}
