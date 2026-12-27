'use strict';
// Run on the shipped file. Optional ORCHID_SHOTS (existing directory), AXE_PATH (axe-core JS).
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const [html,channel='msedge']=process.argv.slice(2);
const shots=process.env.ORCHID_SHOTS;
const axe=process.env.AXE_PATH;
const fixture={runs:[{model:{name:'Tern Δ',version:'r4.1',author:'Northwood Lab',id:'tern/4',
  key:'Tern24',url:'https://example.org/tern',date:'2024-11-03',accessed:'2025-04-01'},
  software:{name:'Brook Engine',version:'1.9',key:'Brook25',author:'Kay Lab',id:'brook-build-905',
  url:'https://example.org/brook',date:'2025-01-20',accessed:'2025-04-01'},params:'seed = 782, top_p = 0.85'}]};
(async()=>{
  assert.ok(html && fs.existsSync(html),'Build the offline page first');
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
  const facts={channel,version:browser.version(),platform:process.platform,checks:[],axe:[],layouts:[]};
  const requests=[],errors=[];
  try{
    const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900},
      acceptDownloads:true,bypassCSP:!!axe});
    context.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url());});
    const page=await context.newPage();
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    const click=id=>page.locator('#'+id).click();
    const lang=()=>page.evaluate(()=>document.documentElement.lang);
    const val=id=>page.locator('#'+id).inputValue();
    const fill=(id,v)=>page.locator('#'+id).fill(v);
    const url=pathToFileURL(path.resolve(html)).href;
    const take=async name=>{
      if(!shots) return;
      await page.evaluate(()=>{document.activeElement.blur();scrollTo(0,0)});
      await page.mouse.move(0,0);
      await page.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
    };
    const audit=async name=>{
      if(!axe) return;
      if(!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({path:axe});
      const a=await page.evaluate(async()=>{const r=await window.axe.run();return {
        version:r.testEngine.version, passes:r.passes.length, incomplete:r.incomplete.map(x=>x.id),
        violations:r.violations.map(x=>[x.id,x.nodes.map(n=>[n.target,n.failureSummary])])};});
      facts.axe.push({name,...a});
      if(a.violations.length) console.error(JSON.stringify(a.violations).slice(0,2500));
    };
    async function save(id,ext){
      const [d]=await Promise.all([page.waitForEvent('download'),click(id)]);
      assert.ok(d.suggestedFilename().endsWith(ext));
      return fs.readFileSync(await d.path(),'utf8');
    }
    const open=async data=>{
      const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click('open')]);
      await chooser.setFiles({name:'paper.json',mimeType:'application/json',buffer:Buffer.from(data)});
    };
    const accept=async (action,yes)=>{
      const dialog=page.waitForEvent('dialog').then(d=>yes?d.accept():d.dismiss());
      await Promise.all([dialog,action()]);
    };
    await page.goto(url);
    assert.equal(await lang(),'en');
    assert.ok(await page.title().then(t=>t.includes('LXCiteOrchid')));
    assert.equal(await page.locator('#runs button').count(),3);
    assert.equal(await val('name'),'Aster 7B Instruct');
    assert.equal(await val('key'),'aster2025');
    assert.match(await val('params'),/seed = 42/);
    await take('en');
    await audit('en');
    await click('help');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog[open]').count(),0);
    await page.locator('#zh').focus();
    await page.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await click('software');
    await click('methods');await click('all');
    assert.match(await page.locator('#paper').innerText(),/Iris Vision/);
    await take('zh');
    await audit('zh');
    await click('en');
    await click('blank');
    assert.equal(await val('name'),'');
    assert.equal(await page.locator('#download').isDisabled(),true);
    await fill('name','<img src=x onerror=alert(1)>');
    assert.equal(await page.locator('#paper img').count(),0);
    await accept(()=>click('sample'),false);
    assert.equal(await val('name'),'<img src=x onerror=alert(1)>');
    await accept(()=>click('sample'),true);
    assert.equal(await page.locator('#runs button').count(),3);
    await page.locator('#runs button').nth(1).click();
    await click('bibtex');
    await click('all');
    assert.equal((await save('download','.bib')).match(/@misc/g).length,6);
    facts.checks.push('examples, language, keyboard, untrusted text, reset protection, six references');
    await open('{bad');
    await page.locator('#status[data-kind="error"]').waitFor();
    assert.equal(await page.locator('#runs button').count(),3);
    await open(JSON.stringify(fixture));
    await page.locator('#name').evaluate(e=>e.focus());
    await page.waitForFunction(()=>document.querySelector('#name').value==='Tern Δ');
    await fill('version','r6.2');
    await fill('params','seed = 777, temperature = 0.45');
    await click('software');
    await fill('key','tern24');
    await page.locator('#fix').waitFor();
    await click('fix');
    assert.equal(await val('key'),'tern24-2');
    await click('zh');
    assert.equal(await val('key'),'tern24-2');
    await click('en');
    await click('bibtex');
    const downloadButton=await page.locator('#download').boundingBox();
    assert.ok(downloadButton.y+downloadButton.height<=900,'Visible download action');
    await take('action');
    await audit('action');
    const bib=await save('download','.bib');
    assert.ok(bib.includes('r6.2') && bib.includes('@misc{tern24-2,'));
    await click('ris');
    assert.equal((await save('download','.ris')).match(/^ER  -/gm).length,2);
    await click('methods');
    assert.match(await save('download','.txt'),/Tern Δ.*r6\.2.*Brook Engine.*777/);
    await click('copy');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Copied') || !!document.querySelector('#manual[open]'));
    if(await page.locator('#manual[open]').count()) await page.keyboard.press('Escape');
    const data=await save('save','.json');
    const project=JSON.parse(data);
    assert.equal(project.runs[0].model.version,'r6.2');
    assert.equal(project.runs[0].software.key,'tern24-2');
    assert.ok(!project.sample);
    await accept(()=>click('blank'),false);
    assert.equal(await val('key'),'tern24-2');
    await click('add');
    await fill('name','second');
    await accept(()=>click('remove'),false);
    assert.equal(await val('name'),'second');
    await accept(()=>click('remove'),true);
    assert.equal(await page.locator('#runs button').count(),1);
    await accept(()=>open(data),true);
    await page.waitForFunction(()=>document.querySelector('#name').value==='Tern Δ');
    assert.deepEqual(JSON.parse(await save('save','.json')),project);
    await fill('date','2026-02-30');
    assert.equal(await page.locator('#date').getAttribute('aria-invalid'),'true');
    await fill('date','2024-04-30');
    await fill('name','a'.repeat(199));
    await click('overview');
    facts.checks.push('import, recovery, actual files, key resolution, removal, date check, JSON round trip');
    for(const width of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        await page.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(900/zoom)});
        for(const language of ['zh','en']){
          await click(language);
          const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
          assert.ok(overflow<=1,[width,zoom,language,overflow].join(' '));
          await click('software');await click('model');
          assert.equal((await val('name')).length,199);
          facts.layouts.push([width,zoom,language]);
        }
      }
    }
    await page.setViewportSize({width:1440,height:900});
    for(const zoom of [1.25,2,1]){
      await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(extra<=1,'CSS zoom '+zoom+' overflow '+extra);
      await click('zh');await click('en');
    }
    facts.checks.push('CSS zoom at 125% and 200% on 1440px desktop');
    await page.evaluate(()=>localStorage.setItem('LXCiteOrchid.lang','bad'));
    await page.reload();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
    await page.reload();
    assert.equal(await lang(),'en');
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    await page.reload();
    assert.equal(await lang(),'en');
    assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    facts.checks.push('invalid preference, blocked storage, no HTTP requests or page errors');
    console.log(JSON.stringify(facts));
    assert.ok(facts.axe.every(x=>!x.violations.length),'Accessibility failures');
    await context.close();
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
