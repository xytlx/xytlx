'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const engine = path.join(__dirname,'../adapter/core.cjs');
const core = fs.existsSync(engine) ? require(engine) : {};
const files = ['tab.js','data.js','文档.md'];
function hit(id, patch = {}) {
  return {id,file:files[0],start:7,end:9,rule:'TAB',summary:'Lost  focus',severity:'low',evidence:'key left', ...patch};
}
function session() {
  return {files,rounds:[
    {name:'Initial',reviewed:[files[0]],findings:[hit('a')]},
    {name:'Retry',reviewed:files.slice(0,2),findings:[
      hit('b',{severity:'high',summary:' lost FOCUS ',evidence:'arrow up'}),
      hit('c',{summary:'Lost caret'})]}],
    goals:{coverage:3,distinct:3,maxRounds:5,quiet:2}};
}
function inspect(s) {
  a.equal(typeof core.review,'function','review engine required');
  return core.review(s);
}
test('only exact file, lines, rule and normalized summary group, with raw provenance',()=>{
  const s = session();
  s.rounds[1].findings.push(hit('d',{start:8}),hit('e',{file:files[1]}),hit('f',{rule:'tab'}),hit('g',{end:10}));
  const copy = structuredClone(s);
  const r = inspect(s);
  a.deepEqual(s,copy);
  a.equal(r.groups.length,6);
  a.equal(r.groups[0].severity,'high');
  a.deepEqual(r.groups[0].occurrences.map(x=>[x.id,x.round,x.summary,x.evidence]),[
    ['a',1,'Lost  focus','key left'],['b',2,' lost FOCUS ','arrow up']]);
  a.ok(r.groups[0].overlap);
  a.equal(r.groups[3].overlap,false);
});
test('explicit decisions split an exact pair, merge alternatives and recalculate',()=>{
  const s = session();
  s.decisions=[{ids:['a'],status:'exclude'},{ids:['b','c'],status:'keep'}];
  const r=inspect(s);
  a.equal(r.groups.length,2);
  a.equal(r.distinct,1);
  a.deepEqual(r.timeline.map(x=>x.added),[0,1]);
  a.deepEqual(r.groups[1].occurrences.map(x=>x.id),['b','c']);
  s.rounds.push({name:'More',reviewed:[files[0]],findings:[hit('d')]});
  a.equal(inspect(s).groups.length,3,'ambiguous split must not swallow new evidence');
  s.decisions=[{ids:['a','b','c'],status:'keep'}];
  a.equal(inspect(s).groups[0].occurrences.length,4);
});
test('recommend missing coverage before second passes, stop only on both targets',()=>{
  const s=session();
  let r=inspect(s);
  a.deepEqual(r.uncovered,['文档.md']);
  a.deepEqual(r.next.files,['文档.md']);
  a.deepEqual(r.gaps,{coverage:1,distinct:1});
  a.equal(r.next.reason,'continue');
  s.rounds.push({name:'Third',reviewed:['文档.md'],findings:[]});
  a.deepEqual(inspect(s).next.files,['data.js','文档.md']);
  s.goals.distinct=2;
  r=inspect(s);
  a.equal(r.next.reason,'goals');
  a.deepEqual(r.next.files,[]);
  a.equal(r.next.stop,true);
});
test('quiet and max stops flag gaps, zero quiet disables the guard',()=>{
  const s=session();
  for(const id of ['d','e'])s.rounds.push({name:id,reviewed:['tab.js'],findings:[hit(id)]});
  a.equal(inspect(s).next.reason,'quiet');
  s.goals.quiet=0;
  a.equal(inspect(s).next.stop,false);
  s.goals.maxRounds=4;
  a.equal(inspect(s).next.reason,'limit');
  a.equal(inspect(s).gaps.distinct,1);
});
test('treat relative paths as opaque labels and require one inventory snapshot',()=>{
  for(const file of ['/abs','//host','x/../y','./x','x/.','x//y','x/',' x','x\\y','a:b','x\nz'])
    a.throws(()=>core.review({files:[file],rounds:[]}),/Invalid/);
  a.equal(inspect({files:['A','a','__proto__'],rounds:[]}).uncovered.length,3);
});
test('normalized Unicode, mixed severities and adjudication change the quiet counter',()=>{
  const s=session();
  s.rounds[0].findings[0].summary='café';
  s.rounds[1].findings[0].summary='CAFE\u0301';
  s.rounds[1].findings[0].severity='critical';
  s.decisions=[{ids:['c'],status:'exclude'}];
  const r=inspect(s);
  a.equal(r.groups[0].severity,'critical');
  a.equal(r.distinct,1);a.equal(r.quiet,1);
  a.equal(r.groups.flatMap(g=>g.occurrences).length,3);
});
test('bound the total occurrence count across independent rounds',()=>{
  const s=session();
  s.rounds[0].findings=Array.from({length:599},(_,i)=>hit('id'+i));
  a.throws(()=>core.review(s),/600/);
  s.rounds[0].findings.pop();
  a.equal(inspect(s).groups[0].occurrences.length,599);
});
test('no rounds plan, zero quota and unique declared coverage',()=>{
  const s={files,rounds:[]};
  a.deepEqual(inspect(s).next.files,files);
  s.rounds.push({name:'All',reviewed:files,findings:[]});
  a.equal(inspect(s).next.reason,'goals');
});
test('reject malformed inventory, decisions, undeclared evidence and invalid bounds',()=>{
  for(const bad of [s=>s.files=['../a'],s=>s.files=['dir\\file'],s=>s.files=['a','a'],
    s=>s.goals.quiet=-1,s=>s.goals.coverage=4,s=>s.goals.distinct='3',s=>s.rounds[0].reviewed=[],
    s=>s.decisions=[{ids:['z'],status:'keep'}],s=>s.decisions=[{ids:['a','a'],status:'keep'}],
    s=>s.extra='bad',s=>s.rounds[0].findings[0].file='data.js',s=>s.rounds[0].findings[0].end=4,
    s=>s.rounds[0].findings[0].id='b',s=>s.rounds[0].findings[0].severity='urgent',
    s=>s.rounds[0].findings[0].summary=' ',s=>s.rounds[0].findings[0].evidence='x'.repeat(2001)]){
    const s=session();bad(s);a.throws(()=>core.review(s),/Invalid/);
  }
});
test('Markdown checklist neutralizes markup and preserves excluded evidence separately',()=>{
  const s=session();
  s.rounds[0].findings[0].evidence='<img src=x>\n# heading';
  s.decisions=[{ids:['c'],status:'exclude'}];
  const md=core.markdown(inspect(s),'zh-CN');
  a.match(md,/已排除/);a.match(md,/arrow up/);
  a.doesNotMatch(md,/<img|\n# heading/);
  a.equal(md.match(/- \[ \]/g).length,1);
});
