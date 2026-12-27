'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {jpeg}=require('./fixtures.cjs');
const channel=process.argv[3]||'msedge';
const input=path.resolve(process.argv[2]||'.');
const qa=process.env.CARD_QA;
const save=async (p,n)=>{if(qa) await p.screenshot({path:path.join(qa,n+'.png')})};
async function audit(p) {
  if(!process.env.AXE_PATH)return;
  await p.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
  const result=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]));
  assert.deepEqual(result,[]);
}
async function session(extension=false){
  const dir=fs.mkdtempSync(path.join(qa||os.tmpdir(),'card-test-'));
  const ctx=await chromium.launchPersistentContext(dir,{
    headless:true,channel,locale:'zh-CN',viewport:{width:1440,height:900},
    args:['--no-first-run','--disable-sync','--disable-background-networking','--enable-unsafe-extension-debugging'],
    ignoreDefaultArgs:extension?['--disable-extensions']:[],
  });
  ctx.setDefaultTimeout(25000);
  console.log(channel,ctx.browser().version());
  return ctx;
}
async function photo(p,entries,name='coast.jpg'){
  const bytes=await p.evaluate(()=>{
    const c=document.createElement('canvas');c.width=240;c.height=150;
    c.getContext('2d').fillRect(20,10,100,100);
    return c.toDataURL('image/jpeg').split(',')[1];
  });
  return {name,mimeType:'image/jpeg',buffer:jpeg(entries,true,Buffer.from(bytes,'base64'))};
}
module.exports={input,session,channel,save,audit,photo,assert,fs};
