'use strict';
// Supply Playwright via the normal Node search path. Optional AXE_PATH points
// to a trusted local axe.min.js. No runtime dependencies ship in the page.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {spawnSync}=require('node:child_process');
const [file,channel='msedge']=process.argv.slice(2);
const target=pathToFileURL(path.resolve(file)).href;
const main=process.env.ADAPTER_MAIN||path.join(__dirname,'../adapter/main.cjs');
const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'lx-ui-'));
const capture=process.env.CAPTURE_DIR;
const failures=[];
const pref='LXPromptTiller.lang';
async function snap(page,name){
  if(capture) {
    await page.mouse.move(1,1);
    await page.screenshot({path:path.join(capture,name+'.png'),animations:'disabled'});
  }
}
async function audit(page){
  if(!process.env.AXE_PATH) return;
  if(!await page.evaluate(()=>!!window.axe)) await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
  const issues=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
  if(issues.length) failures.push(issues);
}
async function fit(page){
  const bad=await page.evaluate(()=>[...document.querySelectorAll('html,body,button,.bodyText,h2,header,section')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2).map(n=>[n.id||n.className,n.clientWidth,n.scrollWidth]));
  assert.deepEqual(bad,[]);
}
async function fresh(browser,blocked=false){
  const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900},permissions:[]});
  const page=await context.newPage();
  page.setDefaultTimeout(4000);
  page.on('pageerror',e=>failures.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url())) failures.push(r.url())});
  if(blocked) await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
  await page.goto(target);
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  await page.locator('#zh').waitFor();
  return page;
}
async function zoom(scale){
  // Create a throwaway browser profile. Test actual browser page zoom,
  // including font metrics, without editing any existing preferences.
  const profile=fs.mkdtempSync(path.join(temp,'zoom-'));
  const prefs=path.join(profile,'Default');
  fs.mkdirSync(prefs);
  fs.writeFileSync(path.join(prefs,'Preferences'),JSON.stringify({
    partition:{default_zoom_level:{x:Math.log(scale)/Math.log(1.2)}}
  }));
  const context=await chromium.launchPersistentContext(profile,{
    channel,offline:true,headless:true,viewport:null,locale:'zh-CN',
    args:['--window-size=1440,900','--force-device-scale-factor=1']
  });
  try {
    const page=context.pages()[0];
    await page.goto(target);
    const geometry=await page.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio]);
    assert.ok(Math.abs(geometry[2]-scale)<0.01);
    await fit(page);
    await page.locator('#zh').click();
    await fit(page);
    await page.locator('#add-arg').click();
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#copy').isEnabled());
    console.log('page zoom',scale,geometry);
  } finally {await context.close()}
}
function compare(file,values,expected){
  const req=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
  const frames=[req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}}),
    req(undefined,'notifications/initialized'),req(2,'prompts/list'),req(3,'prompts/get',{name:'gallery-guide',arguments:values})];
  const result=spawnSync(process.execPath,[main,file],{encoding:'utf8',input:frames.map(r=>JSON.stringify(r)).join('\n')+'\n',timeout:6000});
  assert.equal(result.status,0,result.stderr);
  const out=result.stdout.trim().split('\n').map(s=>JSON.parse(s));
  assert.equal(out[1].result.prompts[0].name,'gallery-guide');
  assert.deepEqual(out[2].result.messages.map(m=>[m.role,m.content.text]),expected);
}
async function run(){
  assert.ok(fs.existsSync(file),'build the standalone page');
  const browser=await chromium.launch({channel,headless:true});
  console.log(channel,browser.version(),process.platform,process.version);
  try{
    const page=await fresh(browser);
    const $=s=>page.locator(s);
    const lang=()=> $('html').getAttribute('lang');
    const val=$('[data-value]').first(), body=$('[data-message]').first();
    const rendered=()=>$('#output .bodyText').evaluateAll(nodes=>nodes.map(n=>[n.dataset.role,n.textContent]));
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.equal((await rendered()).length,3);
    await fit(page);
    await snap(page,'en');
    await audit(page);
    await $('#zh').click();
    assert.equal(await lang(),'zh-CN');
    await fit(page);
    await $('#details').click();
    await $('#template-title').fill('画廊语音导览');
    await $('#template-desc').fill('根据听众和作品，为画廊编写一段简短的语音导览。');
    await $('#save').click();
    for(const [i,desc,value] of [[0,'作品名称','杏林微光'],[1,'听众群体','第一次参观的小学生'],[2,'补充说明','用轻松、好奇的语气讲述。']]){
      await $('#edit-arg-'+i).click();
      await $('#arg-desc').fill(desc);
      await $('#save').click();
      await $('[data-value]').nth(i).fill(value);
    }
    await body.fill('请为《{{work}}》写一段 60 秒的语音导览。听众是{{audience}}。');
    await $('[data-message]').nth(1).fill('希望听众先注意画面中的什么？讲述时用怎样的语气？');
    await $('[data-message]').last().fill('从画里的光线讲起。{{note}}最后向{{audience}}提一个问题。');
    await snap(page,'zh');
    assert.equal((await rendered()).length,3);
    await audit(page);
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await $('#en').focus(); await page.keyboard.press('Enter');
    assert.equal(await lang(),'en');
    await page.evaluate(key=>localStorage.setItem(key,'invalid'),pref);
    await page.reload();
    assert.equal(await lang(),'en');
    await val.fill('');
    assert.match(await $('#output').innerText(),/missing/i);
    assert.ok(await $('#copy').isDisabled());
    const custom='Night tides {{note}} $& <b>海</b>';
    await val.fill(custom);
    assert.ok((await rendered())[0][1].includes(custom));
    assert.equal(await $('#output b').count(),0);
    const original=await body.inputValue();
    await body.fill('{{absent}}');
    assert.match(await $('#output').innerText(),/unknown/i);
    await body.fill(original);
    await $('#edit-arg-1').click();
    await $('#arg-name').fill('work');
    await $('#save').click();
    assert.match(await $('dialog').innerText(),/duplicate/i);
    await page.keyboard.press('Escape');
    await $('#add-message').click();
    await $('[data-message]').last().fill('Add one detail on color.');
    await $('#up-3').click();
    await $('#zh').click();
    assert.equal(await val.inputValue(),custom);
    assert.equal((await rendered())[2][1],'Add one detail on color.');
    await $('#en').click();
    const values=await $('[data-value]').evaluateAll(ns=>Object.fromEntries(ns.map(n=>[n.dataset.value,n.value])));
    const expected=await rendered();
    const download=page.waitForEvent('download');
    await $('#export').click();
    const dest=path.join(temp,'export.json');
    await (await download).saveAs(dest);
    assert.ok(!fs.readFileSync(dest,'utf8').includes('Night tides'));
    compare(dest,values,expected);
    if(capture){
      fs.copyFileSync(dest,path.join(capture,'interop.json'));
      fs.writeFileSync(path.join(capture,'expected.json'),JSON.stringify({expected,values}));
      fs.writeFileSync(path.join(capture,'tree.txt'),await page.locator('main').ariaSnapshot());
    }
    console.log('matched stdio list/get to download and preview',expected.length);
    await $('#import-file').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{')});
    await page.getByText(/invalid json/i).first().waitFor();
    assert.deepEqual(await rendered(),expected);
    await $('#import-file').setInputFiles(dest);
    await $('#save').click();
    assert.equal(await val.inputValue(),'');
    for(const [k,v] of Object.entries(values)) await $('[data-value="'+k+'"]').fill(v);
    assert.deepEqual(await rendered(),expected);
    await $('#new').click();
    await $('#template-title').fill('Second draft');
    await $('#template-name').fill('draft-two');
    await $('#save').click();
    await $('#add-arg').click();
    await $('#arg-name').fill('field');
    await $('#save').click();
    await val.fill('local');
    await body.fill('New ');
    await page.keyboard.press('End');
    await $('#insert').click();
    await $('#dialog-body button').first().click();
    assert.equal((await rendered())[0][1],'New local');
    await $('#edit-arg-0').click();
    await $('#arg-name').fill('renamed');
    await $('#save').click();
    assert.equal(await body.inputValue(),'New {{renamed}}');
    assert.equal((await rendered())[0][1],'New local');
    await $('#role-0').selectOption('assistant');
    assert.equal((await rendered())[0][0],'assistant');
    await $('#remove-0').click();
    await $('#cancel').click();
    assert.equal((await rendered()).length,1);
    await $('#remove-0').click();
    await $('#save').click();
    assert.ok(await $('#copy').isDisabled());
    await $('#add-message').click();
    await body.fill('Back again');
    await $('#edit-arg-0').click();
    await $('#delete').click();
    await $('#save').click();
    assert.equal(await $('[data-value]').count(),0);
    await $('#templates').selectOption('0');
    assert.deepEqual(await rendered(),expected);
    await $('#help').click();
    await audit(page);
    await page.keyboard.press('Escape');
    await $('#copy').click();
    await $('dialog[open],#status[data-event="copied"]').first().waitFor();
    if(await $('dialog').isVisible()){
      assert.ok((await $('dialog textarea').inputValue()).includes(custom));
      await page.keyboard.press('Escape');
    }
    await page.reload();
    await val.fill('The last ferry');
    await $('[data-value]').nth(1).fill('Young explorers');
    await $('[data-value]').nth(2).fill('Keep it playful.');
    await $('#view-json').click();
    await snap(page,'action');
    assert.equal(JSON.parse(await $('#output pre').textContent()).messages.length,3);
    assert.ok(await $('#output pre').evaluate(n=>n.scrollHeight<=n.clientHeight+1),'show all sample messages');
    await $('#view-text').click();
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:900});
      for(const l of ['zh','en']) {await $('#'+l).click();await fit(page)}
      await $('#details').click();
      await $('#template-title').fill('A'.repeat(98));
      await $('#save').click();
      await $('#edit-arg-1').click();
      await $('#arg-name').fill('b'.repeat(64));
      await $('#save').click();
      await fit(page);
    }
    {
      const p=await fresh(browser,true);
      await fit(p);
      await p.locator('#zh').click();
      assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
      await fit(p);
      await p.locator('#add-arg').click();
      await p.keyboard.press('Escape');
      await p.reload();
      assert.equal(await p.locator('html').getAttribute('lang'),'en');
      await p.context().close();
    }
    for(const scale of [1.25,2]) await zoom(scale);
    assert.deepEqual(failures,[]);
    console.log('PASS offline, edits, copy, recovery, language, blocked storage, keyboard, 960/1280/1440 and 125%/200%. axe:',!!process.env.AXE_PATH);
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(temp,{recursive:true,force:true}));
