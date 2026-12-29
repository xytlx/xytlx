const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const file=path.resolve(process.argv[2] || 'LXPostMeadowsweet.html');
const channel=process.argv[3] || 'chrome';
const sample='@Jun | 2026-06-08 | 青石湾 quiet water. East cove. [image]\n'+
  'Jun | 2026-06-09 | quiet water. West cove. [image]\n'+
  'Jun | 2026-06-09 | quiet water in the bay.\n'+
  'Lou | 2026-06-10 | <img src="https://example.invalid"/> [image]';
async function main(){
  assert.ok(fs.existsSync(file),'Standalone HTML is required');
  const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'meadow-web-')),
    {channel,headless:true,offline:true,locale:'zh-CN',viewport:{width:1440,height:996},colorScheme:'light'});
  try{
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    const page=ctx.pages()[0],errors=[],external=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
    page.setDefaultTimeout(20000);
    const $=s=>page.locator(s);
    const lang=()=>$('html').getAttribute('lang');
    const storage=()=>page.evaluate(()=>JSON.stringify(localStorage));
    const width=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
    const shot=async name=>{
      if(process.env.MEADOW_SHOTS) await page.screenshot({path:path.join(process.env.MEADOW_SHOTS,name+'.png')});
    };
    const load=async()=>{await page.goto(pathToFileURL(file).href);await $('#paste').waitFor()};
    await load();
    assert.equal(await lang(),'en');
    assert.equal(await storage(),'{}');
    assert.ok(await $('.post').count()>=8);
    await width(); await shot('en');
    async function audit(){
      const tree=await page.locator('body').ariaSnapshot();
      assert.match(tree,/heading/);
      if(!process.env.AXE_PATH)return;
      await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8')+'\n;void 0');
      const issues=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target]));
      console.log('HTML accessibility',JSON.stringify(issues));
      assert.deepEqual(issues,[]);
    }
    await audit();
    await $('.view').first().click();await $('#next').click();
    assert.match(await $('#original').textContent(),/^Theo Brooks/);
    await $('#prev').click();assert.match(await $('#original').textContent(),/^Mira Chen/);
    await page.keyboard.press('Escape');await $('#order').selectOption('oldest');
    assert.match(await $('.post').first().innerText(),/Lena Birch/);
    await $('#order').selectOption('source');
    await $('#words').fill('light');
    await $('#images').check();
    assert.ok(await $('.post').count()>=2);
    assert.ok(await $('mark').count()>=2);
    await $('#save').click();
    await page.mouse.move(0,0);
    await page.waitForTimeout(120);
    await shot('action');
    await $('#reset').click();
    await $('#saved').click();
    await $('.apply').first().click();
    assert.equal(await $('#words').inputValue(),'light');
    await $('#zh').click();
    assert.equal(await lang(),'zh-CN');
    assert.equal(await $('#words').inputValue(),'light');
    await $('#reset').click();await $('#author').fill('Mira Chen');
    assert.ok(await $('.post').count()>=2);
    await page.mouse.move(0,0);await shot('zh');await audit();
    await page.reload();assert.equal(await lang(),'zh-CN');
    await $('#en').click(); await $('#words').focus();
    await page.keyboard.press('Alt+/');await $('#command').fill('author');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'author');
    await page.keyboard.press('Alt+/');await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'author');
    await $('#paste').click();await $('#input').fill('J | 2026-02-29 | bad');
    const locked=await page.evaluate(()=>{
      document.querySelector('#import').click();
      return document.querySelector('#input').readOnly;
    });
    assert.equal(locked,true,'Lock the submitted draft while parsing');
    await $('body[aria-busy="false"] #problem:not(:empty)').waitFor();
    assert.match(await $('#problem').innerText(),/YYYY-MM-DD/);
    assert.equal(await $('#input').isEditable(),true);
    assert.equal(await $('#input').inputValue(),'J | 2026-02-29 | bad');
    await $('#input').fill(sample);await $('#import').click();await $('#editor').waitFor({state:'hidden'});
    assert.equal(await $('.post').count(),4);
    assert.ok((await $('#results').innerText()).includes('<img'));
    for(const [id,v] of Object.entries({author:'jun',from:'2026-06-08',to:'2026-06-09',phrase:'quiet water',exclude:'West'}))
      await $('#'+id).fill(v);
    await $('#images').check();
    assert.equal(await $('.post').count(),1);
    assert.match(await $('#preview').innerText(),/2026-06-08/);
    await $('#zh').click();
    assert.equal(await $('#phrase').inputValue(),'quiet water');
    await $('.view').first().click();
    assert.equal(await $('#original').textContent(), sample.split('\n')[0]);
    await page.keyboard.press('Escape');
    await $('#save').click();
    assert.doesNotMatch(await storage(),/青石湾|cove|example\.invalid|<img/);
    await $('#to').fill('2026-01-01'); await $('#error:not(:empty)').waitFor();
    assert.equal(await $('.post').count(),0);
    await $('#reset').click(); await $('#words').fill('nothingmatches');
    assert.equal(await $('.post').count(),0); await $('#reset').click();
    await $('#saved').click();await $('.remove').first().click();
    assert.equal(await $('.apply').count(),1);await page.keyboard.press('Escape');
    await $('#paste').click();assert.equal(await $('#input').inputValue(),sample);
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:820,height:650});
    await page.emulateMedia({colorScheme:'dark'});await width();
    await page.evaluate(()=>{document.body.style.zoom='2'});
    await $('#author').fill('VeryLongName'.repeat(15));await width();
    await $('#reset').click();
    await page.evaluate(()=>{document.body.style.zoom=''});
    await page.evaluate(()=>localStorage.setItem('meadow.lang','es'));await page.reload();
    assert.equal(await lang(),'en'); assert.doesNotMatch(await $('#results').innerText(),/青石湾/);
    await width();
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}}));
    await page.reload(); await $('#zh').click();assert.equal(await lang(),'zh-CN');
    await $('#words').fill('light');await $('#save').click();await $('#memory:not(:empty)').waitFor();
    await $('#en').click();assert.equal(await $('#words').inputValue(),'light');await width();
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log('PASS offline, keyboard, import, search, original, privacy, recovery, language, narrow desktop, dark');
  }finally{await ctx.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
