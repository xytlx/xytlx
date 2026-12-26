const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||'extension');
const channel=process.argv[3]||'chrome';

const block=(method,name,summary,id)=>`
<div class="opblock" id="${id}">
  <div class="opblock-summary">
    <span class="opblock-summary-method">${method}</span>
    <span class="opblock-summary-path"><span>${name}</span></span>
    <span class="opblock-summary-description">${summary}<input value="not-indexed"><textarea>never-index</textarea><span hidden>secret-field</span></span>
  </div>
  <div class="opblock-description-wrapper"><div class="opblock-description">Estimated range</div></div>
  <table class="parameters"><tr data-param-name="distance" data-param-in="query"><td>
    <div class="parameter__type">integer</div><input value="not-indexed">
  </td></tr></table>
</div>`;
const first=block('GET','/stations','List monitoring stations','list');
const last=block('GET','/stations/{stationId}/tides','Read tide predictions','tides');
const fixture=`<!doctype html><html><title>Fixture</title><style>.opblock{padding:30px}</style>
<div class="swagger-ui"><h1 class="info"><span class="title">Tidewatch API<small><pre class="version">2.4.0</pre></small></span></h1>
<div class="opblock-tag-section"><h2 class="opblock-tag" data-tag="Stations"><span>Stations</span></h2>
${first}<form>${first}</form><div contenteditable>${first}</div><div hidden>${first}</div>
<div class="auth-container">${first}</div><div style="height:2300px"></div>${last}
<div style="height:1200px"></div></div>
<div class="models"><div class="model-container" id="schema"><span class="model-title__text">Station</span></div>
<section class="json-schema-2020-12"><div class="json-schema-2020-12-head"><strong class="json-schema-2020-12__title">Observation</strong></div></section></div>
</div></html>`;
// loadUnpacked returns an ID before the MV3 worker necessarily has a listener.
// Observe this exact worker, including when Playwright already reported it.
async function waitUntilClickable(ctx,id,script){
  const url='chrome-extension://'+id+'/'+script;
  const matches=worker=>worker.url()===url;
  const worker=ctx.serviceWorkers().find(matches) ||
    await ctx.waitForEvent('serviceworker',{predicate:matches});
  let timer;
  try{
    const state=await Promise.race([
      worker.evaluate(async()=>{
        const reg=self.registration;
        const sw=reg.active || reg.waiting || reg.installing;
        if(!sw)throw Error('The extension worker has no registration');
        if(sw.state!=='activated'){
          await new Promise((resolve,reject)=>{
            function changed(){
              if(sw.state==='activated')resolve();
              if(sw.state==='redundant')reject(Error('Installation was abandoned'));
            }
            sw.addEventListener('statechange',changed);
            changed();
          });
        }
        return {
          id:chrome.runtime.id, state:sw.state,
          listener:chrome.action.onClicked.hasListeners(),
          enabled:await chrome.action.isEnabled()
        };
      }),
      new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('MV3 worker activation timed out')),9000);
      })
    ]);
    assert.deepEqual(state,{id,state:'activated',listener:true,enabled:true});
    console.log('First action ready: activated worker, click listener and enabled toolbar');
  }finally{clearTimeout(timer);}
}

