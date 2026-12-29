import http from 'node:http'
import { randomBytes } from 'node:crypto'
import { spawn, execFile } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { catalog, guard } from './lib/catalog.mjs'
import { open } from './lib/mcp.mjs'
import { Ollama, endpoint } from './lib/model.mjs'
import { Run, safeError } from './lib/run.mjs'

const root=dirname(fileURLToPath(import.meta.url))
const assets=new Map([['/','text/html'],['/style.css','text/css'],['/app.js','text/javascript'],
  ['/en.json','application/json'],['/zh-CN.json','application/json'],['/icon.svg','image/svg+xml']])
const errors=['consent','signature','path','stale','busy','endpoint','pick']
function choose(){
  const windows=process.platform==='win32'
  const args=windows?['-NoProfile','-STA','-Command',
    "[Console]::OutputEncoding=[Text.UTF8Encoding]::new(); Add-Type -AssemblyName System.Windows.Forms; $p=New-Object System.Windows.Forms.OpenFileDialog; $p.Filter='main.cjs|main.cjs'; if ($p.ShowDialog() -eq 'OK'){[Console]::Write($p.FileName)}"]
    :['-e','POSIX path of (choose file with prompt "main.cjs")']
  const file=windows?join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'):'/usr/bin/osascript'
  return new Promise((ok,fail)=>execFile(file,args,{windowsHide:true,timeout:120000},(err,stdout)=>err?fail(Error('pick')):ok(stdout.trim())))
}
function suggested(app){
  const choices=[join(root,'adapters',app,'main.cjs'),join(root,'..',app,'adapter','main.cjs'),
    join(root,'..',app+'-Adapter','main.cjs'),join(root,'..',app,'main.cjs')]
  return choices.find(p=>existsSync(p))||''
}
export async function serve(port=47861,base='http://127.0.0.1:11434'){
  endpoint(base)
  let run,savedJob,origin,host,picking=false,launch
  const services=new Map()
  const token=randomBytes(32).toString('hex')
  const active=()=>['planning','executing','answering','pending'].includes(run?.phase)
  const state=()=>({run:run?.view(),base,connecting:launch?.app,
    services:catalog.map(t=>({name:t.name,app:t.app,connected:!!services.get(t.name)&&!services.get(t.name).dead}))})
  async function action(body){
    const {op,app}=body
    if(op==='state')return state()
    if(op==='resume')return {...state(),job:savedJob,base:run?.model.url||base}
    if(op==='models')return {models:await new Ollama(body.url).list()}
    if(op==='path'){
      guard(catalog.some(t=>t.app===app))
      return {path:suggested(app),picker:['win32','darwin'].includes(process.platform)}
    }
    if(op==='pick'){
      guard(!picking,'busy')
      picking=true
      try{return {path:await choose()}}finally{picking=false}
    }
    if(op==='cancel'){
      if(launch)launch.abort()
      else if(run&&body.id===run.id)run.cancel()
      else throw Error('stale')
      return state()
    }
    if(op==='decision'||op==='retry'){
      guard(!launch&&run&&body.id===run.id,'stale')
      if(op==='decision')await run.decide(body.key,body.allow)
      else await run.retry()
      return state()
    }
    guard(!active()&&!launch,'busy')
    if(op==='connect'||op==='disconnect'){
      const tool=catalog.find(t=>t.app===app)
      guard(tool)
      const old=services.get(tool.name)
      if(op==='disconnect'){old?.close();services.delete(tool.name)}
      else{
        guard(!old||old.dead,'busy')
        const abort=new AbortController()
        launch=abort
        launch.app=app
        try{
          const srv=await open(app,body.path,body.consent,abort.signal)
          if(abort.signal.aborted)srv.close()
          else services.set(tool.name,srv)
        }finally{launch=null}
      }
    }else if(op==='run'){
      guard(body.id===(run?.id??undefined),'stale')
      for(const [name,srv] of services)if(srv.dead)services.delete(name)
      const next=new Run(new Ollama(body.url),services)
      run=next
      savedJob=body.job
      try{await next.start(body.job)}
      catch(e){if(run===next){run=undefined;savedJob=undefined}throw e}
    }else if(op==='clear'){run=undefined;savedJob=undefined}
    else throw Error('invalid')
    return state()
  }
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; connect-src 'self'")
    const end=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
    if(req.headers.host!==host)return end(403,{error:'auth'})
    if(req.method==='GET'&&assets.has(req.url)){
      const file=req.url==='/'?'index.html':req.url.slice(1)
      try{
        const bytes=readFileSync(join(root,'web',file))
        res.writeHead(200,{'Content-Type':assets.get(req.url)+'; charset=utf-8'})
        res.end(bytes)
      }catch{end(404,{error:'missing'})}
      return
    }
    if(req.method!=='POST'||req.url!=='/api')return end(404,{})
    if(req.headers.origin!==origin||req.headers.authorization!=='Bearer '+token||req.headers['content-type']!=='application/json')return end(403,{error:'auth'})
    try{
      const chunks=[]
      let total=0
      for await(const chunk of req){
        total+=chunk.length
        guard(total<=1024*1024,'large')
        chunks.push(chunk)
      }
      end(200,await action(JSON.parse(Buffer.concat(chunks).toString())))
    }catch(e){end(400,{error:errors.includes(e.message)?e.message:safeError(e)})}
  })
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok)})
  host='127.0.0.1:'+server.address().port
  origin='http://'+host
  return {origin,token,url:origin+'/#'+token,close(){
    launch?.abort()
    run?.cancel()
    for(const srv of services.values())srv.close()
    server.close()
    server.closeAllConnections()
  }}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const zh=process.argv.includes('--lang=zh-CN')
  try{
    const session=await serve(Number(process.env.LX_PORT||47861),process.env.LX_OLLAMA||undefined)
    console.log(zh?'仅供本机使用。按 Ctrl+C 退出。':'Private session. Press Ctrl+C to quit.')
    console.log(session.url)
    if(!process.argv.includes('--no-open')){
      const command=process.platform==='win32'?join(process.env.SystemRoot,'System32/rundll32.exe'):'open'
      const args=process.platform==='win32'?['url.dll,FileProtocolHandler',session.url]:[session.url]
      const child=spawn(command,args,{windowsHide:true,detached:true,stdio:'ignore'})
      child.on('error',()=>{})
      child.unref()
    }
    for(const sig of ['SIGINT','SIGTERM','SIGHUP'])process.on(sig,()=>session.close())
  }catch{
    console.error(zh?'无法启动。请检查本地端口和 Ollama 地址。':'Cannot start. Check the local port and Ollama address.')
    process.exitCode=1
  }
}
