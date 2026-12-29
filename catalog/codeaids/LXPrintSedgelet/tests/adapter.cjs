'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const entry=path.resolve(process.env.SEDGE_ADAPTER || path.join(__dirname,'../adapter'),'main.cjs');
const rpc=(id,method,params={})=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const name='lxprintsedgelet_paginate';
const call=(id,args)=>rpc(id,'tools/call',{name,arguments:args});
function run(lines){
  const a=spawnSync(process.execPath,[entry],{input:lines.join('\n')+'\n',encoding:'utf8',timeout:15000,maxBuffer:8*1024*1024});
  assert.equal(a.status,0,a.stderr);
  assert.equal(a.stderr,'');
  return a.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
const intro=[rpc(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}}),rpc(undefined,'notifications/initialized')];
test('real stdio negotiation, schema, calls, content, index and notification silence',()=>{
  const files=[{name:'水.js',text:'omit\nconst x = "<script>";',ranges:'2'}];
  const [i,l,c,d,p]=run([...intro,rpc(1,'tools/list'),call('en',{files}),call(3,{files,lang:'zh-CN',paper:'Letter'}),rpc(4,'ping')]);
  assert.equal(i.result.protocolVersion,'2025-11-25');
  assert.ok(i.result.capabilities.tools);
  const tool=l.result.tools[0];
  assert.equal(tool.name,name);assert.equal(tool.inputSchema.additionalProperties,false);
  assert.ok(tool.inputSchema.properties.files.items.properties.ranges);
  for(const [response,lang] of [[c,'en'],[d,'zh-CN']]){
    const r=response.result;
    assert.equal(r.isError,false);
    assert.equal(r.structuredContent.index[0].spans[0].from,2);
    assert.match(r.structuredContent.html,new RegExp('lang="'+lang+'"'));
    assert.doesNotMatch(r.structuredContent.html,/omit|<script/i);
    assert.deepEqual(JSON.parse(r.content[0].text),r.structuredContent);
  }
  assert.equal(c.id,'en');assert.equal(p.id,4);
});
test('recover from bad requests, invalid tool arguments and oversize lines',()=>{
  const a=run([...intro,'{','[]',rpc(1,'other'),rpc(2,'tools/call',{name:'unknown'}),call(3,{files:[]}),call(4,{lang:'zh-CN',files:[{name:'a',text:'a',ranges:'2'}]}),'x'.repeat(1048577),rpc('ok','ping')]).slice(1);
  assert.deepEqual(a.slice(0,4).map(x=>x.error.code),[-32700,-32600,-32601,-32602]);
  assert.equal(a[4].result.isError,true);assert.match(a[5].result.content[0].text,/行/);
  assert.ok(a[6].error);assert.equal(a[7].id,'ok');
});
