// Node 22+ and a desktop Chromium build with Extensions.triggerAction.
import {spawn} from 'node:child_process'
import {mkdtempSync, mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {once} from 'node:events'
export const delay=ms=>new Promise(r=>setTimeout(r,ms))
export async function until(fn, timeout=16000){
  const end=Date.now()+timeout
  while(Date.now()<end){
    const value=await fn()
    if(value)return value
    await delay(70)
  }
  throw Error('Timed out: '+String(fn).slice(0,240))
}
export async function launch(exe,out){
  mkdirSync(out,{recursive:true})
  const profile=mkdtempSync(join(resolve(out),'profile-'))
  const child=spawn(exe,['--user-data-dir='+profile,'--no-first-run','--no-default-browser-check',
    '--disable-background-networking','--disable-sync','--disable-component-update',
    '--disable-features=OptimizationHints,MediaRouter,msEdgeFirstRunExperience,msEdgeSidebarV2',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--no-proxy-server',
    '--disable-gpu','--renderer-process-limit=4','--headless=new','--enable-unsafe-extension-debugging','--remote-debugging-pipe',
    '--window-size=1440,980','--force-device-scale-factor=1','about:blank'],
    {windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']})
  let seq=0, buffer=''
  const waiting=new Map(),events=[]
  child.stdio[4].setEncoding('utf8').on('data',s=>{
    buffer+=s
    let n
    while((n=buffer.indexOf('\0'))>=0){
      const msg=JSON.parse(buffer.slice(0,n))
      buffer=buffer.slice(n+1)
      if(msg.id) {
        waiting.get(msg.id)?.(msg)
        waiting.delete(msg.id)
      } else if(['Runtime.exceptionThrown','Runtime.consoleAPICalled','Browser.downloadProgress'].includes(msg.method))events.push(msg)
    }
  })
  const send=(method,params={},sessionId)=>new Promise((ok,fail)=>{
    const id=++seq
    const timer=setTimeout(()=>{waiting.delete(id);fail(Error('No reply '+method))},75000)
    waiting.set(id,m=>{
      clearTimeout(timer)
      if(m.error)fail(Error(method+' '+JSON.stringify(m.error)))
      else ok(m.result)
    })
    child.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0')
  })
  async function attach(targetId){
    const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true})
    const call=(method,params)=>send(method,params,sessionId)
    // Attach only to this disposable browser. No console or network subscriptions.
    const js=async expression=>{
      const res=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true})
      if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description||res.exceptionDetails.text)
      return res.result.value
    }
    return {call,js,targetId,close:()=>send('Target.closeTarget',{targetId})}
  }
  return {send,attach,events,targets:async()=>(await send('Target.getTargets')).targetInfos,
    async close(){
      if(child.exitCode===null){
        const ended=once(child,'exit')
        await send('Browser.close').catch(()=>{})
        await Promise.race([ended,delay(1400)])
        if(child.exitCode===null)child.kill()
      }
    }}
}
