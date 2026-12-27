const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const fixture=require('./fixture.cjs');
const folder=path.resolve(process.argv[2]||'extension'), channel=process.argv[3]||'chrome';
const shots=process.env.LX_SHOTS;
async function waitFor(fn,label){
  const deadline=Date.now()+10000;
  while(Date.now()<deadline){
    const found=await fn();
    if(found)return found;
    await new Promise(resolve=>setTimeout(resolve,40));
  }
  throw Error('Timed out: '+label);
}
// Chrome action popups are separate targets, independent of the test page.
async function toolbar(cdp,id,page){
  const targets=async type=>(await cdp.send('Target.getTargets',type?{filter:[{type}]}:{})).targetInfos;
  await page.bringToFront();
  const tab=await waitFor(async()=> (await targets('tab')).find(t=>t.url===page.url()),'active tab');
  await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
  const popup=await waitFor(async()=> (await targets()).find(t=>t.url==='chrome-extension://'+id+'/popup.html'),'action popup');
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:popup.targetId});
  let serial=0;
  const rpc=async(method,params)=>{
    const seq=++serial;
    const response=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{cdp.off('Target.receivedMessageFromTarget',read);reject(Error(method));},5000);
      function read(event){
        if(event.sessionId!==sessionId)return;
        const packet=JSON.parse(event.message);
        if(packet.id!==seq)return;
        clearTimeout(timer);cdp.off('Target.receivedMessageFromTarget',read);
        if(packet.error)reject(Error(packet.error.message));else resolve(packet.result);
      }
      cdp.on('Target.receivedMessageFromTarget',read);
    });
    const sent=cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({method,params,id:seq})});
    return (await Promise.all([sent,response]))[1];
  };
  async function read(expression){
    const r=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.text);
    return r.result.value;
  }
  await waitFor(()=>read('!!document.querySelector("#scan:not(:disabled)")'),'scan button');
  return {
    read,
    async press(id){
      await read('document.getElementById('+JSON.stringify(id)+').focus()');
      await rpc('Input.dispatchKeyEvent',{type:'keyDown',text:'\r',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
      await rpc('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13}).catch(()=>{});
    },
    closed:()=>waitFor(async()=>!(await targets()).some(t=>t.targetId===popup.targetId),'popup close'),
    close:()=>cdp.send('Target.closeTarget',{targetId:popup.targetId})
  };
}
async function main(){
  assert.ok(fs.existsSync(path.join(folder,'manifest.json')),'missing manifest in unpacked folder');
  const profile=require('node:fs').mkdtempSync(path.join(require('node:os').tmpdir(),'lxph-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging']});
  try{
    const browser=ctx.browser(),cdp=await browser.newBrowserCDPSession();
    console.log(channel,browser.version(),process.platform);
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:folder});
    const page=ctx.pages()[0],other=await ctx.newPage(),network=[];
    await ctx.route(/^https?:/,async route=>{
      const url=new URL(route.request().url());
      if(!['sheet.invalid','other.invalid','frame.invalid'].includes(url.hostname)){
        network.push(url.hostname);return route.abort();
      }
      const body=url.hostname==='frame.invalid'?'<div style="overflow:auto;height:10px"><p>frame</p></div>':
        url.pathname==='/empty'?'<p>Single page</p>':fixture;
      await route.fulfill({body,contentType:'text/html; charset=utf-8'});
    });
    await other.goto('https://other.invalid/');
    await page.goto('https://sheet.invalid/');
    const untouched=await other.content();
    const host=page.locator('[data-lxpanelheather]');
    const focused=()=>page.evaluate(()=>document.activeElement.id);
    const pos=()=>page.evaluate(()=>['left','center','right','code'].map(id=>{
      const el=document.getElementById(id);return [el.scrollLeft,el.scrollTop];
    }).concat([[scrollX,scrollY]]));
    const key=k=>page.keyboard.press(k);
    const open=()=>toolbar(cdp,id,page);
    const run=async pop=>{await pop.press('scan');try{await pop.closed();}catch(error){console.log(await pop.read("[document.activeElement.id,document.body.innerText]"),await focused(),await host.count());throw error;}await host.waitFor({state:'attached',timeout:4500});};
    await page.focus('#origin');
    const original=await page.content();
    let pop=await open();
    assert.equal(await pop.read('document.documentElement.lang'),'en');
    assert.equal(await host.count(),0);
    await run(pop);
    assert.equal(await host.locator('.tag').count(),4);
    assert.equal(await focused(),'left');
    await key('Tab');assert.equal(await focused(),'center');
    await key('4');assert.equal(await focused(),'code');
    await key('ArrowRight');assert.equal((await pos())[3][0],48);
    await key('End');const edge=await pos();assert.ok(edge[3][0]>48);
    await key('PageDown');await key('ArrowDown');assert.deepEqual(await pos(),edge);
    await key('Home');await key('ArrowRight');
    await key('3');assert.equal(await focused(),'right');
    await key('PageDown');assert.ok((await pos())[2][1]>100);
    await key('4');await key('ArrowRight');
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    if(shots)await page.screenshot({caret:"initial",path:path.join(shots,'action.png')});
    assert.equal(await page.getAttribute('#right','tabindex'),null);
    await key('Shift+Tab');assert.equal(await focused(),'right');
    await key('End');const end=await pos();await key('ArrowDown');assert.deepEqual(await pos(),end);
    assert.deepEqual(end[4],[0,0]);assert.deepEqual(end[1],[0,0]);
    await key('r');assert.equal(await focused(),'left');
    await key('2');await key('Escape');
    assert.equal(await focused(),'origin');assert.equal(await host.count(),0);
    const after=await page.content();const where=[...after].findIndex((c,i)=>c!==original[i]);assert.ok(after===original,where+" "+after.slice(where-45,where+110));
    assert.equal(await other.content(),untouched);
    pop=await open();await pop.press('zh');
    assert.equal(await pop.read('document.documentElement.lang'),'zh-CN');
    await run(pop);await waitFor(async()=> (await host.locator('.bar').innerText()).includes('退出'),'Chinese controls');
    await key('2');const before=await pos();
    for(const init of [{isComposing:true},{keyCode:229},{altKey:true},{ctrlKey:true}]){
      assert.equal(await page.evaluate(init=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:'ArrowDown',...init})),init),true);
    }
    assert.deepEqual(await pos(),before);
    await page.focus('input');await key('ArrowDown');await page.keyboard.type('note');
    assert.equal(await page.inputValue('input'),'note');assert.equal(await host.count(),0);
    pop=await open();assert.equal(await pop.read('document.documentElement.lang'),'zh-CN');
    await pop.press('scan');
    await waitFor(()=>pop.read('document.querySelector("#status").dataset.state==="edit"'),'editor warning');
    await pop.press('en');await pop.close();await pop.closed();
    await page.goto('https://sheet.invalid/empty');
    pop=await open();await pop.press('scan');
    await waitFor(()=>pop.read('document.querySelector("#status").dataset.state==="empty"'),'empty page');
    assert.equal(await host.count(),0);
    await pop.close();await pop.closed();
    await page.goto('chrome://version');
    pop=await open();await pop.press('scan');
    await waitFor(()=>pop.read('document.querySelector("#status").dataset.state==="blocked"'),'restricted page');
    assert.match(await pop.read('document.querySelector("#status").innerText'),/HTTP/);
    await pop.close();await pop.closed();
    await page.goto('https://sheet.invalid/');
    await page.focus('#origin');
    pop=await open();
    assert.equal(await pop.read('document.title'),'LXPanelHeather');
    assert.equal(await pop.read('document.documentElement.scrollWidth<=innerWidth'),true);
    await pop.read("localStorage.setItem('lxph.language','invalid')");
    await pop.close();await pop.closed();
    pop=await open();
    assert.equal(await pop.read('document.documentElement.lang'),'en');
    await pop.read("Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable')}});true");
    await pop.press('zh');
    assert.equal(await pop.read('document.documentElement.lang'),'zh-CN');
    await run(pop);
    await key('2');await key('ArrowDown');
    assert.equal((await pos())[1][1],48);
    pop=await open();
    assert.equal(await pop.read('document.documentElement.lang'),'en');
    assert.equal(await pop.read('document.getElementById("stop").hidden'),false);
    await pop.press('zh');
    await waitFor(async()=> (await host.locator('.bar').innerText()).includes('退出'),'live translation');
    assert.equal((await pos())[1][1],48);
    await pop.press('stop');
    await host.waitFor({state:'detached',timeout:4000});
    assert.equal(await focused(),'origin');
    await pop.close();await pop.closed();
    await page.evaluate(()=>{
      document.querySelector('main').remove();
      for(let i=0;i<11;i++){
        const panel=document.createElement('div');
        panel.id='box'+i;
        panel.style.cssText='position:absolute;overflow:scroll;width:92px;height:96px;top:144px;left:'+(i*112+10)+'px';
        if(i===10)panel.dir='rtl';
        const inside=document.createElement('div');
        inside.style.cssText='width:460px;height:50px';
        panel.append(inside);document.body.append(panel);
      }
      const cover=document.createElement('div');
      cover.style.cssText='position:absolute;left:10px;top:144px;width:92px;height:96px;background:white';
      document.body.append(cover);
    });
    await run(await open());
    assert.equal(await host.locator('.tag').count(),10);
    await key('9');await key('Tab');
    assert.equal(await focused(),'box10');
    await key('ArrowLeft');
    assert.equal(await page.locator('#box10').evaluate(el=>el.scrollLeft),-48);
    await key('Tab');assert.equal(await focused(),'box1');
    await key('Escape');
    assert.equal(await host.count(),0);assert.deepEqual(network,[]);
    console.log('PASS real MV3 action, spatial order, 4 panes, nested horizontal, boundary, reset, focus, IME, languages, restricted/empty recovery, isolation');
  }finally{await ctx.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
