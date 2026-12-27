'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]),channel=process.argv[3]||'chrome';
const out=process.env.QA_OUT;
(async()=>{
  const profile=fs.mkdtempSync(path.join(process.env.QA_PROFILES||os.tmpdir(),'finch-'));
  const c=await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging','--disable-background-networking']});
  try{
    const b=c.browser(),cdp=await b.newBrowserCDPSession();
    console.log(channel,b.version());
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const sw=c.serviceWorkers().find(w=>w.url().includes(id))||await c.waitForEvent('serviceworker',{predicate:w=>w.url().includes(id),timeout:7000});
    const info=await sw.evaluate(()=>chrome.runtime.getManifest());
    assert.equal(info.manifest_version,3);
    assert.equal(info.name,'LXHoverFinchlet');
    assert.deepEqual(info.permissions.sort(),['activeTab','scripting','storage']);
    for (const k of ['host_permissions','content_scripts','commands'])assert.ok(!info[k]);
    const errors=[];
    c.on('weberror',e=>errors.push(e.error().message));
    await c.route('**/*',r=>{
      if(r.request().url().startsWith('file:')&&process.env.QA_HTML)return r.continue();
      if(r.request().url()==='https://outdoors.test/')return r.fulfill({path:path.join(__dirname,'trail.html'),contentType:'text/html'});
      errors.push(r.request().url());return r.abort();
    });
    const other=c.pages()[0];await other.goto('https://outdoors.test/#other');
    const p=await c.newPage();p.setDefaultTimeout(5000);
    await p.goto('https://outdoors.test/');
    async function invoke(){
      await p.bringToFront();
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const {targetId}=targetInfos.find(t=>t.url===p.url());
      await cdp.send('Extensions.triggerAction',{id,targetId});
    }
    const host=p.locator('[data-lx-finch]');
    const keys=host.locator('[data-key]');
    const key=k=>p.keyboard.press(k);
    const badge=async()=> (await sw.evaluate(async()=>{
      const [t]=await chrome.tabs.query({active:true,currentWindow:true});
      return [await chrome.action.getBadgeText({tabId:t.id}),await chrome.action.getTitle({tabId:t.id})];
    }));
    await key('a');assert.equal(await host.count(),0);
    await invoke();await keys.first().waitFor();
    assert.equal(await other.locator('[data-lx-finch]').count(),0);
    assert.equal(await host.getAttribute('lang'),'en');
    assert.equal(await keys.count(),5);
    assert.equal(new Set(await keys.allTextContents()).size,5);
    await key('Control+a');
    assert.ok(await p.evaluate(()=>getSelection().toString().includes('Ridge Atlas')));
    await p.evaluate(()=>getSelection().removeAllRanges());await key('Shift+a');
    await p.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'a',isComposing:true,bubbles:true})));
    assert.equal(await p.isVisible('#routes'),false);
    await key('a');await p.waitForSelector('#routes');
    await host.getByText(/Follow the ridge/).waitFor();
    if(out)await p.screenshot({path:path.join(out,'action.png')});
    await host.getByText('简体中文',{exact:true}).click();
    assert.equal(await host.getAttribute('lang'),'zh-CN');
    await host.getByText(/Follow the ridge/).waitFor();
    await key('Escape');await host.waitFor({state:'detached'});
    assert.deepEqual(await p.evaluate(()=>window.events),['enter','leave']);
    await invoke();await keys.first().waitFor();assert.equal(await host.getAttribute('lang'),'zh-CN');
    await key('s');await host.getByText(/Early light/).waitFor();
    await invoke();await host.getByText(/Early light/).waitFor({state:'hidden'});
    assert.equal(await host.count(),1);
    await p.evaluate(()=>document.querySelector('#guards').hidden=false);
    await p.focus('input[type=text]');await key('a');
    assert.equal(await p.inputValue('input[type=text]'),'a');
    assert.equal(await keys.count(),5);
    assert.equal(await p.isVisible('#routes'),false);
    await p.focus('[contenteditable]');await key('a');
    assert.equal(await p.isVisible('#routes'),false);
    await p.evaluate(()=>{document.activeElement.blur();document.querySelector('#guards').hidden=true;scrollTo(0,0)});
    // Read geometry atomically in the same frame as the page element.
    // J has enough headroom to move the full 24 px, unlike the top row.
    const aligned=offset=>{
      const cap=document.querySelector('[data-lx-finch]').shadowRoot.querySelector('[data-key=J]');
      const link=document.querySelector('footer a');
      const rect=cap?.getBoundingClientRect();
      return scrollY===offset&&rect?.width>0&&Math.abs(rect.bottom-link.getBoundingClientRect().top)<2;
    };
    await p.waitForFunction(aligned,0);
    await p.evaluate(()=>scrollBy(0,24));
    await p.waitForFunction(aligned,24);
    await p.evaluate(()=>{
      scrollTo(0,0);
      const deck=document.createElement('div');
      deck.style='position:fixed;top:300px;left:5px;z-index:99';
      for(let i=0;i<24;i++){const a=document.createElement('button');a.textContent='T'+i;a.title='Mark '+i;deck.append(a)}
      document.body.append(deck);
    });
    await keys.nth(11).waitFor();
    await key('ArrowRight');await key('a');
    await host.getByText('Mark 7',{exact:true}).waitFor();
    await key('Escape');
    assert.equal(p.url(),'https://outdoors.test/');
    assert.ok(!(await p.evaluate(()=>events.some(x=>x==='click'||x==='submit'))));
    await p.evaluate(()=>document.body.replaceChildren());
    await invoke();await host.getByText(/没有可用/).waitFor();
    await key('Escape');
    await p.goto('chrome://version/');
    await invoke();

    const until=Date.now()+5000;
    while((await badge())[0]!=='!' && Date.now()<until) await p.evaluate(()=>new Promise(requestAnimationFrame));
    assert.match((await badge())[1],/普通网页/);
    await p.goto('https://outdoors.test/');
    await sw.evaluate(()=>chrome.storage.local.set({lang:'broken'}));
    await invoke();await keys.first().waitFor();
    assert.equal(await host.getAttribute('lang'),'en');
    assert.equal((await badge())[0],'');
    await key('a');await p.waitForSelector('#routes');
    await key('a');await p.waitForSelector('#routes',{state:'hidden'});
    assert.deepEqual(await p.evaluate(()=>events),['enter','leave']);
    // The top-left key must not sit on top of a link's text.
    const cap=await host.evaluate(n=>n.shadowRoot.querySelector('[data-key=A]').getBoundingClientRect().bottom);
    const top=await p.locator('#walk').evaluate(n=>n.getBoundingClientRect().top);
    assert.ok(cap<=top+2,'keycap over label');
    await p.evaluate(()=>{document.querySelector('#walk').style.display='none'});
    await p.waitForFunction(()=>document.querySelector('[data-lx-finch]').shadowRoot.querySelectorAll('[data-key]').length===4);
    await p.evaluate(()=>{document.querySelector('#walk').style.display=''});
    await keys.nth(4).waitFor();
    const english=host.getByText('English',{exact:true});
    await english.focus();await key('Tab');
    assert.equal(await host.evaluate(n=>n.shadowRoot.activeElement?.textContent),'简体中文');
    await key('Enter');
    assert.equal(await host.getAttribute('lang'),'zh-CN');
    await english.click();
    assert.equal(await host.getAttribute('lang'),'en');
    await key('Escape');
    // Simulate an unavailable preference store only in this test's isolated world.
    await sw.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
        chrome.storage.local.get=chrome.storage.local.set=async()=>{throw Error('Unavailable')};
      }});
    });
    await invoke();await keys.first().waitFor();
    await host.getByText('简体中文',{exact:true}).click();
    await host.getByText(/仅本次/).waitFor();
    await key('a');await p.waitForSelector('#routes');
    await key('Escape');await host.waitFor({state:'detached'});
    await p.goto('https://outdoors.test/#zoom');await p.reload();
    await invoke();await keys.first().waitFor();
    async function zoom(factor){
      const measured=await sw.evaluate(async value=>{
        const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
        await chrome.tabs.setZoom(tab.id,value);
        return chrome.tabs.getZoom(tab.id);
      },factor);
      assert.ok(Math.abs(measured-factor)<0.01);
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    }
    for(const factor of [1.25,2,1]){
      await zoom(factor);
      const width=await p.evaluate(()=>innerWidth);
      console.log('page zoom',factor,width);
      assert.ok(Math.abs(width-1440/factor)<2);
      const bar=await host.locator('.bar').boundingBox();
      assert.ok(bar.x>=0&&bar.x+bar.width<=width);
      await key('a');await host.getByText(/Follow the ridge/).waitFor();
      const note=await host.locator('.note').boundingBox();
      assert.ok(note.x>=0&&note.x+note.width<=width);
      await key('a');
    }
    await key('Escape');
    if(process.env.QA_HTML){
      await p.goto(require('node:url').pathToFileURL(process.env.QA_HTML).href);
      for(const factor of [1.25,2,1]){
        await zoom(factor);
        for(const language of ['zh','en']){
          await p.click('#'+language);
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        }
        console.log('file zoom',factor,await p.evaluate(()=>innerWidth));
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS real action, current tab, JS enter/leave, guards, paging, cleanup, blocked and recovery');
  }finally{await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
