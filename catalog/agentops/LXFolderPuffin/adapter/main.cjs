'use strict'
const D=require('./core.cjs')
const {once}=require('node:events')
const argv=process.argv.slice(2)
let lang='en',cli=false,json=false,help=false,invalid=false
for(let i=0;i<argv.length;i++){
  const arg=argv[i]
  if(arg==='--cli')cli=true
  else if(arg==='--json')json=true
  else if(arg==='--help'||arg==='-h')help=true
  else if(arg==='--lang')lang=argv[++i]==='zh-CN'?'zh-CN':'en'
  else invalid=true
}
const t=(en,zh)=>lang==='zh-CN'?zh:en
const version='2025-11-25',limit=4000000
const usage='LXFolderPuffin 0.1.0\nnode main.cjs [--lang en|zh-CN] [--cli [--json]]\n'+t(
  'Default: MCP stdio. --cli reads UTF-8 stdin (JSON, CSV, links or tool arguments) to EOF and prints a Markdown directory. --json returns tree, unclassified, markdown and skipped. Only declared public rows qualify. Confirm plain links with confirmLinks in a JSON request.',
  '默认启动 MCP 标准输入输出服务。--cli 从标准输入读取 UTF-8 的 JSON、CSV、链接或工具参数，读完输出 Markdown 目录。--json 输出目录树、未归类、Markdown 和跳过数。只收录明确公开的仓库，裸链接需在 JSON 参数中设置 confirmLinks 确认。')
const tool={
  name:'build_directory',description:t('Group public GitHub repositories into a linked directory. Returns a tree, unmatched names, Markdown and skipped count.','将公开 GitHub 仓库分组，返回目录树、未归类列表、Markdown 和跳过数。'),
  inputSchema:{type:'object',additionalProperties:false,required:['inventory'],properties:{
    inventory:{type:'string',minLength:1,maxLength:2000000,description:t('JSON array or CSV with full_name and visibility=public or private=false, or one GitHub repository URL per line. Up to 1000 rows.','JSON 数组或 CSV，含 full_name 和 visibility=public 或 private=false，或每行一条 GitHub 仓库链接。上限 1000 行。')},
    title:{type:'string',minLength:1,maxLength:80,description:t('Public heading','公开标题')},
    confirmLinks:{type:'boolean',default:false,description:t('Set only if the user confirmed every plain link is public.','仅在用户确认所有裸链接均公开后开启。')},
    rules:{type:'array',maxItems:100,description:t('First match wins, ignoring case. Topic and language match exactly. Name is a substring.','按顺序匹配，忽略大小写。主题和语言完整匹配，名称按包含匹配。'),
      items:{type:'object',additionalProperties:false,required:['field','value','folder'],properties:{
        field:{type:'string',enum:['name','topic','language']},value:{type:'string',minLength:1,maxLength:100},
        folder:{type:'string',minLength:1,maxLength:365,description:t('Slash-separated path, up to six levels, 60 characters each.','斜杠分隔路径，最多六层，每层 60 个字符。')}
      }}}
  }},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
}
let state=0
const object=v=>v!==null && typeof v==='object' && !Array.isArray(v)
function reply(line){
  let request
  const error=(code,message,id=null)=>({jsonrpc:'2.0',id,error:{code,message}})
  if(line===null)return error(-32600,t('Line too long','消息过长'))
  try{request=JSON.parse(line)}catch{return error(-32700,t('Invalid JSON','JSON 格式错误'))}
  const bad=t('Invalid request','无效请求')
  if(!object(request)||request.jsonrpc!=='2.0'||typeof request.method!=='string')return error(-32600,bad)
  const {id,method,params={}}=request
  if(id===undefined){
    if(method==='notifications/initialized' && state===1 && object(params))state=2
    return
  }
  if(!Number.isSafeInteger(id) && typeof id!=='string')return error(-32600,bad)
  const ok=result=>({jsonrpc:'2.0',id,result})
  const invalid=()=>error(-32602,t('Check parameters','请检查参数'),id)
  if(!object(params))return invalid()
  if(method==='ping')return ok({})
  if(method==='initialize'){
    if(state!==0 || typeof params.protocolVersion!=='string' || !object(params.capabilities) || !object(params.clientInfo))return invalid()
    state=1
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXFolderPuffin',version:'0.1.0'}})
  }
  if(state!==2)return error(-32002,t('Complete initialization first','请先完成初始化'),id)
  if(method==='tools/list')return ok({tools:[tool]})
  if(method!=='tools/call')return error(-32601,t('Unknown method','未知方法'),id)
  if(params.name!==tool.name || !object(params.arguments))return invalid()
  try{
    const input=params.arguments
    const out=D.build({...input,title:input.title===undefined?t('Repositories','仓库目录'):input.title},lang)
    return ok({content:[{type:'text',text:JSON.stringify(out)}],isError:false})
  }catch(err){
    return ok({content:[{type:'text',text:D.message(err,lang)}],isError:true})
  }
}
async function emit(line){
  const response=reply(line)
  if(response && !process.stdout.write(JSON.stringify(response)+'\n'))await once(process.stdout,'drain')
}
async function run(){
  if(invalid || (json&&!cli)){process.stderr.write(usage+'\n');process.exitCode=2;return}
  if(help){process.stdout.write(usage+'\n');return}
  process.stdin.setEncoding('utf8')
  let pending='',overflow=false
  for await(const chunk of process.stdin){
    if(cli){
      if(pending.length+chunk.length>limit)throw {code:'limit'}
      pending+=chunk
      continue
    }
    let start=0
    while(start<chunk.length){
      const nl=chunk.indexOf('\n',start)
      const part=chunk.slice(start,nl<0?chunk.length:nl)
      if(!overflow){
        if(pending.length+part.length>limit){overflow=true;pending=''}
        else pending+=part
      }
      if(nl<0)break
      await emit(overflow?null:pending)
      start=nl+1;overflow=false;pending=''
    }
  }
  if(cli){
    const raw=pending.trim()
    const data=raw.startsWith('{')?JSON.parse(raw):null
    const opts=data && Object.hasOwn(data,'inventory')?data:{inventory:raw}
    if(opts.title===undefined)opts.title=t('Repositories','仓库目录')
    const out=D.build(opts,lang)
    process.stdout.write(json?JSON.stringify(out)+'\n':out.markdown)
    if(!json && out.skipped)process.stderr.write(t('Excluded or duplicate rows: ','排除或重复行数：')+out.skipped+'\n')
  }else if(overflow||pending)await emit(overflow?null:pending)
}
run().catch(err=>{if(cli)process.stderr.write(D.message(err,lang)+'\n');process.exitCode=1})
