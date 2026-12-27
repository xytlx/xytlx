'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const channel=process.argv[3]||'msedge';
const output=process.env.LX_SHOTS;
const external=[],errors=[];
async function session(ext=false){
  assert.ok(['msedge','chrome'].includes(channel));
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bunting-'));
  const c=await chromium.launchPersistentContext(dir,{
    channel,headless:true,locale:'zh-CN',viewport:{width:1440,height:900},
    ignoreDefaultArgs:ext?['--disable-extensions','--mute-audio']:[],
    args:['--no-first-run','--disable-background-networking',...(ext?['--enable-unsafe-extension-debugging']:[])]
  });
  console.log(channel,c.browser().version());
  c.setDefaultTimeout(30000);
  c.on('weberror',e=>errors.push([e.page()?.url().split(':')[0],e.error().message,e.error().stack?.slice(0,210)]));
  await c.route(/^https?:/,route=>{external.push(route.request().resourceType());return route.abort()});
  await c.setOffline(true);
  return {c,dir};
}
function clean(){
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
}
async function shot(page,name){
  if(output) await page.screenshot({path:path.join(output,name+'.png')});
}
async function axe(page){
  const tree=await page.locator('body').ariaSnapshot();
  for(const marker of ['heading','button "English"','button "简体中文"','checkbox','status']) assert.ok(tree.includes(marker),marker);
  if(!process.env.LX_AXE)return;
  await page.evaluate(fs.readFileSync(process.env.LX_AXE,'utf8'));
  const failures=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
  assert.deepEqual(failures,[]);console.log('axe clean',await page.title());
}
async function layout(page){
  for(const [width,zoom] of [[960,1],[1280,1],[1440,1],[1280,1.25],[1280,2],[960,2]]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
    const issues=await page.evaluate(()=>{
      const w=document.documentElement.clientWidth;
      return [...document.querySelectorAll('body,header,main,button,input,.tools,.line,.bar,.volume')].filter(el=>{
        const r=el.getBoundingClientRect();return r.width&&(r.left<-2||r.right>w+2||el.scrollWidth>el.clientWidth+3);
      }).map(el=>el.tagName+'.'+el.className);
    });
    assert.deepEqual(issues,[],width+' at '+zoom+' '+issues);
  }
  await page.evaluate(()=>document.documentElement.style.zoom='');
  await page.setViewportSize({width:1440,height:900});
}
module.exports={session,clean,shot,axe,layout};
