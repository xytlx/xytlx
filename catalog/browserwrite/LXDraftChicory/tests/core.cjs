const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compose,count,exportText}=require('../extension/core.js');
const plain=(s,mode)=>compose(s,500,mode).map(p=>p.text).join('|');
test('blocks, literals and safe subset',()=>{
  assert.equal(plain('# Note\n- **Hello**\n> use `a_b`\n2. yes'), 'Note\n• Hello\n› use a_b\n2. yes');
  assert.equal(plain('~~~lang\n**x**\n~~~\n~~not~~\n<script>alert()</script>'),'**x**\n~~not~~\n<script>alert()</script>');
  for (const s of ['![alt](https://example.org)','[x](javascript:run)','```js\n**oops**','**oops','---','__literal__','[id][ref]','a*b']) assert.equal(plain(s),s);
});
test('inline and collected links preserve address and deduplicate',()=>{
  const s='[go](https://a.test) [see](https://a.test)';
  assert.equal(plain(s),'go (https://a.test) see (https://a.test)');
  assert.equal(plain(s,'end'),'go [1] see [1]\n\n[1] https://a.test');
});
test('line endings, extended graphemes and exact budget',()=>{
  assert.equal(count('你é👩🏿‍🚀🇨🇳'),4);
  assert.equal(plain('a\r\nb\rc'),'a\nb\nc');
  assert.deepEqual(compose('你é👩🏿‍🚀🇨🇳',2).map(p=>p.text),['你é','👩🏿‍🚀🇨🇳']);
  assert.deepEqual(compose('one two\nthree\n\nfour',7).map(p=>p.text),['one two','three','four']);
  assert.equal(exportText(compose('one two',3)),'one\n\n---\n\ntwo');
});
test('URL and code remain intact with explicit overflow',()=>{
  for(const [s,body] of [['https://long.test/path','https://long.test/path'],['`hello world`','hello world'],['```\na b c\nd\n```','a b c\nd']]){
    const list=compose('ok\n'+s,4);
    assert.equal(list[1].text,body);assert.ok(list[1].over);
  }
});
test('no silent truncation',()=>{
  assert.deepEqual(compose('  \n ',10),[]);
  for (const v of [0,-1,1.1,10001,NaN]) assert.throws(()=>compose('X',v),RangeError);
  assert.throws(()=>compose('x'.repeat(30001),120),RangeError);
  for(const n of [1,2,3,5,101,10000]){
    const s='节奏👩🏿‍🚀abc123'.repeat(230);
    const ps=compose(s,n);
    assert.equal(ps.map(p=>p.text).join(''),s);
    for(const p of ps) assert.ok(count(p.text)<=n && count(p.text)===p.size);
  }
});
test('keep a heading with its first line when both can fit',()=>{
  assert.deepEqual(compose('first\n\n## Next\n\nnew text',15).map(p=>p.text),['first','Next\n\nnew text']);
});
test('one transient capture failure can recover, with no re-targeting or writes',async()=>{
  const {readFileSync}=require('node:fs');
  const worker=readFileSync(require.resolve('../extension/worker.js'),'utf8');
  const {runInNewContext}=require('node:vm');
  for(const scenario of ['late grant','inactive','restricted']){
    let invoke, opened, attempts=0;
    const chrome={
      action:{onClicked:{addListener(f){invoke=f}}},
      runtime:{getURL:path=>'chrome-extension://test/'+path},
      windows:{create:async options=>{opened=options.url}},
      tabs:{query:async()=>[{id:scenario==='inactive'&&attempts?2:1}]},
      scripting:{async executeScript({target,args}){
        attempts++;
        assert.equal(target.tabId,1);assert.equal(args[0],'arm');
        if(attempts===1||scenario==='restricted') throw Error('unavailable');
        return [{documentId:'doc',result:{state:'ready'}}];
      }}
    };
    runInNewContext(worker,{chrome,URLSearchParams,crypto:require('node:crypto'),importScripts(){},editField(){}});
    await invoke({id:1,windowId:2});
    assert.equal(attempts,scenario==='inactive'?1:2);
    assert.equal(new URLSearchParams(new URL(opened).hash.slice(1)).get('state'),scenario==='late grant'?'ready':'restricted');
  }
});
