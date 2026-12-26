'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2] || 'extension'), channel=process.argv[3] || 'chrome';
const file=name=>path.join(dir,name);

async function test() {
  assert.ok(fs.existsSync(file('manifest.json')), 'unpacked MV3 manifest required');
  const manifest=JSON.parse(fs.readFileSync(file('manifest.json'),'utf8'));
  assert.deepEqual(manifest.permissions,['tabs']);
  assert.equal(manifest.incognito,'not_allowed');
  assert.equal(manifest.manifest_version,3);
  for(const key of ['host_permissions','content_scripts','optional_permissions'])assert.ok(!manifest[key]);
  const ctx=await chromium.launchPersistentContext('',{channel,headless:true,offline:true,locale:'zh-CN',
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging','--enable-extensions']});
  try {
    ctx.setDefaultTimeout(25000);
    const errors=[],out=[];
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.stack)));
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const worker=ctx.serviceWorkers().find(w=>w.url().includes(id)) ||
      await ctx.waitForEvent('serviceworker',{predicate:w=>w.url().includes(id)});
    console.log(channel,ctx.browser().version(),'MV3 installed');
    const titles=['Monday agenda','Harbor field notes','Weather atlas','Coastal survey','Route archive','Station log','Reading list','Tide tables','Map index','Isolated page'];
    await ctx.route(/^https?:/,route=>{
      const url=new URL(route.request().url());
      if (!url.hostname.endsWith('.invalid')) {out.push(url.hostname);return route.abort();}
      return route.fulfill({contentType:'text/html',body:'<title>'+titles[Number(url.pathname.slice(1))]+'</title><p>Test page</p>'});
    });
    const urls=['calendar','notes','climate','survey','routes','logs','library','tides','maps','hold'].map((host,i)=>'https://'+host+'.invalid/'+i);
    const current=ctx.pages()[0];
    await current.goto(urls[0]);
    const launch=async sid=>{
      const opened=ctx.waitForEvent('page',p=>p.url().startsWith('chrome-extension://'+id+'/panel.html'));
      await worker.evaluate(async sid=>globalThis.openBoard({windowId:sid,incognito:false}),sid);
      const panel=await opened;
      await panel.setViewportSize({width:1440,height:900});
      await panel.waitForSelector('#source option',{state:'attached'}).catch(async error=>{
        console.log(errors,out,await panel.title(),await panel.locator('body').innerText({timeout:2000}));
        throw error;
      });
      return panel;
    };
    const sid=await worker.evaluate(async()=> (await chrome.windows.getAll({windowTypes:['normal']}))[0].id);
    const p=await launch(sid);
    await p.locator('[data-code="windows"]').waitFor();
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok(await p.locator('#move').isDisabled());
    // Attach Playwright routing to each blank target before its first web navigation.
    async function add(windowId,index) {
      const event=ctx.waitForEvent('page');
      const tab=await p.evaluate(async w=>{
        if(w!==null) return chrome.tabs.create({windowId:w,url:'about:blank',active:false});
        const win=await chrome.windows.create({url:'about:blank',type:'normal',focused:false});
        return win.tabs[0];
      },windowId);
      const page=await event;
      if(index!==null){
        await page.goto(urls[index]);
        assert.equal(await page.title(),titles[index]);
      }
      return tab;
    }
    await p.evaluate(async sid=>{
      const [first]=await chrome.tabs.query({windowId:sid});
      await chrome.tabs.update(first.id,{pinned:true});
    },sid);
    const tabs=[];
    for(let i=1;i<=5;i++)tabs.push(await add(sid,i));
    await p.evaluate(async ({sid,id})=>chrome.tabs.group({createProperties:{windowId:sid},tabIds:[id]}),
      {sid,id:tabs.at(-1).id});
    await add(sid,null);
    const target=(await add(null,6)).windowId;
    await add(target,7);await add(target,8);
    const third=(await add(null,9)).windowId;
    const read=()=>p.evaluate(async ids=>Promise.all(ids.map(async id=>
      (await chrome.tabs.query({windowId:id})).map(t=>[t.id,t.url,t.pinned,t.groupId]))),[sid,target,third]);
    const before=await read();
    assert.deepEqual(before.flat().map(t=>t[1]),[...urls.slice(0,6),'about:blank',...urls.slice(6)]);
    assert.equal(before[0].length,7);
    const refresh=async()=>{
      await p.click('#refresh');
      await p.waitForFunction(()=>!document.querySelector('#source').disabled && document.querySelector('#target').options.length===2);
      await p.selectOption('#source',String(sid));await p.selectOption('#target',String(target));
    };
    await refresh();
    const boxes=p.locator('#sourceList input');
    await p.setViewportSize({width:1180,height:775});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.click('#help');await p.locator('dialog[open]').waitFor();await p.keyboard.press('Escape');
    await p.setViewportSize({width:1440,height:900});
    for(const index of [0,5,6]) assert.ok(await boxes.nth(index).isDisabled());
    assert.equal(await boxes.evaluateAll(bs=>bs.filter(x=>x.checked).length),0);
    const pick=async()=>{await boxes.nth(3).check();await boxes.nth(1).check();};
    const status=async code=>{
      await p.waitForFunction(()=>document.querySelector('#status').dataset.code!=='busy');
      assert.equal(await p.locator('#status').getAttribute('data-code'),code);
    };
    const move=async()=>{await p.click('#move');await status('moved');};
    await pick();await p.click('#zh');assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
    await p.click('#en');await move();
    const [a,b,c]=before;
    const expected=[a.filter((_,i)=>![1,3].includes(i)),[...b,a[1],a[3]],c];
    assert.deepEqual(await read(),expected);
    if (process.env.LANE_SHOTS) await p.screenshot({animations:'disabled',path:path.join(process.env.LANE_SHOTS,'action.png')});
    await p.click('#undo');await status('undone');assert.deepEqual(await read(),before);
    // One real move, one injected rejection, then a real compensating move.
    await pick();
    await p.evaluate(()=>{
      const original=transport.move;
      const calls=[];
      globalThis.recoveryTrace=calls;
      transport.move=async(...args)=>{
        calls.push(args[0]);
        if(calls.length===2) throw Error('test interruption');
        if(calls.length===3) transport.move=original;
        await original(...args);
      };
    });
    await p.click('#move');await status('restored');
    assert.deepEqual(await p.evaluate(()=>globalThis.recoveryTrace),[a[1][0],a[3][0],a[1][0]]);
    assert.deepEqual(await read(),before);await refresh();
    const reorder=async w=>p.evaluate(async w=>{
      const tabs=await chrome.tabs.query({windowId:w});
      await chrome.tabs.move(tabs.at(-1).id,{windowId:w,index:0});
    },w);
    await pick();await reorder(target);const changed=await read();
    await p.click('#move');await status('changed');assert.deepEqual(await read(),changed);
    await refresh();await pick();await move();await reorder(target);
    const manual=await read();await p.click('#undo');await status('changed');
    assert.deepEqual(await read(),manual);
    await refresh();await boxes.nth(1).check();
    await p.evaluate(w=>chrome.windows.remove(w),target);
    await p.click('#move');await status('changed');
    assert.equal(await current.title(),'Monday agenda');
    await p.click('#zh');await p.reload();await p.waitForSelector('html[lang="zh-CN"]',{state:'attached'});
    assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),['LXLaneParcel.lang']);
    await p.evaluate(()=>localStorage.setItem('LXLaneParcel.lang','invalid'));
    await p.reload();await p.waitForSelector('#source option',{state:'attached'});
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await p.reload();await p.click('#zh');
    assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
    await p.reload();await p.waitForSelector('#source option',{state:'attached'});
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    assert.deepEqual(errors,[]);assert.deepEqual(out,[]);
    console.log('PASS isolation, protected tabs, move, undo, recovery, stale plan, reorder, missing target, language and blocked storage');
  } finally { await ctx.close(); }
}
test().catch(e=>{console.error(e);process.exitCode=1;});
