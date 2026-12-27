'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const [target,channel='msedge']=process.argv.slice(2);
const uri=pathToFileURL(target).href;
const shots=process.env.LACUNA_SHOTS;
const errors=[],external=[];
const pref='LXCommentLacuna.language';

(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  console.log(channel,browser.version());
  try {
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    ctx.on('request',r=>{if (/^https?:/.test(r.url())) external.push(r.url());});
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    const page=await ctx.newPage();
    page.setDefaultTimeout(5000);
    const $=q=>page.locator(q);
    const snap=async name=>{if(shots) await page.screenshot({path:path.join(shots,name+'.png')});};
    const lang=async l=>assert.equal(await $('html').getAttribute('lang'),l);
    const audit=async()=>{
      if(!process.env.AXE_PATH) return;
      await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      const violations=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(violations,[]);
    };
    const download=async (selector,ext)=>{
      const [file]=await Promise.all([page.waitForEvent('download'),$(selector).click()]);
      assert.ok(file.suggestedFilename().endsWith(ext));
      return fs.readFileSync(await file.path(),'utf8');
    };
    await page.goto(uri);
    assert.ok((await page.title()).includes('LXCommentLacuna'));
    await lang('en');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),pref),null);
    const initial=await $('#source').inputValue();
    assert.match(initial,/\/\//);
    await snap('en');
    console.log((await $('body').ariaSnapshot()).slice(0,700));
    await audit();
    await $('#filter').fill('timeout');
    await $('#paths button').first().click();
    assert.equal(await $('#path').inputValue(),'$.agent.timeout');
    await $('#replacement').fill('90');
    assert.ok(await $('#saveJson').isDisabled(),'Do not download stale results with a pending edit');
    assert.ok(await $('#copySource').isDisabled());
    await $('#zh').click();
    await lang('zh-CN');
    assert.equal(await $('#replacement').inputValue(),'90');
    assert.equal(await $('#filter').inputValue(),'timeout');
    await $('#en').click();
    await $('#filter').fill('');
    await $('#replacement').press('Enter');
    assert.equal(JSON.parse(await $('#result').inputValue()).agent.timeout,90);
    assert.match(await $('#notice').innerText(),/30.*90/);
    await $('#undo').click();
    assert.equal(await $('#source').inputValue(),initial);
    await $('#zh').click();
    await $('#paths button').last().click();
    await snap('zh');
    await audit();
    await page.reload();
    await lang('zh-CN');
    await page.evaluate(k=>localStorage.setItem(k,'zz'),pref);
    await page.reload();
    await lang('en');
    await $('#help').click();
    await page.keyboard.press('Escape');
    assert.equal(await $('dialog[open]').count(),0);
    const split=$('#divider');
    const pos=await split.boundingBox();
    await split.press('ArrowRight');
    assert.ok((await split.boundingBox()).x>pos.x);
    await page.mouse.move(pos.x+pos.width/2+(await split.boundingBox()).x-pos.x,pos.y+45);
    await page.mouse.down();
    await page.mouse.move(pos.x-55,pos.y+75);
    await page.mouse.up();
    assert.ok((await split.boundingBox()).x<pos.x);
    await $('#clear').click();
    assert.equal(await $('#source').inputValue(),'');
    assert.ok(await $('#saveJson').isDisabled());
    await audit();
    await $('#sample').click();
    assert.equal(await $('#source').inputValue(),initial);
    await $('#file').setInputFiles({name:'invalid.jsonc',mimeType:'text/plain',buffer:Buffer.from([0xc1,0xff])});
    await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('UTF-8'));
    assert.equal(await $('#source').inputValue(),initial);
    await $('#path').fill('$.missing');
    await $('#path').press('Enter');
    assert.equal(await $('#path').getAttribute('aria-invalid'),'true');
    await $('#path').fill('$.agent.timeout');
    await $('#path').press('Enter');
    assert.equal(await $('#replacement').inputValue(),'30');
    const text='\uFEFF{// private sample\r\n "中.a":[3,/* // */"//",],\n"id":9007199254740993,\r}';
    await $('#file').setInputFiles({name:'example.jsonc',mimeType:'text/plain',buffer:Buffer.from(text)});
    await page.waitForFunction(()=>document.querySelector('#source').value.includes('private sample'));
    await $('#path').fill('$["中.a"][0]');
    await $('#path').press('Enter');
    await $('#replacement').fill('1e999');
    await $('#apply').click();
    assert.match(await $('#notice').innerText(),/JSON/);
    await $('#replacement').fill('"修订"');
    await $('#apply').click();
    page.once('dialog',d=>d.dismiss());
    await $('#sample').click();
    const revised=text.replace('[3','["修订"');
    assert.equal(await download('#saveSource','.jsonc'),revised);
    const json=await download('#saveJson','.json');
    assert.match(json,/9007199254740993/);
    assert.equal(JSON.parse(json)['中.a'][0],'修订');
    await $('#source').focus();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' // end');
    assert.equal(await download('#saveSource','.jsonc'),revised+' // end');
    await $('#source').fill('{"x": 1, "x":2}');
    assert.ok(await $('#saveJson').isDisabled());
    assert.match(await $('#notice').innerText(),/Duplicate/);
    await $('#zh').click();
    assert.match(await $('#notice').innerText(),/重复/);
    await $('#locate').click();
    assert.equal(await $('#source').evaluate(el=>el.selectionStart),9);
    await audit();
    await $('#source').fill('{"a":/*}');
    assert.equal(await $('#result').inputValue(),'');
    await $('#source').fill('{"a":"</textarea><img src=x>","b": true,}');
    assert.equal(await $('img[src=x]').count(),0);
    assert.equal(JSON.parse(await $('#result').inputValue()).b,true);
    await $('#en').click();
    page.once('dialog',d=>d.accept());
    await $('#sample').click();
    assert.equal(await $('#source').inputValue(),initial);
    assert.ok(await $('#result').evaluate(el=>el.scrollHeight<=el.clientHeight),'fit sample at 1440');
    const profile=[
      '{',
      '  // Sample profile for a local assistant',
      '  "profile": "Reviewer",',
      '  "sessionId": 9007199254740993,',
      '  "file.rules": [',
      '    "read",',
      '    "allow",  // confirm writes first',
      '  ],',
      '  /* Keep the prompt with the model */',
      '  "model": {',
      '    "name": "Orchid",',
      '    "temperature": 0.20,',
      '    "stream": true,',
      '  },',
      '  "pattern": "docs/*",',
      '}'
    ].join('\r\n');
    await $('#file').setInputFiles({name:'review-sample.jsonc',mimeType:'text/plain',buffer:Buffer.from(profile)});
    await page.getByRole('button',{name:'$["file.rules"][1] = "allow"',exact:true}).click();
    await $('#replacement').fill('"ask"');
    await $('#apply').click();
    assert.match(await $('#notice').innerText(),/"allow".*"ask"/);
    assert.equal(JSON.parse(await $('#result').inputValue())['file.rules'][1],'ask');
    await snap('action');
    assert.equal(await download('#saveSource','.jsonc'),profile.replace('"allow"','"ask"'));
    await $('#replacement').fill('"draft"');
    await $('#undo').click();
    assert.equal(await $('#replacement').inputValue(),'"ask"');
    await $('#sample').click();
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:900});
      for(const scale of [1,1.25,2]){
        await page.evaluate(s=>document.documentElement.style.zoom=String(s),scale);
        for(const l of ['zh','en']){
          await $('#'+l).click();
          const metrics=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,
            ...Array.from(document.querySelectorAll('button:not(#paths button)')).filter(b=>b.clientWidth&&b.scrollWidth>b.clientWidth+2).map(b=>b.id)]);
          assert.ok(metrics[0]<=metrics[1]+1 && metrics.length===2,JSON.stringify({width,scale,l,metrics}));
          await $('#source').focus();
          await page.keyboard.press('Tab');
          assert.notEqual(await page.evaluate(()=>document.activeElement.id),'source');
        }
      }
      // Also test desktop layout reflow at the equivalent CSS viewport sizes.
      await page.evaluate(()=>document.documentElement.style.zoom='1');
      for(const scale of [1.25,2]) {
        await page.setViewportSize({width:Math.floor(width/scale),height:Math.floor(900/scale)});
        for (const id of ['zh','en']) {
          await $('#'+id).click();
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'viewport '+width+'/'+scale);
          assert.ok(await $('#apply').isVisible());
          assert.ok(await $('#saveJson').isEnabled());
        }
      }
    }
    const blocked=await ctx.newPage();
    await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable');}}));
    await blocked.goto(uri);
    assert.equal(await blocked.locator('html').getAttribute('lang'),'en');
    await blocked.locator('#zh').click();
    assert.equal(await blocked.locator('html').getAttribute('lang'),'zh-CN');
    assert.equal(await blocked.locator('#source').inputValue(),initial);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    console.log('PASS file, language, sample, path, both downloads, recovery, keyboard, offline, CSS zoom 100/125/200%, 960/1280/1440',process.env.AXE_PATH?'axe en+zh':'');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
