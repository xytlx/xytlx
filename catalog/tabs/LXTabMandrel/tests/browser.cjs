'use strict';
const {chromium} = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
const url = pathToFileURL(path.resolve(process.argv[2] || 'LXTabMandrel.html')).href;
const channel = process.argv[3] || 'chrome';

async function run(){
  const browser = await chromium.launch({channel,headless:true});
  try {
    console.log(channel,browser.version());
    const ctx = await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    ctx.setDefaultTimeout(25000);
    const errors=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
    const p = await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url);
    const lang = ()=>p.locator('html').getAttribute('lang');
    const click = id=>p.locator('#'+id).click();
    const shot = async name=>{
      if (!process.env.SHOTS) return;
      await p.mouse.move(1,1);
      await p.evaluate(async()=>{ await Promise.all(document.getAnimations().map(a=>a.finished)); });
      await p.screenshot({fullPage:name==='en',path:path.join(process.env.SHOTS,name+'.png')});
    };
    async function axe(){
      if (!process.env.AXE_PATH) return;
      if(!await p.evaluate(()=>!!globalThis.axe)) await p.addScriptTag({path:process.env.AXE_PATH});
      const bad=await p.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,2).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(bad,[]);
    }
    assert.equal(await lang(),'en');
    assert.equal(await p.locator('.result').count(),8);
    assert.equal(await p.locator('.rule').count(),5);
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await shot('en');
    await p.locator('.filters button').last().click();
    assert.equal(await p.locator('.result').count(),3);
    await click('zh');
    assert.equal(await p.locator('.result').count(),3);
    await p.locator('.filters button').first().click();
    await click('review');
    await shot('zh');
    await p.keyboard.press('Escape');
    await click('en');
    await axe();
    await click('review');
    await p.waitForSelector('dialog[open]');
    await axe();
    await p.keyboard.press('Escape');
    await click('editTabs');
    await p.fill('#inputTabs','https://more.atlas.test:8443/x\nhttps://private.atlas.test\nhttps://fakeatlas.test\nchrome://settings\nBÜCHER.test');
    await click('preview');
    assert.equal(await p.locator('.result').count(),5);
    await p.focus('#add');
    await p.keyboard.press('Enter');
    await p.fill('#pattern','*.ATLAS.test.');
    await p.fill('#group','Research');
    await click('save');
    assert.match(await p.innerText('#error'),/duplicate/i);
    await p.fill('#group','Test group');
    await click('save');
    assert.match(await p.innerText('#error'),/conflict/i);
    await p.fill('#pattern','https://bad.test');
    await click('save');
    assert.match(await p.innerText('#error'),/domain/i);
    await p.fill('#pattern','Bücher.test');
    await click('zhDialog');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await p.inputValue('#group'),'Test group');
    await click('save');
    assert.match(await p.innerText('#results'),/Test group/);
    await click('en');
    assert.match(await p.innerText('#results'),/Test group/);
    const download = p.waitForEvent('download');
    await click('export');
    const file=await (await download).path();
    const data=fs.readFileSync(file,'utf8');
    assert.doesNotMatch(data,/more\.atlas|fakeatlas/);
    assert.equal(JSON.parse(data).rules.length,6);
    await p.locator('.rule button').last().click();
    await click('delete');
    assert.equal(await p.locator('.rule').count(),5);
    async function upload(content){
      await p.setInputFiles('#file',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(content)});
    }
    await upload('not JSON');
    await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('JSON'));
    assert.equal(await p.locator('.rule').count(),5);
    const conflict=JSON.parse(data);
    conflict.rules.push({pattern:'*.ATLAS.TEST',group:'Other'});
    await upload(JSON.stringify(conflict));
    await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Conflict'));
    assert.equal(await p.locator('.rule').count(),5);
    const large=JSON.parse(data);
    large.rules.push({pattern:'x'.repeat(60)+'.test',group:'Long group '.repeat(4).trim()});
    await upload(JSON.stringify(large));
    await p.waitForSelector('#replace');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.rule').count(),5);
    await upload(data);
    await click('replace');
    assert.equal(await p.locator('.rule').count(),6);
    await click('zh');
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    assert.equal(await p.locator('.rule').count(),6);
    assert.equal(await p.locator('.result').count(),8);
    await click('review');
    await axe();
    await p.keyboard.press('Escape');
    await click('help');
    await axe();
    await p.keyboard.press('Escape');
    await click('clear');
    await click('empty');
    assert.equal(await p.locator('.rule').count(),0);
    await click('examples');
    await click('add');
    await p.fill('#pattern','*.skip.test');
    await p.selectOption('#kind','except');
    await click('save');
    assert.equal(await p.locator('.rule').count(),6);
    await click('editTabs');
    await p.fill('#inputTabs','a.skip.test');
    await click('preview');
    assert.match(await p.innerText('#results'),/例外/);
    await click('editTabs');
    await p.fill('#inputTabs','');
    await click('preview');
    assert.equal(await p.locator('.result').count(),0);
    await click('editTabs');
    await click('sample');
    await click('preview');
    assert.equal(await p.locator('.result').count(),8);
    for(const width of [960,1280,1440]){
      await p.setViewportSize({width,height:900});
      for (const zoom of [1,1.25,2]) {
        await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        for (const locale of ['en','zh']) {
          await click(locale);
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+zoom+' '+locale);
          await click('add');
          assert.ok(await p.evaluate(()=>document.querySelector('dialog[open]').scrollWidth<=document.querySelector('dialog[open]').clientWidth+1));
          await p.keyboard.press('Escape');
        }
      }
    }
    await p.evaluate(()=>{document.documentElement.style.zoom='1';});
    await click('en');
    await upload(JSON.stringify(large));
    await click('replace');
    for(const width of [480,640,768,1024,1152]){
      await p.setViewportSize({width,height:550});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await click('review');
      assert.ok(await p.evaluate(()=>document.querySelector('dialog').scrollWidth<=innerWidth));
      await p.keyboard.press('Escape');
    }
    await p.evaluate(()=>localStorage.setItem('mandrel.language','de'));
    await p.reload();
    assert.equal(await lang(),'en');
    const fresh=await ctx.newPage();
    await fresh.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await fresh.goto(url);
    await fresh.click('#zh');
    assert.equal(await fresh.locator('html').getAttribute('lang'),'zh-CN');
    await fresh.click('#en');
    assert.equal(await fresh.locator('html').getAttribute('lang'),'en');
    await fresh.click('#add');
    await fresh.fill('#pattern','example.test');
    await fresh.fill('#group','Example');
    await fresh.click('#save');
    assert.equal(await fresh.locator('.rule').count(),6);
    assert.deepEqual(errors,[]);
    console.log('PASS offline, language, keyboard, temporary storage, validation, JSON, empty states, 18 layouts; axe:',Boolean(process.env.AXE_PATH));
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
