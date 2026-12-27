'use strict'
// A one-session terminal client. The child path is fixed and no shell is used.
const {createInterface}=require('node:readline')
const {spawn}=require('node:child_process')
const path=require('node:path')
const {sample,unpack,decide}=require('./core.cjs')
const lang=process.argv[2]==='--lang'&&process.argv[3]==='zh-CN'?'zh-CN':'en'
const t=(en,zh)=>lang==='en'?en:zh
const log=s=>process.stdout.write(s+'\n')
function ensure(valid){if(!valid)throw Error()}
async function session(){
  const input=createInterface({input:process.stdin,crlfDelay:Infinity})
  const lines=input[Symbol.asyncIterator]()
  const prompt=async text=>{
    log(text)
    const {value,done}=await lines.next()
    ensure(!done && Buffer.byteLength(value)<=65536)
    return value.trim()
  }
  let child
  try{
    const raw=await prompt(t(
      'LXClaspRosehip · Local form test. Formatting words only. No personal data or secrets.\nPaste a one-line request or press Enter for the sample.',
      'LXClaspRosehip · 本地表单测试。仅限排版词汇，勿输入个人信息或机密。\n粘贴单行请求或按回车试用示例。'))
    const params=raw?unpack(JSON.parse(raw)):sample(lang)
    child=spawn(process.execPath,[path.join(__dirname,'main.cjs'),'--lang',lang,'--timeout-ms','300000'],
      {stdio:['pipe','pipe','inherit'],windowsHide:true})
    const server=createInterface({input:child.stdout})[Symbol.asyncIterator]()
    const send=m=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...m})+'\n')
    const next=async()=>{
      const {value,done}=await server.next()
      ensure(!done)
      const m=JSON.parse(value)
      ensure(!m.error&&!m.result?.isError)
      return m
    }
    send({id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{elicitation:{form:{}}},
      clientInfo:{name:'Rosehip-local',version:'0.1.0'}}})
    const init=await next()
    ensure(init.id===1&&init.result.protocolVersion==='2025-11-25')
    send({method:'notifications/initialized'})
    const call=(id,name)=>send({id,method:'tools/call',params:{name,arguments:params}})
    call(2,'check_form')
    const check=await next()
    ensure(check.id===2&&check.result.structuredContent.formSupported)
    call(3,'ask_form')
    const nested=await next()
    ensure(nested.method==='elicitation/create')
    const form=unpack(nested)
    log('LXClaspRosehip · elicitation/create · '+form.message)
    const fields=Object.entries(form.requestedSchema.properties)
    for(const [k,f] of fields) log(k+' · '+(f.title||k)+' · '+(f.enum?.join(' / ')||f.type)+
      ((form.requestedSchema.required||[]).includes(k)?' *':''))
    let action=await prompt(t('Type fill, decline or cancel.','输入 fill 填写、decline 拒绝或 cancel 取消。'))
    const result={}
    if(action==='fill'){
      const content={}
      for(const [k,f] of fields){
        const hint=f.enum?.join(' / ')||(f.type==='boolean'?'true / false':f.type==='number'?
          (f.minimum??-1000)+' … '+(f.maximum??1000):t('glossary text','词表文字'))
        const v=await prompt(k+' ('+hint+')')
        if(!v)continue
        if(f.type==='boolean') ensure(v==='true'||v==='false')
        if(f.type==='number') ensure(/^-?(?:\d+\.?\d*|\.\d+)$/.test(v))
        content[k]=f.type==='number'?Number(v):f.type==='boolean'?v==='true':v
      }
      const reviewed=decide(form,{action:'accept',content})
      log(JSON.stringify(reviewed.content))
      action=await prompt(t('Review above. Type accept, decline or cancel.','请复核上方答案。输入 accept 同意、decline 拒绝或 cancel 取消。'))
      if(action==='accept') result.content=reviewed.content
    }
    result.action=action
    send({id:nested.id,result:decide(form,result)})
    const reply=await next()
    ensure(reply.id===3)
    log(JSON.stringify(reply.result.structuredContent))
  }finally{
    input.close()
    child?.stdin.end()
  }
}
session().catch(()=>{
  process.stderr.write(t('Stopped. Check the form, choices or five-minute timeout. Run again to retry.',
    '已停止。请核对表单、选项或五分钟时限，重新运行即可再试。')+'\n')
  process.exitCode=1
})
