import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { join, dirname, basename, isAbsolute } from 'node:path'
import { tmpdir } from 'node:os'
import { catalog, guard, object } from './catalog.mjs'

const version='2025-11-25'
export class Pipe {
  constructor(child,ms=12000,cap=2*1024*1024){
    this.child=child
    this.ms=ms
    this.id=0
    let line=''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data',chunk=>{
      if(this.dead)return
      line+=chunk
      if(Buffer.byteLength(line)>cap)return this.close('large')
      let idx
      while((idx=line.indexOf('\n'))>=0){
        const raw=line.slice(0,idx)
        line=line.slice(idx+1)
        try{
          const msg=JSON.parse(raw)
          guard(this.current && msg.jsonrpc==='2.0' && msg.id===this.id && object(msg.result) && !msg.error,'protocol')
          this.current.finish(null,msg.result)
        }catch{this.close('protocol');return}
      }
    })
    child.once('exit',()=>this.close())
    child.once('error',()=>this.close())
    child.stdin.on('error',()=>this.close())
    child.stdout.on('error',()=>this.close())
  }
  close(reason='exited'){
    if(this.dead)return
    this.dead=true
    this.current?.finish(Error(reason))
    this.child.stdin.destroy()
    this.child.kill()
  }
  send(msg){
    guard(!this.dead,'exited')
    this.child.stdin.write(JSON.stringify({jsonrpc:'2.0',...msg})+'\n')
  }
  async ask(method,params,signal){
    guard(!this.dead,'exited')
    guard(!this.current,'busy')
    guard(!signal?.aborted,'stopped')
    return new Promise((resolve,reject)=>{
      const stop=()=>this.close('stopped')
      const timer=setTimeout(()=>this.close('timeout'),this.ms)
      signal?.addEventListener('abort',stop,{once:true})
      this.current={finish:(e,x)=>{
        clearTimeout(timer)
        signal?.removeEventListener('abort',stop)
        this.current=null
        if(e)reject(e)
        else resolve(x)
      }}
      this.send({id:++this.id,method,params})
    })
  }
}

const parts=['main.cjs','core.cjs','messages.json']
function verified(tool,path){
  guard(typeof path==='string'&&isAbsolute(path)&&basename(path)==='main.cjs'&&!/^(?:[\\/]{2})/.test(path),'path')
  return tool.hashes.map((hash,i)=>{
    const file=join(dirname(path),parts[i])
    guard(existsSync(file)&&statSync(file).isFile()&&statSync(file).size<=65536,'path')
    const bytes=readFileSync(file)
    guard(createHash('sha256').update(bytes).digest('hex')===hash,'signature')
    return bytes
  })
}

// Stage the verified bytes only. No executable, loader flags or environment from the client.
export async function open(app,path,consent,signal){
  guard(consent===true,'consent')
  const tool=catalog.find(t=>t.app===app)
  guard(tool,'invalid')
  let bytes
  try{bytes=verified(tool,path)}catch(e){throw Error(e.message==='signature'?'signature':'path')}
  const dir=mkdtempSync(join(tmpdir(),'lx-nerine-'))
  const clean=()=>{
    for(const f of parts)try{unlinkSync(join(dir,f))}catch{}
    try{rmdirSync(dir)}catch{}
  }
  let pipe
  try{
    bytes.forEach((b,i)=>writeFileSync(join(dir,parts[i]),b,{flag:'wx',mode:0o600}))
    const env=process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{}
    const child=spawn(process.execPath,[join(dir,'main.cjs')],{cwd:dir,shell:false,windowsHide:true,env,stdio:['pipe','pipe','ignore']})
    child.once('close',clean)
    pipe=new Pipe(child)
    const hello=await pipe.ask('initialize',{protocolVersion:version,clientInfo:{name:'LXToolNerine',version:'0.1.0'},capabilities:{}},signal)
    guard(hello.protocolVersion===version&&hello.serverInfo?.name===app&&hello.serverInfo.version==='0.1.0'&&hello.capabilities?.tools,'protocol')
    pipe.send({method:'notifications/initialized'})
    const {tools}=await pipe.ask('tools/list',{},signal)
    const def=tools.find(d=>d.name===tool.name)
    guard(def?.annotations?.readOnlyHint===true&&def.annotations.destructiveHint===false&&def.annotations.openWorldHint===false&&def.inputSchema.type==='object'&&def.inputSchema.additionalProperties===false,'protocol')
    return {name:tool.name,app,get dead(){return pipe.dead},close:()=>pipe.close(),
      async call(args,signal){
        const response=await pipe.ask('tools/call',{name:tool.name,arguments:args},signal)
        const text=response.content?.[0]?.text
        guard(typeof text==='string','protocol')
        guard(Buffer.byteLength(text)<=512*1024,'large')
        let data
        try{data=JSON.parse(text)}catch{}
        if(response.isError)throw Error(data?.deficit?'overflow':'tool')
        guard(object(data),'protocol')
        return data
      }}
  }catch(e){
    pipe?.close()
    if(!pipe)clean()
    throw e
  }
}
