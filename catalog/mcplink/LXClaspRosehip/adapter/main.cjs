'use strict'
const {object,exact,keyPattern,validate,unpack,decide,issue,sample,words}=require('./core.cjs')
const VERSION='2025-11-25', LIMIT=65536
const args=process.argv.slice(2)
function flag(key,fallback){
  const i=args.indexOf(key)
  return i<0?fallback:args.splice(i,2)[1]
}
const lang=flag('--lang','en')==='zh-CN'?'zh-CN':'en'
const timeout=Number(flag('--timeout-ms','60000'))
const t=(en,zh)=>lang==='en'?en:zh
const send=x=>process.stdout.write(JSON.stringify(x)+'\n')
const help=t(
  'Usage: node main.cjs [--lang en|zh-CN] [--timeout-ms 60000] [sample|words|check|reply]\nNo command starts the stdio server. check reads a request or params from stdin. reply reads {request,result}. Only use harmless formatting preferences from words. No personal information or secrets.',
  '用法 node main.cjs [--lang en|zh-CN] [--timeout-ms 60000] [sample|words|check|reply]\n无子命令时启动 stdio 服务。sample 给出表单样例，words 显示词表。check 从标准输入读取请求或 params，reply 读取 {request,result}。只用词表中的排版偏好，勿输入个人信息或机密。')
const fail=msg=>{process.stderr.write(msg+'\n');process.exitCode=1}
const envelope=params=>({jsonrpc:'2.0',id:'preview-1',method:'elicitation/create',params})

async function cli(){
  let size=0, chunks=[]
  for await(const chunk of process.stdin){
    size+=chunk.length
    if(size>LIMIT) return fail(issue('json',lang))
    chunks.push(chunk)
  }
  try{
    const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))
    if(args[0]==='check') send(envelope(unpack(v)))
    else {
      if(!exact(v,['request','result'])) return fail(issue('json',lang))
      send(decide(unpack(v.request),v.result))
    }
  }catch(e){fail(issue(e.code && !e.code.startsWith('ERR_')?e.code:'json',lang))}
}

