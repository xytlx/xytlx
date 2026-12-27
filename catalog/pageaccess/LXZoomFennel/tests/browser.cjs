const {run,shot,axe,assert,path,fs,zoomDriver}=require('./support.cjs');
const {pathToFileURL}=require('node:url');
const html=path.resolve(process.argv[2]||'LXZoomFennel.html');
const key='LXZoomFennel.language';
run('offline',async ctx=>{
  assert.ok(fs.existsSync(html),'built offline viewer required');
  const p=ctx.pages()[0], traffic=[];
  await ctx.route(/^https?:/,r=>{traffic.push(r.request().resourceType());return r.abort()});
  const open=()=>p.goto(pathToFileURL(html).href);
  const lang=()=>p.locator('html').getAttribute('lang');
  const scale=()=>p.locator('#zoomValue').textContent();
  const state=()=>p.locator('#picture').getAttribute('style');
  const fit=async()=>{await p.click('#fit');await p.waitForFunction(()=>document.querySelector('#fit').ariaPressed==='true')};
  const layout=async()=>{
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
      [...document.querySelectorAll('button')].filter(b=>b.offsetWidth).every(b=>{
        const r=b.getBoundingClientRect();
        return r.left>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
      })),await p.evaluate(()=>[innerWidth,innerHeight].join(' x ')));
  };
  await open(); await p.waitForSelector('#picture');
  assert.equal(await lang(),'en');
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
  await layout(); await shot(p,'en'); await axe(p);
  await p.click('#actual'); assert.equal(await scale(),'100%');
  await p.keyboard.press('+'); assert.equal(await scale(),'125%');
  const zoomed=await state();
  await p.keyboard.press('ArrowRight'); assert.notEqual(await state(),zoomed);
  const pan=await state();
  await p.click('#zh'); assert.equal(await lang(),'zh-CN'); assert.equal(await state(),pan);
  await p.reload(); await p.waitForSelector('#picture'); assert.equal(await lang(),'zh-CN');
  await p.click('#samples'); await p.click('#chart'); await p.waitForSelector('#samplesDialog',{state:'hidden'});
  await p.click('#actual'); await p.keyboard.press('ArrowRight'); await shot(p,'zh');
  await axe(p);
  await p.click('#en'); await p.click('#setup'); await p.waitForSelector('dialog[open]');
  await p.keyboard.press('Escape'); await p.click('#help'); await p.keyboard.press('Escape');
  await p.click('#samples'); await p.click('#landscape');
  const box=await p.locator('#stage').boundingBox();
  await p.mouse.move(box.x+box.width*.42,box.y+box.height*.46);
  const initial=await scale(); await p.mouse.wheel(0,-120);
  await p.waitForFunction(s=>document.querySelector('#zoomValue').textContent!==s,initial);
  await p.mouse.down();await p.mouse.move(box.x+box.width*.6,box.y+box.height*.6,{steps:4});await p.mouse.up();
  await p.click('#reset');assert.equal(await scale(),initial);
  const file={name:'长文件名-a&b-'.repeat(12)+'.png',mimeType:'image/png',buffer:fs.readFileSync(path.resolve(__dirname,'../extension/128.png'))};
  await p.setInputFiles('#file',file);
  await p.waitForFunction(()=>document.querySelector('#filename').textContent.endsWith('.png'));
  await p.click('#zh'); assert.equal(await p.textContent('#filename'),file.name);
  await p.setInputFiles('#file',{...file,name:'bad.png',buffer:Buffer.from('broken')});
  await p.waitForSelector('#notice:not([hidden])');
  assert.equal(await p.textContent('#filename'),file.name);
  await p.setInputFiles('#file',{...file,name:'denied.svg',mimeType:'image/svg+xml'});
  await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('32'));
  for (const event of ['drop','paste']) {
    await p.evaluate(({data,event})=>{
      const dt=new DataTransfer();
      dt.items.add(new File([Uint8Array.from(data)],event+'.png',{type:'image/png'}));
      document.dispatchEvent(event==='paste'?new ClipboardEvent('paste',{clipboardData:dt}):new DragEvent('drop',{dataTransfer:dt}));
    },{data:[...file.buffer],event});
    await p.waitForFunction(name=>document.querySelector('#filename').textContent===name,event+'.png');
  }
  await p.setInputFiles('#file',file); await p.waitForFunction(n=>document.querySelector('#filename').textContent===n,file.name);
  const zoomTo=await zoomDriver(ctx,p);
  for(const width of [960,1280,1440])for(const zoom of [1,1.25,2]){
    await p.setViewportSize({width,height:900});
    await zoomTo(zoom);
    for(const id of ['en','zh']){await p.click('#'+id);await fit();await layout()}
  }
  await zoomTo(1);await zoomTo.close();
  await p.evaluate(k=>localStorage.setItem(k,'broken'),key);await p.reload();
  assert.equal(await lang(),'en');
  await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
  await p.reload();await p.click('#zh');assert.equal(await lang(),'zh-CN');await p.click('#en');
  assert.equal(await lang(),'en');assert.deepEqual(traffic,[]);
  console.log('File, drop, paste, recover, anchors, keyboard, locales, storage blocked, 960/1280/1440 and real zoom 100/125/200%');
}).catch(e=>{console.error(e);process.exitCode=1});
