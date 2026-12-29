'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {check}=require('../adapter/core.cjs');
const [file,channel]=process.argv.slice(2);
const key='lxtt.language';
const capture=process.env.LXTT_SHOTS;
const axePath=process.env.AXE_JS;
async function run(){
  assert.match(fs.readFileSync(file,'utf8'),/MIT License\s+Copyright \(c\) 2026 xytlx/);
  const browser=await chromium.launch({channel,headless:true});
  try {
    const context=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
    const page=await context.newPage();
    page.setDefaultTimeout(6000);
    const errors=[],network=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url())) network.push(r.url());});
    const url=pathToFileURL(path.resolve(file)).href;
    const get=id=>page.locator('#'+id);
    const click=id=>get(id).click();
    const fill=(id,v)=>get(id).fill(v);
    const lang=()=>page.locator('html').getAttribute('lang');
    async function shot(id){
      if(capture) await page.screenshot({path:path.join(capture,id+'.png')});
    }
    async function audit(mode){
      if(!axePath) return;
      await page.evaluate(fs.readFileSync(axePath,'utf8'));
      const result=await page.evaluate(async()=> (await window.axe.run(document,{
        runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
      })).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(result,[],mode+' '+JSON.stringify(result));
    }
    async function complete(){
      await page.waitForFunction(()=>document.body.dataset.state==='ready');
    }
    async function download(button){
      const wait=page.waitForEvent('download');
      await click(button);
      const d=await wait;
      const data=JSON.parse(fs.readFileSync(await d.path(),'utf8'));
      await d.delete();
      return data;
    }
    await page.goto(url);
    await complete();
    console.log(channel,browser.version(),process.platform);
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    assert.ok(await page.locator('#rows tr').count()>=8);
    await shot('en');
    const exported=await download('minimum');
    await click('importA');
    await get('file').setInputFiles({name:'requirements.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
    await page.waitForFunction(()=>document.getElementById('aOrigin').textContent==='requirements.json');
    await click('run');await complete();
    assert.equal((await download('report')).summary.a.supported,7);
    page.once('dialog',dialog=>dialog.accept());
    await click('example');await complete();
    await page.mouse.move(2,2);
    await audit('light');
    await click('differences');
    await get('rows').locator('button').first().click();
    const selected=()=>get('source').evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd));
    assert.ok((await selected()).length>0);
    await shot('action');
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await get('differences').getAttribute('aria-pressed'),'true');
    await click('all');
    await shot('zh');
    await page.reload();
    await complete();
    assert.equal(await lang(),'zh-CN');
    await click('theme');
    await audit('dark');
    await click('theme');
    await click('help');
    assert.ok(await get('guide').isVisible());
    await page.keyboard.press('Escape');
    const template='<img src=x onerror="throw 1">\n{{ data | safe | trim }}\n{% if x is sequence %}{{ 外部() }}{% endif %}';
    const runtime={filters:['trim'],tests:[]};
    const compare={filters:['safe'],tests:['sequence'],macros:[]};
    await fill('source',template);
    await fill('runtime',JSON.stringify(runtime));
    await fill('compare',JSON.stringify(compare));
    assert.ok(await get('minimum').isDisabled());
    await click('en');
    assert.equal(await get('source').inputValue(),template);
    assert.equal(await get('runtime').inputValue(),JSON.stringify(runtime));
    await click('run');await complete();
    assert.equal(await page.locator('#rows tr').count(),4);
    await page.locator('#rows tr').first().locator('button').click();
    assert.equal(await selected(),'safe');
    assert.equal(await page.locator('img[src="x"]').count(),0);
    await click('unknown');
    assert.equal(await page.locator('#rows tr').count(),1);
    await click('all');
    const expected=check({template,runtime,compare});
    assert.deepEqual(await download('minimum'),expected.requirements);
    assert.deepEqual(await download('report'),expected);
    await get('source').focus();
    await page.keyboard.press('Alt+/');
    await fill('query','runtime A');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'runtime');
    await page.keyboard.press('Alt+/');await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'runtime');
    await fill('runtime','{bad');await click('run');
    await page.waitForFunction(()=>document.body.dataset.state==='error');
    assert.ok((await get('message').textContent()).includes('JSON'));
    await fill('runtime','{}');
    await click('dual');
    await get('source').press('Control+Enter');await complete();
    assert.equal((await download('report')).summary.b,undefined);
    await fill('source','');await click('run');
    await page.waitForFunction(()=>document.body.dataset.state==='error');
    await fill('source','{{ bad');await click('run');await complete();
    assert.ok(await get('warnings').isVisible());
    await fill('source','plain');await click('run');await complete();
    assert.equal(await page.locator('#rows tr').count(),0);
    page.once('dialog',dialog=>dialog.dismiss());
    await click('example');
    assert.equal(await get('source').inputValue(),'plain');
    page.on('dialog',dialog=>dialog.accept());
    await get('file').setInputFiles({name:'校 对.jinja',mimeType:'text/plain',buffer:Buffer.from(template)});
    await page.waitForFunction(()=>document.getElementById('source').value.includes('外部'));
    await click('run');await complete();
    assert.equal(await page.locator('#rows tr').count(),4);
    await click('example');await complete();
    const pasteResult=await get('source').evaluate(e=>{
      const data=new DataTransfer();
      const body='a\n'.repeat(5000);
      data.setData('text/plain',body);
      e.setSelectionRange(1,3);
      const event=new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true});
      const expected=e.value.slice(0,1)+body+e.value.slice(3);
      e.dispatchEvent(event);
      return event.defaultPrevented && e.value===expected;
    });
    assert.ok(pasteResult,'large text pastes should bypass slow line-by-line insertion');
    await page.setViewportSize({width:1024,height:720});
    const long='{{ x|'+'A'.repeat(128)+' }}\n'+'hello\n'.repeat(5000)+'{{ y|trim }}';
    await get('file').setInputFiles({name:'lines.jinja',mimeType:'text/plain',buffer:Buffer.from(long)});
    await page.waitForFunction(()=>document.querySelector('#source').value.includes('AAAA'));
    await click('run');await complete();
    await page.locator('#rows button').last().click();
    assert.equal(await selected(),'trim');
    assert.ok((await get('position').textContent()).includes('5002'));
    await click('importA');
    await get('file').setInputFiles({name:'profile.json',mimeType:'application/json',buffer:Buffer.from('{"filters":["trim"]}')});
    await page.waitForFunction(()=>document.querySelector('#runtime').value==='{"filters":["trim"]}');
    await click('run');await complete();
    assert.equal((await download('report')).summary.a.supported,1);
    for(const id of ['zh','en']){
      await click(id);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    }
    await page.setViewportSize({width:1366,height:768});
    await page.evaluate(()=>{document.body.style.zoom='150%'});
    assert.ok(await page.locator('#rows tr:last-child button').evaluate(el=>
      el.getBoundingClientRect().right<el.closest('td').nextElementSibling.getBoundingClientRect().left),
      'long line button overlaps the name at high zoom');
    assert.ok(await get('run').isVisible());
    await page.evaluate(k=>localStorage.setItem(k,'invalid'),key);
    await page.reload();await complete();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled');}}));
    await page.reload();await complete();
    await click('zh');assert.equal(await lang(),'zh-CN');
    await click('run');await complete();
    await click('en');assert.equal(await lang(),'en');
    assert.deepEqual(network,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS offline, languages, focus, errors, imports and JSON exports'+(axePath?', axe light/dark':''));
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
