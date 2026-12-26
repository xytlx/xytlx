'use strict'
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path'),fs=require('node:fs'),os=require('node:os')
const assert=require('node:assert/strict')
const {parse,exportPatch}=require('../core.js')
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function until(fn,desc,ms=30000){
 for(let end=Date.now()+ms;Date.now()<end;){
   const v=await fn()
   if(v)return v
   await wait(150)
 }
 throw Error('Timed out waiting for '+desc)
}
async function run(){
 const [root,exe]=process.argv.slice(2)
 assert.ok(root && fs.existsSync(path.join(root,'package.json')),'Pass the extracted VSIX extension directory first')
 assert.ok(exe && fs.existsSync(exe),'Pass the editor executable second')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'trellis-code-'))
 const loc=name=>path.join(dir,name)
 const exists=name=>fs.existsSync(loc(name))
 for(const d of ['profile/User','extensions','workspace'])fs.mkdirSync(loc(d),{recursive:true})
 const sample=fs.readFileSync(path.join(__dirname,'../sample.patch'),'utf8')
 fs.writeFileSync(loc('workspace/route-time.patch'),sample)
 fs.writeFileSync(loc('workspace/chosen.diff'),'--- a/test.js\n+++ b/test.js\n@@ -1 +1 @@\n-before\n+after\n')
 fs.writeFileSync(loc('profile/User/settings.json'),JSON.stringify({
   'telemetry.telemetryLevel':'off','update.mode':'none','extensions.autoUpdate':false,
   'extensions.autoCheckUpdates':false,'workbench.startupEditor':'none','files.simpleDialog.enable':true,
   'workbench.tips.enabled':false,'git.enabled':false,'chat.disableAIFeatures':true,
   'workbench.activityBar.location':'hidden','workbench.sideBar.location':'left',
   'workbench.editor.enablePreview':false,'window.restoreWindows':'none','window.zoomLevel':0
 }))
 const env={...process.env,TRELLIS_TEST_DIR:dir}
 for(const k of Object.keys(env))if(/^(?:VSCODE_|ELECTRON_RUN_AS_NODE)/i.test(k))delete env[k]
 const child=spawn(exe,['--user-data-dir='+loc('profile'),'--extensions-dir='+loc('extensions'),
   '--extensionDevelopmentPath='+path.resolve(root),'--extensionTestsPath='+path.join(__dirname,'probe.cjs'),
   '--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--disable-updates','--disable-workspace-trust',
   '--skip-welcome','--skip-release-notes','--disable-telemetry','--disable-background-networking',
   '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost','--new-window','--locale=en',loc('workspace')],
   {env,cwd:dir,windowsHide:true,stdio:['ignore','pipe','pipe']})
 let output='',browser,page,exit=false
 child.on('exit',()=>{exit=true})
 for(const stream of [child.stdout,child.stderr])stream.on('data',b=>output+=b)
 try{
   const port=await until(()=>exists('profile/DevToolsActivePort')&&fs.readFileSync(loc('profile/DevToolsActivePort'),'utf8').split('\n')[0],'isolated CDP')
   browser=await chromium.connectOverCDP('http://127.0.0.1:'+port)
   page=await until(()=>browser.contexts()[0].pages().find(p=>p.url().includes('workbench')),'workbench')
   page.setDefaultTimeout(10000)
   const cdp=await page.context().newCDPSession(page)
   await cdp.send('Emulation.setDeviceMetricsOverride',{width:1740,height:1060,deviceScaleFactor:1,mobile:false})
   await until(()=>{if(exit||output.includes('AssertionError')) throw Error('Editor probe failed');return exists('ready')},'VS Code command')
   const frameWith=async text=>{
     for(const frame of page.frames()){
       if(frame.url().includes('webview') && await frame.locator('#source').filter({hasText:text}).count().catch(()=>0))return frame
     }
   }
   const f=await until(()=>frameWith('route-time.patch'),'review panel')
   const first=s=>f.locator(s).first()
   assert.equal(await f.locator('html').getAttribute('lang'),'en')
   await first('button.defer').click()
   await f.locator('button.keep').nth(1).click()
   await f.locator('#preview').click()
   const expected=exportPatch(parse(sample),[1])
   assert.equal(await f.locator('#output').textContent(),expected)
   if(process.env.TRELLIS_SHOTS){
     const box=await f.locator('body').boundingBox()
     assert.ok(box.width>=800&&box.height>=500)
     await page.screenshot({clip:box,path:path.join(process.env.TRELLIS_SHOTS,'action.png')})
   }
   await f.locator('#close').click()
   async function pick(target){
     const field=page.locator('.quick-input-widget input:visible').first()
     await field.waitFor()
     await field.fill(loc(target));await wait(550);await field.press('Enter')
   }
   await f.locator('#save').click()
   await pick('workspace/blocked.patch')
   await f.locator('#warning').waitFor({state:'visible'})
   assert.ok(!exists('workspace/blocked.patch'))
   await f.locator('#dismiss').click()
   await f.locator('#save').click()
   await page.locator('.quick-input-widget input:visible').first().press('Escape')
   await f.locator('#save:enabled').waitFor()
   await f.locator('#save').click()
   await pick('selected.patch')
   await f.locator('#save:enabled').waitFor()
   assert.ok(exists('selected.patch'))
   assert.equal(fs.readFileSync(loc('selected.patch'),'utf8'),expected)
   await f.locator('#zh').click()
   await f.locator('#open').click()
   await pick('workspace/chosen.diff')
   const other=await until(()=>frameWith('chosen.diff'),'chosen file')
   assert.equal(await other.locator('html').getAttribute('lang'),'zh-CN')
   assert.equal(await other.locator('.hunk').count(),1)
   await other.locator('#en').click()
   assert.deepEqual(fs.readdirSync(loc('workspace')).sort(),['chosen.diff','route-time.patch'])
   fs.writeFileSync(loc('done'),'')
   await until(()=>exists('passed'),'extension check')
   console.log('PASS VS Code',fs.readFileSync(loc('ready'),'utf8'),'active editor, decision, preview, exact save, picker, language, unchanged workspace')
 }catch(e){
   console.error(output.split('\n').filter(line=>/assertion|lxhunktrellis|probe.cjs/i.test(line)).slice(-5).join('\n'))
   if(page)console.error('Frames',page.frames().map(f=>f.url().split('?')[0].slice(-40)),(await page.locator('.quick-input-widget').allTextContents().catch(()=>[])).join('').slice(-180))
   throw e
 }finally{
   fs.writeFileSync(loc('done'),'')
   await until(()=>exit,'exit',4500).catch(()=>{})
   if(!exit&&browser)await browser.close().catch(()=>{})
   if(!exit)child.kill()
   await wait(700)
   fs.rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:250})
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