async function run(){
  assert.ok(fs.existsSync(path.join(dir,'manifest.json')),'Missing extension manifest');
  const mv=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.equal(mv.manifest_version,3);
  assert.deepEqual(mv.permissions.sort(),['activeTab','scripting']);
  assert.ok(!mv.host_permissions && !mv.content_scripts);
  const ctx=await chromium.launchPersistentContext('',{
    channel,headless:true,locale:'zh-CN',offline:true,viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging']
  });
  try{
    ctx.setDefaultTimeout(9000);
    const browser=ctx.browser(),cdp=await browser.newBrowserCDPSession();
    let id;
    const received=[],errors=[];
    await ctx.route(/^https?:/,async route=>{
      if(route.request().isNavigationRequest() && route.request().url().startsWith('https://docs.invalid/')){
        return route.fulfill({contentType:'text/html',body:fixture});
      }
      received.push(route.request().url());
      await route.abort();
    });
    const other=ctx.pages()[0];
    await other.goto('https://docs.invalid/other');
    const tab=await ctx.newPage();
    await tab.goto('https://docs.invalid/main');
    async function open(page) {
      await page.bringToFront();
      const tabs=(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos;
      const hit=tabs.find(t=>t.url===page.url());
      assert.ok(hit,'The requested source tab must exist');
      if(!id){
        // Prepare the synthetic tabs first so navigation cannot hide startup races.
        ({id}=await cdp.send('Extensions.loadUnpacked',{path:dir}));
        assert.equal(mv.action.default_state,'disabled','Do not offer a click before installation is ready');
        await waitUntilClickable(ctx,id,mv.background.service_worker);
        assert.equal(ctx.pages().length,2,'Installation must not open a workspace');
        assert.equal(await page.evaluate(()=>scrollY),0);
      }
      const [ui]=await Promise.all([
        ctx.waitForEvent('page'),
        cdp.send('Extensions.triggerAction',{id,targetId:hit.targetId})
      ]);
      ui.on('pageerror',err=>errors.push(err.message));
      await ui.waitForURL('chrome-extension://'+id+'/**');
      assert.equal(new URL(ui.url()).pathname,'/index.html');
      await ui.waitForSelector('body[data-ready]');
      return ui;
    }
    const html=await tab.locator('body').innerHTML();
    const ui=await open(tab);
    assert.equal(ctx.pages().filter(p=>p.url().startsWith('chrome-extension://'+id+'/index.html#')).length,1,
      'The first toolbar invocation opens exactly one workspace');
    assert.equal(await ui.getAttribute('html','lang'),'en');
    assert.equal(await ui.locator('.result').count(),2,await ui.innerText('body'));
    assert.doesNotMatch(await ui.innerText('body'),/not-indexed|never-index|secret-field/);
    for(const needle of ['not-indexed','never-index','secret-field']){
      await ui.fill('#query',needle);
      assert.equal(await ui.locator('.result').count(),0);
    }
    await ui.fill('#query','estimated distance');
    assert.equal(await ui.locator('.result').count(),2);
    assert.match(await ui.innerText('#detail'),/integer/);
    await ui.fill('#query','');
    await ui.click('#models');
    assert.equal(await ui.locator('.result').count(),2);
    assert.match(await ui.innerText('#detail'),/Station/);
    await ui.click('#jump');
    await tab.waitForFunction(()=>document.querySelector('#schema').getBoundingClientRect().bottom<=innerHeight);
    await ui.bringToFront();
    await ui.click('#ops');
    await ui.click('#import');
    await ui.fill('#paste','{"openapi":"3.1.0","paths":{"/else":{"get":{}}}}');
    await ui.click('#load');
    await ui.waitForSelector('#load:enabled');
    assert.match(await ui.innerText('#error'),/match/i);
    const spec=require('../extension/sample.js');
    await ui.fill('#paste',JSON.stringify({...spec,info:{title:'Tidewatch API',version:'3.0.0'}}));
    await ui.click('#load');
    await ui.waitForSelector('#load:enabled');
    assert.match(await ui.innerText('#error'),/match/i);
    await ui.fill('#paste',JSON.stringify(spec));
    await ui.click('#load');
    await ui.waitForSelector('#importer',{state:'hidden'});
    await ui.fill('#query','/forecasts');
    assert.ok(await ui.locator('.result').count());
    assert.equal(await ui.locator('#jump').count(),0);
    assert.match(await ui.innerText('#detail'),/#\/paths/);
    await ui.fill('#query','station');
    await ui.selectOption('#method','GET');
    await ui.selectOption('#tag','Stations');
    await ui.locator('.result').filter({hasText:'/tides'}).first().click();
    await ui.click('#jump');
    await tab.waitForFunction(()=>document.querySelector('#tides').getAnimations().length>0);
    const target=await tab.locator('#tides').boundingBox();
    console.log('Jump geometry',target,'scroll',await tab.evaluate(()=>scrollY));
    assert.ok(target.y>=0 && target.y+target.height<=900);
    assert.ok(await tab.evaluate(()=>scrollY>1600));
    assert.equal(await other.evaluate(()=>scrollY),0);
    assert.equal(await tab.locator('body').innerHTML(),html);
    assert.equal(await tab.locator('input').first().inputValue(),'not-indexed');
    await ui.bringToFront();
    await ui.waitForFunction(()=>document.querySelector('#message').textContent.includes('highlighted'));
    if(process.env.SNAP_DIR) await ui.screenshot({path:path.join(process.env.SNAP_DIR,'action.png')});
    for(const factor of [1.25,2,1]){
      await ui.evaluate(async value=>{
        const tab=await chrome.tabs.getCurrent();
        await chrome.tabs.setZoom(tab.id,value);
      },factor);
      await ui.waitForFunction(value=>Math.abs(devicePixelRatio-value)<0.02,factor);
      assert.ok(await ui.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await ui.click('#zh');
    assert.equal(await ui.getAttribute('html','lang'),'zh-CN');
    const second=await open(other);
    assert.equal(await second.getAttribute('html','lang'),'zh-CN');
    await second.click('#en');
    await ui.waitForSelector('html[lang="en"]');
    await second.close();
    await ui.bringToFront();
    await ui.click('#en');
    await tab.evaluate(()=>document.querySelector('#tides').remove());
    await ui.click('#jump');
    await ui.waitForSelector('#message[data-error=true]');
    await ui.click('#refresh');
    await ui.waitForSelector('#jump',{state:'detached'});
    await tab.reload();
    await ui.click('#refresh');
    await ui.waitForSelector('#message[data-error=true]');
    const restricted=await ctx.newPage();
    await restricted.goto('chrome://extensions/');
    const denied=await open(restricted);
    await denied.waitForSelector('#message[data-error=true]');
    assert.equal(await denied.locator('.result').count(),0);
    assert.deepEqual(received,[]);
    assert.deepEqual(errors,[]);
    console.log(channel,browser.version(),'MV3 button, isolation, partial index, schema jump, match, navigation guards, restricted page and offline passed');
  }finally{await ctx.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
