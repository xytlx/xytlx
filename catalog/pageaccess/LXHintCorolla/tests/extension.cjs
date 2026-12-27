// Exercises Chrome's toolbar action through CDP. No mock permissions or injected substitute.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const [,,folder,channel='msedge']=process.argv
const qa=process.env.COROLLA_QA
async function run(){
  assert.ok(fs.existsSync(path.join(folder,'manifest.json')),'Missing unpacked extension')
  const profile=fs.mkdtempSync(path.join(qa||os.tmpdir(),'reader-'+channel+'-'))
  const context=await chromium.launchPersistentContext(profile,{channel,headless:true,
    viewport:{width:1440,height:900},locale:'zh-CN',ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging','--disable-background-networking','--no-first-run']})
  try{
    context.setDefaultTimeout(30000)
    const errors=[], traffic=[]
    await context.route('**/*',async r=>{
      if(r.request().isNavigationRequest() && r.request().url().startsWith('https://journal.test/')){
        await r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'journal.html'),'utf8')})
      }else{traffic.push(r.request().url());await r.abort()}
    })
    await context.setOffline(true)
    const browser=context.browser(), cdp=await browser.newBrowserCDPSession()
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:path.resolve(folder)})
    const match=w=>w.url().startsWith('chrome-extension://'+id+'/')
    const worker=context.serviceWorkers().find(match)||await context.waitForEvent('serviceworker',{predicate:match})
    assert.ok(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()),'Toolbar handler is not ready')
    const page=context.pages()[0]||await context.newPage()
    const other=await context.newPage()
    await other.goto('https://journal.test/other')
    await page.goto('https://journal.test/feed')
    await page.bringToFront()
    const action=async p=>{
      await p.bringToFront()
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})
      const target=targetInfos.find(t=>t.url===p.url())
      assert.ok(target,JSON.stringify(targetInfos.map(t=>[t.type,t.url.slice(0,45)])))
      await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId})
    }
    page.on('pageerror',e=>errors.push(e.message))
    const host=page.locator('[data-lx-corolla]')
    const key=k=>page.keyboard.press(k)
    const focus=async sel=>await page.focus(sel)
    const at=async id=>await page.waitForFunction(id=>document.activeElement.id===id,id)
    const active=async()=>page.evaluate(()=>document.activeElement.id)
    await focus('#origin')
    assert.equal(await host.count(),0)
    await action(page);await host.waitFor({state:'attached'});await at('a')
    assert.equal(await other.locator('[data-lx-corolla]').count(),0)
    assert.equal(await host.getAttribute('lang'),'en')
    assert.equal(await host.locator('#count').textContent(),'01 / 06')
    const audit=async()=>{
      if(!process.env.AXE_PATH)return
      if(!await page.evaluate(()=>!!window.axe))await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'))
      const problems=await page.evaluate(async()=>{
        const host=document.querySelector('[data-lx-corolla]')
        return (await axe.run(host)).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])
      })
      assert.deepEqual(problems,[])
    }
    await audit()
    await key('j');await at('b');await key('m');await key('j');await at('c')
    await page.waitForFunction(()=>document.querySelector('[data-lx-corolla]').shadowRoot.querySelector('#ring').getBoundingClientRect().height>50)
    if(qa)await page.screenshot({path:path.join(qa,'action.png'),animations:'disabled'})
    await page.evaluate(()=>document.querySelector('footer').style.display='none')
    for(const zoom of [1.25,2,1]){
      await worker.evaluate(async z=>{
        const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true})
        await chrome.tabs.setZoom(tab.id,z)
      },zoom)
      await page.waitForFunction(z=>Math.abs(devicePixelRatio-z)<.02,zoom)
      await key('End');await at('f')
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
      const bounds=await page.evaluate(()=>{
        const root=document.querySelector('[data-lx-corolla]').shadowRoot
        const box=id=>root.querySelector(id).getBoundingClientRect()
        const article=document.activeElement.getBoundingClientRect(), panel=box('#panel')
        const overlap=Math.min(article.bottom,panel.bottom)-Math.max(article.top,panel.top)
        return {fits:panel.left>=0&&panel.right<=innerWidth+1&&panel.bottom<=innerHeight+1,
          visible:article.right<panel.left||article.left>panel.right||overlap<=0,
          aligned:Math.abs(box('#ring').top-article.top+4)<1.1}
      })
      assert.deepEqual(bounds,{fits:true,visible:true,aligned:true},channel+' at '+zoom+'x')
      await key('b');await at('b')
    }
    await page.evaluate(()=>document.querySelector('footer').style.display='')
    await key('k');await at('a')
    await key('j');await key('Home');await at('a')
    await page.evaluate(()=>{const e=document.createElement('article');e.id='new';e.textContent='Extra';document.querySelector('main').prepend(e)})
    await key('b');await at('b')
    await key('s');await at('a')
    await key('Shift+j');await key('Alt+j')
    assert.equal(await active(),'a')
    assert.ok(await page.evaluate(()=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'j',isComposing:true,bubbles:true,cancelable:true}))))
    for(const sel of ['#input','#edit','#reply','#combo','#like','#link']){
      await focus(sel); await key('j'); assert.equal(await active(),sel.slice(1))
    }
    await focus('#input');await key('Escape');assert.equal(await host.count(),1)
    await focus('#a');await key('b');await at('b')
    await page.evaluate(()=>document.querySelector('#b').remove())
    await page.waitForFunction(()=>document.querySelector('[data-lx-corolla]').shadowRoot.querySelector('#count').textContent==='03 / 06')
    await key('b');assert.match(await host.locator('#status').textContent(),/gone/i)
    await key('j');await at('d')
    await key('g');await key('ArrowDown');await key('Enter')
    await at('li1');await key('j');await at('li2')
    await host.locator('#zh').click()
    assert.equal(await host.getAttribute('lang'),'zh-CN')
    await audit()
    await key('k');await at('li1')
    await key('Escape');await at('origin')
    assert.equal(await host.count(),0)
    assert.equal(await page.locator('article[tabindex]').count(),0)
    assert.deepEqual(await page.evaluate(()=>window.actions),[])
    await action(page);await host.waitFor({state:'attached'})
    assert.equal(await host.getAttribute('lang'),'zh-CN')
    await action(page);await host.waitFor({state:'detached'})
    await worker.evaluate(()=>chrome.storage.local.set({language:'bad'}))
    await page.evaluate(()=>document.querySelector('main').replaceChildren())
    await action(page);await host.waitFor({state:'attached'})
    assert.equal(await host.getAttribute('lang'),'en')
    assert.match(await host.locator('#status').textContent(),/no posts/i)
    await page.evaluate(()=>{const e=document.createElement('article');e.id='late';e.textContent='Added';document.querySelector('main').append(e)})
    await key('Home');await at('late');await key('Escape')
    await page.goto('chrome://version/')
    await action(page)
    await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true})
      const until=Date.now()+5000
      while(Date.now()<until){
        if(await chrome.action.getBadgeText({tabId:tab.id})==='!' &&
          /regular/.test(await chrome.action.getTitle({tabId:tab.id})))return
      }
      throw Error('No restricted page feedback')
    })
    await page.goto('https://journal.test/retry');await action(page);await at('a')
    assert.equal(await other.locator('[data-lx-corolla]').count(),0)
    assert.deepEqual(errors,[]);assert.deepEqual(traffic,[])
    console.log(channel,browser.version(),'PASS MV3 toolbar, real focus, dynamic DOM, return, isolation, errors and recovery')
  }finally{await context.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
