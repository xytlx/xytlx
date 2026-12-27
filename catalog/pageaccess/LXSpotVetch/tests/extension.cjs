const {chromium} = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const target = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'msedge';
const qa = process.env.LX_QA || os.tmpdir();
const profile = fs.mkdtempSync(path.join(qa, 'spot-test-'));

function fixture(nested, native) {
  const titles = ['Beyond the breakwater', 'A quiet morning at low tide', 'Mapping the coastal path',
    'The light on Lantern Point', 'An island of migrating birds', 'The sound of the dunes',
    'An atlas of quiet harbors', 'Stones at the waterline', 'The last boat home'];
  const blurbs = ['A small research boat follows the outer edge of the reef.', 'At dawn, a line of white buoys marks the channel.',
    'A cliff walk links two villages along the western shore.', 'As the fog lifts, the tower comes into view above the pines.',
    'The first arrivals gather on the sheltered side of the bay.', 'Wind draws new lines across the sand overnight.'];
  const print = require('../src/prints.js');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Coast Journal · Sample feed</title>
  <style>*{box-sizing:border-box}html{background:#f6f4ec;color:#193448;overflow-anchor:${native?'auto':'none'}}
  body{margin:0} header{background:#153748;color:#fff8e6;padding:22px 7vw;display:flex;gap:28px;align-items:center;font:36px Georgia}
  small,b{font:bold 12px 'Segoe UI';letter-spacing:2px;text-transform:uppercase}header small{color:#bad6d9;border-left:1px solid;padding-left:24px}
  main{margin:0 7vw;width:60vw;${nested?'height:calc(100vh - 90px);overflow:auto;':''}overflow-anchor:${native?'auto':'none'};scrollbar-width:thin}
  article{display:flex;align-items:center;gap:30px;padding:30px 22px;border-bottom:1px solid #c0c9c3}
  h2{font:32px/1.12 Georgia;margin:10px 0}b{color:#32605b}p{font:17px/1.5 Georgia;color:#415561;margin:0}
  svg{width:202px;height:134px;flex:none}img{display:block}</style>
  <header>Coast Journal<small>Sample feed</small></header><main>${titles.map((title,i)=>`<article id="entry${i}">${print(i)}<div><b>Field report &nbsp; / &nbsp; ${9-i}:15</b><h2>${title}</h2><p>${blurbs[i%6]}</p></div></article>`).join('')}</main></html>`;
}
async function run() {
  const ctx = await chromium.launchPersistentContext(profile, {
    channel, headless:true, viewport:{width:1440,height:900}, locale:'zh-CN',
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging','--disable-background-networking','--no-first-run']
  });
  try {
    ctx.setDefaultTimeout(30000);
    const cdp = await ctx.browser().newBrowserCDPSession();
    const {id} = await cdp.send('Extensions.loadUnpacked', {path:target});
    console.log(channel,ctx.browser().version(),'installed');
    const getWorker = () => ctx.serviceWorkers().find(w=>w.url().startsWith('chrome-extension://'+id)) ||
      ctx.waitForEvent('serviceworker',w=>w.url().startsWith('chrome-extension://'+id));
    const initialWorker=await getWorker();
    assert.match(await initialWorker.evaluate(()=>chrome.action.getTitle({})),/Choose a reading spot/);
    const trigger = async page=>{
      await page.bringToFront();
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const {targetId}=targetInfos.find(t=>t.url===page.url());
      await cdp.send('Extensions.triggerAction',{id,targetId});
    };
    const errors=[];
    const page=ctx.pages()[0];
    page.on('pageerror',e=>errors.push(e.message));
    await ctx.route('**/*', route=>{
      const url = new URL(route.request().url());
      if(url.hostname==='reader.test' && route.request().isNavigationRequest())
        return route.fulfill({contentType:'text/html', body:fixture(url.pathname==='/feed',url.search==='?native')});
      return route.abort();
    });
    await page.goto('https://reader.test/feed');
    const other=await ctx.newPage();
    await other.goto('https://reader.test/other');
    const panel=page.locator('lx-spot-vetch');
    const button = name => panel.locator('[data-action="'+name+'"]');
    const state = async mode=>{
      try { await page.locator('lx-spot-vetch[data-mode="'+mode+'"]').waitFor(); }
      catch(e) {
        console.error('state',await panel.getAttribute('data-mode',{timeout:1500}).catch(()=>null),errors);
        throw e;
      }
    };
    const frames = ()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
    const rect = loc=>loc.evaluate(el=>el.getBoundingClientRect().top);
    const entry=page.locator('#entry3');
    const add = async (n=1)=>page.evaluate(n=>{
      const main=document.querySelector('main');
      for(let i=0;i<n;i++) {
        const item=document.createElement('article');
        item.className='arrival';
        item.textContent='New report '+i;
        main.prepend(item);
      }
    },n);
    const closeTo = (a,b)=>assert.ok(Math.abs(a-b)<=2, 'position '+a+' vs '+b);
    async function select(nested){
      await page.evaluate(nested=>(nested?document.querySelector('main'):document.scrollingElement).scrollTop=390,nested);
      await frames();
      await trigger(page);
      await state('pick');
      await entry.locator('h2').click();
      await state('held');
      return rect(entry);
    }
    const start=await select(true);
    assert.equal(await panel.getAttribute('lang'),'en');
    assert.equal(await other.locator('lx-spot-vetch').count(),0);
    await add(3);
    await frames();
    closeTo(await rect(entry),start);
    assert.equal(await panel.getAttribute('data-count'),'3');
    if(process.env.LX_CAPTURE) await page.screenshot({path:path.join(qa,'action.png')});
    await page.evaluate(()=>{
      document.querySelector('main').append(document.createElement('article'));
      const img=document.createElement('img');
      img.alt='';img.width=160;img.height=310;
      document.querySelector('#entry1').append(img);
    });
    await frames();
    closeTo(await rect(entry),start);
    await page.evaluate(()=>document.querySelector('img').height=450);
    await frames();
    closeTo(await rect(entry),start);
    assert.equal(await panel.getAttribute('data-count'),'3');
    await button('jump').click();
    await state('visiting');
    closeTo(await rect(page.locator('.arrival').first()),await rect(page.locator('main')));
    await add(2);
    await frames();
    await button('back').click();
    await frames();
    assert.equal(await panel.getAttribute('data-count'),'2','Keep arrivals during the visit');
    await page.locator('.arrival').first().evaluate(el=>el.remove());
    await frames();
    assert.ok(await button('jump').isVisible(),'A second new item remains');
    await button('jump').click();
    await button('back').click();
    await state('held');
    closeTo(await rect(entry),start);
    await page.mouse.move(450,490);
    await page.mouse.wheel(0,150);
    await state('paused');
    await frames();
    assert.ok(await rect(entry)<start-70);
    await add();
    await frames();
    await button('resume').click();
    closeTo(await rect(entry),start);
    await button('pause').click();
    await state('paused');
    await button('zh').click();
    assert.equal(await panel.getAttribute('lang'),'zh-CN');
    await entry.evaluate(el=>el.remove());
    await state('lost');
    assert.match(await panel.innerText().catch(()=>'' ) || await panel.locator('[role=status]').innerText(),/移除|消失/);
    await button('pick').click();
    await state('pick');
    await button('use').focus();
    await page.keyboard.press('Enter');
    await state('held');
    await button('stop').click();
    await panel.waitFor({state:'detached'});
    for(const native of [false,true]){
      await page.goto('https://reader.test/main'+(native?'?native':''));
      const y=await select(false);
      assert.equal(await panel.getAttribute('lang'),'zh-CN');
      await button('en').click();
      await add(2);
      await frames();
      closeTo(await rect(entry),y);
      assert.equal(await panel.getAttribute('data-count'),'2');
      await button('stop').click();
      await panel.waitFor({state:'detached'});
      if(!native){
        await add();
        await frames();
        assert.ok(await rect(entry)>y+20);
      }
      await buttonLanguageReset();
    }
    async function buttonLanguageReset(){
      const worker=await getWorker();
      await worker.evaluate(()=>chrome.storage.local.set({language:'zh-CN'}));
    }
    const worker=await getWorker();
    await worker.evaluate(()=>chrome.storage.local.set({language:'bad'}));
    await trigger(page);
    await state('pick');
    assert.equal(await panel.getAttribute('lang'),'en');
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'detached'});
    await page.goto('about:blank');
    await trigger(page);
    const result=await (await getWorker()).evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      const opts={tabId:tab.id};
      const end=Date.now()+5000;
      while(Date.now()<end && !(await chrome.action.getBadgeText(opts))) await new Promise(r=>setTimeout(r,50));
      return [await chrome.action.getBadgeText(opts),await chrome.action.getTitle(opts),chrome.runtime.getManifest().name];
    });
    assert.equal(result[0],'!');
    assert.match(result[1],/regular|ordinary|http/i);
    assert.equal(result[2],'LXSpotVetch');
    assert.equal(await panel.count(),0);
    await page.goto('https://reader.test/feed');
    await select(true);
    await button('stop').click();
    const current=await getWorker();
    await current.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
        for (const prop of ['get','set']) Object.defineProperty(chrome.storage.local,prop,{value:async()=>{throw Error('unavailable')}});
      }});
    });
    await trigger(page);
    await state('pick');
    await button('zh').click();
    assert.equal(await panel.getAttribute('lang'),'zh-CN');
    assert.match(await panel.locator('small').first().innerText(),/保存/);
    await button('stop').click();
    await page.goto('https://reader.test/article');
    await page.evaluate(()=>{
      const article=document.createElement('article');
      for(let i=0;i<22;i++) {
        const p=document.createElement('p');
        p.textContent='Paragraph '+i;
        p.style.height='82px';
        article.append(p);
      }
      article.style.display='block';
      document.querySelector('main').replaceChildren(article);
    });
    await trigger(page);
    await state('pick');
    const paragraph=page.locator('p').nth(3);
    await paragraph.click();
    await state('held');
    const oldTop=await rect(page.locator('p').nth(3));
    await page.evaluate(()=>{
      const p=document.createElement('p');
      p.textContent='New paragraph';
      document.querySelector('article').prepend(p);
    });
    await frames();
    closeTo(oldTop,await rect(page.locator('p').nth(4)));
    assert.equal(await panel.getAttribute('data-count'),'1');
    await button('stop').click();
    assert.deepEqual(errors,[]);
    console.log('PASS explicit action, container, root, native, image, counts, visit, return, pause, languages, loss, keyboard, isolation, blocked and recovery');
  } finally { await ctx.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1});
