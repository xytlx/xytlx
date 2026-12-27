'use strict'

const {plan,parse,markdown,message,MAX}=require('./core.cjs')
const argv=process.argv.slice(2)
const i=argv.indexOf('--lang')
const lang=i<0?'en':argv.splice(i,2)[1]
const t=(en,zh)=>lang==='zh-CN'?zh:en
const usage=t(
  'LXChainTern · Offline PR stack planner\nnode main.cjs [--lang en|zh-CN]   Start MCP on stdio\nnode main.cjs plan [--markdown] [--lang en|zh-CN]   Read one JSON array or {prs, roots?, steps?} from stdin. JSON output by default.',
  'LXChainTern · 离线拉取请求计划\nnode main.cjs [--lang en|zh-CN]   启动 MCP 标准输入输出服务\nnode main.cjs plan [--markdown] [--lang en|zh-CN]   从标准输入读取 JSON 数组或 {prs, roots?, steps?}，默认输出 JSON。')
const obj=x=>x!==null && !Array.isArray(x) && typeof x==='object'
const schema=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false})
const branch={type:'string',minLength:1,maxLength:128}
const repo={type:'string',pattern:'^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100}$'}
const number={type:'integer',minimum:1,maximum:2147483647}
const id={type:'string',pattern:repo.pattern.slice(0,-1)+'#[1-9][0-9]{0,9}$'}
const pr=schema({repo,number,head:branch,base:branch,headRepo:repo,title:{type:'string',maxLength:240},
  state:{type:'string',enum:['open','closed','merged']},draft:{type:'boolean'},
  review:{type:'string',enum:['pending','approved','changes_requested']},
  dependsOn:{type:'array',maxItems:16,items:{oneOf:[number,id]}}},
  ['repo','number','head','base'])
const tool={
  name:'plan_stack',
  description:t('Plan a PR stack offline. Supply owner/repo and branch names. Optional roots replace main, master, develop, trunk. Only approved PRs with satisfied prerequisites can simulate a merge. Returns nodes, parents, order, next, review and retargets. No repository changes.',
    '离线推演拉取请求堆栈。提供 owner/repo 和分支名。roots 可替换默认根分支 main、master、develop、trunk。仅已批准且满足依赖的项可模拟合并。返回节点、前置项、顺序、可合并项、待审查项及改向。不会修改仓库。'),
  inputSchema:schema({prs:{type:'array',minItems:1,maxItems:100,items:pr},
    roots:{type:'array',minItems:1,maxItems:24,items:branch},
    steps:{type:'array',maxItems:100,items:schema({id,action:{type:'string',enum:['merge','close']}},['id','action'])}},['prs']),
  annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false,idempotentHint:true}
}
function canonical(x) {
  return obj(x) && pr.required.every(k=>Object.hasOwn(x,k)) &&
    Object.keys(x).every(k=>{
      const field=pr.properties[k]
      return Object.hasOwn(pr.properties,k) && (field.type==='array'?Array.isArray(x[k]):
        field.type==='integer'?Number.isInteger(x[k]):typeof x[k]===field.type) &&
        (!field.enum || field.enum.includes(x[k]))
    })
}
let phase=0
const version='2025-11-25'
const send=async packet=>{
  if (!process.stdout.write(JSON.stringify(packet)+'\n')) await require('node:events').once(process.stdout,'drain')
}
const fail=(id,code,message)=>send({jsonrpc:'2.0',id,error:{code,message}})
const badLine=()=>fail(null,-32700,t('Invalid JSON or line exceeds 1 MiB.','JSON 无效或单行超过 1 MiB。'))
const decoder=new TextDecoder('utf-8',{fatal:true})
async function receive(line) {
  let x
  try { x=JSON.parse(decoder.decode(line)) } catch { return badLine() }
  if(!obj(x) || x.jsonrpc!=='2.0' || typeof x.method!=='string' ||
    ('id' in x && !(typeof x.id==='string'||Number.isSafeInteger(x.id)))) {
    if(obj(x) && !('method' in x) && x.jsonrpc==='2.0' && ('result' in x || 'error' in x)) return
    return fail(null,-32600,t('Invalid request.','请求无效。'))
  }
  const {id,method,params={}}=x
  if(id===undefined) {
    if(method==='notifications/initialized' && phase===1 && obj(params)) phase=2
    return
  }
  const ok=result=>send({jsonrpc:'2.0',id,result})
  const invalid=()=>fail(id,-32602,t('Check the tool name and parameters.','请检查工具名和参数。'))
  if(!obj(params)) return invalid()
  if(method==='ping') return ok({})
  if(method==='initialize') {
    if(phase || typeof params.protocolVersion!=='string' || !obj(params.capabilities) ||
      !obj(params.clientInfo) || typeof params.clientInfo.name!=='string' || typeof params.clientInfo.version!=='string') return invalid()
    phase=1
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXChainTern',version:'0.1.0'}})
  }
  if(phase!==2) return fail(id,-32002,t('Initialize the session first.','请先完成初始化。'))
  if(method==='tools/list') return ok({tools:[tool]})
  if(method!=='tools/call') return fail(id,-32601,t('Method not found.','未知方法。'))
  if(params.name!==tool.name || !obj(params.arguments)) return invalid()
  try {
    const args=params.arguments
    if(Array.isArray(args.prs) && !args.prs.every(canonical)) throw new Error()
    const result=plan(args)
    return ok({isError:false,structuredContent:result,content:[{type:'text',text:JSON.stringify(result)}]})
  } catch(err) {
    return ok({isError:true,content:[{type:'text',text:message(err,lang)}]})
  }
}

// Discard oversized frames through the next delimiter without buffering the tail.
async function read(cli) {
  let chunks=[],size=0
  function append(buf) {
    size+=buf.length
    if(size<=MAX && buf.length) chunks.push(buf)
  }
  async function flush() {
    if(size>MAX) {
      if(cli) throw Object.assign(new Error(),{code:'size'})
      await badLine()
    } else {
      const buf=Buffer.concat(chunks)
      if(cli) {
        let raw
        try { raw=decoder.decode(buf) } catch { throw Object.assign(new Error(),{code:'json'}) }
        const p=plan(parse(raw))
        process.stdout.write(argv.includes('--markdown')?markdown(p,lang):JSON.stringify(p)+'\n')
      } else await receive(buf)
    }
    chunks=[]
    size=0
  }
  for await(const chunk of process.stdin) {
    let start=0
    if(!cli) {
      for(let end=chunk.indexOf(10);end>=0;end=chunk.indexOf(10,start)) {
        append(chunk.subarray(start,end))
        await flush()
        start=end+1
      }
    }
    append(chunk.subarray(start))
  }
  if(cli || size) await flush()
}
if(!['en','zh-CN'].includes(lang) || !['','plan','plan --markdown','--help','-h'].includes(argv.join(' '))) {
  console.error(usage)
  process.exitCode=2
} else if(['-h','--help'].includes(argv[0])) console.log(usage)
else read(argv[0]==='plan').catch(err=>{console.error(message(err,lang));process.exitCode=1})
