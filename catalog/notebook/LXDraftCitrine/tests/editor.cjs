'use strict'
// Launch a separate desktop instance. Its test host coordinates with the real webview.
const {spawn}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const pause=t=>new Promise(r=>setTimeout(r,t))
const {chromium}=require('playwright')
async function main(){
  const [ext,exe]=process.argv.slice(2)
  assert.ok(fs.existsSync(path.join(ext,'package.json')) && fs.existsSync(exe))
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'citrine-'))
  const file=(...parts)=>path.join(root,...parts)
  for(const sub of ['data/User','extensions','sample'])fs.mkdirSync(file(sub),{recursive:true})
  fs.writeFileSync(file('data/User/settings.json'), JSON.stringify({
    'telemetry.telemetryLevel':'off','update.mode':'none','extensions.autoCheckUpdates':false,
    'extensions.autoUpdate':false,'workbench.startupEditor':'none','chat.disableAIFeatures':true,
    'window.title':'Cell lab','window.newWindowDimensions':'maximized','workbench.tips.enabled':false,
    'files.simpleDialog.enable':true,
    'workbench.sideBar.location':'left','workbench.editor.showTabs':'multiple','files.autoSave':'off',
    'workbench.colorTheme':'Default Dark Modern','security.workspace.trust.enabled':true
  }))
  const env={...process.env,CITRINE_RUN:root}
  delete env.ELECTRON_RUN_AS_NODE
  delete env.VSCODE_IPC_HOOK_CLI
  const child=spawn(exe,['--new-window','--disable-updates','--disable-telemetry','--skip-welcome',
    '--skip-release-notes','--disable-gpu','--disable-extensions','--disable-workspace-trust',
    '--user-data-dir='+file('data'),'--extensions-dir='+file('extensions'),'--extensionDevelopmentPath='+path.resolve(ext),
    '--extensionTestsPath='+path.join(__dirname,'host.cjs'),'--remote-debugging-port=0',file('sample')],
    {env,windowsHide:true,stdio:['ignore','pipe','pipe']})
  let output='',ended=false
  child.on('exit',()=>ended=true)
  for(const stream of [child.stdout,child.stderr])stream.on('data',b=>output+=b)
  const deadline=Date.now()+190000
  async function until(fn,label){
    while(!ended && Date.now()<deadline) {
      const result=await fn()
      if(result)return result
      await pause(160)
    }
    throw Error('Timeout or host exited: '+label)
  }
  const mark=s=>fs.writeFileSync(file(s),'1')
  const wait=s=>until(()=>fs.existsSync(file(s)),s)
  let browser
  try{
    await wait('started')
    const port=await until(()=>output.match(/DevTools listening on ws:\/\/127.0.0.1:(\d+)/)?.[1] ||
      (fs.existsSync(file('data/DevToolsActivePort')) && fs.readFileSync(file('data/DevToolsActivePort'),'utf8').split(/\r?\n/)[0]),'debug port')
    browser=await chromium.connectOverCDP('http://127.0.0.1:'+port)
    if(process.env.CITRINE_ACTION){
      const ctx=browser.contexts()[0]
      const session=await ctx.newCDPSession(ctx.pages()[0])
      await session.send('Emulation.setDeviceMetricsOverride',{width:1620,height:1040,deviceScaleFactor:1,mobile:false})
    }
    mark('attached')
    await wait('ready')
    // Some Electron builds expose the pad through its wrapper frame only.
    const findPad=name=>until(async()=>{
      for(const page of browser.contexts()[0].pages())for(const f of page.frames()){
        const dom=await f.evaluateHandle(filename=>{
          const pad=document.querySelector('#preview')?document:document.querySelector('iframe')?.contentDocument
          return pad?.querySelector('#right .file')?.textContent===filename?pad:null
        },name).catch(()=>null)
        if(dom && await dom.evaluate(d=>Boolean(d)).catch(()=>false))return {frame:f,dom}
        await dom?.dispose()
      }
    },'pad')
    const {frame,dom}=await findPad('spectrum.ipynb')
    const read=s=>dom.evaluate((d,q)=>d.querySelector(q)?.textContent||'',s)
    const checkStatus=pattern=>until(async()=>pattern.test(await read('#status')),String(pattern))
    const preview=()=>until(()=>read('dialog[open] #confirm'),'preview')
    const count=()=>dom.evaluate(d=>d.querySelectorAll('#draft .cell').length)
    const click=s=>dom.evaluate((d,q)=>{
      const b=d.querySelector(q)
      if(!b || b.disabled || b.closest('[inert]'))throw Error('Unavailable '+q)
      b.click()
    },s)
    const fill=value=>dom.evaluate((d,text)=>{
      const field=[...d.querySelectorAll('#draft textarea')].at(-1)
      field.focus()
      field.value=text
      field.dispatchEvent(new d.defaultView.Event('input',{bubbles:true}))
    },value)
    assert.equal(await dom.evaluate(d=>d.documentElement.lang),'en')
    assert.equal(await count(),0)
    await click('#copy')
    await checkStatus(/Copied/i)
    assert.equal(await count(),1)
    await click('#zh')
    assert.equal(await dom.evaluate(d=>d.documentElement.lang),'zh-CN')
    await click('#addNote')
    await fill('Review the threshold')
    await click('#draft .up:not(:disabled)')
    await click('#addCode')
    await fill('EXCLUDED = True')
    await click('#draft article:last-child input')
    await click('#en')
    await click('#export')
    const chooser=frame.page().locator('.quick-input-widget input:visible').first()
    await chooser.waitFor({timeout:12000})
    const target=file('sample','draft.ipynb')
    await chooser.fill(target)
    await chooser.press('Enter')
    await checkStatus(/exported/i)
    const exported=JSON.parse(fs.readFileSync(target,'utf8'))
    assert.equal(exported.cells.length,3)
    assert.deepEqual(exported.cells[1].outputs,[])
    assert.equal(exported.cells[1].execution_count,null)
    await click('#preview')
    await preview()
    assert.doesNotMatch(await read('dialog'),/EXCLUDED/)
    mark('change')
    await wait('changed')
    await click('#confirm')
    await checkStatus(/changed/i)
    await click('#preview')
    await preview()
    async function capture(suffix){
      if(!process.env.CITRINE_ACTION)return
      const page=frame.page()
      const clip=await page.locator('.part.editor').first().boundingBox()
      await page.screenshot({path:process.env.CITRINE_ACTION.replace(/\.png$/,suffix+'.png'),clip})
    }
    await capture('')
    await click('#confirm')
    await checkStatus(/inserted/i)
    await capture('-insert')
    await click('#clear')
    await click('#confirm')
    assert.equal(await count(),0)
    await click('#restore')
    assert.equal(await count(),3)
    await click('#zh')
    mark('check')
    await wait('verified')
    const second=await findPad('second.ipynb')
    assert.equal(await second.dom.evaluate(d=>d.documentElement.lang),'zh-CN')
    assert.equal(await second.dom.evaluate(d=>d.querySelectorAll('#draft .cell').length),1)
    assert.equal(await second.dom.evaluate(d=>d.querySelector('textarea').value),'# Second notebook')
    console.log('PASS real notebook selection, edit, reorder, export, stale preview rejection, selective insert, native undo, unchanged disk, clear, restore, second notebook isolation and language')
  }catch(error){
    console.error(output.slice(-1800))
    if(browser)for(const p of browser.contexts()[0]?.pages()||[])for(const f of p.frames()){
      console.error(await f.locator('body').innerText({timeout:1200}).then(s=>s.slice(-650)).catch(()=>'unavailable'))
    }
    throw error
  }finally{
    mark('done')
    if(browser)await browser.close().catch(()=>{})
    for(let i=0;!ended && i<100;i++)await pause(150)
    if(!ended)child.kill()
    if(ended)try{fs.rmSync(root,{recursive:true,maxRetries:4,retryDelay:200})}catch{console.warn('Closed test profile still locked')}
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
