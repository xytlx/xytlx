'use strict';
const {chromium}=require('playwright');
const a=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const path=require('node:path');
const url=pathToFileURL(process.argv[2]||'LXWirePetal.html').href;
const channel=process.argv[3]||'msedge';
const axe=process.env.AXE_PATH;
const key='LXWirePetal.language';
const bad=[], network=[];
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  try{
    console.log(process.platform,channel,browser.version());
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    ctx.on('request',r=>{if(/^https?:/i.test(r.url()))network.push(r.url());});
    ctx.on('page',p=>p.on('pageerror',e=>bad.push(e.message)));
    const p=await ctx.newPage();
    p.setDefaultTimeout(5000);
    const $=id=>p.locator('#'+id),click=id=>$(id).click(),input=id=>$(id).inputValue();
    const lang=()=>p.locator('html').getAttribute('lang');
    const shot=async name=>{
      if(process.env.SHOTS) await p.screenshot({path:path.join(process.env.SHOTS,name+'.png'),animations:'disabled'});
    };
    async function audit(label) {
      if(!axe) return;
      if(!await p.evaluate(()=>!!window.axe)) await p.evaluate(fs.readFileSync(axe,'utf8'));
      const violations=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      a.deepEqual(violations,[],label+JSON.stringify(violations));
    }
    async function run(id){
      await click(id);
      await p.waitForFunction(()=>document.body.getAttribute('aria-busy')!=='true');
    }
    async function file(bytes) {
      const opened=p.waitForEvent('filechooser');
      await click('import');
      await (await opened).setFiles({name:'packet.bin',mimeType:'application/octet-stream',buffer:Buffer.from(bytes)});
      await p.waitForFunction(()=>document.body.getAttribute('aria-busy')!=='true');
    }
    await p.goto(url);
    a.equal(await lang(),'en');
    a.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
    a.ok(await p.locator('tbody tr').count()>=7);
    await shot('en');await audit('English');
    const original=await input('json');
    await click('samples');await click('sample1');
    a.notEqual(await input('json'),original);
    await run('encode');
    await p.locator('tbody button').nth(2).click();
    a.ok(await p.locator('#bytes .selected').count()>0);
    await shot('action');
    await click('zh');a.equal(await lang(),'zh-CN');
    a.ok(await p.locator('#bytes .selected').count()>0);
    await click('samples');await click('sample0');
    await click('editHex');await run('decode');
    await p.locator('tbody button').filter({hasText:'samples'}).first().click();
    await shot('zh');await audit('Chinese');
    await p.reload();a.equal(await lang(),'zh-CN');
    const reopen=await ctx.newPage();await reopen.goto(url);
    a.equal(await reopen.locator('html').getAttribute('lang'),'zh-CN');await reopen.close();
    await $('schema').fill('syntax="proto3"; message M{ int32 n=1; } message N{string s=2;}');
    await $('json').fill('{"n":150}');
    await click('en');
    a.equal(await input('json'),'{"n":150}');
    await $('encode').focus();await p.keyboard.press('Enter');
    await p.waitForFunction(()=>!document.querySelector('#download').disabled);
    a.equal(await input('hex'),'08 96 01');
    const d=p.waitForEvent('download');await click('download');
    const download=await d;
    a.match(download.suggestedFilename(),/\.bin$/);
    a.deepEqual(fs.readFileSync(await download.path()),Buffer.from([8,150,1]));
    await file([8,9,16,1]);
    a.deepEqual(JSON.parse(await input('json')),{n:9});
    a.match(await $('notice').innerText(),/unknown/i);
    a.equal(await input('hex'),'08 09 10 01');
    const originalDownload=p.waitForEvent('download');await click('download');
    a.deepEqual(fs.readFileSync(await (await originalDownload).path()),Buffer.from([8,9,16,1]));
    await file([8,128]);
    a.match(await $('notice').innerText(),/byte/i);
    a.ok(await $('download').isDisabled());
    a.ok(await $('hex').isVisible());
    await $('hex').fill('08 01');await run('decode');
    a.deepEqual(JSON.parse(await input('json')),{n:1});
    await $('root').selectOption('N');
    await $('json').fill('{"s":"<b>plain</b>"}');await run('encode');
    a.equal(await p.locator('tbody b').count(),0);
    a.ok((await input('hex')).startsWith('12 '));
    const beforeLarge=await input('hex');
    await file(Buffer.alloc(65537));a.match(await $('notice').innerText(),/64 KiB/);
    a.equal(await input('hex'),beforeLarge);
    a.ok(!await $('hex').isVisible());
    await $('schema').fill('syntax="proto3"; message M{ map<string,string> x=1; }');
    await run('encode');a.match(await $('notice').innerText(),/schema/i);
    await click('zh');a.match(await $('notice').innerText(),/定义/);
    await click('samples');await click('sample0');
    await $('json').fill('{');await run('encode');a.ok(await $('download').isDisabled());
    await $('json').fill('{}');await run('encode');a.equal(await input('hex'),'');
    await audit('empty');
    await click('samples');await click('sample1');
    await click('undo');
    a.equal(await input('json'),'{}');
    a.equal(await input('hex'),'');
    await click('en');
    await $('json').fill('{"id":1.0000000000000000000001}');
    await click('format');a.match(await input('json'),/1\.0000000000000000000001/);
    await run('encode');a.ok(await $('download').isDisabled());
    await $('schema').fill('syntax="proto3"; message List { repeated string word=1; }');
    await $('json').fill(JSON.stringify({word:Array.from({length:96},(_,i)=>'note '+i)}));
    await run('encode');
    await p.locator('#fieldPages button').last().click();
    await p.locator('tbody button').last().press('Enter');
    a.ok((await $('detail').innerText()).includes('note 95'));
    a.ok(await p.locator('#bytes .selected').count()>0);
    await p.keyboard.press('Escape');a.equal(await p.locator('#bytes .selected').count(),0);
    await p.locator('#bytePages button').first().click();
    await p.locator('#bytes .octet').first().click();
    a.ok(await p.locator('tr.active').count()===1);
    await click('zh');a.ok(await p.locator('tr.active').count()===1);
    await click('samples');await click('sample2');
    a.equal(await input('hex'),'08 96 01');
    await click('guide');a.ok(await $('help').isVisible());
    await p.keyboard.press('Escape');a.ok(!await $('help').isVisible());
    await p.evaluate(k=>localStorage.setItem(k,'invalid'),key);
    await p.reload();a.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await p.reload();a.equal(await lang(),'en');
    await click('zh');a.equal(await lang(),'zh-CN');
    await p.reload();a.equal(await lang(),'en');
    for(const [width,zoom] of [[960,1],[1280,1],[1440,1],[1280,1.25],[1440,2],[960,2]]) {
      await p.setViewportSize({width,height:900});
      await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      for(const id of ['zh','en']) {
        await click(id);await run('encode');
        a.ok(!await $('download').isDisabled());
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        a.ok(overflow<=1,JSON.stringify({width,zoom,id,overflow}));
        a.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll('header, .toolbar, section .bar, .legend')).filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)),[]);
      }
    }
    await p.evaluate(()=>document.documentElement.style.zoom=1);
    await p.setViewportSize({width:720,height:450});
    await run('decode');
    a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    a.deepEqual(network,[]);a.deepEqual(bad,[]);
    console.log('PASS file, wire, recovery, keyboard, languages, storage, desktop size & CSS zoom, offline',axe?'axe included':'axe skipped');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
