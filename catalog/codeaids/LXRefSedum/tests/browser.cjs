'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const [file,channel='chrome']=process.argv.slice(2);
const screenshots=process.env.PREVIEW_DIR;
const axe=process.env.AXE_PATH;
const source='network: &net\n  port: 443\n  tls: true\n  region: "north"\nworker: &pool\n  <<: *net\n  port: 9443\n  retries: 4\nnodes:\n  - <<: *pool\n    name: ingress\n  - <<: *pool\n    name: billing\n    retries: 8';
const byId=(p,id)=>p.locator('#'+id);
async function run(){
  assert.ok(fs.existsSync(file),'Open the actual standalone file');
  const url=pathToFileURL(path.resolve(file)).href;
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
  const errors=[],requests=[];
  try{
    console.log(process.platform,channel,browser.version());
    const context=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    context.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url());});
    context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
    const p=await context.newPage();
    p.setDefaultTimeout(6000);
    p.on('dialog',d=>d.dismiss());
    const el=id=>byId(p,id), click=id=>el(id).click();
    const language=()=>p.locator('html').getAttribute('lang');
    const output=()=>el('output').innerText();
    const selected=()=>p.locator('#output [aria-pressed=true]').getAttribute('data-path');
    async function shot(name){
      if(screenshots) await p.screenshot({path:path.join(screenshots,name+'.png'),animations:'disabled',fullPage:true});
    }
    async function audit(label){
      if(!axe) return;
      const isolated=await p.context().newCDPSession(p);
      await isolated.send('Runtime.evaluate',{expression:fs.readFileSync(axe,'utf8')});
      await isolated.detach();
      const violations=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      console.log('axe',label,JSON.stringify(violations));
      assert.deepEqual(violations,[]);
    }
    await p.goto(url);await el('output').locator('button').first().waitFor();
    assert.equal(await language(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.match(await output(),/timeout/);
    assert.equal(await selected(),'/service/timeout');
    assert.ok((await p.locator('body').ariaSnapshot()).includes('Expand YAML'));
    await shot('en');await audit('sample');
    assert.equal(await el('wire').evaluate(e=>getComputedStyle(e).visibility),'visible');
    await p.locator('#trace .route button').last().click();
    assert.equal(await p.locator('#nums .sel').innerText(),'12');
    await p.locator('#trace .route button').first().click();
    assert.equal(await p.locator('#nums .sel').innerText(),'8');
    await el('copy').click();
    await p.waitForFunction(()=>/copied|Clipboard/.test(document.getElementById('status').textContent));
    await p.locator('#output [aria-pressed=true]').focus();
    await p.keyboard.press('ArrowDown');
    assert.equal(await selected(),'/service/cache');
    await p.keyboard.press('ArrowUp');
    assert.equal(await selected(),'/service/timeout');
    await click('clear');
    assert.equal(await el('input').inputValue(),'');
    assert.equal(await el('save').isEnabled(),false);
    await click('sample');
    await el('output').locator('button').first().waitFor();
    await el('input').fill('broken: *missing');
    await el('input').press('Control+Enter');
    await el('error').waitFor();
    assert.match(await el('error').innerText(),/Line 1/);
    assert.ok(await el('save').isDisabled());
    await click('zh');assert.match(await el('error').innerText(),/锚点/);
    await click('clear');
    assert.equal(await el('input').inputValue(),'broken: *missing');
    await click('en');
    await el('input').fill(source);
    await click('expand');
    const target=p.locator('[data-path="/nodes/1/port"]');
    await target.click();
    assert.match(await el('inspect').innerText(),/9443/);
    await p.locator('#trace summary').click();
    assert.match(await el('inspect').innerText(),/443/);
    await shot('action');
    await click('zh');
    assert.equal(await language(),'zh-CN');
    assert.equal(await selected(),'/nodes/1/port');
    assert.equal(await el('input').inputValue(),source);
    assert.equal(await p.locator('#trace details').getAttribute('open'),'');
    await click('inherited');
    assert.equal(await p.locator('#output button:visible').count(),9);
    await p.locator('[data-path="/nodes/1/region"]').focus();
    await p.keyboard.press('Enter');
    assert.match(await el('inspect').innerText(),/north/);
    await shot('zh');await audit('translated');
    for(const id of ['save','report']){
      const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);
      const s=fs.readFileSync(await d.path(),'utf8');
      if(id==='report'){
        const data=JSON.parse(s);
        assert.equal(data.rows.find(r=>r.path==='/nodes/1/region').sourceLine,4);
      } else {assert.match(s,/port: 9443/);assert.doesNotMatch(s,/<<:|\*pool/);}
    }
    await click('overrides');
    assert.equal(await p.locator('#output button:visible').count(),4);
    await click('all');
    await click('help');await p.keyboard.press('Escape');
    await click('en');assert.equal(await el('input').inputValue(),source);
    await click('zh');
    await p.reload();assert.equal(await language(),'zh-CN');
    await p.evaluate(()=>localStorage.setItem(localStorage.key(0),'fr'));
    await p.reload();assert.equal(await language(),'en');
    const local=async (content)=>el('file').setInputFiles({name:'fixture.yml',mimeType:'text/plain',buffer:Buffer.from(content)});
    await local('unsafe: &x "<img onerror=alert(1)>"\nview: *x');
    await p.locator('[data-path="/view"]').waitFor();
    assert.equal(await p.locator('img').count(),0);
    assert.match(await output(),/<img/);
    await local(Buffer.from([255,253,252]));
    await el('error').waitFor();
    assert.equal(await el('input').inputValue().then(s=>s.startsWith('unsafe:')),true);
    await local('a'.repeat(65537));
    assert.match(await el('error').innerText(),/64 KiB/);
    await el('input').fill('k: &v 8\nnext: *v');
    await p.evaluate(()=>{
      window.busySeen=false;
      const el=document.getElementById('output');
      new MutationObserver(()=>{if(el.getAttribute('aria-busy')==='true') window.busySeen=true;}).observe(el,{attributes:true});
    });
    await click('expand');await p.locator('[data-path="/next"]').waitFor();
    assert.ok(await p.evaluate(()=>window.busySeen));
    await el('input').fill('rules: &a\n  x: 1\n  long: '+ 'd'.repeat(1800)+'\ncopy: *a');
    await click('expand');await p.locator('[data-path="/copy/long"]').click();
    await click('zh');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await click('en');
    const dims=[[960,800,1],[1280,820,1],[1440,900,1],[1280,800,1.25],[1440,900,2]];
    for(const [width,height,zoom] of dims){
      await p.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(height/zoom)});
      for(const id of ['zh','en']){
        await click(id);
        const bad=await p.evaluate(()=>[...document.querySelectorAll('header button,main button:not(.row)')].filter(b=>b.offsetWidth && b.scrollWidth>b.clientWidth+2).map(b=>b.id));
        assert.deepEqual(bad,[]);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        assert.ok(await el('expand').isVisible());
      }
    }
    await p.setViewportSize({width:1440,height:900});
    for (const zoom of [1.25,2]){
      await p.evaluate(z=>document.body.style.zoom=z,zoom);
      await click('zh');await click('en');
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    }
    await p.evaluate(()=>document.body.style.zoom=1);
    const denied=await context.newPage();
    await denied.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled')}}));
    await denied.goto(url);
    assert.equal(await denied.locator('html').getAttribute('lang'),'en');
    await byId(denied,'zh').click();
    assert.equal(await denied.locator('html').getAttribute('lang'),'zh-CN');
    assert.match(await byId(denied,'output').innerText(),/timeout/);
    await denied.reload();
    assert.equal(await denied.locator('html').getAttribute('lang'),'en');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log('PASS file, keyboard, en/zh-CN, recovery, file input, exports, storage, widths, zoom, no HTTP(S)');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
