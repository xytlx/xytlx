'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {existsSync} = require('node:fs');
const core = existsSync(__dirname + '/../extension/core.js') ? require('../extension/core.js') : {};
const tab = {title:'Field notes',url:'https://atlas.test/raw?tag=x#Top',sessionId:'7'};
const other = {title:'样带',url:'https://west.test/a',sessionId:'3'};
const data = [{tab,lastModified:10},{window:{sessionId:'0',tabs:[tab,other]},lastModified:9}];
const load = input => core.parse(JSON.stringify(input));
test('read native entries, search inside a window, and preserve the original URLs',()=>{
  assert.equal(typeof core.parse,'function','a snapshot reader is required');
  const rows=load({sessions:data,openUrls:[other.url]});
  assert.equal(rows[1].id,'0');
  assert.equal(rows[1].pages[1].open,true);
  assert.deepEqual(core.filter(rows,' 样带 ','window'),[rows[1]]);
  assert.deepEqual(core.filter(rows,'ATLAS','tab'),[rows[0]]);
  assert.deepEqual(core.picked(rows,new Set(['1/0','0/0','1/1'])).map(x=>x.url),[tab.url,tab.url,other.url]);
  const copy=core.snapshot(rows);
  assert.equal(JSON.stringify(copy).includes('sessionId'),false);
  assert.equal(load(copy)[1].pages[1].open,true);
});
test('imports never turn active or credential URLs into a list',()=>{
  for(const url of ['javascript:alert(1)','data:text/plain,a','https://a:b@b.test','https://a.test/\nhttp://x','file:///a',' http://a.test','http://','https://a.test/\\z']){
    assert.throws(()=>load([{tab:{url}}]),/invalid/);
  }
  for(const value of [null,{},[{}],[{window:{tabs:[]}}],[{tab,window:{tabs:[other]}}],[{tab:{...tab,title:[]}}]]){
    assert.throws(()=>load(value),/invalid/);
  }
  assert.deepEqual(load([]),[]);
  assert.throws(()=>load(Array(501).fill({tab})),/large/);
  assert.throws(()=>load([{window:{tabs:Array(1001).fill(other)}}]),/large/);
  assert.throws(()=>core.parse(' '.repeat(2097153)),/large/);
});
test('missing, stale, reused or ambiguous IDs never restore an unrelated item', async()=>{
  const rows=load(data);
  const win=rows[1];
  for(const fresh of [[],[win,win],[{...win,time:8}],[{...win,type:'tab'}],[{...win,pages:[...win.pages].reverse()}]]){
    let called=false;
    assert.equal(await core.recover(win,async()=>fresh,async()=>{called=true}), 'expired');
    assert.equal(called,false);
  }
  assert.equal(await core.recover({...win,id:''},async()=>rows,assert.fail),'expired');
  assert.equal(await core.recover(win,async()=>rows,async id=>{
    assert.equal(id,'0'); return {window:{id:4}};
  }),'restored');
  assert.equal(await core.recover(win,async()=>rows,async()=>undefined),'failed');
  assert.equal(await core.recover(win,async()=>rows,async()=>{throw Error('gone')}),'failed');
});
test('new duplicate needs consent even when initial preview was clear',async()=>{
  const rows=load(data), current=core.live(data,[{url:tab.url}]);
  assert.equal(await core.recover(rows[0],async()=>current,assert.fail),'duplicate');
  assert.equal(await core.recover(rows[0],async()=>current,async id=>{
    assert.equal(id,'7'); return {tab:{id:8}};
  },true),'restored');
  const blocked=core.live([{tab:{sessionId:'8',url:'chrome://settings'}}],[]);
  assert.equal(blocked[0].available,false);
  assert.equal(await core.recover(blocked[0],async()=>blocked,assert.fail),'expired');
});
