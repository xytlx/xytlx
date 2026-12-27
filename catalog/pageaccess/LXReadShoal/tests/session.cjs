const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [file,channel='msedge'] = process.argv.slice(2);
const shots=process.env.SHOAL_SHOTS;
const failures=[];
async function start(run, extension=false) {
  assert.ok(file && path.isAbsolute(file) && fs.existsSync(file),'Supply an existing absolute artifact path');
  const base=process.env.SHOAL_PROFILES || require('node:os').tmpdir();
  const profile=fs.mkdtempSync(path.join(base,'shoal-'));
  const ctx=await chromium.launchPersistentContext(profile,{
    channel,headless:true,locale:'zh-CN',viewport:{width:1440,height:900},
    offline:true,ignoreDefaultArgs:extension?['--disable-extensions']:[],
    args:['--disable-background-networking','--no-first-run',...(extension?['--enable-unsafe-extension-debugging']:[])]
  });
  try {
    console.log(channel,ctx.browser().version());
    ctx.on('page',p=>p.on('pageerror',e=>failures.push(e.message)));
    await ctx.route(/^https?:/,r=>{ failures.push('Unexpected HTTP request'); return r.abort(); });
    await run(ctx);
    assert.deepEqual(failures,[]);
  } finally { await ctx.close(); }
}
async function shot(p,name) {
  if(shots) await p.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
}
async function layout(p) {
  const issues=await p.evaluate(()=>{
    const visible = [...document.querySelectorAll('button,select,textarea,input')].filter(e=>e.offsetWidth);
    return [document.documentElement.scrollWidth>innerWidth?'page width':'',
      ...visible.filter(e=>e.getBoundingClientRect().right>innerWidth+1 || e.getBoundingClientRect().left<0).map(e=>e.id)].filter(Boolean);
  });
  assert.deepEqual(issues,[]);
}
async function axe(p) {
  if(!process.env.SHOAL_AXE) return;
  await p.addScriptTag({path:process.env.SHOAL_AXE});
  const issues=await p.evaluate(async()=>(await axe.run()).violations.map(i=>[i.id,i.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
  assert.deepEqual(issues,[]);
}
async function state(p,s,timeout=22000) {
  await p.waitForFunction(s=>document.body.dataset.state===s,s,{timeout});
}
async function ready(p) {
  await p.waitForFunction(()=>document.body.dataset.ready==='true');
}
module.exports={start,file,assert,shot,layout,axe,state,ready};
