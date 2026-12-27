const {start,file,assert,shot,layout,state,ready}=require('./session.cjs');
const pageText='<article><p>At first light, the research boat left the harbor.</p><pre><code>print(42)</code></pre><p>Its crew was listening for a sound too low for most people to hear.</p><p>Under the hull, a small microphone traced the calls of distant whales.</p><p>Each call travelled for miles through the cold water.</p><p>From the deck, the sea seemed perfectly still.</p><p>Below the surface, an entire conversation was unfolding.</p><p>By noon, the crew had filled the last page of the logbook.</p><input value="excluded"><span hidden>excluded</span></article>';
async function run(ctx){
  const cdp=await ctx.browser().newBrowserCDPSession();
  if(process.env.SHOAL_TRACE){
    ctx.on('console',msg=>console.log('console',msg.text().slice(0,200)));
    ctx.on('serviceworker',w=>console.log('worker',w.url()));
    ctx.on('page',p=>console.log('page',p.url()));
  }
  const {id}=await cdp.send('Extensions.loadUnpacked',{path:file});
  if(process.env.SHOAL_TRACE) console.log('extension',(await cdp.send('Extensions.getExtensions')).extensions.map(e=>[e.name,e.enabled]));
  const worker=ctx.serviceWorkers().find(w=>w.url().includes(id)) ||
    await ctx.waitForEvent('serviceworker',w=>w.url().includes(id));
  assert.equal(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()),true);
  const select=async p=>p.evaluate(()=>getSelection().selectAllChildren(document.querySelector('article')));
  let seq=0;
  const open=async body=>{
    const p=await ctx.newPage();
    const url='https://reader.invalid/'+(++seq);
    await p.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8>'+body}));
    await p.goto(url);
    return p;
  };
  async function action(tab) {
    await tab.bringToFront();
    const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
    const matching=targetInfos.filter(t=>t.url===tab.url());
    assert.equal(matching.length,1);
    const {targetId}=matching[0];
    if(process.env.SHOAL_TRACE) console.log('action',tab.url(),await worker.evaluate(async()=> (await chrome.tabs.query({active:true})).map(t=>t.id)));
    const [p]=await Promise.all([ctx.waitForEvent('page'),cdp.send('Extensions.triggerAction',{id,targetId})]);
    await ready(p);
    assert.ok(p.url().startsWith('chrome-extension://'+id+'/reader.html'));
    return p;
  }
  const other=await open('<article>Other private tab.</article>');await select(other);
  const source=await open('<div>outside</div>'+pageText);await select(source);
  const view=await action(source);
  assert.match(await view.title(),/LXReadShoal/);
  const text=await view.innerText('#lines');
  assert.match(text,/research boat/);assert.doesNotMatch(text,/excluded|outside|private|print/);
  assert.equal(await view.locator('.sentence').count(),7);
  await view.click('#skip');assert.match(await view.innerText('#lines'),/print\(42\)/);await view.click('#skip');
  await view.waitForFunction(()=>!document.querySelector('#play').disabled);
  await view.click('#next');await view.click('#next');
  await view.click('#play');await state(view,'playing');
  await shot(view,'action');await layout(view);
  await view.click('#stop'); await state(view,'idle');
  for(const factor of [1.25,2,1]){
    const actual=await view.evaluate(async factor=>{
      const tab=await chrome.tabs.getCurrent();
      await chrome.tabs.setZoom(tab.id,factor);
      return chrome.tabs.getZoom(tab.id);
    },factor);
    assert.ok(Math.abs(actual-factor)<0.02);
    await view.waitForFunction(factor=>Math.abs(devicePixelRatio-factor)<0.02,factor);
    await layout(view);
    const before=await view.locator('.sentence').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
    await view.click('#more');
    assert.ok(await view.locator('.sentence').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize))>before);
    await view.click('#less');
  }
  assert.equal(await view.evaluate(()=>localStorage.length),0);
  await view.click('#zh');await view.reload();await ready(view);
  assert.doesNotMatch(await view.innerText('body'),/research boat/);
  assert.equal(await view.locator('html').getAttribute('lang'),'zh-CN');
  const none=await open('<p>No selection</p>');
  const message=await action(none);assert.ok(await message.innerText('#error'));
  await message.click('#en');
  const restricted=await ctx.newPage();await restricted.goto('data:text/html,Restricted');
  const blocked=await action(restricted);assert.match(await blocked.innerText('#error'),/page/i);
  await blocked.click('#sample');assert.ok(await blocked.locator('.sentence').count()>5);
  const editable=await open('<article contenteditable>Do not read</article>');await select(editable);
  assert.ok(await (await action(editable)).innerText('#error'));
  const second=await action(other);
  assert.equal(await second.locator('.sentence').count(),1);
  assert.match(await second.innerText('#lines'),/Other private tab/);
  const partial=await open('<p>Before. <em>一二三四五</em> After.</p>');
  await partial.evaluate(()=>{
    const n=document.querySelector('em').firstChild;
    getSelection().setBaseAndExtent(n,1,n,4);
  });
  const selected=await action(partial);
  assert.equal(await selected.locator('.sentence').textContent(),'二三四');
  const scope=await selected.evaluate(()=>chrome.runtime.getManifest().permissions);
  assert.deepEqual(scope.sort(),['activeTab','scripting']);
  console.log('PASS partial Chinese selection, true browser zoom 125% / 200%');
  console.log('PASS CDP installed action, native speech, code, isolation, restricted, editable, reload and recovery');
}
start(run,true).catch(e=>{console.error(e);process.exitCode=1});
