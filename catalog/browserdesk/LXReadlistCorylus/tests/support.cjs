'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const channel=process.argv[3]||'chrome';
const file=(items,name='阅读 清单.json')=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(items))});
const entry=(x,title=x,hasBeenRead=false)=>({url:'https://example.org/'+x,title,hasBeenRead});
const a=entry('a','Old'),b=entry('b','Still here',true),c=entry('c','<img src=x onerror=alert(1)>');
const incoming=[entry('a','New 中文',true),c,entry('z','Excluded')];
const shot=async(page,name)=>{
  if(process.env.LX_SCREENSHOTS) await page.screenshot({animations:'disabled',path:path.join(process.env.LX_SCREENSHOTS,name+'.png')});
};
async function start(ext,run) {
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'corylus-'));
  let context;
  try {
    context=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,timeout:90000,
      acceptDownloads:true,locale:'zh-CN',colorScheme:'light',viewport:{width:1440,height:900},
      ignoreDefaultArgs:ext?['--disable-extensions']:[],
      args:['--disable-background-networking',...(ext?['--enable-extensions','--enable-unsafe-extension-debugging']:[])]});
    context.setDefaultTimeout(45000);
    const errors=[];
    context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    context.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('external request')});
    console.log(os.platform(),os.release(),channel,context.browser().version());
    await run(context);
    assert.deepEqual(errors,[]);
    console.log('PASS',channel,ext?'extension':'file');
  } catch(error) { console.error(error.message); throw error; } finally {
    await context?.close();
    try {
      await fs.promises.rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:300});
    } catch(error) {
      if(!['EPERM','EBUSY','ENOTEMPTY'].includes(error.code))throw error;
      console.warn('Browser still holds its temporary test profile:',path.basename(profile));
    }
  }
}
async function download(page,id) {
  const [dl]=await Promise.all([page.waitForEvent('download'),page.click(id)]);
  return JSON.parse(fs.readFileSync(await dl.path(),'utf8')).entries;
}
async function load(page,id,data) {
  await page.setInputFiles(id,file(data));
  await page.waitForFunction(()=>document.body.dataset.busy==='false');
}
async function compare(page) {
  await load(page,'#baseFile',[a,b]);
  assert.equal(await page.locator('tbody tr[data-kind]').count(),2);
  await load(page,'#incomingFile',incoming);
  assert.equal(await page.locator('tr[data-kind=conflict]').count(),1);
  assert.equal(await page.locator('tbody img').count(),0);
  await page.check('tr[data-kind=conflict] input');
  await page.check('tr[data-kind=add] input >> nth=0');
  await page.fill('#search','中文');
  await page.click('#zh');
  assert.equal(await page.getAttribute('html','lang'),'zh-CN');
  assert.equal(await page.inputValue('#search'),'中文');
  assert.equal(await page.locator('tr[data-kind]').count(),1);
  assert.ok(await page.isChecked('tr[data-kind=conflict] input'));
  await page.fill('#search','');
  await page.click('#en');
  assert.deepEqual(await download(page,'#export'),[incoming[0],b,c]);
}
module.exports={start,file,entry,a,b,c,incoming,download,load,compare,shot};
