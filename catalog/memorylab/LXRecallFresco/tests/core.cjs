'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = () => fs.existsSync(__dirname+'/../adapter/core.cjs') ? require('../adapter/core.cjs') : {};
const source = '私🙂abc abc\r\nTail';
const note = {id:'n1', text:'短版', refs:[
  {start:7,end:10,quote:'abc'}, {start:8,end:13,quote:'bc\r\nT'}
]};
test('keep line endings, speakers and text blocks in chat imports', () => {
  const {readText} = core();
  assert.equal(typeof readText,'function');
  assert.equal(readText(source,'text'),source);
  assert.equal(readText('{"messages":[{"role":"A","content":"Hi"},{"role":"B","content":[{"type":"text","text":"好"}]}]}','json'),'A: Hi\n\nB: 好');
  assert.equal(readText('{"role":"A","content":" X "}\n{"role":"B","content":"Y"}','jsonl'),'A:  X \n\nB: Y');
  for(const [s,f] of [[' ','text'],['{}','json'],['{','jsonl'],['[{"role":"A","content":[{}]}]','json'],['x'.repeat(300001),'text'],['\uD800','text']])
    assert.throws(()=>readText(s,f));
});
test('overlap, repeated words, CRLF, emoji and scoped context survive a round trip',async()=>{
  const {seal,verify,recall,list,share} = core();
  assert.ok(seal);
  const a = await verify(JSON.parse(JSON.stringify(await seal(source,[note]))));
  assert.deepEqual(recall(a,'n1').passages.map(p=>p.quote),['abc','bc\r\nT']);
  assert.deepEqual(recall(a,'n1',1,2).passages,[{passage:1,start:7,end:10,quote:'abc',before:'c ',after:'\r\n'}]);
  assert.equal(share(a),'短版');
  assert.deepEqual(list(a),{sourceBytes:20,summaryBytes:6,notes:[{id:'n1',text:'短版',passages:2}]});
  for(const args of [['n2'],['n1',0],['n1',3],['n1',1,501],['n1',1,-1],['n1',1,1.1]]) assert.throws(()=>recall(a,...args));
});
test('reject swapped equal quotes, silent source changes and malformed offsets',async()=>{
  const {seal,verify}=core();
  assert.ok(verify);
  const a = await seal(source,[note]);
  for (const change of [b=>b.source+='!',b=>b.notes[0].text='edit',b=>Object.assign(b.notes[0].refs[0],{start:3,end:6}),b=>b.digest='0'.repeat(64)]) {
    const b=structuredClone(a); change(b);
    await assert.rejects(verify(b),/mismatch/);
  }
  for(const r of [[-1,1,'私'],[1,2,'\uD83D'],[3,3,''],[3,99,'abc'],[7.1,10,'abc'],[7,10,'bad']]){
    const [start,end,quote]=r;
    await assert.rejects(seal(source,[{...note,refs:[{start,end,quote}]}]));
  }
  for(const notes of [[note,note],[{...note,text:' '}],[{...note,refs:[]}],[{...note,id:'../abc'}]]) await assert.rejects(seal(source,notes));
  await assert.rejects(verify({...a,path:'file'}));
});
