const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {session,shot,until}=require('./session.cjs');
const extension = path.resolve(process.argv[2] || 'extension');
const fixture = fs.readFileSync(path.join(__dirname,'fixture.html'),'utf8');
const origin='https://survey.invalid/';

// Drive the browser's toolbar target, including its temporary activeTab grant.
async function openPopup(cdp,id,url) {
  const list=async (filter)=>(await cdp.send('Target.getTargets',{filter})).targetInfos;
  const tab=await until(async()=> (await list([{type:'tab'}])).find(t=>t.url===url),'current tab');
  await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
  const target=await until(async()=> (await list()).find(t=>t.url==='chrome-extension://'+id+'/popup.html'),'action');
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:target.targetId});
  let index=0;
  function rpc(method,params={}) {
    const token=++index;
    return new Promise((resolve,reject)=>{
      const cleanup=()=>{clearTimeout(timer);cdp.off('Target.receivedMessageFromTarget',receive);};
      const timer=setTimeout(()=>{cleanup();reject(Error('No reply from '+method));},7000);
      function receive(event) {
        if(event.sessionId!==sessionId) return;
        const packet=JSON.parse(event.message);
        if(packet.id!==token) return;
        cleanup();
        if(packet.error) reject(Error(packet.error.message));
        else resolve(packet.result);
      }
      cdp.on('Target.receivedMessageFromTarget',receive);
      cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:token,method,params})})
        .catch(err=>{cleanup();reject(err);});
    });
  }
  async function read(expression) {
    const {result,exceptionDetails}=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(exceptionDetails) throw Error(exceptionDetails.exception.description);
    return result.value;
  }
  const ready=()=>until(()=>read('document.body?.dataset.busy==="no"'),'popup ready');
  await ready();
  async function click(selector) {
    const el='document.querySelector('+JSON.stringify(selector)+')';
    const point=await read('(()=>{const b='+el+';b.scrollIntoView({block:"nearest"});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    for(const type of ['mousePressed','mouseReleased']) await rpc('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
    await ready();
  }
  return {read,click,ready,
    async close(){
      await cdp.send('Target.closeTarget',{targetId:target.targetId});
      await until(async()=> !(await list()).some(t=>t.targetId===target.targetId),'dismiss');
    },
    async proof(name) {
      if(process.env.WRAP_PROOF) {
        const shot=await rpc('Page.captureScreenshot',{format:'png'});
        fs.writeFileSync(path.join(process.env.WRAP_PROOF,name+'.png'),Buffer.from(shot.data,'base64'));
      }
    }
  };
}

