const {start,file,assert,shot,layout,axe,state,ready}=require('./session.cjs');
const url=require('node:url').pathToFileURL(file).href;
async function run(ctx){
  const p=await ctx.newPage();
  const click=id=>p.locator('#'+id).click();
  const lang=()=>p.locator('html').getAttribute('lang');
  const row=()=>p.locator('[aria-current="step"]').innerText();
  const edit=async text=>{
    await click('paste');
    await p.locator('#draft').fill(text);
    await click('apply');
  };
  await p.goto(url); await ready(p);
  assert.equal(await lang(),'en');
  assert.equal(await p.evaluate(()=>localStorage.length),0);
  await p.waitForFunction(()=>document.querySelector('#voice').options.length>1);
  assert.ok(await p.locator('.sentence').count()>=6);
  await shot(p,'en'); await layout(p); await axe(p);
  const tree=await p.locator('body').ariaSnapshot();
  for(const label of ['Read aloud','Reading speed','Local voice','Next sentence','Skip code','Export text']) assert.ok(tree.includes(label));
  assert.equal(await p.locator('#practise').count(),1);
  await click('practise');
  await p.evaluate(()=>{
    const n=document.querySelector('#example').firstChild;
    getSelection().setBaseAndExtent(n,2,n,14);
  });
  const excerpt=await p.evaluate(()=>getSelection().toString());
  await click('take');
  assert.equal(await p.locator('.sentence').textContent(),excerpt.trim());
  await click('sample');
  await p.locator('#voice').selectOption({index:1});
  assert.equal(await p.locator('#voice').evaluate(e=>e.selectedIndex),1);
  await p.locator('#voice').selectOption({index:0});
  await click('play'); await state(p,'playing');
  await click('play'); await state(p,'paused');
  await click('next');const before=await row();
  await click('zh'); assert.equal(await lang(),'zh-CN');assert.equal(await row(),before);
  await state(p,'paused');
  await click('play'); await state(p,'playing');
  await click('stop'); await state(p,'idle');
  await p.reload();await ready(p);assert.equal(await lang(),'zh-CN');
  await click('sample'); await click('next'); await click('next');
  await shot(p,'zh');await axe(p);
  await click('prev');await p.locator('#speed').press('ArrowRight');
  assert.equal(await p.locator('#speed').inputValue(),'1.1');
  await click('en');assert.equal(await lang(),'en');
  await click('install');await p.locator('dialog[open]').waitFor();await p.keyboard.press('Escape');
  await edit('  ');assert.ok(await p.locator('#editError').innerText());
  await p.locator('#draft').fill('Hi.\n~~~\ncode();\n~~~\n你好！');
  await click('apply'); assert.equal(await p.locator('.sentence').count(),2);
  await click('play'); await state(p,'playing');await state(p,'done');
  console.log('Native en + zh local speech start and final end');
  await click('skip');assert.ok((await p.locator('#lines').innerText()).includes('code();'));
  await click('skip');await click('sample');await p.keyboard.press('Escape');
  assert.equal(await p.locator('.sentence').count(),2);
  const [dl]=await Promise.all([p.waitForEvent('download'), click('save')]);
  assert.equal(require('node:fs').readFileSync(await dl.path(),'utf8'),'Hi.\n你好！\n');
  await click('paste');await p.locator('#draft').fill('沉默。');await click('apply');
  await click('play');await state(p,'playing');await state(p,'done');
  console.log('Native Chinese sentence completed');
  await click('paste');await p.locator('#draft').fill('waves '.repeat(8500));await click('apply');
  await click('play');await state(p,'playing');await click('stop');
  await click('paste'); await p.locator('#draft').fill('word'.repeat(15001));await click('apply');
  assert.ok(await p.locator('#editError').innerText());await p.keyboard.press('Escape');
  const upload=async buffer=>p.setInputFiles('#file',{name:'passage.txt',mimeType:'text/plain',buffer});
  await upload(Buffer.from([0xff,0xfe,0]));
  await p.locator('#error:not(:empty)').waitFor();
  await upload(Buffer.from('One. Two.\n<svg onload="bad()">\n三。'));
  await click('accept');assert.equal(await p.locator('.sentence').count(),4);
  assert.equal(await p.locator('#lines svg').count(),0);
  await p.locator('.sentence').first().focus();await p.keyboard.press('ArrowRight');
  assert.match(await row(),/Two/);
  await click('sample');await click('accept');
  await p.evaluate(()=>localStorage.setItem('lxreadshoal.ui','other'));
  await p.reload();await ready(p);assert.equal(await lang(),'en');
  const cdp=await ctx.newCDPSession(p);
  for (const [width,zoom] of [[960,1],[1280,1],[1440,1],[1280,1.25],[1440,2],[960,2]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:Math.floor(width/zoom),height:Math.floor(900/zoom),mobile:false,deviceScaleFactor:zoom});
    for(const id of ['zh','en']) { await click(id); await layout(p); }
  }
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  const quiet=await ctx.newPage();
  await quiet.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable')}});
    Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{name:'Cloud',localService:false}],speak(){throw Error('forbidden')}}});
  });
  await quiet.goto(url);await ready(quiet);
  assert.equal(await quiet.locator('html').getAttribute('lang'),'en');
  await quiet.click('#zh');await quiet.click('#next');
  assert.ok(await quiet.isDisabled('#play'));assert.ok(await quiet.innerText('#notice'));
  assert.ok(await quiet.isEnabled('#save'));await axe(quiet);
  await quiet.click('#en');await quiet.reload();await ready(quiet);
  assert.equal(await quiet.locator('html').getAttribute('lang'),'en');
  const sim=await ctx.newPage();
  await sim.addInitScript(()=>{
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>[{localService:true,lang:'en',name:'Stub'}],
      cancel(){sessionStorage.setItem('cancel','yes')},
      speak(u){window.testSpeech=u;u.onstart()}
    }});
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text}}});
  });
  await sim.goto(url);await ready(sim);await sim.click('#play');
  await sim.evaluate(()=>window.testSpeech.onerror({error:'interrupted'}));await state(sim,'failed');
  await sim.click('#play');await state(sim,'playing');
  await sim.evaluate(()=>sessionStorage.clear());
  await sim.reload();await ready(sim);
  assert.equal(await sim.evaluate(()=>sessionStorage.getItem('cancel')),'yes');
  console.log('PASS offline, language, storage, export, layouts, simulated interruption, unload and remote-only voices');
}
start(run).catch(e=>{console.error(e);process.exitCode=1});
