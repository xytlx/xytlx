'use strict'
// Shared between the file-based UI and the stdio process. No I/O here.
const Jacana = (() => {
  const format='jacana/1', maxBytes=2097152, maxFrames=5000, mask='[REDACTED]'
  const encoder=new TextEncoder()
  const bytes=s=>encoder.encode(s).length
  const obj=x=>x!==null && typeof x==='object' && !Array.isArray(x)
  const messages={
    size:['Limit reached. Use a smaller log or fewer clips.','已达到上限，请缩小日志或减少片段。'],
    invalid:['Expected a frame or a session set. Check record','需要帧记录或会话集，请检查记录'],
    syntax:['Invalid JSON. Check line','JSON 格式有误，请检查行'],
    empty:['No records. Choose a nonempty JSON or JSONL file.','没有记录，请选择有内容的 JSON 或 JSONL 文件。'],
    clip:['Check the session and inclusive range of clip','请检查片段的会话和起止序号'],
    speed:['Choose a speed between 0.25 and 8.','请选择 0.25 至 8 之间的倍速。'],
    duplicate:['Ambiguous session name after masking. Rename it in your input.','遮盖后会话名重复，请在输入中重命名。']
  }
  function fail(code,n){
    throw Object.assign(new Error(code),{code,n})
  }
  function explain(e,lang){
    return (messages[e.code]||messages.invalid)[Number(lang==='zh-CN')]+(e.n?' '+e.n:'')
  }
  function sensitive(key){
    const k=key.toLowerCase().replace(/[^a-z0-9]/g,'')
    return /(authorization|auth|cookie|token|apikey|accesskey|privatekey|passwd|password|passphrase|secret|credentials?|signature|sessionkey|csrf|xsrf|pwd|jwt|bearer|grpcgatewayauthorization)(bin)?$/.test(k) ||
      /^(authorization|cookie|setcookie|auth|apikey|password|token|secret)(header|value|data)$/.test(k)
  }
  function cleanText(value,depth){
    const s=value.trim()
    if(depth<16 && ((s[0]==='{' && s.endsWith('}'))||(s[0]==='[' && s.endsWith(']')))){
      let parsed
      try { parsed=JSON.parse(s) } catch {}
      if(parsed){
        const before=JSON.stringify(parsed), after=JSON.stringify(clean(parsed,depth+1))
        return before===after?value:after
      }
    }
    return value
      .replace(/(\b(?:wss?|https?|grpcs?):\/\/)[^\s/@]+@/gi,'$1[REDACTED]@')
      .replace(/(\b(?:proxy-authorization|authorization|set-cookie|cookie|x-api-key|x-auth-token)\s*:\s*)[^\r\n]*/gi,'$1[REDACTED]')
      .replace(/(\b(?:bearer|basic)\s+)[^\s,;"'&]+/gi,'$1[REDACTED]')
      .replace(/(["']?\b[\w.-]{1,80}["']?\s{0,8}[:=]\s{0,8})("[^"\r\n]*"|'[^'\r\n]*'|[^\s?&,;#]+)/g,
        (all,prefix)=>sensitive(prefix)?prefix+mask:all)
      .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,mask)
  }
  function clean(x,depth=0){
    if(depth>24)fail('size')
    if(typeof x==='string')return cleanText(x,depth)
    if(typeof x==='number' && !Number.isFinite(x))fail('invalid')
    if(Array.isArray(x)){
      const pair=typeof x[0]==='string'&&sensitive(x[0])
      const alternating=x.length>2 && x.length%2===0 && x.every((v,i)=>i%2 || typeof v==='string')
      return x.map((v,i)=>{
        const hide=alternating ? i%2 && sensitive(x[i-1]) : pair && i
        return hide?mask:clean(v,depth+1)
      })
    }
    if(!obj(x))return x
    const named=Object.entries(x).some(([k,v])=>/^(key|name|header)$/i.test(k)&&typeof v==='string'&&sensitive(v))
    return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,
      sensitive(k)||(named&&/^(values?|data|content)$/i.test(k))?mask:clean(v,depth+1)]))
  }
  const clock=x=>{
    if(typeof x==='string'){
      if(/^-?\d+(\.\d+)?$/.test(x))x=Number(x)
      else if(/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i.test(x))x=Date.parse(x)
    }
    return Number.isFinite(x)&&Math.abs(x)<=Number.MAX_SAFE_INTEGER?x:null
  }
  function direction(r){
    const v=r.direction??r.dir??r.flow??r.type
    const key=typeof v==='string'?v.toLowerCase().replace(/[\s_>-]/g,''):''
    if(['sent','send','out','tx','outbound','client','request','c2s','cs','clienttoserver','clientserver','clientmessage'].includes(key))return 'out'
    if(['received','receive','recv','in','rx','inbound','server','response','s2c','sc','servertoclient','serverclient','servermessage'].includes(key))return 'in'
    return 'unknown'
  }
  const fields=['direction','dir','flow','ts','timestamp','time','timeMs','deltaMs','payload','message','data','method','rpc','error','type','event','status','body']
  function identity(v){
    if(!['number','string'].includes(typeof v)||!String(v).trim()||String(v).length>160)fail('invalid')
    const safe=cleanText(String(v),0)
    if(safe.length>160)fail('size')
    return safe
  }
  function frame(r,prev,source,index,saved){
    if(!obj(r)||!fields.some(k=>Object.hasOwn(r,k)))fail('invalid',index)
    const record=clean(r)
    const timeMs=clock(record.timeMs??record.timestamp??record.ts??record.time)
    const flow=direction(record)
    const stated=clock(record.deltaMs)
    let deltaMs=stated??(!prev?(timeMs===null?null:0):timeMs===null||prev.timeMs===null?null:timeMs-prev.timeMs)
    const cut=!prev||saved?.cut===true
    if(saved){
      if(saved.deltaMs!==null && !Number.isFinite(saved.deltaMs))fail('invalid',index)
      deltaMs=saved.deltaMs
    }
    const flags=[]
    if(flow==='unknown')flags.push('flow')
    if(timeMs===null&&stated===null||deltaMs===null)flags.push('time')
    if(deltaMs<0)flags.push('reverse')
    const status=record.status?.code??record.status??record.grpcStatus??record.trailers?.['grpc-status']??record['grpc-status']
    if(record.error||record.exception||record.fault||record.ok===false||
      /^(error|exception|fault|failed|failure|abort)$/i.test(String(typeof record.type==='string'?record.type:record.event??''))||
      (typeof status==='number'&&(status>=400||(status>0&&status<100)))||
      (typeof status==='string'&&!/^(ok|success|0|[23]\d\d)$/i.test(status)))flags.push('fault')
    if(JSON.stringify(record).includes(mask))flags.push('masked')
    const waitMs=cut?0:Math.max(0,deltaMs??0)
    const offsetMs=(prev?.offsetMs||0)+waitMs
    if(!Number.isFinite(offsetMs)||offsetMs>Number.MAX_SAFE_INTEGER)fail('size')
    return {source,index,direction:flow,timeMs,deltaMs,cut,waitMs,offsetMs,flags,record}
  }
  function bounded(sessions){
    const set={format,sessions}
    if(!sessions.length)fail('empty')
    if(bytes(JSON.stringify(set))>maxBytes)fail('size')
    return set
  }
  // A cut resets only its first wait. Original frame numbers and signed gaps survive.
  function join(set,clips){
    if(!Array.isArray(clips)||!clips.length||clips.length>100)fail('clip',1)
    const frames=[]
    let budget=0
    clips.forEach((c,i)=>{
      const src=set.sessions.find(s=>s.id===c?.session)
      if(!src||!Number.isInteger(c.from)||!Number.isInteger(c.to)||c.from<1||c.from>c.to||c.to>src.frames.length)fail('clip',i+1)
      for(let j=c.from-1;j<c.to;j++){
        const f=src.frames[j]
        const cut=f.cut||j===c.from-1
        const waitMs=cut?0:f.waitMs
        const offsetMs=(frames.at(-1)?.offsetMs||0)+waitMs
        budget+=bytes(JSON.stringify(f))
        if(budget>maxBytes||frames.length>=maxFrames||offsetMs>Number.MAX_SAFE_INTEGER)fail('size')
        frames.push({...f,cut,waitMs,offsetMs})
      }
    })
    return bounded([{id:'reel',frames}])
  }
  function parse(text){
    if(typeof text!=='string'||text.length>maxBytes||bytes(text)>maxBytes)fail('size')
    text=text.replace(/^\uFEFF/,'')
    if(!text.trim())fail('empty')
    try{return JSON.parse(text)}catch{}
    const rows=[]
    for(const [i,line] of text.split(/\r?\n/).entries()){
      if(!line.trim())continue
      if(rows.length>=maxFrames)fail('size')
      try{rows.push(JSON.parse(line))}catch{fail('syntax',i+1)}
    }
    return rows
  }
  function pack(text,clips){
    const root=parse(text)
    const groups=new Map(), names=new Map()
    let count=0, budget=0
    function group(raw,unique=false){
      const id=identity(raw)
      if(groups.has(id)&&(unique||names.get(id)!==String(raw)))fail('duplicate')
      if(!groups.has(id)){
        if(groups.size>=200)fail('size')
        groups.set(id,{id,frames:[]})
        names.set(id,String(raw))
      }
      return groups.get(id)
    }
    function add(g,r,saved){
      if(++count>maxFrames)fail('size')
      if(saved&&(!Number.isInteger(saved.index)||saved.index<1||saved.index>maxFrames||typeof saved.cut!=='boolean'))fail('invalid',count)
      const f=frame(r,g.frames.at(-1),saved?identity(saved.source):g.id,saved?saved.index:g.frames.length+1,saved)
      budget+=bytes(JSON.stringify(f))
      if(budget>maxBytes)fail('size')
      g.frames.push(f)
    }
    function rows(list,defaults={}){
      if(!Array.isArray(list)||!list.length)fail('empty')
      for(const row of list){
        if(!obj(row))fail('invalid',count+1)
        const r={...defaults,...row}
        for(const k of ['metadata','headers','trailers']){
          if(obj(defaults[k])&&obj(row[k]))r[k]={...defaults[k],...row[k]}
        }
        const id=row.session??row.sessionId??row.streamId??row.callId??row.connectionId??defaults.session??'default'
        add(group(id),r)
      }
    }
    if(obj(root)&&Array.isArray(root.sessions)){
      if(root.format!==undefined&&root.format!==format)fail('invalid')
      for(const s of root.sessions){
        if(!obj(s)||!Array.isArray(s.frames)||!s.frames.length)fail('invalid',count+1)
        if(root.format===format){
          const g=group(s.id,true)
          for(const f of s.frames){
            if(!obj(f))fail('invalid',count+1)
            add(g,f.record,f)
          }
        }else{
          const {frames,id,...rest}=s
          rows(frames,{...rest,session:id??s.session??s.sessionId??'default'})
        }
      }
    }else if(obj(root)&&(Array.isArray(root.frames)||Array.isArray(root.records))){
      const {frames,records,...rest}=root
      rows(frames??records,{...rest,session:rest.session??rest.sessionId??rest.id??'default'})
    }else rows(Array.isArray(root)?root:[root])
    const set=bounded([...groups.values()])
    return clips===undefined?set:join(set,clips)
  }
  function schedule(set,speed=1){
    if(!Number.isFinite(speed)||speed<0.25||speed>8)fail('speed')
    return set.sessions.map(s=>({session:s.id,steps:s.frames.map((f,i)=>({
      frame:i+1,atMs:f.offsetMs/speed,waitMs:f.waitMs/speed,direction:f.direction
    }))}))
  }
  return {pack,join,schedule,explain,maxBytes,format}
})()
if(typeof module!=='undefined')module.exports=Jacana
