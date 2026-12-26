const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const directory=path.resolve(process.argv[2]||'extension');
const channel=process.argv[3]||'chrome';
const source='https://journal.invalid/coast';
const article='<!doctype html><html lang="en"><meta charset="utf-8"><title>Shore log</title>'+
  '<style>body{background:#f8f5eb;color:#173349;margin:10vh auto;width:76%;max-width:920px;font:26px/1.65 Georgia}'+
  'h1{font:60px Georgia;margin:30px 0}header{letter-spacing:3px;border-bottom:1px solid;padding-bottom:20px;font:600 15px Segoe UI;color:#80511d}'+
  'article{padding-bottom:35px;border-bottom:1px solid #c9c3ae}</style><header>COASTAL JOURNAL &nbsp; / &nbsp; NORTH HEAD &nbsp; &nbsp; 07</header>'+
  '<article><h1>Measuring the tide</h1><p id="first">Before dawn the eastern steps were dry. A brass pin in the stone marked the reach of the last tide.</p>'+
  '<p id="second">Along the pier, the <em>water line</em> rose by a handspan between the first two readings. At noon it reached the lower hinge of the gate.</p>'+
  '<p>Inside the shed, a water line on the wall told a different story. It was left by the winter storm.</p></article>'+
  '<div style="margin-top:1000px"><form><p id="field">water line</p><input value="example"><textarea>synthetic</textarea></form>'+
  '<div contenteditable id="edit">water line</div><div role="textbox" id="role">water line</div>'+
  '<div hidden>water line</div><div style="opacity:0">water line</div><span id="end">Last</span></div></html>';