function tools(){
  const str=maxLength=>({type:'string',minLength:1,maxLength})
  const key={...str(32),pattern:keyPattern}
  const closed=(properties,required)=>({type:'object',properties,required,additionalProperties:false})
  const range={type:'number',minimum:-1000,maximum:1000}
  const length={type:'integer',minimum:1,maximum:48}
  const field=(type,props={},required=[])=>closed({
    type:{const:type},title:str(40),...props
  },['type',...required])
  const property={oneOf:[
    field('string',{minLength:length,maxLength:length}),
    field('string',{enum:{type:'array',minItems:2,maxItems:8,uniqueItems:true,items:str(24)}},['enum']),
    field('number',{minimum:range,maximum:range}),field('boolean')
  ]}
  const inputSchema=closed({
    mode:{const:'form'},message:{...str(96),description:t('Formatting words only, e.g. Choose a theme','限排版词汇，如选择主题')},
    requestedSchema:closed({type:{const:'object'},
      properties:{type:'object',minProperties:1,maxProperties:8,propertyNames:key,additionalProperties:property},
      required:{type:'array',uniqueItems:true,maxItems:8,items:key}
    },['type','properties'])
  },['message','requestedSchema'])
  const guide=t(' Use only formatting vocabulary from the offline editor. Never request personal data, links or secrets.',
    ' 仅限离线编辑器词表中的排版偏好，严禁索取个人信息、链接或机密。')
  return [
    {name:'check_form',description:t('Validate a form and check client support without prompting.','校验表单并检查客户端能力，不发起追问。')+guide,
      inputSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
    {name:'ask_form',description:t('Only on explicit request, ask the user to review a form and wait for a decision.','仅在明确要求时请用户核对表单并等待答复。')+guide,
      inputSchema,annotations:{destructiveHint:false,openWorldHint:false}}
  ]
}

function serve(){
  let ready=false, initialized=false, form=false, seq=0
  const pending=new Map()
  const ok=(id,result)=>send({jsonrpc:'2.0',id,result})
  const err=(id,code,message)=>send({jsonrpc:'2.0',id,error:{code,message}})
  const invalid=id=>err(id,-32602,t('Invalid parameters','无效参数'))
  const done=(id,value)=>ok(id,{content:[{type:'text',text:JSON.stringify(value)}],structuredContent:value,isError:false})
  const failed=(id,code)=>ok(id,{content:[{type:'text',text:issue(code,lang)}],isError:true})
  function drop(id){
    clearTimeout(pending.get(id).timer)
    pending.delete(id)
  }
  function abort(id){
    drop(id)
    send({jsonrpc:'2.0',method:'notifications/cancelled',params:{requestId:id}})
  }
  function ask(parent,params){
    if(!form) return failed(parent,'capability')
    if(pending.size>=8) return failed(parent,'busy')
    const id='form-'+(++seq)
    const timer=setTimeout(()=>{abort(id);failed(parent,'timeout')},timeout)
    pending.set(id,{parent,params,timer})
    send({jsonrpc:'2.0',id,method:'elicitation/create',params})
  }
  function receive(frame){
    const entry=pending.get(frame.id)
    if(!entry) return
    drop(frame.id)
    if('error' in frame || !exact(frame,['id','jsonrpc','result'])) return failed(entry.parent,'remote')
    try{done(entry.parent,decide(entry.params,frame.result))}
    catch(e){failed(entry.parent,e.code)}
  }
  const goodID=id=>Number.isSafeInteger(id)||(typeof id==='string'&&id.length<=128)
  function dispatch(m){
    if(!object(m)||m.jsonrpc!=='2.0')
      return err(null,-32600,t('Invalid request','请求无效'))
    const {id,method,params:p}=m
    if(!('method' in m)&&('result' in m||'error' in m)) return receive(m)
    if(typeof method!=='string'||'error' in m||'result' in m||('id' in m&&!goodID(id)))
      return err(null,-32600,t('Invalid request','请求无效'))
    if(id===undefined){
      if(method==='notifications/initialized' && initialized) ready=true
      if(method==='notifications/cancelled' && object(p)){
        for(const [key,job] of pending) if(job.parent===p.requestId) abort(key)
      }
      return
    }
    if([...pending.values()].some(e=>e.parent===id)) return err(null,-32600,t('Duplicate pending ID','等待中的编号重复'))
    if(method==='ping') return ok(id,{})
    if(method==='initialize'){
      if(initialized||!object(p)||typeof p.protocolVersion!=='string'||!object(p.capabilities)||
        !object(p.clientInfo)||typeof p.clientInfo.name!=='string'||typeof p.clientInfo.version!=='string') return invalid(id)
      const elicitation=p.capabilities.elicitation
      form=object(elicitation)&&(Object.keys(elicitation).length===0||object(elicitation.form))
      initialized=true
      return ok(id,{protocolVersion:VERSION,capabilities:{tools:{}},serverInfo:{name:'LXClaspRosehip',version:'0.1.0'}})
    }
    if(!ready) return err(id,-32002,t('Initialize and send notifications/initialized first','请先初始化并发送 notifications/initialized'))
    if(method==='tools/list'){
      if(p!==undefined&&(!object(p)||'cursor' in p)) return invalid(id)
      return ok(id,{tools:tools()})
    }
    if(method!=='tools/call') return err(id,-32601,t('Method not found','找不到方法'))
    if(!object(p)||!['check_form','ask_form'].includes(p.name)||!object(p.arguments)) return invalid(id)
    let params
    try{ params=validate(p.arguments) }catch(e){return failed(id,e.code)}
    if(p.name==='check_form') return done(id,{params,formSupported:form,...(!form?{fallback:issue('capability',lang)}:{})})
    ask(id,params)
  }
  // Bound a frame while reading it. Discard an oversize tail up to the next LF.
  const buffer=Buffer.alloc(LIMIT)
  let size=0,overflow=false
  process.stdin.on('data',chunk=>{
    let start=0
    while(start<chunk.length){
      const lf=chunk.indexOf(10,start), end=lf<0?chunk.length:lf
      if(size+end-start>LIMIT) overflow=true
      if(!overflow) size+=chunk.copy(buffer,size,start,end)
      if(lf<0) return
      if(overflow) err(null,-32600,issue('json',lang))
      else {
        let input
        try{input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,size)))}
        catch{err(null,-32700,issue('json',lang))}
        if(input!==undefined) dispatch(input)
      }
      size=0;overflow=false;start=end+1
    }
  })
  process.stdin.on('end',()=>{for(const id of pending.keys()) drop(id)})
  process.stdout.on('error',()=>process.exit(1))
}
if(!Number.isInteger(timeout)||timeout<100||timeout>300000||args.length>1) fail(help)
else if(!args.length) serve()
else if(args[0]==='--help'||args[0]==='-h') process.stdout.write(help+'\n')
else if(args[0]==='sample') send(envelope(sample(lang)))
else if(args[0]==='words') send(words)
else if(['check','reply'].includes(args[0])) cli().catch(()=>fail(issue('json',lang)))
else fail(help)
