'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const main=path.resolve(process.env.LX_ADAPTER || path.join(__dirname,'../adapter/main.cjs'));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'symbols-'));
const file=path.join(dir,'symbols.json');
const r=(i,j)=>({start:{line:i,character:0},end:{line:j,character:0}});
const item=(name,a,b,children=[])=>({name,kind:5,range:r(a,b),selectionRange:r(a,a),children});
fs.writeFileSync(file,JSON.stringify({generatedAt:'2021-01-01T00:00:00Z',files:[
  {path:'lib/a.ts',symbols:[item('App',0,8,[item('open',0,3),item('open',4,7)])]},
  {path:'main.ts',symbols:[]}
]}));
test.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
const rpc=(method,params,id=1)=>({jsonrpc:'2.0',method,id,params});
const init=rpc('initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'test',version:'1'},capabilities:{}},0);
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const call=(name,args)=>rpc('tools/call',{name,arguments:args});
function run(input,args=['--index',file]){
  return spawnSync(process.execPath,[main,...args],{input:input.map(v=>typeof v==='string'?v:JSON.stringify(v)).join('\n')+'\n',
    encoding:'utf8',timeout:8000,windowsHide:true});
}
function talk(...messages) {
  const p=run(messages);
  assert.equal(p.status,0,p.stderr);
  assert.equal(p.stderr,'');
  return p.stdout.trim().split('\n').map(s=>JSON.parse(s));
}
const data=x=>JSON.parse(x.result.content[0].text);
test('handshake, tree, paged exact duplicates, details and containing scopes',()=>{
  const [hello,pong,list,tree,find,detail,at]=talk(init,ready,rpc('ping'),rpc('tools/list'),
    call('file_tree',{}),call('find_symbol',{query:'App.open',exact:true,offset:1,limit:1}),
    call('symbol_detail',{id:1}),call('symbol_at',{file:'lib/a.ts',line:0,character:0}));
  assert.equal(hello.id,0);
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  assert.deepEqual(pong.result,{});
  assert.equal(list.result.tools.length,4);
  assert.equal(data(tree).items[0].name,'lib');
  assert.equal(data(tree).freshness,'old');
  assert.equal(data(find).total,2);
  assert.equal(data(find).items[0].ref,'lib/a.ts:5:1');
  assert.equal(data(detail).items.length,2);
  assert.deepEqual(data(at).items.map(x=>x.qualified),['App.open','App']);
});
test('negotiation and malformed requests never widen file access',()=>{
  const res=talk('bad',null,rpc('tools/list'),rpc('initialize',{...init.params,protocolVersion:'other'}),
    ready,rpc('missing'),call('find_symbol',{query:'x',path:file}),call('symbol_at',{file:'../no',line:0,character:0}),
    call('symbol_detail',{id:999}),call('file_tree',{limit:-1}),call('other',{}),'x'.repeat(70000),rpc('ping'));
  assert.equal(res[0].error.code,-32700);
  assert.equal(res[1].error.code,-32600);
  assert.ok(res[2].error);
  assert.equal(res[3].result.protocolVersion,'2025-11-25');
  assert.equal(res[4].error.code,-32601);
  for(const v of res.slice(5,11))assert.ok(v.error||v.result.isError);
  assert.deepEqual(res.at(-1).result,{});
  assert.ok(!JSON.stringify(res).includes('symbols.json'));
});
test('explicit input only, localized help, fail closed without leaking file paths',()=>{
  assert.match(run([],['--help']).stdout,/Usage/);
  assert.match(run([],['--lang','zh-CN','--help']).stdout,/用法/);
  assert.match(run([],['--lang','bad','--help']).stdout,/Usage/);
  for(const args of [[],['--index',dir],['--index',file+'.missing'],['--index','https://example.invalid/']]){
    const p=run([],args);
    assert.notEqual(p.status,0);
    assert.equal(p.stdout,'');
    assert.ok(!p.stderr.includes(dir));
  }
});
test('real stdio reads flat URI arrays without returning source folders or details',()=>{
  const flat=path.join(dir,'flat.json');
  fs.writeFileSync(flat,JSON.stringify([{name:'launch',kind:6,containerName:'Engine',detail:'do-not-send',
    location:{uri:'file:///test-directory/demo.ts',range:r(0,1)}}]));
  const p=run([init,ready,call('find_symbol',{query:'Engine.launch'}),call('file_tree',{directory:'file-1'}),
    call('symbol_detail',{id:1}),call('symbol_at',{file:'file-1/demo.ts',line:1,character:0})],
    ['--lang','zh-CN','--index',flat]);
  assert.equal(p.status,0,p.stderr);
  assert.doesNotMatch(p.stdout,/test-directory|do-not-send|file:\/\//);
  const [,found,folder,details,end]=p.stdout.trim().split('\n').map(v=>JSON.parse(v));
  assert.equal(data(found).items[0].qualified,'Engine.launch');
  assert.equal(data(folder).items[0].path,'file-1/demo.ts');
  assert.equal(data(details).ancestors.length,0);
  assert.equal(data(end).total,0);
  assert.match(data(found).notice,/静态快照/);
});
