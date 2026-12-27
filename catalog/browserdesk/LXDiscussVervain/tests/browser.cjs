const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const html=path.resolve(process.argv[2]||'LXDiscussVervain.html');
const channel=process.argv[3]||'chrome';
const url=pathToFileURL(html).href;
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'vervain-file-'));
const shots=process.env.LX_SHOTS;
async function main(){
  assert.ok(fs.existsSync(html),'Standalone workspace must exist');
  const browser=await chromium.launch({channel,headless:true,downloadsPath:folder});
  try {
    console.log('Windows',os.release(),channel,browser.version());
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900},acceptDownloads:true});
    const errors=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url())) errors.push('network');});
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    ctx.setDefaultTimeout(5000);
    const p=await ctx.newPage();
    const click=s=>p.locator(s).first().click();
    const lang=()=>p.locator('html').getAttribute('lang');
    const read=s=>p.locator(s).innerText();
    const count=s=>p.locator(s).count();
    const capture=async name=>{if(shots) await p.screenshot({path:path.join(shots,name+'.png')});};
    async function layout(){
      const sizes=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.body.clientWidth,document.body.scrollWidth,document.documentElement.style.zoom,[...document.querySelectorAll('body *')].filter(e=>e.clientWidth>0 && e.scrollWidth>e.clientWidth+3).map(e=>[e.className,e.tagName,e.clientWidth,e.scrollWidth]).slice(0,8)]);
      assert.ok(sizes[1]<=sizes[0]+1 && sizes[3]<=sizes[2]+1,JSON.stringify(sizes));
      const bad=await p.locator('button:visible').evaluateAll(els=>els.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id));
      assert.deepEqual(bad,[]);
    }
    async function audit(){
      if(!process.env.AXE_PATH) return;
      await p.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished)));
      if(!await p.evaluate(()=>!!window.axe)) await p.addScriptTag({path:process.env.AXE_PATH});
      const violations=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      console.log('axe',JSON.stringify(violations));
      assert.deepEqual(violations,[]);
    }
    await p.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok((await p.title()).includes('LXDiscussVervain'));
    assert.equal(await count('.change.new'),3);
    assert.equal(await count('.change.edited'),2);
    await layout();await capture('en');await audit();
    await p.locator('#next').focus();
    await p.keyboard.press('Enter');
    assert.equal(await p.locator('.change:focus').count(),1);
    await click('.mark');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await count('.mark[aria-pressed=true]'),1);
    await p.mouse.move(1,1);await capture('zh');await audit();
    await click('#unknown');
    assert.equal(await count('.absent'),1);
    assert.equal(await count('.uncertain'),1);
    await click('#en');assert.equal(await count('.uncertain'),1);
    await click('#zh');await p.reload();
    assert.equal(await lang(),'zh-CN');
    await p.evaluate(()=>localStorage.setItem('LXDiscussVervain.lang','invalid'));await p.reload();
    assert.equal(await lang(),'en');
    await click('#install');await audit();await p.keyboard.press('Escape');
    await click('#edit');await audit();
    await p.fill('#before','7 | sample\n9 | gone');
    await p.fill('#after','{');
    await click('#compare');await p.waitForFunction(()=>document.querySelector('#problem').textContent.includes('JSON'));assert.ok(await read('#problem'));
    await click('#editor [lang="zh-CN"]');
    assert.equal(await p.inputValue('#before'),'7 | sample\n9 | gone');
    await p.setInputFiles('#rightFile',{name:'new.json',mimeType:'application/json',buffer:Buffer.from('[{"id":"7","text":"reading"},{"id":10,"text":"<img src=x> 实测"}]')});
    await click('#approve');
    await p.waitForFunction(()=>document.querySelector('#after').value.startsWith('['));
    await click('#compare');await p.locator('#editor').waitFor({state:'hidden'});
    assert.equal(await count('.change.new'),1);
    assert.equal(await count('.change.edited'),1);
    assert.equal(await count('#timeline img'),0);
    await click('#en');
    assert.ok((await read('#timeline')).includes('<img src=x> 实测'));
    await click('.mark');
    const downloading=p.waitForEvent('download');await click('#export');
    const download=await downloading;
    const data=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
    assert.deepEqual(data.changes.map(x=>x.kind),['edited','new','absent']);
    assert.equal(data.changes[0].seen,true);
    assert.equal(data.changes[1].current.text,'<img src=x> 实测');
    await click('#edit');await p.fill('#after','[]');await click('#compare');await click('#approve');
    assert.equal(await count('.change'),0);
    await click('#unknown');assert.equal(await count('.absent'),2);
    await click('#sample');await click('#decline');assert.equal(await count('.absent'),2);
    await click('#sample');await click('#approve');
    assert.equal(await count('.change.new'),3);
    for(const width of [960,1280,1440]){
      await p.setViewportSize({width,height:900});
      for(const zoom of [1,1.25,2]){
        // Scale desktop CSS pixels and retain the same physical window width.
        await p.evaluate(z=>{document.documentElement.style.zoom=z;},zoom);
        for(const locale of ['#zh','#en']){
          await click(locale);await layout();
          await click('#edit');await layout();await p.keyboard.press('Escape');
        }
      }
    }
    console.log('PASS layout 960/1280/1440 x 100/125/200% CSS zoom, both languages');
    const clean=await browser.newContext({offline:true,locale:'zh-CN'});
    await clean.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied');}}));
    const blocked=await clean.newPage();await blocked.goto(url);
    assert.equal(await blocked.locator('html').getAttribute('lang'),'en');
    await blocked.click('#zh');
    assert.equal(await blocked.locator('html').getAttribute('lang'),'zh-CN');
    await blocked.click('#edit');await blocked.fill('#before','x|one');await blocked.fill('#after','x|two');
    await blocked.click('#compare');await blocked.locator('#editor').waitFor({state:'hidden'});assert.equal(await blocked.locator('.edited').count(),1);
    await clean.close();await ctx.close();
    assert.deepEqual(errors,[]);
    console.log('PASS file, first use, switch, remember, invalid and blocked storage, input, file, validation, JSON download, protection, keyboard, no network');
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