async function poll(read,reason) {
  for(let i=0;i<140;i++) {
    const value=await read();
    if(value) return value;
    await new Promise(r=>setTimeout(r,60));
  }
  throw Error('Timed out waiting for '+reason);
}
// Toolbar popups have their own CDP target, distinct from the selected tab.
async function toolbar(cdp,id,tab) {
  await cdp.send('Extensions.triggerAction',{id,targetId:tab});
  const url='chrome-extension://'+id+'/popup.html';
  const {targetId}=await poll(async()=> (await cdp.send('Target.getTargets')).targetInfos.find(t=>t.url===url),'action');
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId});
  let serial=0;
  async function call(method,params={}) {
    const seq=++serial;
    const reply=new Promise((resolve,reject)=>{
      function handle(e) {
        if(e.sessionId!==sessionId) return;
        const m=JSON.parse(e.message);
        if(m.id!==seq) return;
        clearTimeout(timeout);
        cdp.off('Target.receivedMessageFromTarget',handle);
        m.error?reject(Error(m.error.message)):resolve(m.result);
      }
      const timeout=setTimeout(()=>reject(Error(method)),6000);
      cdp.on('Target.receivedMessageFromTarget',handle);
    });
    await cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({method,params,id:seq})});
    return reply;
  }
  async function run(expression) {
    const obj=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(obj.exceptionDetails) throw Error(obj.exceptionDetails.exception.description);
    return obj.result.value;
  }
  const wait=expr=>poll(()=>run(expr),expr);
  const click=s=>run('document.querySelector('+JSON.stringify(s)+').click()');
  const note=async text=>{
    await run('document.querySelector("#note").focus();document.querySelector("#note").select()');
    await call('Input.insertText',{text});
  };
  const close=async()=>{
    await cdp.send('Target.closeTarget',{targetId});
    await poll(async()=>!(await cdp.send('Target.getTargets')).targetInfos.some(t=>t.targetId===targetId),'close');
  };
  await wait('document.body?.dataset.ready==="yes"');
  return {run,click,wait,note,close,call};
}
async function main(){
  const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json')));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);
  for(const key of ['content_scripts','host_permissions','background','externally_connectable']) assert.ok(!manifest[key]);
  const ctx=await chromium.launchPersistentContext('',{headless:true,channel,locale:'zh-CN',offline:true,
    ignoreDefaultArgs:['--disable-extensions'],args:['--window-size=1600,1200','--screen-info={2560x1600 devicePixelRatio=2}','--enable-extensions','--enable-unsafe-extension-debugging']});
  try {
    const browser=ctx.browser(), cdp=await browser.newBrowserCDPSession();
    console.log(channel,browser.version());
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:directory});
    const unexpected=[];
    await ctx.route('**/*',route=>{
      if(route.request().url().startsWith('https://journal.invalid/')) return route.fulfill({contentType:'text/html',body:route.request().url()===source?article.replace('<article>','<article style="margin-top:2400px">'):article});
      unexpected.push(route.request().url());
      return route.abort();
    });
    const other=ctx.pages()[0], page=await ctx.newPage();
    await other.goto('https://journal.invalid/other');
    await page.goto(source+'?mode=draft#demo');
    await page.bringToFront();
    const initial=await page.locator('body').innerHTML();
    const open=async()=>{
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const tab=targetInfos.find(info=>info.url===page.url());
      return toolbar(cdp,id,tab.targetId);
    };
    async function select(selector,last) {
      await page.evaluate(([a,b])=>{
        const r=new Range();
        r.selectNodeContents(document.querySelector(a));
        if(b) r.setEndAfter(document.querySelector(b));
        getSelection().removeAllRanges();
        getSelection().addRange(r);
      },[selector,last]);
    }
    const marks=p=>p.evaluate(()=>Array.from(CSS.highlights.get('lx-quote-sextant')||[],r=>r.toString()));
    await select('em');
    let ui=await open();
    assert.equal(await ui.run('document.documentElement.lang'),'en');
    assert.equal(await ui.run('document.querySelector("#quote").textContent'),'water line');
    assert.equal(await ui.run('document.querySelector("#count").textContent.includes("2")'),true);
    const link=await ui.run('document.querySelector("#link").value');
    assert.ok(link.startsWith(source+'#:~:text=')&&link.includes('water%20line')&&!link.includes('draft'),link);
    await ui.note('Compare the pier with the mark on the shed wall.');
    await ui.click('#save');
    await ui.wait('document.querySelector("#total").textContent==="1"');
    await ui.click('#locate');
    await page.waitForFunction(()=>CSS.highlights.size===1,null,{timeout:5000});
    assert.deepEqual(await marks(page),['water line']);
    assert.deepEqual(await marks(other),[]);
    assert.equal(page.url(),source+'?mode=draft#demo');
    if(process.env.SHOTS) {
      console.log('Capture',await ui.run('[innerWidth,innerHeight,devicePixelRatio,document.body.scrollHeight]'));
      await ui.run('document.activeElement.blur()');
      const shot=await ui.call('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(path.join(process.env.SHOTS,'toolbar.png'),Buffer.from(shot.data,'base64'));
    }
    await ui.click('#clear');
    await page.waitForFunction(()=>!CSS.highlights.size);
    await ui.click('#zh');
    assert.equal(await ui.run('document.querySelector("#note").value'),'Compare the pier with the mark on the shed wall.');
    await ui.close();
    await select('#first');
    ui=await open();
    assert.equal(await ui.run('document.documentElement.lang'),'zh-CN');
    await ui.note('测量基准');
    await ui.click('#save');
    await ui.wait('document.querySelector("#total").textContent==="2"');
    await ui.close();
    for(const args of [['#field'],['#edit'],['#role'],['#first','#end']]) {
      await select(...args);
      ui=await open();
      assert.equal(await ui.run('document.querySelector("#save").disabled'),true);
      assert.equal(await ui.run('document.querySelector("#status").dataset.code'),'excluded');
      await ui.close();
    }
    // A previous editable selection may still own focus even when collapsed.
    await page.evaluate(()=>{document.activeElement.blur();getSelection().removeAllRanges()});
    assert.equal(await page.evaluate(()=>document.activeElement===document.body),true);
    ui=await open();
    assert.equal(await ui.run('document.querySelector("#status").dataset.code'),'empty');
    await ui.click('#library');
    await ui.click('.openItem');
    await ui.click('#locate');
    await page.waitForFunction(()=>CSS.highlights.size===1);
    await ui.click('#clear');
    await page.waitForFunction(()=>!CSS.highlights.size);
    await ui.close();
    assert.equal(await page.locator('body').innerHTML(),initial);
    // Feed a File to the same import control without accessing the OS file picker.
    ui=await open();
    const sendFile=data=>ui.run('(()=>{const d=new DataTransfer();d.items.add(new File(['+JSON.stringify(data)+'],"backup.json",{type:"application/json"}));const f=document.getElementById("file");f.files=d.files;f.dispatchEvent(new Event("change"))})()');
    await sendFile('[]');
    await ui.wait('document.querySelector("#status").dataset.code==="badFile"');
    const imported={quote:'water line',before:'',after:'',note:'<b>Plain text</b>',context:false,url:source};
    await sendFile(JSON.stringify({format:'LXQuoteSextant/1',items:[imported]}));
    await ui.wait('document.querySelector("#total").textContent==="3"');
    await ui.click('#library');
    await ui.run('document.querySelectorAll(".openItem")[2].click()');
    await ui.click('#locate');
    await ui.wait('document.querySelector("#status").dataset.code==="ambiguous"');
    assert.deepEqual(await marks(page),[]);
    await ui.close();
    await page.goto('https://journal.invalid/else');
    ui=await open();
    await ui.click('#library');
    await ui.click('.openItem');
    await ui.click('#locate');
    await ui.wait('document.querySelector("#status").dataset.code==="different"');
    assert.deepEqual(await marks(page),[]);
    await ui.close();
    await page.goto('about:blank');
    ui=await open();
    assert.equal(await ui.run('document.querySelector("#status").dataset.code'),'restricted');
    await ui.close();
    // A fresh, user-initiated navigation to an intercepted fixture tests the
    // browser's own Text Fragment implementation separately from our marker.
    await page.setContent('<a>Read the selected passage</a>');
    await page.locator('a').evaluate((a,href)=>a.setAttribute('href',href),link);
    await page.locator('a').click();
    await page.waitForFunction(()=>scrollY>1000,null,{timeout:8000});
    assert.ok(await page.locator('em').evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.top>=0 && r.bottom<innerHeight;
    }));
    console.log('Native fragment scrolled into view');
    assert.deepEqual(unexpected,[]);
    console.log('MV3 capture, duplicate, save, revisit, clear, isolation and exclusions passed');
  } finally {await ctx.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
