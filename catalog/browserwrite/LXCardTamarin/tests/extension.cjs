'use strict';
const {session,channel,input,save,audit,assert,photo,fs}=require('./common.cjs');
const site='<title>Gallery</title><label>Image description<textarea id="alt">Before</textarea></label><input type=password aria-label="Photo description"><input type=text aria-label="Alt text" maxlength=4><textarea readonly></textarea><input type=text name=username><button type=submit>Save</button>';
async function run(){
  assert.ok(fs.existsSync(input+'/manifest.json'),'missing MV3 build');
  const ctx=await session(true);
  try{
    const net=[];await ctx.route(/^https?:/,route=>{
      if(route.request().url().startsWith('https://gallery.test/'))return route.fulfill({contentType:'text/html',body:site});
      net.push(route.request().url());return route.abort();
    });
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:input});
    const other=ctx.pages()[0];await other.goto('https://gallery.test/other');
    const tab=await ctx.newPage();await tab.goto('https://gallery.test/edit');
    await tab.evaluate(()=>{
      const form=document.createElement('form');form.append(...document.body.childNodes);document.body.append(form);
      window.events=[];
      for(const type of ['input','submit'])form.addEventListener(type,e=>{window.events.push(e.type);if(type==='submit')e.preventDefault()});
    });
    await ctx.setOffline(true);
    const open=async page=>{
      await page.bringToFront();
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const targetInfo=targetInfos.find(t=>t.url===page.url());
      assert.ok(targetInfo,'missing browser tab for '+page.url());
      const [p]=await Promise.all([
        ctx.waitForEvent('page'),
        cdp.send('Extensions.triggerAction',{id,targetId:targetInfo.targetId})
      ]);
      await p.waitForURL('chrome-extension://'+id+'/**');
      await p.setViewportSize({width:1440,height:900});
      await p.waitForSelector('#draft');assert.match(await p.title(),/LXCardTamarin/);
      return p;
    };
    const p=await open(tab);
    const click=id=>p.locator('#'+id).click();
    const value=()=>tab.inputValue('#alt');
    const choose=async(index=1)=>{await p.selectOption('#target',{index});await p.waitForFunction(()=>document.querySelector('#target').dataset.ready==='yes')};
    await p.waitForSelector('#target option:nth-child(3)',{state:'attached'});
    assert.equal(await p.locator('#target option').count(),3);
    assert.equal(await p.locator('#target option').nth(1).innerText(),'1 · Image description');
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    await choose();await p.check('#review');
    await click('preview');assert.equal(await value(),'Before');
    await click('apply');await p.waitForSelector('#outcome[data-code="filled"]');
    assert.equal(await value(),await p.inputValue('#draft'));assert.equal(await other.inputValue('#alt'),'Before');
    assert.deepEqual(await tab.evaluate(()=>window.events),['input']);
    await save(p,'action');await audit(p);
    await click('undo');await p.waitForSelector('#outcome[data-code="undone"]');assert.equal(await value(),'Before');
    await click('closePreview');
    await p.setInputFiles('#files',await photo(p,[[270,'Sailboats.'],[0x110,'secret model']]));
    await p.waitForFunction(()=>document.querySelector('#draft').value==='Sailboats.');
    await click('zh');await click('en');assert.equal(await p.inputValue('#draft'),'Sailboats.');
    await p.check('#review');await choose();await click('preview');
    await tab.fill('#alt','Changed');await click('apply');
    await p.waitForSelector('#outcome[data-code="changed"]');assert.equal(await value(),'Changed');
    await click('closePreview');await choose(2);await click('preview');await click('apply');
    await p.waitForSelector('#outcome[data-code="limit"]');await click('closePreview');
    await choose();await click('preview');await click('apply');await p.waitForSelector('#outcome[data-code="filled"]');
    assert.equal(await value(),'Sailboats.');
    await tab.fill('#alt','Later');await click('undo');await p.waitForSelector('#outcome[data-code="changed"]');
    assert.equal(await value(),'Later');await click('closePreview');
    await choose();await click('preview');
    await tab.evaluate(()=>{const old=document.querySelector('#alt');old.replaceWith(old.cloneNode(true))});
    await click('apply');await p.waitForSelector('#outcome[data-code="changed"]');
    await click('closePreview');await click('refresh');await p.waitForSelector('#target:enabled');
    await choose();await click('preview');await other.bringToFront();await click('apply');
    await p.waitForSelector('#outcome[data-code="inactive"]');assert.equal(await other.inputValue('#alt'),'Before');
    await click('closePreview');await click('zh');await p.close();
    await tab.goto(channel==='chrome'?'chrome://version':'edge://version');
    const restricted=await open(tab);await restricted.waitForSelector('#notice[data-code="restricted"]');
    assert.equal(await restricted.locator('html').getAttribute('lang'),'zh-CN');
    assert.ok(await restricted.isDisabled('#preview'));
    await restricted.evaluate(()=>localStorage.setItem('LXCardTamarin.lang','bad'));
    await restricted.reload();await restricted.waitForSelector('#notice[data-code="restricted"]');
    assert.equal(await restricted.locator('html').getAttribute('lang'),'en');
    await restricted.close();await other.bringToFront();
    const next=await open(other);
    await next.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await next.reload();await next.waitForSelector('#target:enabled');
    await next.click('#zh');assert.equal(await next.locator('html').getAttribute('lang'),'zh-CN');
    await next.click('#en');await next.check('#review');
    await next.selectOption('#target',{index:1});await next.click('#preview');
    await next.click('#apply');await next.waitForSelector('#outcome[data-code="filled"]');
    assert.equal(await other.inputValue('#alt'),await next.inputValue('#draft'));
    assert.deepEqual(net,[]);
    console.log('PASS MV3 toolbar, real fill, undo, race checks, page isolation and restricted page');
  }finally{await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
