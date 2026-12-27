const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const channel=process.argv[3]||'chrome', file=path.resolve(process.argv[2]||'LXTempoAzalea.html');
const axePath=process.env.AXE_FILE||process.env.AXE_PATH;
const save=process.env.TEMPO_CAPTURE;
const snap=async (p,name)=>{ if(save) await p.screenshot({path:path.join(save,name+'.png')}); };
const silent=require('./signal.cjs');
async function run(){
  assert.ok(fs.existsSync(file),'missing offline player');
  const b=await chromium.launch({channel,headless:true});
  try{
    console.log(process.platform,process.version,channel,b.version());
    const ctx=await b.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const bad=[];
    await ctx.route(/^https?:/,r=>{bad.push('network');return r.abort()});
    const p=await ctx.newPage(); p.setDefaultTimeout(5500);
    p.on('pageerror',e=>bad.push(e.message));
    const rate=async n=>p.waitForFunction(n=>document.querySelector('video').playbackRate===n,n);
    const lang=async l=>assert.equal(await p.getAttribute('html','lang'),l);
    const check=async()=>assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('body,main,button,header,section,form')].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.className)),[]);
    const ready=async()=>p.waitForFunction(()=>document.querySelector('video').readyState>=2&&!document.querySelector('#plus').disabled);
    const axe=async()=>{
      if(!axePath) return;
      await p.evaluate(fs.readFileSync(axePath,'utf8'));
      const issues=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(issues,[]);
    };
    await p.goto(pathToFileURL(file).href); await ready(); await lang('en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await check(); await snap(p,'en'); await axe();
    const ax=await p.locator('main').ariaSnapshot();
    assert.ok(ax.includes('button "Open file"') && ax.includes('switch "Keep pitch"'));
    assert.ok(await p.locator('meta[http-equiv="Content-Security-Policy"]').count(),'offline media must be confined to local blobs');
    await p.press('#scale','ArrowRight'); await rate(1.01);
    await p.click('#reset');await rate(1);
    assert.ok(await p.locator('video').evaluate(v=>v.paused && v.duration>5));
    await p.click('#play'); await p.waitForFunction(()=>document.querySelector('video').currentTime>0.15);
    await p.click('#play'); await p.press('#seek','ArrowRight');
    await p.click('#plus'); await rate(1.05);
    await p.fill('#custom','1.37');await p.press('#custom','Enter');await rate(1.37);
    await p.focus('#hold'); await p.keyboard.down('Space'); await rate(2);
    await p.keyboard.up('Space'); await rate(1.37);
    await p.hover('#hold'); await p.mouse.down(); await rate(2); await p.mouse.move(3,3); await p.mouse.up(); await rate(1.37);
    await p.hover('#hold'); await p.mouse.down(); await rate(2);
    await p.evaluate(()=>window.dispatchEvent(new Event('blur'))); await rate(1.37); await p.mouse.up();
    await p.click('#pitch'); assert.equal(await p.locator('video').evaluate(v=>v.preservesPitch),false);
    await p.fill('#custom','8');await p.press('#custom','Enter');await rate(1.37);
    assert.match(await p.innerText('#message'),/0.25/);
    await p.click('#zh'); await lang('zh-CN'); assert.equal(await p.inputValue('#custom'),'8');
    await p.click('#reset'); await rate(1); await p.click('[data-rate="1.5"]'); await rate(1.5);
    await p.locator('#seek').evaluate(el=>{el.value=el.max*.64;el.dispatchEvent(new Event('input'))});
    await p.waitForFunction(()=>!document.querySelector('video').seeking);
    await p.mouse.move(2,2);await snap(p,'zh');await axe();
    await p.click('#guide');await p.waitForSelector('dialog[open]');await p.keyboard.press('Escape');
    for(const w of [1440,1280,960]){
      for (const zoom of [1,1.25,2]){
        await p.setViewportSize({width:w,height:900});
        await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        assert.equal(await p.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).zoom)),zoom);
        for (const l of ['en','zh']) {await p.click('#'+l); await check();await rate(1.5);}
      }
    }
    await p.reload();await ready();await lang('zh-CN');
    const send=(name,mimeType,buffer)=>p.setInputFiles('#file',{name,mimeType,buffer});
    await send('测验.wav','audio/wav',silent());
    await p.waitForFunction(()=>document.querySelector('video').duration===4);
    await p.click('#play');await p.waitForFunction(()=>!document.querySelector('video').paused);
    await p.click('#mute');assert.ok(await p.locator('video').evaluate(v=>v.muted));
    await p.click('#mute');assert.equal(await p.inputValue('#volume'),'1');await p.press('#volume','ArrowLeft');
    assert.equal(await p.locator('video').evaluate(v=>v.volume),.95);
    await p.click('#play'); await p.click('#minus');await rate(.95);await p.click('#en');await lang('en');await rate(.95);
    assert.match(await p.innerText('#name'),/测验.wav/);
    await send('broken.mp4','video/mp4',Buffer.from('no media'));
    await p.waitForFunction(()=>document.querySelector('#fileStatus').textContent.includes('decode'));await rate(.95);
    await p.click('#sample'); await p.waitForFunction(()=>document.querySelector('video').duration>5); await ready();
    await p.evaluate(()=>localStorage.setItem('LXTempoAzalea.lang','xx'));
    await p.reload();await ready();await lang('en');
    await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await p.reload();await ready(); await lang('en'); await p.click('#zh'); await lang('zh-CN');await p.click('#plus');await rate(1.05);
    assert.deepEqual(bad,[]);
    console.log('PASS file, play/seek, sample, own WAV, invalid media, recovery, hold, pitch, language, storage, 18 layouts, offline',axePath?'axe en + zh':'');
  }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
