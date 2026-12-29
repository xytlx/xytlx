export const catalog=[
  {app:'LXOrderSorrel',name:'ordersorrel_compare',fields:['left','right'],
   description:'Compare two JSON configurations for meaningful differences. Respect comparison direction. For a change from X to Y use left=X (old), right=Y (new).',
   hashes:['57926cadb89f45b84486bfe4d01b28cbc866e6e874c17af16d4f25c4b0534e84','f77b669b3b0e08fc7e4b42e4477e154698d5e745952481c95a2effb86215bd46','cc109b036a5b3925a2a1f76933646ff535ee43fa243a07ee1bf35b11c9c9dcc5']},
  {app:'LXBudgetTansy',name:'budget_tansy_pack',fields:['plan'],
   description:'Pack conversation turns into a token budget. Identify retained and omitted turns. plan is the input ID of the conversation plan.',
   hashes:['d3096ddb7b7e5ac2645ae5e4f56764534adce3a942be148e8ef53202da14ea8b','bb2035570a484d5ed309dbd6da04db2862232b0ac373bfe4fbe1549d14593316']},
  {app:'LXPromptAcanthus',name:'lxpromptacanthus_inspect',fields:['template'],
   description:'Find placeholder names and positions in a prompt template. template is the input ID of the template.',
   hashes:['1fe87cc6a625479632a68d9912e5b896691178ad47634c00192289518ccb4cda','70405fa7cb32191208702b9eaf2eeafe86346f6d7a6c3491d143a5240b26480a']}
]
export function guard(value,code='invalid'){
  if(!value) throw Error(code)
}
export const object=x=>x!==null && typeof x==='object' && !Array.isArray(x)
const keys=(v,allowed)=>object(v) && Object.keys(v).every(k=>allowed.includes(k))
export function definitions(names,sources){
  return catalog.filter(t=>names.has(t.name)).map(({name,description,fields})=>({
    type:'function',function:{name,description,parameters:{
      type:'object',additionalProperties:false,required:fields,
      properties:Object.fromEntries(fields.map(f=>[f,{type:'string',enum:Object.keys(sources),description:f==='left'?'FROM input ID (original)':f==='right'?'TO input ID (replacement)':'Input ID for '+f}]))
    }}
  }))
}

// Check duplicate keys on the original text. Keep number spellings for comparison.
function parse(text){
  let value
  try { value=JSON.parse(text) }catch{throw Error('invalid')}
  const stack=[]
  let count=0
  for(const match of text.matchAll(/"(?:\\.|[^"\\])*"|[{}[\],:]|[^\s{}[\],:"]+/g)){
    const token=match[0]
    if(token==='{'||token==='[')stack.push(new Set())
    if(token==='}'||token===']')stack.pop()
    if(token===':'){
      // The preceding JSON string is the member name.
      const frame=stack.at(-1)
      guard(!frame.has(frame.key))
      frame.add(frame.key)
    }
    if(token.startsWith('"')&&stack.length)stack.at(-1).key=JSON.parse(token)
    guard(stack.length<=60 && ++count<=24000)
  }
  return value
}
const count=n=>Number.isInteger(n)&&n>=0&&n<=1e9
function planOf(text){
  const p=parse(text)
  guard(keys(p,['window','reserve','messages','fixedSystems','requiredTurns'])&&count(p.window)&&p.window>0)
  guard(p.reserve===undefined||count(p.reserve))
  guard(Array.isArray(p.messages)&&p.messages.length&&p.messages.length<=2000)
  let turns=0,systems=0
  for(const m of p.messages){
    guard(keys(m,['role','content','tokens'])&&typeof m.content==='string'&&(m.tokens===undefined||count(m.tokens)))
    if(m.role==='system'){ guard(!turns); systems++ }
    else if(m.role==='user')turns++
    else guard(m.role==='assistant'&&turns>0)
  }
  for(const [list,n] of [[p.fixedSystems,systems],[p.requiredTurns,turns]]){
    if(list!==undefined)guard(Array.isArray(list)&&new Set(list).size===list.length&&list.every(i=>count(i)&&i>0&&i<=n))
  }
  return p
}
export function resolve(call,sources){
  const tool=catalog.find(t=>t.name===call?.name)
  const refs=call?.arguments
  guard(tool&&keys(refs,tool.fields)&&tool.fields.every(k=>typeof refs[k]==='string'&&Object.hasOwn(sources,refs[k])&&sources[refs[k]].trim()))
  if(tool===catalog[0]){
    guard(refs.left!==refs.right)
    const left=sources[refs.left], right=sources[refs.right]
    guard(left.length<=262144&&right.length<=262144)
    parse(left)
    parse(right)
    return {left,right}
  }
  if(tool===catalog[1])return planOf(sources[refs.plan])
  const template=sources[refs.template]
  guard(template.length<=32000)
  const matches=[...template.matchAll(/\{\{([\p{L}_][\p{L}\p{N}_]{0,63})\}\}/gu)]
  const names=matches.map(m=>m[1])
  guard(!/[{}]{2}/.test(template.replace(/\{\{([\p{L}_][\p{L}\p{N}_]{0,63})\}\}/gu,' '))&&matches.length<=512&&new Set(names).size<=64&&!names.some(k=>['__proto__','prototype','constructor'].includes(k)))
  return {template}
}
export function summary(name,data){
  if(name===catalog[0].name){
    const {equivalent,differences,ignored}=data
    return {equivalent,count:differences.length,changes:differences.map(({kind,pointer,left,right})=>({kind,pointer,left,right})),ignored:ignored.length,ignoredReasons:{keyOrder:ignored.filter(d=>d.kind==='keys').length,numberFormat:ignored.filter(d=>d.kind==='number').length}}
  }
  if(name===catalog[1].name){
    const {used,reserve,remaining,window,estimated,groups,deficit}=data
    const turns=groups.filter(x=>x.type==='turn')
    return {window,reserve,used,remaining,estimated,deficit,kept:turns.filter(x=>x.included).map(x=>x.number),omitted:turns.filter(x=>!x.included).map(x=>x.number)}
  }
  const groups=new Map()
  for(const {name,line,column} of data.tokens){
    if(!groups.has(name))groups.set(name,[])
    groups.get(name).push({line,column})
  }
  const byName=Array.from(groups,([name,positions])=>({name,count:positions.length,positions}))
  return {byName,totalOccurrences:data.tokens.length}
}
