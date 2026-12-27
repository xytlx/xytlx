'use strict';
const {session,clean,shot,axe,layout}=require('./support.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const folder=path.resolve(process.argv[2]||'extension');
const sound='data:text/html,'+encodeURIComponent(`<!doctype html><title>Noise source</title>
<button onclick="play()">Start</button><script>
function play(){
 const a=new AudioContext(),b=a.createBuffer(1,a.sampleRate,a.sampleRate);
 const pcm=b.getChannelData(0);for(let i=0;i<pcm.length;i++)pcm[i]=(Math.random()-.5)*.008;
 const s=a.createBufferSource();s.buffer=b;s.loop=true;s.connect(a.destination);s.start();
 window.source=s;window.ctx=a;
}</script>`);
(async()=>{
 const {c,dir}=await session(true);
 try{
   const cdp=await c.browser().newBrowserCDPSession();
   const {id}=await cdp.send('Extensions.loadUnpacked',{path:folder});
   const origin='chrome-extension://'+id+'/';
   const ready=c.serviceWorkers().find(w=>w.url().startsWith(origin))||await c.waitForEvent('serviceworker',w=>w.url().startsWith(origin));
   assert.ok(await ready.evaluate(()=>chrome.action.onClicked.hasListeners()));
   console.log('ready');const restricted=c.pages()[0];
   await restricted.goto(process.argv[3]==='chrome'?'chrome://chrome-urls/':'edge://edge-urls/');
   const open=async()=>{
     const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
     const waiting=c.waitForEvent('page');
     await cdp.send('Extensions.triggerAction',{id,targetId:targetInfos[0].targetId});
     const p=await waiting;await p.waitForURL(origin+'dashboard.html');await p.waitForSelector('#desk[aria-busy=false]');return p;
   };
   let page=await open();
   const count=async n=>page.waitForFunction(num=>document.querySelectorAll('.source').length===num&&document.querySelector('#desk').ariaBusy==='false',n);
   const lang=()=>page.locator('html').getAttribute('lang');
   const click=q=>page.locator(q).first().click();
   const status=()=>page.locator('#status').textContent();
   assert.equal(await lang(),'en');assert.match(await page.title(),/LXSoundBunting/);
   await count(0);assert.ok(await page.locator('.empty').isVisible());
   const meta=await page.evaluate(async()=>({manifest:chrome.runtime.getManifest(),tabs:await chrome.tabs.query({})}));
   assert.equal(meta.manifest.action.default_title,'LXSoundBunting');
   assert.ok(meta.tabs.every(t=>t.url?.startsWith(origin)||(!t.url&&!t.title)));
   assert.ok(await page.evaluate(async()=>{
     const here=await chrome.tabs.getCurrent();
     const other=(await chrome.tabs.query({})).find(t=>t.id!==here.id);
     if(!other||other.mutedInfo?.muted)return false;
     const stale={...other,audible:true};
     const outcome=await Sound.change(chrome.tabs,chrome.runtime.id,[stale],'mute',[other.id]);
     return outcome.skipped===1 && !(await chrome.tabs.get(other.id)).mutedInfo.muted;
   }));
   console.log('restricted page isolated');
   const peers=[];
   for(let i=0;i<3;i++)peers.push(await c.newPage());
   const opened=c.waitForEvent('page');
   await page.evaluate(async()=>{await chrome.windows.create({url:'about:blank',focused:true})});
   peers.push(await opened);
   for(const p of peers){await p.goto(sound);await p.getByRole('button').click()}
   // Wait for all four real browser signals before taking the snapshot.
   const deadline=Date.now()+15000;
   while(Date.now()<deadline) {
     const n=await page.evaluate(async()=>(await chrome.tabs.query({audible:true})).length);
     if(n===4) break;
     await new Promise(r=>setTimeout(r,100));
   }
   assert.ok((await Promise.all(peers.map(p=>p.evaluate(()=>ctx.state==='running')))).every(Boolean));
   const live=await page.evaluate(async()=>(await chrome.tabs.query({audible:true})).sort((a,b)=>a.windowId-b.windowId||a.index-b.index));
   assert.equal(live.length,4);assert.equal(new Set(live.map(t=>t.windowId)).size,2);
   const read=t=>page.evaluate(async id=>(await chrome.tabs.get(id)).mutedInfo,t.id);
   const other=path.join(dir,'peer');fs.mkdirSync(other);
   fs.writeFileSync(path.join(other,'manifest.json'),JSON.stringify({name:'Mute fixture',version:'1.0',manifest_version:3}));
   fs.writeFileSync(path.join(other,'peer.html'),'<!doctype html><title>Peer</title>');
   const foreign=await cdp.send('Extensions.loadUnpacked',{path:other});
   const helper=await c.newPage();await helper.goto('chrome-extension://'+foreign.id+'/peer.html');
   const outside=(t,muted)=>helper.evaluate(async({id,muted})=>{await chrome.tabs.update(id,{muted})},{id:t.id,muted});
   await outside(live[2],true);
   assert.equal((await read(live[2])).extensionId,foreign.id);
   assert.equal(await page.locator('.source').count(),0);
   await click('#refresh');await count(4);
   assert.equal(await page.locator('.theirs').count(),1);
   await page.locator('.active input').first().focus();await page.keyboard.press('Space');
   await click('#zh');assert.equal(await lang(),'zh-CN');
   assert.equal(await page.locator('.source input:checked').count(),1);
   await layout(page);await axe(page);await click('#en');await click('#mute');
   await page.waitForSelector('.mine');
   assert.equal((await read(live[0])).extensionId,id);
   assert.equal((await read(live[1])).muted,false);
   assert.equal((await read(live[3])).muted,false);
   assert.equal((await read(live[2])).extensionId,foreign.id);
   console.log('mute verified',await status());
   await page.bringToFront();await shot(page,'action');await layout(page);await axe(page);
   await click('#help');await page.keyboard.press('Escape');
   await click('#zh');await page.close();page=await open();
   assert.equal(await lang(),'zh-CN');assert.equal(await page.locator('.mine').count(),1);
   await click('#restore');await page.waitForSelector('.mine',{state:'detached'});
   assert.equal((await read(live[0])).muted,false);
   await click('.active input');await page.locator('.active input').last().click();
   await click('#mute');await page.waitForFunction(()=>document.querySelectorAll('.mine').length===2);
   for(const i of [0,3])assert.equal((await read(live[i])).extensionId,id);
   await click('#restore');await page.waitForSelector('.mine',{state:'detached'});
   await click('.active .solo');await page.waitForFunction(()=>document.querySelectorAll('.mine').length===2);
   assert.equal((await read(live[0])).muted,false);
   await outside(live[1],false);await outside(live[1],true);
   await click('#restore');await page.waitForSelector('.mine',{state:'detached'});
   assert.equal((await read(live[1])).extensionId,foreign.id);
   assert.equal((await read(live[2])).extensionId,foreign.id);
   assert.equal((await read(live[3])).muted,false);
   await click('.active .locate');
   assert.ok(await page.evaluate(async id=>(await chrome.tabs.get(id)).active,live[0].id));
   await page.bringToFront();await click('.active input');
   await page.evaluate(async id=>chrome.tabs.remove(id),live[0].id);
   await click('#mute');await page.waitForSelector('#status.error');console.log('closed:',await status());
   await click('#refresh');await count(3);
   await page.evaluate(()=>localStorage.setItem('LXSoundBunting.language','fr'));
   await page.reload();await count(3);assert.equal(await lang(),'en');
   await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
   await page.reload();await count(3);await click('#zh');assert.equal(await lang(),'zh-CN');
   await click('.active .single');await page.waitForSelector('.mine');await click('.mine .single');
   await page.waitForSelector('.mine',{state:'detached'});
   assert.equal((await read(live[3])).muted,false);
   assert.equal((await read(live[2])).extensionId,foreign.id);
   await click('.active .single');await page.waitForSelector('.mine');
   await page.evaluate(async id=>chrome.tabs.remove(id),live[3].id);
   await click('#restore');await page.waitForSelector('#status.error');await count(2);
   assert.equal((await read(live[1])).extensionId,foreign.id);
   clean();console.log('PASS isolated MV3 action, solo, restore, takeover, close, focus, languages');
 }finally{await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
