const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const file=require('node:url').pathToFileURL(process.argv[2]).href;
(async()=>{
for(const channel of ['msedge','chrome'])for(const factor of [1.25,2]){
 const base=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'lxg-zoom-'));
 fs.mkdirSync(path.join(base,'Default'));
 fs.writeFileSync(path.join(base,'Default','Preferences'),JSON.stringify({partition:{default_zoom_level:{x:Math.log(factor)/Math.log(1.2)}}}));
 const ctx=await chromium.launchPersistentContext(base,{channel,offline:true,viewport:null,args:['--window-size=1440,900','--force-device-scale-factor=1','--disable-background-networking']});
 try{
  const p=ctx.pages()[0];
  await p.goto(file);
  const r=await p.evaluate(()=>[innerWidth,devicePixelRatio,document.documentElement.scrollWidth]);
  console.log(channel,factor,r);
  a.ok(r[2]<=r[0]+1);a.equal(r[1],factor);
  await p.locator('#zh').click();await p.locator('#import').click();await p.locator('#insert').click();await p.locator('#apply').click();await p.locator('#loader').waitFor({state:'hidden'});
  a.equal(await p.locator('.entry').count(),1);
  await p.locator('summary').first().click();a.match(await p.locator('pre.definition').innerText(),/inputSchema/);
 }finally{await ctx.close();}
}
})().catch(e=>{console.error(e);process.exitCode=1});
