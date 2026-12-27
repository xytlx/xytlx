'use strict';
const test=require('node:test'), a=require('node:assert/strict');
const core=require('../adapter/core.cjs');
const patch=[
'diff --git a/src/a b/src/a','index abcd..ffff 100644','--- a/src/a','+++ b/src/a',
'@@ -2,4 +2,3 @@ preview',' intro','--- left','-old','+++ right',' end  ',
'@@ -12 +11 @@','-done','\\ No newline at end of file','+other','\\ No newline at end of file',
'--- /dev/null','+++ b/目录/t','@@ -0,0 +1,2 @@','+x','+x'
].join('\r\n');
const note={path:'src/a',side:'old',start:3,end:4,text:' Check this ',replies:['OK']};
function api(){
  a.equal(typeof core.review,'function','review API is required');
  return core;
}
test('both coordinates, apparent file headers inside hunks and EOF flags',()=>{
  const files=api().parse(patch);
  a.equal(files.length,2);
  a.deepEqual(files[0].hunks.flatMap(h=>h.rows.map(r=>[r.old,r.new,r.text,!!r.noNL])),[
    [2,2,'intro',false],[3,null,'-- left',false],[4,null,'old',false],
    [null,3,'++ right',false],[5,4,'end  ',false],[12,null,'done',true],[null,11,'other',true]
  ]);
  a.equal(files[1].new,'目录/t');
  a.equal(files[1].old,null);
});
test('quoted UTF-8, spaces, deletion-only and new-side context',()=>{
  const p='--- "a/\\344\\270\\255 x"\n+++ /dev/null\n@@ -1 +0,0 @@\n-x\n';
  a.equal(api().parse(p)[0].old,'中 x');
  const {items}=core.review(patch,[{...note,side:'new',end:4}]);
  a.deepEqual(items[0].anchor.lines.map(l=>l.text),['++ right','end  ']);
});
test('bound evidence, replies, resolved, safe markdown and session round trip',()=>{
  const r=api().review(patch,[note,{...note,text:'<b>hi',resolved:true}]);
  const {items,summary}=r;
  a.deepEqual(summary,{open:1,resolved:1,rebind:0});
  a.equal(items[0].text,note.text);
  a.equal(items[0].anchor.before.text,'intro');
  a.equal(items[0].anchor.after.n,5);
  a.deepEqual(items[0].anchor.lines.map(l=>l.n),[3,4]);
  a.equal(items[1].status,'resolved');
  const md=core.markdown(r);
  for(const x of ['src/a','3–4','-- left','OK','intro','end  ']) a.ok(md.includes(x));
  a.ok(!md.includes('<b>'));
  a.deepEqual(core.restore(JSON.parse(JSON.stringify(core.session(r)))).items,items);
  a.throws(()=>core.restore({format:'LXAssemblyRook/1',diff:patch,threads:[note]}));
});
test('coordinate drift, file identity, excerpt, adjacent line and EOF changes quarantine a thread',()=>{
  const original=api().review(patch,[note]);
  for(const p of [patch.replace('-2,4','-3,4'),patch.replace('+++ b/src/a','+++ b/src/b'),
    patch.replace('-old','-new'),patch.replace('intro','changed'),patch.replace('end  ','end')]){
    const r=core.review(p,original.items);
    a.equal(r.items[0].status,'rebind');
    a.equal(r.summary.open,0);
    a.deepEqual(r.items[0].anchor,original.items[0].anchor);
    a.equal(core.restore(core.session(r)).summary.rebind,1);
  }
  const last=core.review(patch,[{...note,start:12,end:12}]);
  a.equal(core.review(patch.replace('\\ No newline at end of file\r\n',''),last.items).summary.rebind,1);
});
test('wrong side, cross-hunk, malformed input, traversal and invalid types rejected',()=>{
  const c=api();
  for(const p of ['','--- a\n+++ b',patch.slice(0,-4),patch.replace('+2,3','+2,1'),
    patch.replace('--- a/src/a','--- a/../a'),
    patch.replace('+++ b/目录/t','+++ C:/test'),patch+ '\n+oops',patch+'\n'+patch,
    patch.replace('@@ -12','@@ -5'),patch+'\0','x'.repeat(400001)])a.throws(()=>c.parse(p));
  for(const extra of [{start:0},{side:'x'},{path:'../x'},{start:3.5},{text:' '},{end:12},
    {replies:[null]},{resolved:1},{start:9,end:9},{anchor:{}},{path:'目录/t'}])
    a.throws(()=>c.review(patch,[{...note,...extra}]));
});
test('a literal directory named a is retained outside a paired Git prefix',()=>{
  const files=api().parse('--- a/dir/code\n+++ a/dir/code\n@@ -1 +1 @@\n-x\n+y');
  a.equal(files[0].old,'a/dir/code');
});
test('saved review retains several distinct line spans and exact text',()=>{
  const c=api();
  const r=c.review(patch,[note,{path:'目录/t',side:'new',start:2,text:'对照',replies:['  A\n B ']}]);
  const second=c.restore(c.session(r)).items[1];
  a.equal(second.anchor.lines[0].n,2);
  a.equal(second.replies[0],'  A\n B ');
  a.equal(c.review(patch.replace('+x\r\n+x','+z\r\n+x'),[second]).items[0].status,'rebind');
  a.throws(()=>c.review(patch,Array(81).fill(note)));
  a.throws(()=>c.review(patch,[{...note,text:'a'.repeat(2001)}]));
});
