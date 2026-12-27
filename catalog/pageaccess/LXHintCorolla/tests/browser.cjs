// Desktop-only. Set COROLLA_QA to an existing directory to capture the two views.
const {chromium}=require('playwright')
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const [, , file, channel='msedge']=process.argv
const shots=process.env.COROLLA_QA
async function run(){
  assert.ok(fs.existsSync(file),'Missing standalone reader')
  const browser=await chromium.launch({channel,headless:true})
  try {
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}})
    const page=await ctx.newPage(), errors=[], requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
    page.setDefaultTimeout(8000)
    const click=s=>page.locator(s).click()
    const press=k=>page.keyboard.press(k)
    const lang=()=>page.locator('html').getAttribute('lang')
    const at=async n=>assert.equal(await page.locator('article[aria-current="true"]').getAttribute('data-post'),String(n))
    const url=pathToFileURL(file).href
    await page.goto(url)
    assert.match(await page.title(),/LXHintCorolla/)
    assert.equal(await lang(),'en')
    assert.equal(await page.evaluate(()=>localStorage.length),0)
    await at(1)
    if(shots)await page.screenshot({path:path.join(shots,'en.png')})
    const audit=async()=>{
      if(!process.env.AXE_PATH)return
      if(!await page.evaluate(()=>!!window.axe))await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'))
      const issues=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]))
      assert.deepEqual(issues,[])
    }
    await audit()
    for(const k of ['j','m','End','b'])await press(k)
    await at(2)
    await press('j'); await click('#zh'); await at(3)
    assert.equal(await lang(),'zh-CN')
    await press('b');await at(2)
    await page.mouse.wheel(0,-1500)
    await page.waitForFunction(()=>scrollY===0)
    if(shots)await page.screenshot({path:path.join(shots,'zh.png'),animations:'disabled'})
    await audit()
    await press('s');await at(1)
    await press('Escape');await press('j');await at(1)
    await press('Enter');await press('j');await at(2)
    await press('k');await at(1)
    await press('End');await press('Home');await at(1)
    await click('#motion');assert.equal(await page.locator('#motion').getAttribute('aria-pressed'),'false')
    await click('#install');assert.ok(await page.locator('#guide').isVisible());await audit();await press('Escape')
    await click('#paste'); await click('#apply')
    assert.ok(await page.locator('#error').isVisible())
    await audit()
    const text='陆地\n\n<script>alert(1)</script>\n\nWater'
    await page.fill('textarea',text);await press('j')
    await click('#apply');await at(1)
    assert.equal(await page.locator('article').count(),3)
    await press('j');await press('m');await click('#en');await at(2)
    assert.ok((await page.locator('article').nth(1).innerText()).includes('<script>alert(1)</script>'))
    await click('#sample');await at(1);await click('#paste')
    assert.equal(await page.inputValue('textarea'),text+'j')
    await page.setInputFiles('#file',{name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from([255,0])})
    await page.waitForSelector('#error:visible')
    assert.equal(await page.inputValue('textarea'),text+'j')
    await page.setInputFiles('#file',{name:'journal.txt',mimeType:'text/plain',buffer:Buffer.from('A\nB\nC')})
    await page.waitForFunction(()=>document.querySelector('textarea').value==='A\nB\nC')
    await click('#lines');await click('#apply');await press('End');await at(3)
    await click('#zh');await page.reload();assert.equal(await lang(),'zh-CN')
    await page.evaluate(()=>localStorage.setItem('LXHintCorolla.lang','bogus'))
    await page.reload();assert.equal(await lang(),'en')
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}))
    await page.reload();await click('#zh');assert.equal(await lang(),'zh-CN')
    await click('#en');assert.equal(await lang(),'en')
    for(const width of [960,1280,1440])for(const zoom of [1,1.25,2]){
      await page.setViewportSize({width,height:900})
      await page.evaluate(z=>document.documentElement.style.zoom=z,zoom)
      for(const id of ['zh','en']){
        await click('#'+id);await press('j');await at(2)
        const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2 &&
          [...document.querySelectorAll('button,article')].every(b=>b.scrollWidth<=b.clientWidth+2))
        assert.ok(await fits(),id+' overflow '+width+' '+zoom)
        await click('#paste');assert.ok(await fits());await press('Escape')
        await click('#install');assert.ok(await fits());await press('Escape')
        await press('Home');await at(1)
      }
    }
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
    console.log(channel,browser.version(),'PASS file reader, bilingual, import, blocked storage, 18 desktop layouts, offline. axe:',!!process.env.AXE_PATH)
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
