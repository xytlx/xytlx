'use strict'

// All clocks settle to whole UTC seconds before they enter the scheduler.
const Quota = (() => {
  const messages = {
    time: ['Use a real date and time (2000–2099) with Z, ±HH:MM or a region such as Asia/Tokyo.', '请输入有效日期和时间（2000–2099 年），加上 Z、±HH:MM 或 Asia/Tokyo 等地区时区。'],
    gap: ['This clock time does not exist in that zone. Check the date and offset.', '该时区没有这个钟点，请核对日期与偏移。'],
    overlap: ['This clock time occurs twice. Enter a numeric UTC offset.', '该钟点在当地出现两次，请明确填写 UTC 数字偏移。'],
    window: ['Expiry must be later than the opening time.', '失效时刻必须晚于生效时刻。'],
    entries: ['Provide an entries array with up to 200 records.', '请提供 entries 数组，最多 200 条记录。'],
    entry: ['Check the entry type and fields. Use a unique ID, a service and short single-line text.', '请检查类型和字段，填写唯一 ID、服务名称及简短的单行文本。'],
    id: ['Use a unique ID of 1–64 letters (A–Z, a–z), digits, dashes or underscores.', 'ID 不得重复，限 1 至 64 个英文字母、数字、短横线或下划线。'],
    alarm: ['Use 0–10080 whole minutes. Zero turns alerts off.', '提前量限 0 至 10080 整分钟，0 表示关闭。'],
    request: ['Check JSON fields. Supply only now, entries and optional alarmMinutes.', '请检查 JSON 字段，仅提供 now、entries 和可选的 alarmMinutes。'],
    opens:['Reset opens','重置券生效'], expires:['Reset expires','重置券失效'], recovers:['Rate limit recovery','限流恢复时间']
  }
  const msg = (key,lang) => messages[key][lang==='zh-CN'?1:0]
  class InputError extends Error {
    constructor(code, index, field) {
      super(code)
      this.name='InputError'
      this.code=code
      this.index=index
      this.field=field
    }
    display(lang) {
      const prefix=this.index==null?'':'#'+(this.index+1)+' '
      return prefix+(this.field ? this.field+' · ':'')+msg(this.code,lang)
    }
  }
  const fail = (...args) => {throw new InputError(...args)}
  const pad = n=>String(n).padStart(2,'0')
  const utc = ms=>ms==null?null:new Date(ms).toISOString().replace('.000','')
  function local(ms) {
    if(ms==null) return null
    const d=new Date(ms), minutes=-d.getTimezoneOffset(), abs=Math.abs(minutes)
    return utc(ms+minutes*60000).slice(0,19).replace('T',' ')+
      (minutes<0?'-':'+')+pad(Math.floor(abs/60))+':'+pad(abs%60)
  }
  // Cache only zone formatters, never submitted records.
  const formatters=new Map()
  function zoned(wall, zone) {
    let fmt=formatters.get(zone)
    if(!fmt) try {
      fmt=new Intl.DateTimeFormat('en-US',{timeZone:zone,hourCycle:'h23',year:'numeric',
        month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})
      if(formatters.size>=64)formatters.clear()
      formatters.set(zone,fmt)
    } catch { fail('time') }
    function wallAt(ms) {
      const d=Object.fromEntries(fmt.formatToParts(ms).map(p=>[p.type,+p.value]))
      return Date.UTC(d.year,d.month-1,d.day,d.hour,d.minute,d.second)
    }
    // Sample offsets on both sides of a transition, then round-trip every candidate.
    const offsets=new Set([-36,-18,0,18,36].map(h=>{
      const t=wall+h*3600000
      return wallAt(t)-t
    }))
    const fits=[...offsets].map(o=>wall-o).filter(t=>wallAt(t)===wall)
    if(fits.length!==1) fail(fits.length?'overlap':'gap')
    return fits[0]
  }
  const format=/^(20\d\d)-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:\.000)?)?(Z|(?: (?:UTC)?)?[+-]\d\d:\d\d| (?:UTC|[A-Za-z_]+(?:\/[A-Za-z_0-9+-]+){1,2}))$/
  function instant(s) {
    const m=typeof s==='string' && s.length<=80 && s.match(format)
    if(!m) fail('time')
    const [,y,month,d,h,min,sec='00',raw]=m
    const zone=raw.replace(/^ (?:UTC)?(?=[+-])/,'')
    const wall=Date.UTC(+y,+month-1,+d,+h,+min,+sec)
    if(utc(wall)!==y+'-'+month+'-'+d+'T'+h+':'+min+':'+sec+'Z') fail('time')
    if(zone==='Z'||zone===' UTC') return wall
    if(zone.startsWith(' ')) return zoned(wall,zone.slice(1))
    const mm=+zone.slice(4), total=(+zone.slice(1,3))*60+mm
    if(mm>=60||total>840||zone==='-00:00') fail('time')
    return wall-(zone[0]==='-'?-1:1)*total*60000
  }
  const object = x=>x!==null && typeof x==='object' && !Array.isArray(x)
  const exact = (x,keys)=>object(x) && Object.keys(x).every(k=>keys.includes(k))
  const short = x=>typeof x==='string' && x.length<=80 && !!x.trim() &&
    !/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(x)
  function validate(entries) {
    if(!Array.isArray(entries)||entries.length>200) fail('entries')
    const ids=new Set()
    return entries.map((entry,index)=>{
      if(!object(entry)) fail('entry',index)
      const {id,kind,service,label}=entry
      const fields=kind==='reset'?['startsAt','expiresAt']:['recoverAt']
      if(!['reset','recovery'].includes(kind)||!short(service)||('label' in entry&&!short(label))||
        !exact(entry,['id','service','label','kind',...fields,...(kind==='reset'?['used']:[])])||
        ('used' in entry && typeof entry.used!=='boolean')) fail('entry',index)
      if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(id)||ids.has(id)) fail('id',index)
      ids.add(id)
      const times={}
      for(const field of fields) {
        if(!(field in entry)) continue
        try {times[field]=instant(entry[field])}
        catch(err) {fail(err.code||'time',index,field)}
      }
      if(times.startsAt>=times.expiresAt) fail('window',index,'expiresAt')
      return {entry,...times}
    })
  }
  function schedule(input) {
    if(!exact(input,['entries','now','alarmMinutes'])) fail('request')
    const {entries,alarmMinutes=0}=input
    if(!Number.isInteger(alarmMinutes)||alarmMinutes<0||alarmMinutes>10080) fail('alarm')
    let time
    try {time=instant(input.now)} catch(e){fail(e.code||'time',null,'now')}
    const events=[]
    const rows=validate(entries).map(({entry,startsAt,expiresAt,recoverAt})=>{
      const {id,kind,used,service,label}=entry
      const status=kind==='recovery'?(recoverAt==null?'unknown':recoverAt>time?'waiting':'recovered'):
        used?'used':expiresAt<=time?'expired':startsAt>time?'scheduled':
          startsAt!=null && expiresAt!=null?'available':'unknown'
      const pending=[]
      if(!used) for(const [type,t] of [['opens',startsAt],['expires',expiresAt],['recovers',recoverAt]]) {
        if(t>time) pending.push({id,type,at:utc(t),local:local(t),seconds:(t-time)/1000,service,label})
      }
      events.push(...pending)
      const next=pending[0]
      return {id,kind,service,label,status,startsUtc:utc(startsAt),expiresUtc:utc(expiresAt),recoverUtc:utc(recoverAt),
        startsLocal:local(startsAt),expiresLocal:local(expiresAt),recoverLocal:local(recoverAt),
        next:next?.type??null,nextUtc:next?.at??null,nextLocal:next?.local??null,remainingSeconds:next?.seconds??null,
        windowSeconds:kind==='reset' && startsAt!=null && expiresAt!=null ?
          used?0:Math.max(0,expiresAt-Math.max(startsAt,time))/1000:null}
    })
    rows.sort((a,b)=>(a.remainingSeconds??Infinity)-(b.remainingSeconds??Infinity))
    events.sort((a,b)=>a.seconds-b.seconds)
    return {now:utc(time),localNow:local(time),alarmMinutes,rows,events}
  }
  const stamp=s=>s.replace(/[-:]/g,'')
  const escape=s=>s.replace(/[\\;,]/g,'\\$&').replace(/\r\n?|\n/g,'\\n')
  function fold(line) {
    let size=0,out=''
    for(const char of line) {
      const cp=char.codePointAt(0), bytes=cp<128?1:cp<2048?2:cp<65536?3:4
      if(size+bytes>75){out+='\r\n '; size=1}
      out+=char
      size+=bytes
    }
    return out
  }
  function calendar(plan,lang='en') {
    if(!plan.events.length) return ''
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LXResetGnomon//Quota 0.1.1//EN','CALSCALE:GREGORIAN']
    for(const e of plan.events) {
      const title=escape([e.service,e.label,msg(e.type,lang)].filter(Boolean).join(' · '))
      lines.push('BEGIN:VEVENT','UID:'+e.id+'.'+e.type+'@lxresetgnomon.invalid','DTSTAMP:'+stamp(plan.now),
        'DTSTART:'+stamp(e.at),'TRANSP:TRANSPARENT','SUMMARY:'+title)
      if(plan.alarmMinutes) lines.push('BEGIN:VALARM','ACTION:DISPLAY',
        'TRIGGER:-PT'+plan.alarmMinutes+'M','DESCRIPTION:'+title,'END:VALARM')
      lines.push('END:VEVENT')
    }
    lines.push('END:VCALENDAR')
    return lines.map(fold).join('\r\n')+'\r\n'
  }
  return {instant,utc,local,schedule,calendar,validate,InputError,format,exact}
})()

if(typeof module==='object' && module.exports) module.exports=Quota
