'use strict'
// Shared by the offline workspace and the stdio process. No DOM or disk access.
const Bittern = (() => {
 const types={
  CS:['Customer / supplier','客户与供应商','#0072B2',''],
  ACL:['Anti-corruption layer','防腐层','#009E73','9 5'],
  PL:['Published language','发布语言','#A7548C','3 5'],
  OHS:['Open host service','开放主机服务','#0072B2','12 4 2 4'],
  CF:['Conformist','遵奉者','#A44500','4 3'],
  SK:['Shared kernel','共享内核','#284261',''],
  P:['Partnership','合作关系','#00765A','6 4']
 }
 const peer=t=>t==='SK'||t==='P'
 const key=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
 const size=s=>new TextEncoder().encode(s).length
 const str=(maxLength,minLength=1)=>({type:'string',minLength,maxLength})
 const arr=(items,maxItems,minItems=0)=>({type:'array',items,minItems,maxItems})
 const obj=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false})
 const term=obj({name:str(48),definition:str(240),aliases:arr(str(48),8)},['name','definition'])
 const context=obj({name:str(48),owner:str(64,0),terms:arr(term,24)},['name','terms'])
 const pair=obj({from:str(48),to:str(48),rule:str(240,0)},['from','to'])
 const contract=obj({name:str(64),from:str(48),to:str(48),type:{type:'string',enum:Object.keys(types)},mappings:arr(pair,24)},['name','from','to','type'])
 const schema=obj({title:str(80),contexts:arr(context,24,1),contracts:arr(contract,48)})
 function validate(m,locale){
  const fail=(path,en,zh)=>{throw new Error(path+' — '+(locale==='zh-CN'?zh:en))}
  function check(v,s,p){
   if(s.type==='object'){
    if(!v||typeof v!=='object'||Array.isArray(v)) fail(p,'Expected an object.','应为对象。')
    if(Object.keys(v).some(k=>!Object.hasOwn(s.properties,k)))fail(p,'Remove unknown fields.','请移除未知字段。')
    for(const k of s.required)if(!Object.hasOwn(v,k))fail(p+'.'+k,'Required field.','缺少必填字段。')
    for(const k of Object.keys(v))check(v[k],s.properties[k],p+'.'+k)
   }else if(s.type==='array'){
    if(!Array.isArray(v)||v.length>s.maxItems||v.length<s.minItems)fail(p,`Expected a list of ${s.minItems}–${s.maxItems} items.`,`应为包含 ${s.minItems}–${s.maxItems} 项的数组。`)
    v.forEach((item,i)=>check(item,s.items,p+'['+i+']'))
   }else if(s.enum){
    if(!s.enum.includes(v))fail(p,'Choose '+s.enum.join(', '),'请选择 '+s.enum.join('、'))
   }else if(typeof v!=='string'||(s.minLength&&!v.trim())||[...v].length>s.maxLength||/[\p{Cc}\p{Cs}\uFFFE\uFFFF\u2028\u2029]/u.test(v)){
    fail(p,`Use ${s.minLength}–${s.maxLength} characters on one line.`,`请填写 ${s.minLength}–${s.maxLength} 个字符的单行文本。`)
   }
  }
  check(m,schema,'model')
  if(size(JSON.stringify(m))>262144)fail('model','Reduce the model to 256 KiB.','请将模型缩小到 256 KiB 以内。')
  const unique=(list,path)=>{
   const seen=new Set()
   list.forEach((v,i)=>{
    const name=key(v.name)
    if(seen.has(name))fail(path+'['+i+'].name','Use a unique name.','名称重复，请修改。')
    seen.add(name)
   })
  }
  unique(m.contexts,'model.contexts')
  m.contexts.forEach((c,i)=>unique(c.terms,`model.contexts[${i}].terms`))
  m.contracts.forEach((c,i)=>{
   const p=`model.contracts[${i}]`
   if(c.from===c.to)fail(p,'Choose different boundaries.','请选择不同的边界。')
   for(const k of ['from','to']){
    const ctx=m.contexts.find(v=>v.name===c[k])
    if(!ctx)fail(p+'.'+k,'Use an exact context name.','请准确填写上下文名称。')
    c.mappings?.forEach((v,j)=>{
     if(!ctx.terms.some(t=>t.name===v[k]))fail(p+`.mappings[${j}].${k}`,'Use a canonical term from this context.','请使用该上下文中的正式术语。')
    })
   }
  })
 }
 function warnings(m,locale){
  const groups=new Map(),out=[],z=locale==='zh-CN'
  m.contexts.forEach((c,i)=>{
   if(!c.owner?.trim())out.push({kind:'owner',label:c.name,message:z?'缺少负责团队':'Missing owner',members:[{context:c.name,index:i}]})
   c.terms.forEach(t=>{
    const words=new Set()
    for(const w of [t.name,...(t.aliases||[])]){
     const k=key(w)
     if(words.has(k))continue
     words.add(k)
     if(!groups.has(k))groups.set(k,{label:w,members:[]})
     groups.get(k).members.push({context:c.name,index:i,term:t.name,definition:t.definition,alias:key(t.name)!==k})
    }
   })
  })
  for(const {label,members} of groups.values()){
   const local=new Set(members.map(x=>x.index)).size<members.length
   if(!local&&new Set(members.map(x=>key(x.definition))).size<2)continue
   const alias=members.some(x=>x.alias)
   out.push({kind:alias?'alias':'meaning',label,members,message:alias?(z?'同义词冲突':'Alias conflict'):(z?'同名异义':'Different definitions')})
  }
  return out
 }
 function csv(rows){
  return rows.map(row=>row.map(x=>{
   const s=x??''
   const safe=/^[\s\u200B-\u200F]*[=+\-@＝＋－＠]/u.test(s)?"'"+s:s
   return '"'+safe.replaceAll('"','""')+'"'
  }).join(',')).join('\r\n')+'\r\n'
 }
 function tables(m,z){
  const terms=[z?['上下文','负责团队','术语','定义','同义词（JSON）']:['Context','Owner','Term','Definition','Aliases (JSON)']]
  const links=[z?['契约','类型','关系','来源','来源团队','目标','目标团队','来源术语','目标术语','转换规则']:['Contract','Type','Relationship','From','From team','To','To team','Source term','Target term','Rule']]
  for(const c of m.contexts)for(const t of c.terms)terms.push([c.name,c.owner,t.name,t.definition,JSON.stringify(t.aliases||[])])
  const team=name=>m.contexts.find(c=>c.name===name).owner
  for(const c of m.contracts)for(const v of c.mappings?.length?c.mappings:[{}]){
   links.push([c.name,c.type,types[c.type][+z],c.from,team(c.from),c.to,team(c.to),v.from,v.to,v.rule])
  }
  return {termsCsv:csv(terms),contractsCsv:csv(links)}
 }
 // Orthogonal grid. Direct neighbours share an axis. Long and parallel
 // links get their own numbered tracks above the row and outside the grid.
 function layout(m){
  const count=m.contexts.length,cols=Math.min(count,3),rows=Math.ceil(count/cols)
  const nodes=m.contexts.map((c,i)=>({x:30+i%cols*370,row:Math.floor(i/cols),ports:0}))
  const used=new Set(),tracks=Array(rows).fill(0)
  let outside=0
  const edges=m.contracts.map(c=>{
   const [a,b]=[c.from,c.to].map(name=>nodes[m.contexts.findIndex(v=>v.name===name)])
   const pair=[c.from,c.to].sort().join('\0')
   const simple=!used.has(pair)&&(a.row===b.row?Math.abs(a.x-b.x)===370:a.x===b.x&&Math.abs(a.row-b.row)===1)
   used.add(pair)
   if(simple)return {a,b,simple}
   const i=tracks[a.row]++,j=a.row===b.row?i:tracks[b.row]++
   return {a,b,i,j,ap:a.ports++,bp:b.ports++,lane:a.row===b.row?0:++outside}
  })
  const width=cols*370-64+outside*18
  let y=32
  for(let r=0;r<rows;r++){
   y+=tracks[r]*42
   nodes.filter(n=>n.row===r).forEach(n=>{n.y=y})
   y+=300
  }
  return {width,height:y-116,nodes,edges}
 }
 const glyphs=[
 'M3 7 12 2l9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5',
 'M8 4H5v17h14V4h-3M9 2h6v5H9zM8 12h8m-8 4h6',
 'M3 7 12 2l9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5',
 'M3 21V9l9-6 9 6v12zM7 21V11h10v10M7 15h10m-10 3h10',
 'M3 5h18v14H3zM3 10h18M7 15h3',
 'M3 17V5h11v12H8m6-9h4l3 4v5h-2m-5 0h1M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0m11 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
 ]
 function short(s,n){
  let w=0,r=''
  for(const ch of s){
   w+=/[il.,' ]/.test(ch)?.45:/[MW]/.test(ch)?1.45:/[^\x00-\x7f]/.test(ch)?1.72:1
   if(w>n)return r+'…'
   r+=ch
  }
  return r
 }
 function svg(m,locale,select){
  const z=locale==='zh-CN',live=!!select
  const {width,height,nodes,edges}=layout(m)
  const offset=live?0:66,total=height+offset+(live?0:48+m.contracts.length*28)
  const text=(x,y,s,font=15,color='#17314A',weight=500,anchor='start')=>`<text x="${x}" y="${y}" fill="${color}" font-size="${font}" font-weight="${weight}" text-anchor="${anchor}">${esc(s)}</text>`
  const focus=(kind,i,name)=>`data-${kind}="${i}"${live?` role="button" aria-pressed="${select[kind]===i}" tabindex="0" aria-label="${esc(name)}"`:''}`
  const frame=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${total}" viewBox="0 0 ${width} ${total}" font-family="Segoe UI,Arial,Microsoft YaHei,sans-serif" role="${live?'group':'img'}" aria-label="${esc(m.title)}"><title>${esc(m.title)}</title>`
  const markers=Object.entries(types).map(([t,v])=>`<marker id="tip${t}" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" refX="11" refY="6" orient="auto"><path d="M0 0L12 6L0 12Z" fill="${v[2]}"/></marker>`).join('')
  const lines=[],labels=[]
  edges.forEach(({a,b,simple,ap,bp,lane,i,j},index)=>{
   const c=m.contracts[index],t=c.type,color=types[t][2],dash=types[t][3]
   const hot=select?.edge===index
   let d,x,y
   if(simple&&a.row===b.row){
    const sign=b.x>a.x?1:-1
    x=(a.x+b.x)/2+123;y=a.y+76
    d=`M${a.x+123+sign*125} ${y}H${b.x+123-sign*127}`
   }else if(simple){
    const sign=b.y>a.y?1:-1
    x=a.x+123;y=(a.y+b.y)/2+76
    d=`M${x} ${a.y+76+sign*78}V${b.y+76-sign*80}`
   }else{
    const pos=(n,p)=>Math.round(n.x+15+(p+1)*94/(n.ports+1))
    const ax=pos(a,ap),bx=pos(b,bp),by=b.y-32-j*42
    y=a.y-32-i*42;x=a.x+180
    if(!lane)x=(a.x+b.x)/2+123
    const mid=width-lane*18
    d=`M${ax} ${a.y-2}V${y}${lane?`H${mid}V${by}`:''}H${bx}V${b.y-4}`
   }
   const desc=c.name+' · '+types[t][+z]+' · '+c.from+(peer(t)?' ↔ ':' → ')+c.to
   const stroke=hot?4:2.5
   lines.push(`<path d="${d}" stroke="${color}" stroke-width="${stroke}" fill="none" ${dash?'stroke-dasharray="'+dash+'"':''} ${peer(t)?'':'marker-end="url(#tip'+t+')"'} />`)
   labels.push(`<g ${focus('edge',index,desc)} transform="translate(${x} ${y})"><title>${esc(desc)}</title><rect x="-31" y="-16" width="62" height="32" rx="8" fill="${hot?'#123552':'#fff'}" stroke="${color}" stroke-width="${hot?3:1.5}"/>${text(0,5.5,t,16,hot?'#fff':'#183953',700,'middle')}</g>`)
  })
  const blocks=nodes.map(({x,y},i)=>{
   const c=m.contexts[i],hot=select?.node===i,missing=!c.owner?.trim()
   const owner=missing?(z?'未分配':'Unassigned'):c.owner
   const heading=c.name+' · '+owner
   const ink=hot?'#fff':'#11364a',muted=hot?'#CFF5EF':'#405F73'
   const terms=c.terms.length?c.terms.slice(0,2).map(t=>short(t.name,9)).join('  ·  ')+(c.terms.length>2?'   +'+(c.terms.length-2):''):(z?'暂无术语':'No terms')
   return `<g ${focus('node',i,heading)} transform="translate(${x} ${y})"><title>${esc(heading+' · '+c.terms.map(t=>t.name).join(', '))}</title>
   <rect y="5" width="246" height="152" rx="16" fill="#062b45" opacity=".065"/>
   <rect width="246" height="152" rx="16" fill="${hot?'#075E61':'#fff'}" stroke="${hot?'#034D52':'#94BCBF'}" stroke-width="1.6"/>
   <rect x="17" y="18" width="40" height="40" rx="11" fill="${hot?'#C0F4E4':'#DBF5EE'}"/>
   <path transform="translate(25 26)" d="${glyphs[[0,1,4,3,2,5][i%6]]}" fill="none" stroke="#076E65" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
   ${text(69,45,short(c.name,12),21,ink,700)}
   <path d="${missing?'M29 71 39 89H19ZM29 78v4m0 3v.3':'M31 76a4 4 0 1 1-8 0 4 4 0 1 1 8 0M19 89q0-6 8-6t8 6m-1-16q6 4 0 7m3 3q3 1 3 5'}" fill="none" stroke="${muted}" stroke-linecap="round" stroke-width="1.8"/>
   ${text(49,87,short(owner,18),16,muted,missing?700:500)}
   <path d="M18 104H228" stroke="${hot?'#468B8A':'#D8E7EC'}"/>
   ${text(19,133,short(terms,23),15,muted,600)}</g>`
  }).join('')
  const header=live?'':`<rect width="100%" height="100%" fill="#f6fbfc"/>${text(30,47,short(m.title,Math.floor((width-60)/15)),24,'#15394F',700)}`
  const register=live?'':m.contracts.map((c,i)=>{
   const s=c.type+'   '+c.from+(peer(c.type)?' ↔ ':' → ')+c.to+'   ·   '+c.name
   return `<g><title>${esc(s)}</title>${text(30,height+offset+20+i*28,short(s,Math.floor((width-60)/9)))}</g>`
  }).join('')
  return frame+`<defs>${markers}</defs>${header}<g transform="translate(0 ${offset})">${lines.join('')}${labels.join('')}${blocks}</g>${register}</svg>`
 }
 function map(m,locale='en'){
  validate(m,locale)
  return {svg:svg(m,locale),...tables(m,locale==='zh-CN'),warnings:warnings(m,locale)}
 }
 return {map,svg,schema,validate,warnings,types,peer,esc,size,glyphs}
})()
if(typeof module!=='undefined')module.exports=Bittern
