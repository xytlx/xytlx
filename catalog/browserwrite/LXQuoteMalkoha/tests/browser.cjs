'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const url = pathToFileURL(path.resolve(process.argv[2] || 'LXQuoteMalkoha.html')).href;
const channel = process.argv[3] || 'chrome';
async function run() {
  const browser = await chromium.launch({channel,headless:true});
  const errors=[], requests=[];
  const axe=process.env.AXE_PATH || process.env.AXE_JS;
  async function audit(page) {
    if(!axe) return;
    await page.evaluate(fs.readFileSync(axe,'utf8'));
    const violations=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
    assert.deepEqual(violations,[]);
  }
  try {
    console.log(channel,browser.version(),axe?'axe enabled':'axe not provided');
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    ctx.setDefaultTimeout(20000);
    ctx.on('weberror',e=>errors.push(String(e.error())));
    ctx.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url());});
    const page=await ctx.newPage();
    async function open(){
      await page.goto(url);await page.waitForSelector('html[data-ready]');
    }
    const lang=()=>page.locator('html').getAttribute('lang');
    const count=()=>page.locator('.reply').count();
    const first=()=>page.locator('.reply').first();
    const shot=async name=>{
      if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});
    };
    await open();
    assert.equal(await lang(),'en'); assert.equal(await count(),3);
    await shot('en'); await audit(page);
    const tree=await page.locator('main').ariaSnapshot();
    assert.match(tree,/heading "Reply draft"/);
    assert.match(tree,/button "Add quote"/);
    await page.click('#guide');await page.waitForSelector('#help[open]');await page.keyboard.press('Escape');
    await page.click('#add');await page.click('#lab summary');
    await page.locator('#examples p').first().selectText();await page.click('#pick');
    assert.ok((await page.inputValue('#quote')).includes('courtyard'));
    await page.keyboard.press('Escape');
    await page.click('#next');
    assert.equal(await page.evaluate(()=>document.activeElement.className),'reply');
    await page.keyboard.type('We can bring two folding tables.');
    await page.focus('#zh');await page.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');
    assert.ok((await page.locator('#preview').textContent()).includes('two folding'));
    await page.click('#sample'); await page.click('#accept'); await page.locator('h1').click();
    await shot('zh');await audit(page);
    await open();assert.equal(await lang(),'zh-CN');await page.click('#en');
    await page.click('#add');await page.fill('#quote','Private draft sample');await page.click('#apply');
    await page.click('#cancelConfirm');await page.keyboard.press('Escape');
    assert.equal(await count(),3);
    await page.click('#clear');await page.click('#cancelConfirm');assert.equal(await count(),3);
    await page.click('#clear');await page.click('#accept');assert.equal(await count(),0);
    await page.click('#add');await page.fill('#quote','A real pasted question?\nSecond line.');
    await page.fill('#url','javascript:alert(1)');await page.click('#apply');
    assert.ok(await page.isVisible('#problem'));
    await page.fill('#url','https://journal.example/public#q4');await page.click('#apply');
    await first().fill('First reply 🌿');await page.click('#zh');await page.click('#en');
    assert.equal(await first().inputValue(),'First reply 🌿');
    await page.click('.edit');
    await page.locator('#quote').evaluate(e=>e.setSelectionRange(0,6));await page.click('#trim');
    assert.equal(await page.inputValue('#quote'),'A real');
    await page.click('#restore');assert.ok((await page.inputValue('#quote')).includes('Second line.'));
    await page.fill('#quote','A real pasted question?');await page.click('#apply');
    await page.click('.flag');await page.click('#next'); assert.ok(await first().evaluate(e=>e===document.activeElement));
    await page.click('#add');await page.fill('#quote','Another?');await page.click('#apply');
    await page.locator('.up').nth(1).click();assert.equal(await first().inputValue(),'');
    await page.locator('.remove').nth(1).click();assert.equal(await count(),1);
    await page.click('#undo');assert.equal(await count(),2);
    await page.click('#json');
    const raw=await page.textContent('#preview');
    const data=JSON.parse(raw);
    assert.equal(data.items[1].original,'A real pasted question?\nSecond line.');
    assert.equal(data.items[1].reply,'First reply 🌿');
    const download=page.waitForEvent('download'); await page.click('#download');
    assert.equal(fs.readFileSync(await (await download).path(),'utf8'),raw);
    await page.click('#clear');await page.click('#accept');
    const file=(name,text)=>page.setInputFiles('#file',{name,mimeType:'application/json',buffer:Buffer.from(text)});
    await file('draft.json',raw);assert.equal(await count(),2);
    await file('bad.json','{');await page.waitForSelector('#notice[data-key="badFile"]');
    assert.equal(await count(),2);
    await page.click('#md');assert.ok((await page.textContent('#preview')).includes('> Another?'));
    await page.click('#txt'); assert.ok(!(await page.textContent('#preview')).includes('> Another?'));
    await page.click('#copy');
    await page.waitForFunction(()=>['copied','manualCopy'].includes(document.querySelector('#notice').dataset.key));
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
    await page.click('#read');await page.click('#copy');
    await page.waitForSelector('#notice[data-key="manualCopy"]');
    assert.equal(await page.evaluate(()=>getSelection().toString()),await page.textContent('#preview'));
    await first().fill('long'.repeat(600));
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:900});
      for(const zoom of [1,1.25,2]){
        await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        for(const code of ['zh','en']){
          await page.click('#'+code);
          const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
          assert.ok(overflow<=1,'overflow '+JSON.stringify({width,zoom,code,overflow}));
        }
      }
    }
    await page.evaluate(()=>document.documentElement.style.zoom=1);
    for(const width of [768,720,640,480]) {
      await page.setViewportSize({width,height:610});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.click('#add');await page.keyboard.press('Escape');
    }
    await page.evaluate(()=>localStorage.setItem('malkoha.lang','fr'));
    await open(); assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable');}}));
    await open();assert.equal(await lang(),'en');await page.click('#zh');assert.equal(await lang(),'zh-CN');
    await first().fill('still editable');await page.click('#en');assert.equal(await first().inputValue(),'still editable');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log('PASS languages / keyboard / edit / reorder / undo / import / export / storage / offline / 18 desktop layout checks');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
