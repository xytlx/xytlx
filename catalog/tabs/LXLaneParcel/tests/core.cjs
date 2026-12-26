'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../extension/core.js');
const tab = id => ({id, url:'https://pages.invalid/'+id, title:'Page '+id,
  pinned:false, incognito:false, groupId:-1, splitViewId:-1});
const win = (id,...ids) => ({id,type:'normal',incognito:false,tabs:ids.map(tab)});
const fresh = () => [win(10,1,2,3,4,5),win(20,6,7)];
const ids = ws => ws.map(w=>w.tabs.map(t=>t.id));
function mock(ws=fresh(), fail=[]) {
  const calls=[];
  return {ws,calls, read:async()=>structuredClone(ws),
    async move(id,windowId,index) {
      calls.push([id,windowId,index]);
      if (fail.includes(calls.length)) throw Error('interrupted');
      const from=ws.find(w=>w.tabs.some(t=>t.id===id));
      const [page]=from.tabs.splice(from.tabs.findIndex(t=>t.id===id),1);
      ws.find(w=>w.id===windowId).tabs.splice(index,0,page);
    }};
}
test('order, isolation and exact reversal for every legal subset', async()=>{
  assert.equal(typeof C.plan,'function');
  for(let mask=1;mask<31;mask++) {
    const list=[1,2,3,4,5].filter(i=>mask&(1<<(i-1)));
    const io=mock([...fresh(),win(30,8)]);
    const job=C.plan(...fresh(),list.slice().reverse());
    const done=await C.run(job,io);
    assert.equal(done.code,'moved');
    assert.deepEqual(io.calls.map(c=>c[0]),list);
    assert.deepEqual(ids(io.ws),[[1,2,3,4,5].filter(i=>!list.includes(i)),[6,7,...list],[8]]);
    assert.equal((await C.run(done.ticket,io,true)).code,'undone');
    assert.deepEqual(ids(io.ws),[[1,2,3,4,5],[6,7],[8]]);
  }
});
test('reject private or nonstandard windows, unsafe selections, empty and last tab',()=>{
  assert.equal(typeof C.plan,'function');
  for(const patch of [{incognito:true},{type:'popup'},{type:'devtools'},{tabs:[]}]){
    for(const i of [0,1]){const ws=fresh();Object.assign(ws[i],patch);assert.throws(()=>C.plan(...ws,[1]));}
  }
  for(const patch of [{pinned:true},{groupId:1},{splitViewId:0},{incognito:true},{pendingUrl:'https://b.invalid'},
    {url:'chrome://settings/'},{url:'edge://newtab/'},{url:'file:///example'},{url:'https://chromewebstore.google.com/detail/app'},{url:''}]){
    const ws=fresh();Object.assign(ws[0].tabs[0],patch);assert.throws(()=>C.plan(...ws,[1]));
  }
  for(const list of [[],[1,2,3,4,5],[9],[1,1]]) assert.throws(()=>C.plan(...fresh(),list));
  assert.throws(()=>C.plan(fresh()[0],fresh()[0],[2]));
});
test('drift of either window before move or undo makes zero further calls',async()=>{
  for(const reverse of [false,true]) for(const i of [0,1]) for(const change of [
    w=>w.tabs.reverse(), w=>w.tabs.pop(), w=>w.tabs.push(tab(15)),
    w=>w.tabs[0].pinned=true, w=>w.tabs[0].groupId=42, w=>w.tabs[0].url+='x',
    w=>w.incognito=true,w=>w.id=55]) {
    const io=mock(),job=C.plan(...io.ws,[4,2]);
    const t=reverse?(await C.run(job,io)).ticket:job;
    change(io.ws[i]);const before=structuredClone(io.ws);
    assert.equal((await C.run(t,io,reverse)).code,'changed');
    assert.deepEqual(io.ws,before);assert.equal(io.calls.length,reverse?2:0);
  }
});
test('partial failure auto-restores only the verified prefix',async()=>{
  const io=mock(fresh(),[3]);
  const r=await C.run(C.plan(...io.ws,[4,2,1]),io);
  assert.equal(r.code,'restored');assert.equal(r.count,0);
  assert.deepEqual(ids(io.ws),ids(fresh()));
  assert.deepEqual(io.calls.map(c=>c[0]),[1,2,4,2,1]);
});
test('failed recovery can resume safely, including interrupted undo',async()=>{
  for(const undo of [false,true]){
    const io=mock(fresh(),undo?[5]:[3,4]);
    let r=await C.run(C.plan(...io.ws,[1,2,5]),io);
    if(undo)r=await C.run(r.ticket,io,true);
    assert.equal(r.code,'partial');assert.equal(r.count,2);
    assert.equal((await C.run(r.ticket,io,true)).code,'undone');
    assert.deepEqual(ids(io.ws),ids(fresh()));
  }
});
test('interleaved drag stops before next move and forbids blind rollback',async()=>{
  const io=mock(), write=io.move;
  io.move=async(...args)=>{await write(...args);io.ws[1].tabs.reverse();};
  const r=await C.run(C.plan(...io.ws,[1,2]),io);
  assert.equal(r.code,'changed');assert.equal(io.calls.length,1);
  assert.deepEqual(ids(io.ws),[[2,3,4,5],[1,7,6]]);
});
test('silent no-op never counted, read errors fail closed',async()=>{
  const io=mock(),job=C.plan(...io.ws,[2]);io.move=async()=>{};
  assert.equal((await C.run(job,io)).code,'failed');
  io.read=async()=>{throw Error()};assert.equal((await C.run(job,io)).code,'unavailable');
});
test('late move rejection stops the batch even when the reported step took effect',async()=>{
  const io=mock(),write=io.move;
  io.move=async(...args)=>{
    await write(...args);
    if(io.calls.length===1)throw Error('late rejection');
  };
  const r=await C.run(C.plan(...io.ws,[2,3]),io);
  assert.equal(r.code,'restored');
  assert.deepEqual(io.calls.map(c=>c[0]),[2,2]);
  assert.deepEqual(ids(io.ws),ids(fresh()));
});
