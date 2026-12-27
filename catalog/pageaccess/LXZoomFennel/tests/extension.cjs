const {run,shot,assert,path,fs,zoomDriver}=require('./support.cjs');
const dir=path.resolve(process.argv[2]||'extension');
async function until(read,description){
  const deadline=Date.now()+9000;
  while(Date.now()<deadline){
    const value=await read();
    if(value)return value;
    await new Promise(r=>setTimeout(r,60));
  }
  throw Error('Timed out waiting for '+description);
}
// The browser owns toolbar popups. Attach to the target created by its real action.
async function toolbar(cdp,id,url){
  const targets=async filter=>(await cdp.send('Target.getTargets',{filter})).targetInfos;
  const tab=await until(async()=>(await targets([{type:'tab'}])).find(t=>t.url===url),'tab');
  const prior=new Set((await targets()).map(t=>t.targetId));
  await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
  const ui=await until(async()=>(await targets()).find(t=>!prior.has(t.targetId)&&t.url==='chrome-extension://'+id+'/popup.html'),'popup');
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:ui.targetId});
  let seq=0;
  async function evaluate(expression){
    const token=++seq;
    return new Promise((resolve,reject)=>{
      function cleanup(){clearTimeout(timer);cdp.off('Target.receivedMessageFromTarget',receive)}
      function receive(e){
        if(e.sessionId!==sessionId)return;
        const response=JSON.parse(e.message);
        if(response.id!==token)return;
        cleanup();
        const details=response.error || response.result.exceptionDetails;
        if(details)reject(Error(JSON.stringify(details)));
        else resolve(response.result.result.value);
      }
      const timer=setTimeout(()=>{cleanup();reject(Error('popup did not respond'))},6000);
      cdp.on('Target.receivedMessageFromTarget',receive);
      const message=JSON.stringify({id:token,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}});
      cdp.send('Target.sendMessageToTarget',{sessionId,message}).catch(reject);
    });
  }
  await until(()=>evaluate('document.body?.dataset.ready'),'popup ready');
  return {
    evaluate,
    async start(){
      await evaluate('document.querySelector("#start").click()');
      await until(async()=>!(await targets()).some(t=>t.targetId===ui.targetId),'popup closed');
    },
    async close(){
      await cdp.send('Target.closeTarget',{targetId:ui.targetId});
      await until(async()=>!(await targets()).some(t=>t.targetId===ui.targetId),'dismissal');
    }
  };
}
run('extension',async ctx=>{
  const cdp=await ctx.browser().newBrowserCDPSession();
  const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
  assert.ok(id);
  const network=[];
  let assetRequests=0;
  const body='<html lang="en"><style>html{scroll-behavior:smooth}body{margin:0;height:2600px;background:#edeae0}main{padding:400px 40px 0}img{width:540px;height:320px}button{display:block}#b{width:110px}</style><main><button id="focus">Article</button><img id="a" data-zoom-src="/unused"><img id="b"></main></html>';
  await ctx.route(/^https?:/,r=>{
    if(r.request().resourceType()==='document')return r.fulfill({contentType:'text/html',body});
    if(r.request().url()==='https://images.invalid/tile.png'){
      assetRequests++;
      return r.fulfill({contentType:'image/png',headers:{'Cache-Control':'no-store'},body:fs.readFileSync(path.join(dir,'128.png'))});
    }
    network.push(r.request().resourceType());return r.abort();
  });
  const other=ctx.pages()[0];
  await other.goto('https://second.invalid/');
  const p=await ctx.newPage();
  await p.goto('https://article.invalid/figure');
  await p.addScriptTag({path:path.join(__dirname,'../offline/art.js')});
  await p.evaluate(async()=>{
    const a=document.querySelector('#a'), b=document.querySelector('#b');
    a.src=makeArt('landscape').toDataURL();
    const tall=document.createElement('canvas');tall.width=80;tall.height=3600;
    b.src=tall.toDataURL();
    await Promise.all([a.decode(),b.decode()]);
    scrollTo({top:245,behavior:'instant'});document.querySelector('#focus').focus({preventScroll:true});
  });
  const show=async()=>{await p.bringToFront();return toolbar(cdp,id,p.url())};
  const host='[data-lx-fennel]';
  const l=s=>p.locator(host).locator(s);
  const closed=()=>p.locator(host).waitFor({state:'detached'});
  const original=await p.evaluate(()=>[document.querySelector('main').outerHTML,scrollY]);
  let pop=await show();
  assert.equal(await pop.evaluate('document.documentElement.lang'),'en');
  assert.ok(await pop.evaluate('document.body.scrollWidth<=400 && document.body.scrollHeight<600'));
  assert.equal(await p.locator(host).count(),0);
  await pop.start();
  await l('.candidate').first().waitFor();
  assert.equal(await l('.candidate').count(),2);
  await l('.candidate').first().click();
  await l('#picture').waitFor();
  const dimensions=()=>l('#picture').evaluate(c=>[c.width,c.height,c.getBoundingClientRect().width,c.getBoundingClientRect().height]);
  const [w,h,W,H]=await dimensions();
  assert.ok(Math.abs(w/h-W/H)<.002 && Math.abs(w/h-540/320)>.02);
  await l('#actual').click();
  assert.deepEqual(await dimensions(),[w,h,w,h]);
  const area=await l('#stage').boundingBox();
  const x=area.x+area.width*.6,y=area.y+area.height*.51;
  const point=async()=>{const b=await l('#picture').boundingBox();return [(x-b.x)/b.width,(y-b.y)/b.height]};
  const before=await point();
  await p.mouse.move(x,y);await p.mouse.wheel(0,-115);
  await until(async()=>(await dimensions())[2]>w,'wheel');
  const after=await point();assert.ok(before.every((v,i)=>Math.abs(v-after[i])<.0001));
  await p.mouse.down();await p.mouse.move(x+175,y+325,{steps:4});await p.mouse.up();
  assert.notDeepEqual(await point(),after);
  await shot(p,'action');
  await l('#zh').click();assert.equal(await l('#back').textContent(),'返回网页');
  await l('#reset').click();assert.equal((await dimensions())[2],W);
  await p.keyboard.press('Escape');await closed();
  assert.deepEqual(await p.evaluate(()=>[document.querySelector('main').outerHTML,scrollY]),original);
  assert.equal(await p.evaluate(()=>document.activeElement.id),'focus');
  assert.equal(await other.locator(host).count(),0);
  pop=await show();
  assert.equal(await pop.evaluate('document.documentElement.lang'),'zh-CN');
  await pop.evaluate('document.querySelector("#en").click()');await pop.start();
  await l('.candidate').nth(1).focus();await p.keyboard.press('Enter');
  await l('#actual').click();assert.deepEqual(await dimensions(),[80,3600,80,3600]);
  await p.keyboard.press('ArrowUp');
  await p.evaluate(()=>document.querySelector('#b').remove());
  await l('#notice:not([hidden])').waitFor();
  assert.match(await l('#notice').textContent(),/changed/);
  await l('#back').click();await closed();
  await p.evaluate(()=>document.querySelector('#a').remove());
  pop=await show();await pop.start();
  await l('#empty').waitFor();await p.keyboard.press('Escape');await closed();
  await p.evaluate(async()=>{
    const img=document.createElement('img');
    img.src='https://images.invalid/tile.png';document.querySelector('main').append(img);await img.decode();
  });
  assert.equal(assetRequests,1);
  pop=await show();await pop.start();await l('.candidate').click();
  await l('#picture').waitFor();
  assert.equal((await dimensions())[0],128);
  const zoomTo=await zoomDriver(ctx,p,id);
  for(const width of [960,1280,1440]){
    await p.setViewportSize({width,height:900});
    for(const factor of [1.25,2,1]){
      await zoomTo(factor);
      for(const id of ['zh','en']){
        await l('#'+id).click();await l('#fit').click();
        assert.ok(await l('.lx').evaluate(root=>[...root.querySelectorAll('button')].filter(b=>b.offsetWidth).every(b=>{
          const r=b.getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
        })),[width,factor,id].join(' '));
      }
    }
  }
  await zoomTo.close();
  await l('#back').click();await closed();
  assert.equal(assetRequests,1);
  console.log('Cross-origin no-store image, exactly one initial request, real zoom 100/125/200%');
  pop=await show();await pop.evaluate("chrome.storage.local.set({language:'bad'})");await pop.close();
  pop=await show();assert.equal(await pop.evaluate('document.documentElement.lang'),'en');
  await pop.evaluate("Object.defineProperty(chrome.storage.local,'set',{value:async()=>{throw Error('blocked')}});document.querySelector('#zh').click()");
  assert.equal(await pop.evaluate('document.documentElement.lang'),'zh-CN');await pop.close();
  await p.goto('chrome://version/');
  pop=await show();
  assert.equal(await pop.evaluate('document.querySelector("#start").disabled'),true);
  assert.match(await pop.evaluate('document.querySelector("#status").textContent'),/restricted|受限/);
  await pop.close();
  assert.deepEqual(network,[]);
  console.log('Unmodified MV3, action, selection, proportions, wheel anchor, drag, keyboard, focus, removal, restricted page, no extra requests');
}).catch(e=>{console.error(e);process.exitCode=1});
