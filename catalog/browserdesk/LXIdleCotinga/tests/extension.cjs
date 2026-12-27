const {launch,shot,audit,assert,fs,path,zoomTest} = require('./common.cjs');
async function test() {
  const dir=path.resolve(process.argv[2] || 'extension');
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions,['tabs']);
  for (const k of ['host_permissions','content_scripts','externally_connectable','optional_permissions'])
    assert.equal(manifest[k],undefined);
  const ctx=await launch(true);
  try {
    const dev=await ctx.browser().newBrowserCDPSession();
    const {id}=await dev.send('Extensions.loadUnpacked',{path:dir});
    const titles=['Alpine trails · Field guide','Ceramic glaze notebook','Tide tables for June',
      'Exhibition floor plan','Studio reading list','North ridge weather','Open sketchbook'];
    await ctx.route('https://*.test/**',route=>{
      const index=Number(new URL(route.request().url()).pathname.slice(1));
      return route.fulfill({contentType:'text/html; charset=utf-8',body:'<title>'+titles[index]+'</title><p>Local fixture</p><input value="untouched">'});
    });
    const internal=ctx.pages()[0];
    await internal.goto('chrome://version/');
    const pages=[];
    for(const [index,host] of ['hiking','ceramics','coast','gallery','books','weather','studio'].entries()){
      const p=await ctx.newPage();
      await p.goto('https://'+host+'.test/'+index);
      pages.push(p);
    }
    const source=pages.at(-1);
    async function action(p){
      await p.bringToFront();
      const info=(await dev.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url===p.url());
      assert.ok(info);
      const next=ctx.waitForEvent('page');
      await dev.send('Extensions.triggerAction',{id,targetId:info.targetId});
      const ui=await next;
      await ui.waitForURL('chrome-extension://'+id+'/**');
      await ui.locator('.row').first().waitFor();
      return ui;
    }
    const ui=await action(source);
    const tabs=()=>ui.evaluate(()=>chrome.tabs.query({currentWindow:true}));
    const before=await tabs();
    const tid=i=>before.find(t=>t.url===pages[i].url()).id;
    const row=i=>ui.locator('[data-id="'+tid(i)+'"]');
    const status=i=>row(i).getAttribute('data-reason');
    assert.equal(await ui.locator('html').getAttribute('lang'),'en');
    assert.equal(await ui.locator('[data-reason="restricted"]').count(),1);
    await ui.evaluate(async ([a,b,c])=>{
      await chrome.tabs.update(a,{pinned:true});
      await chrome.tabs.update(b,{muted:true});
      await chrome.tabs.group({tabIds:[c]});
    },[tid(3),tid(4),tid(5)]);
    await ui.click('#refresh');
    await ui.waitForSelector('[data-reason="pinned"]');
    await ui.click('#age0');
    assert.equal(await status(6),'source');
    assert.equal(await status(4),'muted');
    assert.equal(await status(5),'grouped');
    assert.equal(await ui.locator('input:checked.pick').count(),0);
    for (const i of [0,1,2]) await row(i).locator('.pick').check();
    await ui.click('#zh');
    assert.equal(await ui.locator('input:checked.pick').count(),3);
    await ui.click('#en');
    await ui.click('#review');
    await ui.keyboard.press('Escape');
    assert.equal((await tabs()).some(t=>t.discarded),false);
    await ui.click('#review');
    await audit(ui);
    await shot(ui,'confirmation');
    await ui.evaluate(id=>chrome.tabs.update(id,{pinned:true}),tid(2));
    await ui.click('#confirm');
    await ui.locator('[data-outcome]').first().waitFor();
    const after=await tabs();
    console.log('Results',await ui.locator('#results').innerText());
    assert.deepEqual(after.map(t=>t.url).sort(),before.map(t=>t.url).sort());
    const targets = before.filter(t=>[tid(0),tid(1)].includes(t.id)).map(t=>t.url);
    assert.deepEqual(after.filter(t=>t.discarded).map(t=>t.url).sort(),targets.sort());
    assert.deepEqual(after.filter(t=>!t.discarded).map(t=>t.id).sort(),
      before.filter(t=>!targets.includes(t.url)).map(t=>t.id).sort());
    assert.equal(await ui.locator('[data-outcome="success"]').count(),2);
    assert.equal(await ui.locator('[data-outcome="skipped"]').count(),1);
    assert.equal(await source.inputValue('input'),'untouched');
    await shot(ui,'action');
    await audit(ui);
    await ui.click('#zh');
    const asleep=after.find(t=>t.discarded);
    await ui.evaluate(id=>chrome.tabs.update(id,{active:true}),asleep.id);
    await ui.waitForFunction(async url=>(await chrome.tabs.query({currentWindow:true})).some(t=>
      t.url===url && t.active && !t.discarded && t.status==='complete'),asleep.url);
    const session=await ctx.newCDPSession(ui);
    await session.send('ServiceWorker.enable');
    await session.send('ServiceWorker.stopAllWorkers');
    await session.detach();
    const second=await action(internal);
    assert.equal(await second.locator('html').getAttribute('lang'),'zh-CN');
    assert.ok(await second.locator('[data-reason="restricted"]').count()>=1);
    assert.equal(await second.locator('.pick:checked').count(),0);
    await second.click('#en');
    await ui.waitForFunction(()=>document.documentElement.lang==='en');
    const other=await second.evaluate(async()=>{
      const w=await chrome.windows.create({url:'https://other.test/3',focused:false});
      return w.id;
    });
    await second.click('#refresh');
    await second.waitForFunction(()=>!document.querySelector('#refresh').disabled);
    assert.ok(!(await second.locator('body').innerText()).includes('other.test'));
    assert.ok(await second.evaluate(async id=>(await chrome.tabs.query({windowId:id})).every(t=>!t.discarded),other));
    await second.bringToFront();
    await second.click('#age0');
    const move=second.locator('[data-id="'+tid(6)+'"] .pick');
    await move.check();
    await second.click('#review');
    await second.evaluate(({id,windowId})=>chrome.tabs.move(id,{windowId,index:-1}),{id:tid(6),windowId:other});
    await second.click('#confirm');
    await second.waitForSelector('[data-outcome="skipped"]');
    assert.ok(await second.evaluate(async id=>!(await chrome.tabs.get(id)).discarded,tid(6)));
    await second.evaluate(()=>localStorage.setItem('cotinga.lang','fr'));
    await second.reload();
    await second.waitForSelector('#en');
    assert.equal(await second.locator('html').getAttribute('lang'),'en');
    await second.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await second.reload();
    await second.click('#zh');
    assert.equal(await second.locator('html').getAttribute('lang'),'zh-CN');
    await second.click('#en');
    await second.click('#refresh');
    await second.waitForSelector('.row');
    for(const width of [960,1280,1440]) for(const scale of [1,1.25,2]) {
      await second.setViewportSize({width:Math.floor(width/scale),height:Math.floor(900/scale)});
      for(const lang of ['zh','en']){
        await second.click('#'+lang);
        assert.ok(await second.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
      }
    }
    // Separate error-path check after the unmodified live workflow above.
    // The synthetic rejection never touches a browser tab.
    await second.setViewportSize({width:1280,height:800});
    await zoomTest(second);
    await second.click('#age0');
    await second.locator('.pick:enabled').first().check();
    await second.click('#review');
    await second.evaluate(()=>{
      const real=Live.discard;
      Live.discard=()=>new Promise((resolve,reject)=>{
        window.releaseFailure=()=>{ Live.discard=real; reject(Error('Rejected for test')); };
      });
    });
    await second.click('#confirm');
    await second.waitForFunction(()=>!!window.releaseFailure);
    assert.equal(await second.isDisabled('#review'),true);
    assert.equal(await second.isDisabled('#refresh'),true);
    await shot(second,'busy');
    await second.evaluate(()=>window.releaseFailure());
    await second.waitForSelector('[data-outcome="failed"]');
    await shot(second,'failure');
    await second.click('#refresh');
    await second.waitForFunction(()=>!document.querySelector('#refresh').disabled);
    assert.equal(await second.locator('[data-outcome]').count(),0);
    console.log('PASS original manifest, toolbar, discard, wake, worker restart, protected tabs, moved tabs, windows, languages and reflow');
  } finally { await ctx.close(); }
}
test().catch(e=>{console.error(e);process.exitCode=1});
