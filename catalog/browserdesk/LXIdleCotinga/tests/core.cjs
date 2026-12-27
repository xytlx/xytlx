const test = require('node:test');
const assert = require('node:assert/strict');
test('a replacement ID is valid only for the same window, URL and discarded state',async()=>{
  for(const [patch, expected] of [[{},'success'],[{url:'https://other.test'},'failed'],
      [{windowId:8},'failed'],[{discarded:false},'failed']]){
    const io={read:async()=>tab,discard:async()=>({...tab,id:30,discarded:true,...patch})};
    const [result]=await core().run([tab],policy,io,()=>now);
    assert.equal(result.outcome,expected);
  }
});
const now = 1800000000000;
const tab = { id:4, windowId:7, active:false, highlighted:false, pinned:false, audible:false,
  mutedInfo:{muted:false}, discarded:false, groupId:-1, incognito:false, autoDiscardable:true,
  status:'complete', url:'https://notes.test/a', title:'Winter', lastAccessed:now-3600000 };
const policy = {windowId:7, origin:1, min:60, excluded:new Set(), domains:new Set()};
const core = () => require('../extension/core.js');
function state(patch={}, options={}) {
  return core().reason({...tab,...patch}, {...policy,...options}, now);
}
test('boundary, source tab and single or exact host exclusions', () => {
  assert.equal(state(),'ready');
  assert.equal(state({lastAccessed:tab.lastAccessed+1}),'recent');
  assert.equal(state({id:1}),'source');
  assert.equal(state({}, {excluded:new Set([4])}),'excluded');
  const domains = new Set(['notes.test']);
  assert.equal(state({}, {domains}),'domain');
  assert.equal(state({url:'https://sub.notes.test'}, {domains}),'ready');
});
test('closed policy for protected, internal, private or incomplete metadata', () => {
  for (const patch of [{windowId:8},{pinned:true},{audible:true},{mutedInfo:{muted:true}},
    {incognito:true},{active:true},{highlighted:true},{status:'loading'},{groupId:0},
    {splitViewId:2},{pendingUrl:'https://new.test'},{autoDiscardable:false},{discarded:true},
    {url:'edge://settings'},{url:'chrome://version'},{url:'file:///x'},{url:'https://chromewebstore.google.com/'},
    {url:'https://microsoftedge.microsoft.com/addons'},{url:'javascript:alert(1)'},{url:'https://x:y@a.test'},
    {lastAccessed:now+1},{lastAccessed:NaN},{lastAccessed:0},{id:-1},{mutedInfo:null}])
    assert.notEqual(state(patch),'ready',JSON.stringify(patch));
  for (const k of Object.keys(tab)) assert.notEqual(state({[k]:undefined}),'ready',k);
  assert.equal(state({discarded:true,status:'unloaded'}),'asleep');
});
test('a malformed location, missing flags or a stale clock never qualify', () => {
  for (const patch of [{url:'https:bad'},{url:'https://notes.test/\\npath'},{pinned:undefined},{audible:null},
     {mutedInfo:{}},{groupId:undefined},{highlighted:undefined},{active:undefined},{status:undefined}])
    assert.ok(['unknown','restricted'].includes(state(patch)));
  assert.equal(state({lastAccessed:now+1000}),'unknown');
});
test('validated list with bounded rows, inputs and literal titles', () => {
  const item = {title:'<b>raw</b>',url:'https://a.test/',idleMinutes:70};
  const parse = rows => core().parse(JSON.stringify(rows), now);
  const [first,second] = parse([item,{...item,pinned:true}]);
  assert.equal(first.title,item.title);
  assert.equal(first.lastAccessed,now-4200000);
  assert.equal(second.pinned,true);
  for (const bad of [null,{},[null],[{}],Array(501).fill(item),
    ...[{title:4},{idleMinutes:-1},{idleMinutes:2.5},{pinned:1},{other:true},{title:'a'.repeat(501)}].map(v=>[{...item,...v}])])
    assert.throws(()=>parse(bad));
  assert.deepEqual(parse([]),[]);
});
test('discard is sequential, ID-specific, deduplicated and revalidated', async () => {
  const queue = Array.from({length:10},(_,i)=>({...tab,id:i+5}));
  const calls = [];
  const patches = {6:{url:'https://elsewhere.test'},7:{pinned:true},8:{windowId:10},
    9:{discarded:true},10:{active:true},11:{lastAccessed:tab.lastAccessed+5000},14:{title:'New'}};
  const io = {
    async read(id) { if(id===12) throw Error('gone'); return {...tab,id,...patches[id]}; },
    async discard(id) {calls.push(id); if(id===13) throw Error('denied'); return {...tab,id,discarded:true};}
  };
  const rows = await core().run([...queue,queue[0]], policy, io,()=>now);
  assert.deepEqual(calls,[5,13]);
  assert.deepEqual(rows.map(r=>r.outcome),['success','skipped','skipped','skipped','asleep','skipped','skipped','skipped','failed','skipped']);
});
test('neither a missing confirmation nor an unverified return counts as success', async () => {
  const io={read:async()=>tab,discard:async()=>undefined};
  assert.deepEqual(await core().run([],policy,io),[]);
  const [row]=await core().run([tab],policy,io,()=>now);
  assert.equal(row.outcome,'failed');
});
