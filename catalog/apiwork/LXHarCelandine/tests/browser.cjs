'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const [, , file, channel]=process.argv;
const out=process.env.LXHC_SHOTS;
const key='lxharcelandine.language';
const record={url:'https://catalog.example/v2/objects?tag=PRIVATE',method:'GET',
  startedDateTime:'2026-09-01T10:20:00Z',response:{status:200,body:'<script>PRIVATE</script>'},
  durationMs:100,headers:{Cookie:'PRIVATE'}};
async function run(){
  assert.ok(path.isAbsolute(file) && fs.existsSync(file),'Build standalone HTML first');
  assert.ok(['msedge','chrome'].includes(channel));
  const b=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
  const errors=[],requests=[];
  const c=await b.newContext({locale:'zh-CN',offline:true,acceptDownloads:true,viewport:{width:1440,height:900}});
  const p=await c.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if (m.type()==='error') errors.push(m.text())});
  p.on('request',r=>{if (/^https?:/.test(r.url())) requests.push(r.url())});
  p.setDefaultTimeout(30000);
  const lang=()=>p.locator('html').getAttribute('lang');
  const click=sel=>p.locator(sel).click();
  const shot=async name=>{
    if(out) { await p.mouse.move(0,0); await p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'}); }
  };
  const download=async sel=>{
    const [d]=await Promise.all([p.waitForEvent('download'),click(sel)]);
    return JSON.parse(fs.readFileSync(await d.path(),'utf8'));
  };
  const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  try {
    await p.goto(pathToFileURL(file).href);
    await p.locator('.record').first().waitFor();
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
    await fit(); await shot('en');
    const tree=await p.locator('body').ariaSnapshot();
    assert.match(tree,/heading "Request waterfall"/);
    assert.match(tree,/button "Export HAR"/);
    assert.equal(await p.locator('button:visible').evaluateAll(nodes=>nodes.filter(x=>!x.textContent.trim()&&!x.getAttribute('aria-label')).length),0);
    await click('#headersTab'); assert.match(await p.locator('#detail').innerText(),/Hidden/);
    await click('#detailsTab'); await click('#next'); await click('#prev');
    await click('#guide'); await p.keyboard.press('Escape');
    await click('#skipped'); await p.locator('.record').first().click();
    assert.ok((await p.locator('#inspector').innerText()).includes('startedDateTime'));
    await click('#all'); await p.locator('.record').nth(2).click();
    await click('#zh'); assert.equal(await lang(),'zh-CN');
    assert.equal(await p.locator('.record').nth(2).getAttribute('aria-pressed'),'true');
    await fit(); await shot('zh');
    await p.reload(); assert.equal(await lang(),'zh-CN');
    await click('#en');
    await p.locator('#edit').focus();
    await p.keyboard.press('Alt+/'); await p.fill('#command','export'); await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'export');
    await p.keyboard.press('Alt+/'); await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'export');
    await click('#edit'); await p.fill('#source','');
    await click('#apply'); await p.locator('#inputError:not(:empty)').waitFor();
    await p.fill('#source','{"bad":"<img src=x onerror=alert(1)>"}');
    await click('#apply'); await p.waitForSelector('#editor',{state:'hidden'});
    assert.equal(await p.isDisabled('#export'),true);
    assert.equal((await download('#report')).skipped,1);
    await click('#edit'); await p.fill('#source',JSON.stringify(record));
    await click('#editLang'); assert.equal(await lang(),'zh-CN');
    assert.equal(await p.inputValue('#source'),JSON.stringify(record));
    await click('#apply'); await p.waitForSelector('#editor',{state:'hidden'});
    await click('#en');
    assert.ok(!JSON.stringify(await download('#export')).includes('PRIVATE'));
    await click('#edit'); await p.check('#bodies'); await click('#apply');
    await p.waitForSelector('#editor',{state:'hidden'});
    const sensitive=await download('#export');
    assert.equal(sensitive.log.entries[0].response.content.text,record.response.body);
    await click('#edit'); await p.fill('#source',JSON.stringify({...record,method:'HEAD'}));
    assert.equal(await p.isChecked('#bodies'),false,'New input must reset body inclusion');
    await p.keyboard.press('Escape');
    const input=[record, {...record,method:'DELETE',response:{status:204},url:'https://catalog.example/v2/cart/42',
      startedDateTime:'2026-09-01T10:20:00.070Z'}, {...record,durationMs:undefined}, {...record,startedDateTime:undefined}];
    const text=input.map(x=>JSON.stringify(x)).join('\n');
    await p.setInputFiles('#file',{name:'核对 run.jsonl',mimeType:'text/plain',buffer:Buffer.from(text)});
    await p.waitForFunction(()=>document.querySelector('#filename').textContent.includes('核对'));
    const archive=await download('#export'), report=await download('#report');
    assert.equal(archive.log.entries.length,2);
    assert.equal(archive.log.entries[1].response.status,204);
    assert.ok(!JSON.stringify([archive,report]).includes('PRIVATE'));
    assert.equal(report.skipped,2);
    await p.fill('#filter','DELETE'); assert.equal(await p.locator('.record').count(),1);
    await p.fill('#filter','nothing'); assert.equal(await p.locator('.record').count(),0);
    await p.fill('#filter','');
    await click('#edit'); await click('#example'); await click('#apply');
    await p.waitForSelector('#editor',{state:'hidden'});
    await click('#ready'); await p.locator('.record').nth(3).click(); await click('#harTab');
    if(out) await p.locator('#toast').waitFor({state:'hidden'});
    await shot('action');
    await click('#theme'); await fit(); await shot('dark'); await click('#theme');
    await p.setViewportSize({width:1024,height:768}); await fit();
    await p.evaluate(()=>{document.body.style.zoom='1.25'}); await fit();
    await p.evaluate(k=>localStorage.setItem(k,'fr'),key); await p.reload(); assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await p.reload(); await click('#zh'); assert.equal(await lang(),'zh-CN');
    await click('#en'); await fit();
    assert.deepEqual(errors,[]); assert.deepEqual(requests,[]);
    console.log(JSON.stringify({os:os.platform(),release:os.release(),node:process.version,channel,version:b.version(),
      tests:'sample, locale, dialog, keyboard, JSON, JSONL, validation, opt-in, two downloads, search, theme, zoom, storage',errors,requests}));
  } finally {await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
