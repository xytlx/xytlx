const {run,input,assert,capture,audit,fs,path} = require('./common.cjs');
const original='# Brief\nReview the launch notes.\n\n## Deliverable\nTwo paragraphs.';
const nextText = [
  '# Release notes for the field team',
  'Write a short handover for the next mapping shift.',
  'Use the survey log below as your only source.',
  '',
  '## Observations',
  'The north loop is open to walkers until sunset.',
  'Bridge repairs have closed the east crossing.',
  'The river gauge was last read at 08:40.',
  '',
  '## Instructions',
  '1. Separate confirmed changes from open questions.',
  '2. Give the detour before the reason for closure.',
  '3. Leave missing times unknown.',
  '',
  '## Output',
  'Return two paragraphs and a short checklist.',
  'Keep the whole note under 160 words.'
].join('\n');

run(true,async ctx=>{
  const cdp = await ctx.browser().newBrowserCDPSession();
  assert.ok(fs.existsSync(path.join(input,'manifest.json')), 'unpacked MV3 package is required');
  const {id} = await cdp.send('Extensions.loadUnpacked',{path:input});
  assert.match(id,/^[a-p]{32}$/);
  const belongs=w=>w.url()==='chrome-extension://'+id+'/worker.js';
  const worker=ctx.serviceWorkers().find(belongs)||await ctx.waitForEvent('serviceworker',belongs);
  assert.equal(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()),true);
  console.log('Toolbar listener ready');
  const blocked=[];
  const fixture='https://desk.example/';
  await ctx.route(/^https?:/,r=>{
    const url=r.request().url();
    if(![fixture,fixture+'other','https://frame.example/'].includes(url)){
      blocked.push(url);
      return r.abort();
    }
    return r.fulfill({contentType:'text/html',body:url.includes('frame.example')?'<textarea>frame</textarea>':
      '<!doctype html><title>Field notebook</title><form><label>Project brief<textarea id="brief" aria-label="Project brief" rows="8" cols="60">'+original+'</textarea></label>'+
      '<textarea id="sibling">Keep intact</textarea><input type="password"><input type="text">'+
      '<textarea readonly>Locked</textarea><textarea disabled></textarea><textarea hidden></textarea>'+
      '<textarea style="opacity:0" id="hidden">Invisible</textarea><iframe src="https://frame.example/"></iframe><button>Send</button></form>'+
      '<script>window.sends=0;window.writes=0;document.addEventListener("submit",e=>{e.preventDefault();sends++});'+
      'document.querySelector("button").onclick=()=>sends++;document.addEventListener("input",()=>writes++)</script>'});
  });
  const page=ctx.pages()[0], other=await ctx.newPage();
  await other.goto(fixture+'other');
  await page.goto(fixture);
  async function invoke(target=page,field='#brief',success=true){
    await target.bringToFront();
    if(field) await target.locator(field).focus();
    const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
    const targetInfo=targetInfos.find(t=>t.url===target.url());
    assert.ok(targetInfo,JSON.stringify(targetInfos.map(t=>[t.type,t.url.split(':')[0]])));
    const [p]=await Promise.all([ctx.waitForEvent('page'),
      cdp.send('Extensions.triggerAction',{id,targetId:targetInfo.targetId})]);
    await p.waitForURL('chrome-extension://'+id+'/**');
    await p.waitForSelector('body[data-state="'+(success?'locked':'blocked')+'"]');
    assert.match(await p.title(),/LXPromptFurl/);
    return p;
  }
  const val=()=>page.inputValue('#brief');
  let ui=await invoke();
  assert.equal(await ui.inputValue('#draft'),original);
  assert.equal(await ui.locator('html').getAttribute('lang'),'en');
  await ui.fill('#draft',nextText);
  await ui.click('#apply');
  assert.equal(await val(),original);
  await audit(ui,'fill confirmation');
  assert.equal(await ui.evaluate(()=>document.activeElement.id),'cancel');
  await ui.click('#cancel');
  assert.equal(await val(),original);
  await ui.click('#apply');
  await ui.click('#confirm');
  await ui.waitForSelector('body[data-state="filled"]');
  assert.equal(await val(),nextText);
  assert.equal(await other.inputValue('#brief'),original);
  assert.equal(await page.inputValue('#sibling'),'Keep intact');
  assert.equal(await page.evaluate(()=>writes),1);
  assert.equal(await page.evaluate(()=>sends),0);
  await capture(ui,'action');
  await audit(ui,'extension');
  for(const factor of [1.25,2,1]){
    const z=await ui.evaluate(async factor=>{
      const t=await chrome.tabs.getCurrent();
      await chrome.tabs.setZoom(t.id,factor);
      return chrome.tabs.getZoom(t.id);
    },factor);
    assert.ok(Math.abs(z-factor)<0.01, 'zoom factor');
    await ui.waitForFunction(f=>Math.abs(innerWidth-1440/f)<4,factor);
    assert.ok(await ui.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await ui.inputValue('#draft'),nextText);
  }
  await ui.click('#undo');
  await ui.click('#confirm');
  await ui.waitForSelector('body[data-state="locked"]');
  assert.equal(await val(),original);
  await ui.click('#zh');
  await ui.fill('#draft','updated');
  await ui.click('#apply');
  await page.evaluate(()=>document.querySelector('#brief').value='newer');
  await ui.click('#confirm');
  await ui.waitForSelector('#status[data-error=true]');
  assert.equal(await val(),'newer');
  assert.equal(await ui.inputValue('#draft'),'updated');
  await ui.close();
  await page.reload();
  ui=await invoke();
  assert.equal(await ui.locator('html').getAttribute('lang'),'zh-CN');
  await ui.click('#en');
  await ui.fill('#draft','revised');
  await ui.click('#apply');
  await page.evaluate(()=>{const a=document.querySelector('#brief'); a.replaceWith(a.cloneNode(true))});
  await ui.click('#confirm');
  await ui.waitForSelector('#status[data-error=true]');
  assert.equal(await val(),original);
  await ui.close();
  ui=await invoke();
  await ui.fill('#draft','update');
  await page.evaluate(()=>document.querySelector('#brief').maxLength=3);
  await ui.click('#apply');
  await ui.click('#confirm');
  await ui.waitForSelector('#status[data-error=true]');
  assert.equal(await val(),original);
  await page.evaluate(()=>document.querySelector('#brief').removeAttribute('maxlength'));
  await ui.click('#apply');
  await ui.click('#confirm');
  await ui.waitForSelector('body[data-state=filled]');
  await page.evaluate(()=>document.querySelector('#brief').value='external');
  await ui.click('#undo');
  await ui.click('#confirm');
  await ui.waitForSelector('#status[data-error=true]');
  assert.equal(await val(),'external');
  assert.equal(await page.evaluate(()=>sends),0);
  await ui.close();
  ui=await invoke();
  await ui.fill('#draft','different');
  await page.reload();
  await ui.click('#apply');
  await ui.click('#confirm');
  await ui.waitForSelector('#status[data-error=true]');
  assert.equal(await val(),original);
  await ui.close();
  for(const selector of ['input[type=password]','input[type=text]','textarea[readonly]','#hidden','iframe']){
    ui=await invoke(page,selector,false);
    assert.equal(await ui.inputValue('#draft'),'');
    assert.ok(await ui.isDisabled('#apply'));
    await ui.close();
  }
  await page.reload();
  ui=await invoke();
  await ui.fill('#draft','other prompt');
  await ui.click('#apply');
  await page.evaluate(()=>document.querySelector('#brief').setAttribute('aria-label','Different recipient'));
  await ui.click('#confirm');
  await ui.waitForFunction(()=>document.querySelector('#status').dataset.error==='true'||document.body.dataset.state==='filled');
  assert.equal(await val(),original);
  await ui.close();
  for(const change of ['disabled','readOnly','hidden']){
    await page.reload();
    ui=await invoke();
    await ui.fill('#draft','never inserted');
    await ui.click('#apply');
    await page.evaluate(k=>document.getElementById('brief')[k]=true,change);
    await ui.click('#confirm');
    await ui.waitForSelector('#status[data-error=true]');
    assert.equal(await val(),original);
    await ui.close();
  }
  await page.reload();
  ui=await invoke();
  await ui.fill('#draft','cannot apply twice');
  const newer=await invoke();
  await ui.click('#apply');
  await ui.click('#confirm');
  await ui.waitForSelector('#status[data-error=true]');
  assert.equal(await val(),original);
  await ui.close();
  await newer.close();
  await page.goto('chrome://version/');
  ui=await invoke(page,null,false);
  assert.ok(await ui.isDisabled('#apply'));
  await audit(ui,'blocked');
  assert.equal(await ui.inputValue('#draft'),'');
  await ui.close();
  assert.deepEqual(blocked,[]);
}).catch(e=>{console.error(e);process.exitCode=1});
