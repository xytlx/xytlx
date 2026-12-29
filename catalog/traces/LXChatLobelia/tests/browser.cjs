'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const [file,channel]=process.argv.slice(2);
assert(path.isAbsolute(file) && ['chrome','msedge'].includes(channel));
const url=pathToFileURL(file).href;
async function check(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'lobelia-'));
  const b=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
  try{
    const ctx=await b.newContext({locale:'zh-CN',viewport:{width:1440,height:900},acceptDownloads:true});
    const issues=[];
    ctx.on('request',r=>{if(/^https?:/i.test(r.url()))issues.push('network')});
    await ctx.route(/^https?:/,route=>route.abort());
    const page=await ctx.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror',e=>issues.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error')issues.push(msg.text())});
    const L=x=>page.locator(x), click=x=>L(x).click(), fill=(x,v)=>L(x).fill(v);
    const snap=async name=>{if(process.env.LOBELIA_SHOTS)await page.screenshot({path:path.join(process.env.LOBELIA_SHOTS,name+'.png'),animations:'disabled'})};
    const lang=()=>L('html').getAttribute('lang');
    const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll('button:not(.jump)')].every(e=>!e.clientWidth || e.scrollWidth<=e.clientWidth+2)));
    await page.goto(url);await L('#paper article').first().waitFor();await fit();
    assert.equal(await lang(),'en');assert.equal(await page.evaluate(()=>localStorage.length),0);
    await snap('en');
    const ax=await L('body').ariaSnapshot();
    assert.match(ax,/button "Import conversation"/);assert.match(ax,/checkbox "Include turn 1"/);
    await fill('#query','octave');assert.equal(await L('#rows input').count(),1);
    await click('#none');assert.equal(await L('#paper article').count(),8);
    await fill('#query','');await click('#all');
    await page.keyboard.press('Alt+/');await fill('#command','import');await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'import');
    await page.keyboard.press('Alt+/');await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'import');
    await click('#none');assert.equal(await L('#export').isDisabled(),true);
    await click('#all');await L('#rows input').last().uncheck();
    await click('#layout');await fill('#title','Sound in motion');await L('#aliases input').first().fill('Editor');
    await click('#foldCode');await click('#zh');
    assert.equal(await lang(),'zh-CN'); assert.equal(await L('#title').inputValue(),'Sound in motion');
    assert.equal(await L('#aliases input').first().inputValue(),'Editor');
    await fit();await click('#en');
    await click('#turns');assert.equal(await L('#rows input').last().isChecked(),false);
    await click('#import');await fill('#paste','{error');await click('#apply');await L('#problem:not(:empty)').waitFor();
    await page.keyboard.press('Escape');assert.match(await L('#paper').innerText(),/Sound in motion/);
    const input=[
      {role:'user',content:'How do you record a dawn chorus?'},
      {role:'assistant',content:'Start before sunrise. Keep the recorder still, away from moving leaves and running water.'},
      {role:'user',content:'OMIT THIS'},
      {role:'assistant',content:'Compare the quietest minute with the busiest one.\n```python\npeak = max(samples)\nprint(peak)\n```'},
      {role:'tool',content:'peak = 0.78'},
      {role:'user',content:'Which time window was the loudest?'},
      {role:'assistant',content:'Time | Peak\n--- | ---\n05:10 | 0.26\n05:40 | 0.78'}
    ];
    await click('#import');await fill('#paste',JSON.stringify(input));await click('#apply');
    await L('#inputDlg').waitFor({state:'hidden'});
    await L('#rows input').nth(2).uncheck();
    assert.equal(await L('#paper details[open]').count(),1,'fold setting from the old draft must not leak');
    await L('.jump').nth(2).click();
    assert.equal(await L('#rows input').nth(2).isChecked(),false);
    assert.match(await L('#excludedText').innerText(),/OMIT THIS/);
    await page.keyboard.press('Escape');
    await click('#layout');await fill('#title','The dawn chorus');
    await L('#aliases input').first().fill('Field producer');await L('#aliases input').nth(1).fill('Recordist');
    await L('#foldCode').uncheck(); await L('#foldTools').check();
    assert.equal(await L('#paper table').count(),1);
    await L('#aliases input').nth(2).fill('Meter');await click('#foldCode');
    await L('#foldCode').evaluate(e=>e.blur());await snap('action');
    await L('#foldCode').uncheck();
    await click('#md');assert.match(await L('#markdown').innerText(),/Recordist/);await click('#read');
    await click('#export');
    async function save(id,filename){
      const [download]=await Promise.all([page.waitForEvent('download'),click(id)]);
      const dst=path.join(tmp,filename);await download.saveAs(dst);return fs.readFileSync(dst,'utf8');
    }
    for(const out of [await save('#htmlSave','print.html'),await save('#mdSave','notes.md')]){
      assert.match(out,/Field producer/);assert.match(out,/peak = max/);assert.doesNotMatch(out,/OMIT THIS/);
    }
    await page.keyboard.press('Escape');
    const exported=await ctx.newPage();
    await exported.goto(pathToFileURL(path.join(tmp,'print.html')).href);
    assert.equal(await exported.locator('article').count(),6);
    assert.equal(await exported.locator('details[open]').count(),1);
    assert((await exported.pdf({format:'A4'})).length>2000);
    await click('#import');
    const content='{"role":"a","content":"<script>throw 1</script>"}\n{"role":"tool","content":"![x](https://example.invalid/a)<img src=https://example.invalid/a>"}';
    await L('#file').setInputFiles({name:'测试 长文件.jsonl',mimeType:'text/plain',buffer:Buffer.from(content)});
    await L('#paste').evaluate((e)=>e.value).then(async v=>{if(v!==content)await page.waitForFunction(x=>document.querySelector('#paste').value===x,content)});
    await click('#apply');await L('#inputDlg').waitFor({state:'hidden'});await L('#paper article').nth(1).waitFor();
    assert.equal(await L('#paper img,#paper script').count(),0);
    await click('#export');await save('#htmlSave','literal.html');
    await exported.goto(pathToFileURL(path.join(tmp,'literal.html')).href);
    assert.equal(await exported.locator('script,img,iframe,a,object,link').count(),0);
    await page.keyboard.press('Escape');await click('#zh');
    assert.equal(await L('#origin').innerText(),'测试 长文件.jsonl');
    assert.match(await L('#paper').innerText(),/throw 1/);
    await page.reload();await click('#export');await snap('zh');await page.keyboard.press('Escape');
    assert.equal(await lang(),'zh-CN');
    await page.evaluate(()=>localStorage.setItem('LXChatLobelia.lang','invalid'));await page.reload();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
    await page.reload();assert.equal(await lang(),'en');await click('#zh');assert.equal(await lang(),'zh-CN');
    await page.setViewportSize({width:1000,height:680});await fit();
    await page.evaluate(()=>document.body.style.zoom='1.25');await fit();
    await click('#import');await fill('#paste','提问：测试\n回答：可以');await click('#apply');
    await L('#inputDlg').waitFor({state:'hidden'});await L('#paper article').nth(1).waitFor();assert.match(await L('#paper').innerText(),/可以/);
    assert.deepEqual(issues,[]);
    console.log(JSON.stringify({platform:os.platform(),release:os.release(),channel,version:b.version(),tested:'offline UI, language, recovery, file, paste, selection, downloads, print, inert data, keyboard, zoom',issues}));
  }finally{await b.close();fs.rmSync(tmp,{recursive:true,force:true})}
}
check().catch(e=>{console.error(e);process.exitCode=1});
