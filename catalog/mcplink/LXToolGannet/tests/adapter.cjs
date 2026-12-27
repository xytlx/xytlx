'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {spawnSync,spawn}=require('node:child_process');
const main=path.resolve(__dirname,'../adapter/main.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lxg-'));
const file=path.join(dir,'清单.json');
const tool={name:'read',description:'搜索 tide',inputSchema:{type:'object',properties:{z:{type:'string',enum:['甲']}}}};
const catalog={pages:[{source:'sea',tools:[],nextCursor:'p'},{source:'sea',cursor:'p',tools:[tool]}]};
fs.writeFileSync(file,JSON.stringify(catalog));
const cli=(...args)=>spawnSync(process.execPath,[main,...args],{encoding:'utf8',timeout:15000});
const req=(id,method,params={})=>({jsonrpc:'2.0',...(id===undefined?{}:{id}),method,params});
const init=[req(1,'initialize',{protocolVersion:'2099-09-09',clientInfo:{name:'test',version:'1'},capabilities:{}}),req(undefined,'notifications/initialized')];
const call=(id,name,args)=>req(id,'tools/call',{name,arguments:args});
const payload=r=>JSON.parse(r.result.content[0].text);
async function rpc(args,messages){
 const child=spawn(process.execPath,[main,...args],{timeout:20000});
 let data='',error='';
 child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
 child.stdout.on('data',d=>data+=d);child.stderr.on('data',d=>error+=d);
 const input=Buffer.from(messages.map(m=>typeof m==='string'?m:JSON.stringify(m)).join('\r\n')+'\n');
 const cut=input.indexOf(Buffer.from('搜'))+1;
 child.stdin.on('error',()=>{});
 child.stdin.write(input.subarray(0,cut));child.stdin.end(input.subarray(cut));
 const status=await new Promise(r=>child.on('close',r));
 a.equal(status,0,error);
 a.equal(error,'');
 a.ok(data.endsWith('\n'));
 return data.trimEnd().split('\n').map(line=>{a.ok(Buffer.byteLength(line)<=160*1024);return JSON.parse(line);});
}
test('stdio negotiates, lists bounded interfaces, ingests, searches and retrieves a real schema',async()=>{
 const r=await rpc([], [req(0,'tools/list'),...init,req(2,'ping'),req(3,'tools/list'),call(4,'index_catalog',{catalog}),
 call(5,'search_tools',{query:'搜索'}),call(6,'get_definition',{source:'sea',name:'read'})]);
 a.equal(r.length,7);a.ok(r[0].error);
 a.equal(r[1].result.protocolVersion,'2025-11-25');
 a.deepEqual(r[2].result,{});
 a.deepEqual(r[3].result.tools.map(t=>t.name).sort(),['get_definition','index_catalog','search_tools']);
 a.equal(payload(r[4]).count,1);
 a.equal(payload(r[5]).items[0].name,'read');
 a.ok(!JSON.stringify(payload(r[5])).includes('inputSchema'));
 a.deepEqual(payload(r[6]).definition,tool);
});
test('malformed, huge, unknown and invalid requests do not poison the session',async()=>{
 const r=await rpc(['--lang','zh-CN'],[...init,'{bad','x'.repeat(4194305),req(2,'unknown'),
 call(3,'index_catalog',{catalog}),call(4,'index_catalog',{catalog:{pages:[{source:'bad',tools:[],nextCursor:'missing'}]}}),
 call(5,'search_tools',{limit:900}),call(6,'get_definition',{name:'read'}),call(7,'get_definition',{name:'read',source:'sea'}),
 req(8,'tools/list'),call(9,'bad',{}),call(10,'index_catalog',{path:'secret'}),req(11,'ping')]);
 a.equal(r[1].error.code,-32700);a.ok(r[2].error);a.equal(r[3].error.code,-32601);
 a.equal(r[5].result.isError,true);a.match(r[5].result.content[0].text,/[\u4e00-\u9fff]/);
 a.equal(r[6].error.code,-32602);a.ok(r[7].error);
 a.deepEqual(payload(r[8]).definition,tool);
 a.match(r[9].result.tools[0].description,/[\u4e00-\u9fff]/);
 a.ok(r[10].error&&r[11].error);a.deepEqual(r[12].result,{});
});
test('file session is read-only and does not expose a loader',async()=>{
 const r=await rpc(['--source',file],[...init,req(2,'tools/list'),call(3,'index_catalog',{catalog}),
 call(4,'search_tools',{source:'sea'}),call(5,'get_definition',{source:'bay',name:'read'})]);
 a.equal(r[1].result.tools.length,2);a.ok(r[2].error);
 a.equal(payload(r[3]).total,1);a.equal(r[4].result.isError,true);
 a.equal(fs.readFileSync(file,'utf8'),JSON.stringify(catalog));
});
test('CLI explicitly searches a file or reads JSON from stdin, bilingual help',()=>{
 a.match(cli('--help').stdout,/search/);a.match(cli('--lang','zh-CN','--help').stdout,/检索/);
 a.match(cli('--lang','invalid','--help').stdout,/search/);
 a.deepEqual(JSON.parse(cli('--source',file,'get','sea','read').stdout).definition,tool);
 a.equal(JSON.parse(cli('--source',file,'search','tide','sea').stdout).total,1);
 const out=spawnSync(process.execPath,[main,'search','搜索'],{input:JSON.stringify(catalog),encoding:'utf8',timeout:5000});
 a.equal(JSON.parse(out.stdout).total,1);
});
test('CLI rejects unsupported file types, invalid UTF-8, symlinks if available and oversize without echo',()=>{
 const large=path.join(dir,'private.json'),other=path.join(dir,'data.txt'),link=path.join(dir,'link.json'),bad=path.join(dir,'encoding.json');
 fs.writeFileSync(large,' '.repeat(4194305));fs.writeFileSync(other,JSON.stringify(catalog));fs.writeFileSync(bad,Buffer.from([255]));
 const paths=[large,other,bad,dir,'https://example.invalid/data.json'];
 try{fs.symlinkSync(file,link);paths.push(link);}catch(e){if(e.code!=='EPERM')throw e;}
 for(const f of paths){
   const r=cli('--source',f,'search');
   a.ok(r.status>0);a.match(r.stderr,/Choose a readable|Split the input|Check UTF-8/);a.equal(r.stdout,'');a.ok(!r.stderr.includes(f));
 }
});