assert.ok(fs.existsSync(path.join(extension,'manifest.json')),'unpacked extension required');
session(async ctx=>{
  const cdp=await ctx.browser().newBrowserCDPSession();
  const {id}=await cdp.send('Extensions.loadUnpacked',{path:extension});
  await ctx.route('**/*',route=>route.request().url().startsWith(origin)
    ?route.fulfill({contentType:'text/html; charset=utf-8',body:fixture}):route.abort());
  const other=ctx.pages()[0];
  await other.goto(origin+'untouched');
  const page=await ctx.newPage();
  await page.goto(origin+'main');
  const measure=(p,sel)=>p.locator(sel).evaluate(e=>e.scrollWidth-e.clientWidth);
  const initial=await measure(page,'#wide');
  const original=await page.locator('main').innerHTML();
  const selected=()=>page.evaluate(()=>{
    const selection=window.getSelection();
    selection.selectAllChildren(document.querySelector('#wide code'));
    const text=selection.toString();
    selection.removeAllRanges();
    return text;
  });
  const selection=await selected();
  const code=await page.locator('#wide code').textContent();
  const color=await page.locator('.kw').first().evaluate(n=>getComputedStyle(n).color);
  assert.ok(initial>100);
  const open=()=>openPopup(cdp,id,page.url());
  let popup=await open();
  const lang=()=>popup.read('document.documentElement.lang');
  const count=()=>popup.read('document.querySelectorAll(".block").length');
  const widthOK=()=>popup.read('document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=600');
  assert.equal(await lang(),'en');
  assert.equal(await count(),2);
  assert.ok(await widthOK());
  assert.equal(await page.locator('main').innerHTML(),original);
  await popup.click('.block [data-mode="word"]');
  assert.ok(await measure(page,'#wide')>0);
  assert.ok(await measure(page,'#log')>0);
  await popup.click('#allAnywhere');
  assert.equal(await measure(page,'#wide'),0);
  assert.equal(await measure(page,'#log'),0);
  assert.equal(await page.locator('#wide code').textContent(),code);
  assert.equal(await page.locator('.kw').first().evaluate(n=>getComputedStyle(n).color),color);
  assert.equal(await selected(),selection);
  assert.equal(await page.locator('#wide').evaluate(el=>getComputedStyle(el).tabSize),'6');
  assert.equal(await measure(other,'#wide'),initial);
  assert.equal(await other.locator('main').innerHTML(),original);
  assert.equal(await page.locator('#short').evaluate(el=>getComputedStyle(el).whiteSpace),'pre');
  await popup.click('#zh');
  assert.equal(await lang(),'zh-CN');
  assert.ok(await widthOK());
  await popup.click('#en');
  if(process.env.WRAP_AXE) {
    const issues=await popup.read(fs.readFileSync(process.env.WRAP_AXE,'utf8')+
      '\n;axe.run().then(r=>r.violations.map(v=>[v.id,...v.nodes.map(n=>n.target)]))');
    assert.deepEqual(issues,[]);
  }
  await popup.proof('popup');
  assert.equal(await popup.read('getComputedStyle(document.querySelector("#en")).color'), 'rgb(25, 35, 54)');
  await popup.read('void Object.defineProperty(window,"localStorage",{get(){throw Error("Unavailable")}})');
  await popup.click('#zh');
  assert.equal(await popup.read('document.getElementById("temporary").hidden'),false);
  await popup.click('#en');
  await popup.close();
  await shot(page,'action');
  await page.locator('#copy').click();
  assert.equal(await page.evaluate(()=>window.copied),code);
  await page.getByRole('button',{name:'Pause wrapping'}).click();
  assert.equal(await measure(page,'#wide'),initial);
  await page.getByRole('button',{name:'Resume wrapping'}).click();
  assert.equal(await measure(page,'#wide'),0);
  popup=await open();
  await popup.click('.block [data-mode="original"]');
  assert.equal(await measure(page,'#wide'),initial);
  assert.equal(await measure(page,'#log'),0);
  await popup.click('#reset');
  assert.equal(await page.locator('main').innerHTML(),original);
  await page.evaluate(()=>{
    for (const cls of ['visible','hidden','editable','form','inline','transparent']) {
      const node=document.createElement('code');
      node.id=cls;
      node.style.cssText='display:block;white-space:pre;max-width:220px;overflow:auto';
      node.textContent='实测 test | '+ 'A'.repeat(260);
      if(cls==='hidden') node.style.display='none';
      if(cls==='editable') node.contentEditable='true';
      if(cls==='transparent') node.style.opacity='0';
      if(cls==='inline') node.style.display='inline';
      const holder=document.createElement(cls==='form'?'form':'section');
      holder.append(node);document.body.append(holder);
    }
  });
  await popup.click('#scan');
  assert.equal(await count(),3);
  await popup.click('#allAnywhere');
  assert.equal(await measure(page,'#visible'),0);
  await popup.read('document.querySelector("#tabs").value="8";document.querySelector("#tabs").dispatchEvent(new Event("change"))');
  await popup.ready();
  await popup.read('document.querySelector("#leading").value="2";document.querySelector("#leading").dispatchEvent(new Event("change"))');
  await popup.ready();
  assert.equal(await page.locator('#wide').evaluate(el=>getComputedStyle(el).tabSize),'8');
  assert.equal(await page.locator('#wide').evaluate(el=>getComputedStyle(el).lineHeight),'32px');
  await popup.click('#zh');
  await popup.proof('popup-zh');
  await popup.close();
  popup=await open();
  assert.equal(await lang(),'zh-CN');
  assert.equal(await count(),3);
  await popup.click('#reset');
  assert.equal(await page.locator('main').innerHTML(),original);
  await popup.read('localStorage.setItem("lxwrap.lang","fr")');
  await popup.close();
  await page.goto('chrome://version/');
  popup=await open();
  assert.equal(await lang(),'en');
  assert.equal(await popup.read('document.body.dataset.state'),'restricted');
  await popup.click('#zh');
  assert.match(await popup.read('document.querySelector("#notice").textContent'),/普通/);
  await popup.close();
  await page.goto(origin+'recovery');
  await page.evaluate(()=>document.querySelector('main').replaceChildren());
  popup=await open();
  assert.equal(await popup.read('document.body.dataset.state'),'empty');
  await popup.click('#en');
  await popup.close();
  await page.reload();
  popup=await open();
  assert.equal(await count(),2);
  await popup.click('#allWord');
  assert.equal(await measure(page,'#log'),0);
  await popup.close();
  await page.getByRole('button',{name:'Restore original'}).click();
  assert.equal(await page.locator('main').innerHTML(),original);
  assert.equal(await page.evaluate(()=>document.adoptedStyleSheets.length),0);
  await page.evaluate(()=>{
    const pre=document.createElement('pre');
    const code=document.createElement('code');
    code.className='hljs';
    code.style.cssText='display:block;white-space:pre;overflow:auto;width:280px';
    code.textContent='nested logger ' + 'line'.repeat(40);
    pre.append(code);
    document.querySelector('main').replaceChildren(pre);
  });
  const nested=await page.locator('main').innerHTML();
  assert.ok(await measure(page,'code')>0);
  assert.equal(await measure(page,'pre'),0);
  popup=await open();
  assert.equal(await count(),1);
  await popup.click('#allAnywhere');
  assert.equal(await measure(page,'code'),0);
  await popup.click('#reset');
  assert.equal(await page.locator('main').innerHTML(),nested);
  await popup.close();
},true);
