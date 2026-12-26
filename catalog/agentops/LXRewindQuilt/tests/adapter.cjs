'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {spawnSync}=require('node:child_process');
const entry=process.env.LXQ_ADAPTER || path.resolve(__dirname,'../adapter/main.cjs');
function setup(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lxq-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=name=>path.join(dir,name);
  const write=(name,b)=>{fs.mkdirSync(path.dirname(file(name)),{recursive:true});fs.writeFileSync(file(name),b)};
  write('demo/src/甲.bin',Buffer.from([255,0,3]));
  write('demo/empty',''); write('demo/omit','OMITTED');
  write('demo/.env','FILTERED');write('demo/dist/a','FILTERED');
  function run(ok,...args){
    const r=spawnSync(process.execPath,[entry,...args],{cwd:dir,encoding:'utf8',timeout:15000});
    assert.equal(r.status,ok?0:1,JSON.stringify({args,stdout:r.stdout,stderr:r.stderr}));
    return ok?r.stdout:r.stderr;
  }
  const before=['capture','--workspace','demo','--out','safe.lxq'];
  const after=['--workspace','demo','--pack','safe.lxq'];
  return {file,run,write,before,after};
}
test('real CLI leaves the live workspace alone and restores just one file',t=>{
  const {file,run,write,before,after}=setup(t);
  run(true,...before,'--file','src/甲.bin','--file','empty');
  const pkg=fs.readFileSync(file('safe.lxq'));
  for(const s of ['FILTERED','OMITTED',file('demo')]) assert.ok(!pkg.includes(s));
  write('demo/src/甲.bin',Buffer.from([255,0,4]));
  write('demo/new','new');fs.unlinkSync(file('demo/empty'));
  const r=JSON.parse(run(true,'compare',...after));
  assert.deepEqual(r.entries.map(e=>e.status).sort(),['added','changed','deleted','excluded']);
  run(true,'recover',...after,'--out','copy','--file','src/甲.bin');
  assert.deepEqual(fs.readFileSync(file('copy/originals/src/甲.bin')),Buffer.from([255,0,3]));
  assert.equal(fs.readFileSync(file('demo/src/甲.bin'))[2],4);
  assert.equal(fs.existsSync(file('copy/originals/empty')),false);
  assert.equal(fs.existsSync(file('demo/empty')),false);
  assert.equal(JSON.parse(fs.readFileSync(file('copy/manifest.json'))).entries.length,4);
  run(false,'recover',...after,'--out','copy','--all');
  run(false,...before,'--all'); assert.deepEqual(fs.readFileSync(file('safe.lxq')),pkg);
});
test('CLI refuses unsafe paths, nested destinations, corrupt packs and missing scope',t=>{
  const {file,run,write,before,after}=setup(t);
  for(const args of [[],['--file','../omit'],['--file','.env'],['--file','missing'],['--all','--file','empty'],['--file','C:/x']]){
    run(false,...before,...args);assert.ok(!fs.existsSync(file('safe.lxq')));
  }
  for(const out of ['demo/nested.lxq','demo/../demo/x.lxq','NUL.lxq','missing/sub.lxq','bad:file.lxq','tail.'])
    run(false,'capture','--workspace','demo','--out',out,'--all');
  run(true,...before,'--all');
  for(const out of ['demo/copy','demo/src/copy','demo','CON','../bad/../foo'])
    run(false,'recover',...after,'--out',out,'--all');
  run(false,'recover',...after,'--out','bad.lxq','--file','none');
  const b=fs.readFileSync(file('safe.lxq')); b[b.length-1]^=2;write('safe.lxq',b);
  run(false,'recover',...after,'--out','bad.lxq','--all');
  assert.ok(!fs.existsSync(file('bad.lxq')));
});
test('reject linked files, workspace junctions, output ancestors and linked packs',t=>{
  const {file,run,before}=setup(t);
  const link=(a,b)=>fs.symlinkSync(file(a),file(b),process.platform==='win32'?'junction':'dir');
  link('demo','alias');
  run(false,'capture','--workspace','alias','--out','bad.lxq','--all');
  run(false,'capture','--workspace','demo','--out','alias/bad.lxq','--all');
  run(true,...before,'--all');
  fs.linkSync(file('safe.lxq'),file('packlink.lxq'));
  run(false,'compare','--workspace','demo','--pack','packlink.lxq');
  fs.linkSync(file('demo/omit'),file('demo/duplicate'));
  run(false,'capture','--workspace','demo','--out','bad.lxq','--all');
  fs.unlinkSync(file('demo/duplicate'));
  link('demo/src','demo/branch');
  run(false,'capture','--workspace','demo','--out','bad.lxq','--all');
  assert.ok(!fs.existsSync(file('bad.lxq')));
});
test('explicit language with English defaults and bilingual help',t=>{
  const {run}=setup(t);
  assert.match(run(true,'--help'),/capture/);
  assert.match(run(true,'--lang','zh-CN','--help'),/工作区/);
  assert.match(run(false,'--lang','zh-CN','wrong'),/参数/);
  assert.match(run(true,'--lang','fr','--help'),/Workspace/i);
});

test('sensitive ancestors, cross-platform aliases and wrong workspaces',t=>{
  const {file,run,write,before}=setup(t);
  write('.git/objects/item','blocked'); write('other/demo/entry','fixture');
  run(false,'capture','--workspace','.git/objects','--out','nested.lxq','--all');
  run(false,'capture','--workspace','demo','--out','.git/new.lxq','--all');
  run(false,'capture','--workspace','demo','--out','demo/AUX.lxq','--all');
  run(true,...before,'--all');
  run(false,'compare','--workspace','other','--pack','safe.lxq');
  run(false,'capture','--workspace','demo','--out','SAFE.lxq','--all');
  assert.equal(fs.existsSync(file('.git/new.lxq')),false);
  const current=fs.readFileSync(file('safe.lxq'));
  assert.ok(!current.includes('FILTERED'));
});
test('blank after folder and localized report interoperate with web bytes',async t=>{
  const {file,run}=setup(t);
  const q=require('../adapter/core.js');
  const pkg=await q.encode({root:'blank',created:1,filtered:0,files:new Map([['a/b',Uint8Array.of(255,7)]])});
  fs.mkdirSync(file('blank'));fs.writeFileSync(file('incoming.lxq'),pkg);
  run(true,'recover','--workspace','blank','--pack','incoming.lxq','--lang','zh-CN','--out','copy','--all');
  assert.deepEqual(fs.readFileSync(file('copy/originals/a/b')),Buffer.from([255,7]));
  const report=JSON.parse(fs.readFileSync(file('copy/manifest.json')));
  assert.equal(report.entries[0].label,'删除');assert.equal(report.entries[0].selected,true);
});
