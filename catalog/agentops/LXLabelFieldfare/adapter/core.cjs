'use strict'
const Board = (() => {
  const MAX = 1048576
  const types = ['add','remove','move','close','reopen']
  const object = (properties, required=Object.keys(properties)) =>
    ({type:'object',properties,required,additionalProperties:false})
  const list = (items,maxItems,minItems=0) => ({type:'array',items,minItems,maxItems})
  const int = (minimum,maximum) => ({type:'integer',minimum,maximum})
  const str = (maxLength=80) => ({type:'string',minLength:1,maxLength,pattern:'^(?!.*[\\x00-\\x1F\\x7F])(?=.*\\S).+$'})
  const state = {type:'string',enum:['open','closed']}
  const action = (input=false, trigger=false) => ({
    oneOf:types.map((type,i)=>{
      const props = {...(input?{id:str(40)}:{}),type:{type:'string',const:type}}
      if (i<3) props.value=str()
      return object(props,Object.keys(props).filter(k=>!trigger || k!=='value'))
    })
  })
  const issue=object({id:str(40),title:str(160),status:str(),state,labels:{...list(str(),32),uniqueItems:true}})
  const condition=object({has:str(),lacks:str(),status:str(),state},[])
  const rule=object({id:str(40),on:action(false,true),then:action(),if:condition,priority:int(0,999),enabled:{type:'boolean'}},['id','on','then','priority'])
  const rules=list(rule,50)
  const schema=object({version:{type:'integer',const:1},issues:list(issue,100,1),events:list(action(true),200,1),rules,baseline:rules,limit:int(1,32)},['version','issues','events','rules'])
  const text=(lang,en,zh)=>lang==='zh-CN'?zh:en
  function fail(lang,where,en,zh) {
    throw new Error(where+' · '+text(lang,en,zh))
  }
  function validate(spec,x,lang,key='$') {
    const error=(en,zh)=>fail(lang,key,en,zh)
    if (spec.oneOf) {
      const alt=spec.oneOf.find(s=>s.properties.type.const===x?.type)
      if (!alt) error('Use add, remove, move, close or reopen.','请使用 add、remove、move、close 或 reopen。')
      return validate(alt,x,lang,key)
    }
    if (spec.type==='object') {
      if (!x || typeof x!=='object' || Array.isArray(x)) error('Expected an object.','需要对象。')
      for (const k of spec.required) if(!Object.hasOwn(x,k)) error('Missing '+k,'缺少 '+k)
      for (const [k,v] of Object.entries(x)) {
        if (!Object.hasOwn(spec.properties,k)) error('Remove unknown fields.','请移除格式以外的字段。')
        validate(spec.properties[k],v,lang,key+'.'+k)
      }
    } else if (spec.type==='array') {
      const range=spec.minItems+'–'+spec.maxItems
      if(!Array.isArray(x)||x.length<spec.minItems||x.length>spec.maxItems) error('Expected a list of '+range+' entries.','列表长度须为 '+range+'。')
      x.forEach((v,i)=>validate(spec.items,v,lang,key+'['+i+']'))
      if(spec.uniqueItems && new Set(x).size!==x.length) error('Remove duplicate labels.','请移除重复标签。')
    } else if (spec.type==='integer') {
      if (!Number.isInteger(x)||x<spec.minimum||x>spec.maximum) error('Check the integer range.','请检查整数范围。')
    } else if (spec.type==='boolean') {
      if (typeof x!=='boolean') error('Use true or false.','请使用 true 或 false。')
    } else if (typeof x!=='string'||!x.trim()||/[\x00-\x1f\x7f\u2028\u2029]/.test(x)||[...x].length>spec.maxLength) {
      error('Use a short, nonempty single line.','请填写非空短文本，不能换行。')
    }
    if ('const' in spec && x!==spec.const) error('Expected '+spec.const,'需要 '+spec.const)
    if (spec.enum && !spec.enum.includes(x)) error('Use open or closed.','请使用 open 或 closed。')
  }
  function check(data,lang) {
    validate(schema,data,lang)
    for (const key of ['issues','rules','baseline']) {
      const rows=data[key]||[]
      if (new Set(rows.map(x=>x.id)).size!==rows.length) fail(lang,key,'IDs must be unique.','编号不能重复。')
    }
    const ids=new Set(data.issues.map(i=>i.id))
    data.events.forEach((e,i)=>{
      if (!ids.has(e.id)) fail(lang,'events['+i+'].id','Unknown issue ID.','议题编号不存在。')
    })
    size(JSON.stringify(data),lang)
    return data
  }
  function size(s,lang) {
    if(typeof s!=='string'||s.length>MAX||new TextEncoder().encode(s).length>MAX)
      fail(lang,'1 MiB','Input is too large. Split the history.','输入过大，请分批回放。')
  }
  const header='id,title,status,state,labels,type,value'
  function csv(s,lang) {
    const rows=[], issues=[], events=[], seen=new Set()
    let row=[], field='', quoted=false, sealed=false
    function invalid() {
      fail(lang,'CSV '+(rows.length+1),'Check quotes, seven columns and initial issue fields.','请检查引号、七列结构和初始议题字段。')
    }
    for (let i=0;i<=s.length;i++) {
      const ch=s[i]??'\n'
      if (quoted) {
        if (ch!=='"') field+=ch
        else if(s[i+1]==='"') {field+='"';i++}
        else {quoted=false;sealed=true}
      } else if (ch===','||ch==='\n'||ch==='\r') {
        row.push(field);field='';sealed=false
        if(row.length>7) invalid()
        if(ch!==',') {
          if(ch==='\r' && s[i+1]==='\n') i++
          if(row.length!==1||row[0]!=='') {
            if (row.length!==7 || rows.length>200) invalid()
            rows.push(row)
          }
          row=[]
        }
      } else if(sealed) invalid()
      else if(ch==='"' && !field) quoted=true
      else if(ch==='"') invalid()
      else field+=ch
    }
    if(quoted || rows.shift()?.join(',')!==header) fail(lang,'CSV','Use header '+header+' and check quotes.','请检查引号和表头 '+header)
    for(const [id,title,status,state,labels,type,value] of rows) {
      if(!seen.has(id)) {
        seen.add(id)
        issues.push({id,title,status,state,labels:labels?labels.split('|'):[]})
      } else if(title||status||state||labels) fail(lang,'CSV','Leave columns 2–5 blank for later events on the same ID.','同一编号的后续事件请留空第 2 至 5 列。')
      events.push({id,type,...(value?{value}:{})})
    }
    return {version:1,issues,events}
  }
  function parse(raw,lang) {
    size(raw,lang)
    const s=raw.replace(/^\uFEFF/,'')
    if(!s.trim()) fail(lang,'CSV / JSON','Paste a history or choose a file.','请粘贴历史或选择文件。')
    if(!/^\s*[\[{]/.test(s)) return csv(s,lang)
    try {return JSON.parse(s)}
    catch {fail(lang,'JSON','Invalid JSON. Check commas and quotes.','格式错误，请检查逗号和引号。')}
  }
  const fieldOf=e=>e.type==='move'?'status':e.type==='close'||e.type==='reopen'?'state':'label:'+e.value
  const target=e=>({move:e.value,add:true,remove:false,close:'closed',reopen:'open'})[e.type]
  const get=(s,e)=>fieldOf(e).startsWith('label:')?s.labels.includes(e.value):s[fieldOf(e)]
  function apply(s,e) {
    const from=get(s,e), to=target(e)
    if (from===to) return false
    if(e.type==='add') s.labels.push(e.value)
    else if(e.type==='remove') s.labels.splice(s.labels.indexOf(e.value),1)
    else s[fieldOf(e)]=to
    return true
  }
  function accepts({on,if:g={}},s,events) {
    return events.some(e=>e.type===on.type && (on.value===undefined||e.value===on.value)) &&
      (!g.has||s.labels.includes(g.has)) && (!g.lacks||!s.labels.includes(g.lacks)) &&
      (!g.status||g.status===s.status) && (!g.state||g.state===s.state)
  }
  const copy=s=>({...s,labels:[...s.labels]})
  function advice(code,lang) {
    const options={
      conflict:['Break the tie or make the conditions exclusive.','调整同分规则的优先级，或让条件互斥。'],
      override:['Check the losing target before keeping the higher priority.','确认被覆盖的目标，再保留高优先级规则。'],
      overwrite:['Review successive writes to the same field.','检查连续改写同一字段的规则。'],
      duplicate:['Merge equivalent actions for this field.','合并同一字段的相同动作。'],
      repeat:['Guard against repeated triggers or unchanged values.','排查重复触发，添加条件以跳过不变的值。'],
      unmatched:['Check the event value, case and rule conditions.','核对事件值、大小写和规则条件。'],
      cycle:['Disable a reverse rule or narrow its condition.','停用一条反向规则或收紧其条件。'],
      limit:['Trace the remaining chain before raising the round limit.','提高轮次上限前先检查剩余事件链。'],
      clear:['Verify the final column, labels and issue state.','请复核最终列、标签与议题状态。']
    }
    return text(lang,...options[code])
  }

  // All predicates observe the same snapshot. Losers never generate a new event.
  function simulate(data,ruleList,lang) {
    const ordered=ruleList.filter(r=>r.enabled!==false).sort((a,b)=>b.priority-a.priority)
    const cards=data.issues.map(s=>({id:s.id,before:copy(s),after:copy(s),history:[],findings:[]}))
    const byId=new Map(cards.map(c=>[c.id,c]))
    let budget=10000
    data.events.forEach(({id,...external},index)=>{
      const card=byId.get(id), s=card.after, steps=[], seen=new Map(), fired=new Set(), prior=new Map()
      const history={index:index+1,event:external,before:copy(s),steps,findings:[]}
      card.history.push(history)
      const flag=key=>{
        if(!history.findings.includes(key)) history.findings.push(key)
        if(!card.findings.includes(key)) card.findings.push(key)
      }
      let batch=[external]
      if(!apply(s,external)) {
        flag('repeat')
        steps.push({round:1,events:batch,decisions:[],reason:'repeat'})
        batch=[]
      }
      for(let round=1;batch.length;round++) {
        const signature=JSON.stringify([s.status,s.state,[...s.labels].sort(),batch.map(e=>[e.type,e.value])])
        const step={round,events:batch,decisions:[]}
        steps.push(step)
        if(seen.has(signature)) {
          step.cycleTo=seen.get(signature);step.reason='cycle';flag('cycle');break
        }
        seen.set(signature,round)
        const hits=ordered.filter(r=>accepts(r,s,batch))
        if(!hits.length) {
          if(round===1) {step.reason='unmatched';flag('unmatched')}
          else step.reason='settled'
          break
        }
        if(round>(data.limit??16)) {step.reason='limit';flag('limit');break}
        budget-=hits.length
        if(budget<0) fail(lang,'10000','Too many decisions. Split this batch.','规则命中过多，请分批回放。')
        const winners=new Map()
        for(const r of hits) {
          const e=r.then, field=fieldOf(e), win=winners.get(field)
          const d={rule:r.id,priority:r.priority,action:e,field,from:get(s,e),to:target(e)}
          if(fired.has(r.id)) {d.retriggered=true;flag('repeat')}
          fired.add(r.id)
          if(win) {
            d.winner=win.rule
            d.result=win.to===d.to?'duplicate':win.priority===d.priority?'conflict':'override'
            flag(d.result)
          } else {
            winners.set(field,d)
            if(d.from===d.to) {d.result='repeat';flag('repeat')}
            else {
              d.result='apply'
              if(prior.has(field)) {d.overwrites=prior.get(field);flag('overwrite')}
              prior.set(field,r.id)
            }
          }
          step.decisions.push(d)
        }
        batch=[]
        for(const d of winners.values()) if(apply(s,d.action)) batch.push(d.action)
      }
      history.after=copy(s)
    })
    for(const c of cards) {
      c.moved=c.after.status!==c.before.status
      c.advice=(c.findings.length?c.findings:['clear']).map(f=>advice(f,lang))
    }
    const count=key=>cards.filter(c=>c.findings.includes(key)).length
    const summary={issues:cards.length,events:data.events.length,moved:cards.filter(c=>c.moved).length,
      conflicts:cards.filter(c=>c.findings.some(f=>['conflict','override','overwrite'].includes(f))).length,
      cycles:count('cycle'),limited:count('limit'),unmatched:count('unmatched'),repeated:count('repeat')}
    return {cards,summary}
  }
  function replay(data,lang='en') {
    check(data,lang)
    const report={version:1,limit:data.limit??16,...simulate(data,data.rules,lang),guards:[
      text(lang,'Review every competing write and tied priority.','逐项核对争用写入和同分优先级。'),
      text(lang,'Resolve loops and stopped chains before trusting final states.','先解决循环和截断，再采信最终状态。'),
      text(lang,'Confirm close and reopen actions with a maintainer.','请维护者核对关闭及重开动作。'),
      text(lang,'Keep a baseline and a rollback copy. Redact private data before sharing.','保留基线和回退副本，分享前移除隐私信息。')
    ]}
    if(data.baseline) {
      const base=simulate(data,data.baseline,lang)
      report.baselineSummary=base.summary
      report.comparison=report.cards.map((c,i)=>{
        const b=base.cards[i]
        const changed=JSON.stringify(b.history)!==JSON.stringify(c.history)
        return {id:c.id,before:b.after,after:c.after,oldFindings:b.findings,newFindings:c.findings,
          changed,...(changed?{previousTrace:b.history}:{})}
      })
    }
    return report
  }
  return {MAX,types,schema,header,check,parse,replay,advice}
})()
if(typeof module!=='undefined') module.exports=Board
