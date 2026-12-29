import { guard } from './catalog.mjs'

export function endpoint(url){
  guard(typeof url==='string'&&/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(url)&&Number(url.split(':')[2])<=65535,'endpoint')
  return url
}
const local=m=>m && !m.remote_host && !m.remote_model && !m.remote && !m.details?.remote_host && !m.details?.remote_model
const valid=name=>typeof name==='string' && /^[\w./:-]{1,180}$/.test(name) && !/cloud/i.test(name)
export class Ollama {
  constructor(url='http://127.0.0.1:11434'){this.url=endpoint(url)}
  async request(api,data,signal,emit){
    const deadline=AbortSignal.timeout(api==='chat'?120000:10000)
    const combined=signal?AbortSignal.any([deadline,signal]):deadline
    let res
    try{
      res=await fetch(this.url+'/api/'+api,{
        method:data?'POST':'GET',redirect:'error',signal:combined,
        headers:{'Content-Type':'application/json'},body:data&&JSON.stringify(data)
      })
      guard(res.ok,'model')
      let buf='',bytes=0,answer='',done=false
      const decoder=new TextDecoder()
      for await(const chunk of res.body){
        bytes+=chunk.length
        guard(bytes<=2*1024*1024,'large')
        buf+=decoder.decode(chunk,{stream:true})
        if(emit){
          const lines=buf.split('\n')
          buf=lines.pop()
          for(const line of lines)if(line.trim()){
            const part=JSON.parse(line)
            guard(!part.error&&!part.message?.tool_calls?.length,'limit')
            if(part.message?.content){answer+=part.message.content;emit(answer)}
            if(part.done)done=part.done_reason!=='length'
          }
        }
      }
      if(emit){
        guard(done&&!buf.trim()&&answer.trim(),'incomplete')
        return {text:answer}
      }
      const value=JSON.parse(buf)
      guard(!value.error,'model')
      return value
    }catch(e){
      if(deadline.aborted)throw Error('timeout')
      if(signal?.aborted)throw Error('stopped')
      if(['large','limit','incomplete','model'].includes(e.message))throw e
      throw Error('offline')
    }
  }
  async list(signal){
    const {models}=await this.request('tags',undefined,signal)
    return models.filter(m=>local(m)&&valid(m.name)).map(m=>({name:m.name,digest:m.digest,size:m.size}))
  }
  async check(model,signal){
    guard(valid(model),'cloud')
    const found=(await this.list(signal)).find(m=>m.name===model)
    guard(found,'missing')
    const details=await this.request('show',{model},signal)
    guard(local(details),'cloud')
    guard(details.capabilities?.includes('tools'),'unsupported')
    return {...found,capabilities:details.capabilities,quantization:details.details?.quantization_level}
  }
  async chat({model,messages,tools},signal,emit){
    const meta=await this.check(model,signal)
    const stream=!tools?.length
    const body={model,messages,stream,options:{temperature:0,seed:42,num_ctx:4096,num_predict:stream?512:256}}
    if(meta.capabilities.includes('thinking'))body.think=false
    if(!stream)body.tools=tools
    const data=await this.request('chat',body,signal,stream?emit:undefined)
    if(stream)return data
    guard(data.done&&data.done_reason!=='length','incomplete')
    const msg=data.message
    return {text:msg?.content||'',calls:msg?.tool_calls?.map(c=>c.function)||[]}
  }
}
