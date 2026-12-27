'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const [file,channel='msedge']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href;
const shots=process.env.SCREENSHOTS;
const axe=process.env.AXE_JS||process.env.AXE_PATH;
async function run(){
  const browser=await chromium.launch({channel,headless:true});
  try {
    console.log(process.platform,require('node:os').release(),channel,browser.version());
    const context=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const errors=[];
    await context.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort();});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6000);
    const $=id=>page.locator('#'+id);
    const click=id=>$(id).click();
    const lang=()=>page.locator('html').getAttribute('lang');
    const capture=async name=>{
      if(shots) await page.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
    };
    async function audit(){
      if(!axe)return;
      await page.evaluate(fs.readFileSync(axe,'utf8'));
      const violations=await page.evaluate(async()=>(await window.axe.run()).violations.map(x=>[x.id,x.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(violations,[]);
    }
    async function download(id){
      const [dl]=await Promise.all([page.waitForEvent('download'),click(id)]);
      return fs.readFileSync(await dl.path(),'utf8');
    }
    await page.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await page.locator('#blocks button').count(),3);
    assert.ok(await $('export').isDisabled());
    assert.ok((await $('apply').boundingBox()).y+36<=900,'Apply must fit in 900px');
    await capture('en');
    await audit();
    await click('ours');
    const partial=JSON.parse(await download('save'));
    assert.deepEqual(partial.choices,[{id:1,choice:'ours'}]);
    assert.ok(await $('export').isDisabled());
    await click('next');
    await click('theirs');
    await click('next');
    await $('edit').fill('  return await response.json();');
    await click('apply');
    assert.ok(await $('export').isEnabled());
    await click('preview');
    assert.ok(await $('compare').isHidden(),'Whole-file review should focus on the completed merge');
    await capture('action');
    const merged=await download('export');
    assert.ok(merged.includes('return await response.json();')&&!merged.includes('<<<<<<<'));
    await click('preview');
    await click('undo');
    assert.ok(await $('export').isDisabled());
    await click('prev');
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    await capture('zh');
    await audit();
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await click('en');
    await page.evaluate(()=>localStorage.setItem('LXMergeKestrel.lang','fr'));
    await page.reload();
    assert.equal(await lang(),'en');
    await $('paste').focus();
    await page.keyboard.press('Enter');
    await $('input').fill('<<<<<<< me\n<<<<<<< bad\n=======\n>>>>>>> a');
    await click('parse');
    assert.match(await $('pasteError').innerText(),/Nested/);
    await $('input').fill('plain');
    await click('parse');
    assert.match(await $('pasteError').innerText(),/No conflicts/);
    await $('input').fill('top\n<<<<<<< me\n<img src=x onerror=alert(1)>\n=======\n二\n>>>>>>> you\nend');
    await click('parse');
    await $('missing').waitFor();
    assert.equal(await page.locator('#grid img').count(),0);
    await click('theirsFirst');
    assert.equal(await download('export'),'top\n二\n<img src=x onerror=alert(1)>\nend');
    await $('edit').fill('edited');
    await click('zh');
    assert.equal(await $('edit').inputValue(),'edited');
    assert.ok(await $('export').isDisabled());
    await $('edit').press('Control+Enter');
    await click('en');
    assert.equal(await download('export'),'top\nedited\nend');
    const choices=await download('save');
    assert.equal(JSON.parse(choices).choices[0].text,'edited');
    const cli=require('node:child_process').spawnSync(process.execPath,[path.join(__dirname,'../adapter/main.cjs'),'merge'],{
      encoding:'utf8',input:JSON.stringify({...JSON.parse(choices),text:'top\n<<<<<<< me\n<img src=x onerror=alert(1)>\n=======\n二\n>>>>>>> you\nend'})
    });
    assert.equal(cli.stdout,'top\nedited\nend');
    await click('oursFirst');
    page.once('dialog',d=>d.dismiss());
    await click('sample');
    assert.equal(await download('export'),'top\n<img src=x onerror=alert(1)>\n二\nend');
    const upload=(id,name,data)=>$(id).setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(data)});
    page.on('dialog',d=>d.accept());
    await upload('choicesFile','choices.json',choices);
    await page.waitForFunction(()=>document.querySelector('#edit').value.trim()==='edited');
    assert.equal(await download('export'),'top\nedited\nend');
    const sample='\uFEFFrow\r\n<<<< m\r\nours\r\n|||| base\r\nold\r\n====\r\ntheirs\r\n>>>> other\r\nlast';
    await upload('sourceFile','文档'+'a'.repeat(95)+'.ts',sample);
    await page.waitForFunction(()=>document.querySelector('#filename').textContent.startsWith('文档'));
    await upload('choicesFile','choices.json',choices);
    await page.waitForFunction(()=>/changed/.test(document.querySelector('#status').textContent));
    await click('ours');
    assert.equal(await download('export'),'\uFEFFrow\r\nours\r\nlast');
    await upload('sourceFile','binary',Buffer.from([255]));
    await page.waitForFunction(()=>/UTF-8/.test(document.querySelector('#status').textContent));
    await click('sample');
    await page.waitForFunction(()=>document.querySelectorAll('#blocks button').length===3);
    await page.keyboard.press('Alt+ArrowRight');
    assert.equal(await page.locator('#blocks button').nth(1).getAttribute('aria-current'),'true');
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:900});
      for(const zoom of [1,1.25,2]){
        await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        for(const id of ['zh','en']){
          await click(id);
          const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
          assert.ok(overflow<=2,'Overflow '+overflow+' at '+width+' / '+zoom);
        }
      }
    }
    await page.evaluate(()=>document.documentElement.style.zoom=1);
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied');}}));
    await page.reload();
    assert.equal(await lang(),'en');
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    await click('ours');
    assert.ok(await $('undo').isEnabled());
    assert.deepEqual(errors,[]);
    console.log('PASS offline, downloads, manual, replay, recovery, keyboard, languages, widths, CSS zoom, axe='+!!axe);
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
