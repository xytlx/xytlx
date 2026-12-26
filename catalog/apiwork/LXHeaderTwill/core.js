'use strict'
const Twill=(()=>{
  const format='LXHeaderTwill/1', maxBytes=1048576
  const methods=['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS']
  const field=(key,value='',disabled=false,exclude=false)=>({key,value,disabled,exclude})
  const variable=(key,value='',disabled=false)=>({key,value,disabled})
  const request=(name,method='GET',path='/',headers=[])=>({name,method,path,headers})
  const blank=()=>({format,kind:'collection',name:'Untitled',headers:[],environments:[],
    groups:[{name:'Group 1',headers:[],requests:[request('Request 1')]}]})
  function sample(){
    const h=field,v=variable
    return {format,kind:'collection',name:'Parcel API',
      headers:[h('Accept','application/json'),h('Authorization','Bearer {{ACCESS_TOKEN}}'),
        h('X-Region','{{region}}'),h('X-Client','{{client}}'),h('Accept-Language','en-US'),
        h('X-Trace','demo-01',true),h('Cache-Control','no-cache')],
      groups:[
        {name:'Orders',headers:[h('X-Region','{{zone}}'),h('X-Store','{{store}}')],
          requests:[request('List orders','GET','/v2/orders',[h('Accept-Language','fr-CA'),h('Cache-Control','',false,true)]),
            request('Create order','POST','/v2/orders',[h('Content-Type','application/json')]),
            request('Order details','GET','/v2/orders/1042',[h('X-Trace','order-1042')])]},
        {name:'Inventory',headers:[h('X-Store','central')],
          requests:[request('List products','GET','/v2/products'),request('Update stock','PATCH','/v2/stock/72',[h('X-Mode','dry-run')])]},
        {name:'Health',headers:[h('Authorization','',false,true)],
          requests:[request('Service status','GET','/status')]}],
      environments:[
        {name:'Defaults',disabled:false,variables:[v('region','us-east'),v('zone','{{region}}-1'),v('client','parcel-web'),v('store','demo-04')]},
        {name:'Staging',disabled:false,variables:[v('region','eu-west'),v('store','sandbox-12')]},
        {name:'Canary',disabled:true,variables:[v('region','ap-south'),v('client','parcel-beta')]}]}
  }
  function check(ok,code='schema',detail=''){
    if(!ok) throw Object.assign(new Error(code),{code,detail})
  }
  function shape(x,keys){
    check(x && typeof x==='object' && !Array.isArray(x) &&
      Object.keys(x).length===keys.length && keys.every(k=>Object.hasOwn(x,k)))
  }
  function array(items,max,min=0){
    check(Array.isArray(items) && items.length>=min)
    check(items.length<=max,'limit')
    return items
  }
  const sensitive=key=>/authorization|cookie|token|api[-_.]?key|secret|passw(?:or)?d|credential|session|signature|private[-_.]?key|auth[-_.]?key|^x[-_.]?(?:auth|key|csrf|xsrf)$|access[-_.]?key/i.test(key)
  const ref=/\{\{([A-Za-z_][A-Za-z0-9_.-]{0,63})\}\}/g
  const external=/^(?:(?:Bearer|Basic) )?\{\{([A-Za-z_][A-Za-z0-9_.-]{0,63})\}\}$/i
  function clean(s,len,empty=false){
    check(typeof s==='string' && (empty || s.trim().length>0),'required')
    check(s.length<=len,'limit')
    check(!/[\x00-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069]|%0[ad]|\\[rn]/i.test(s),'control')
    check(!/<\s*\/?\s*script\b|javascript\s*:/i.test(s),'schema')
    check(!/^(?:bearer|basic)\s+(?!\{\{)|\beyJ[\w-]{6,}\.[\w-]+\.[\w-]+|(?:gh[pousr]_|sk-)[A-Za-z0-9_-]{16,}/i.test(s.trim()),'sensitive')
  }
  function size(s){
    check(typeof s==='string' && s.length<=maxBytes && new TextEncoder().encode(s).length<=maxBytes,'limit')
    return s
  }
  function validate(m){
    const rules=m?.kind==='rules'
    shape(m,['format','kind','name','headers','groups','environments'])
    check(m.format===format && (rules || m.kind==='collection'))
    clean(m.name,80)
    const bound=new Set(),reserved=new Set()
    let requests=0
    function fields(list,vars=false){
      for(const f of array(list,100)){
        shape(f,vars?['key','value','disabled']:['key','value','disabled','exclude'])
        clean(f.key,vars?64:96)
        clean(f.value,1024,true)
        check(typeof f.disabled==='boolean')
        check((vars?/^[A-Za-z_][A-Za-z0-9_.-]*$/:/^[a-zA-Z0-9!#$%&'*+.^_`|~-]+$/).test(f.key),'key')
        check(!/[{}]/.test(f.value.replace(ref,'')),'syntax',f.key)
        if(vars){
          check(!sensitive(f.key),'sensitive',f.key)
          bound.add(f.key)
        } else {
          check(typeof f.exclude==='boolean' && !(f.exclude && (f.value || f.disabled)))
          if(!f.exclude && sensitive(f.key)){
            const match=f.value.match(external)
            check(match,'sensitive',f.key)
            reserved.add(match[1])
          }
        }
      }
    }
    function named(list,max,min){
      const seen=new Set()
      for(const item of array(list,max,min)){
        clean(item?.name,80)
        check(!seen.has(item.name),'duplicate')
        seen.add(item.name)
      }
      return list
    }
    fields(m.headers)
    for(const e of named(m.environments,16,0)){
      shape(e,['name','disabled','variables'])
      check(typeof e.disabled==='boolean')
      fields(e.variables,true)
    }
    for(const g of named(m.groups,32,1)){
      shape(g,rules?['name','headers']:['name','headers','requests'])
      fields(g.headers)
      if(rules) continue
      for(const r of array(g.requests,128,1)){
        shape(r,['name','method','path','headers'])
        clean(r.name,80)
        clean(r.path,256)
        check(methods.includes(r.method) && /^\/(?!\/)[^\s?#\\]*$/.test(r.path),'path')
        fields(r.headers)
        check(++requests<=128,'limit')
      }
    }
    for(const k of reserved) check(!bound.has(k),'sensitive',k)
    size(JSON.stringify(m))
    return m
  }

  // Disabled entries remain in history. Only enabled entries participate in precedence.
  function merge(layers,vars){
    const map=new Map()
    layers.forEach((layer,i)=>{
      const list=vars?layer.variables:layer.headers
      list.forEach((field,index)=>{
        const k=vars?field.key:field.key.toLowerCase()
        if(!map.has(k)) map.set(k,{key:field.key,history:[],active:0,conflict:false})
        const row=map.get(k)
        const disabled=field.disabled || !!layer.disabled
        const entry={...field,layer:i,index,disabled}
        row.history.push(entry)
        if(!disabled || !row.active) Object.assign(row,{key:entry.key,raw:entry.value,layer:i,index,exclude:entry.exclude})
        if(!disabled) row.active++
        row.conflict=row.active>1 && !row.exclude
      })
    })
    return map
  }
  function resolver(m){
    const variables=merge(m.environments,true)
    const memo=new Map()
    function expand(value,stack=[]){
      let depth=0
      const result=value.replace(ref,(_,key)=>{
        const item=variables.get(key)
        check(item?.active,'missing',key)
        check(!stack.includes(key),'cycle',[...stack,key].join(' → '))
        check(stack.length<24,'limit',key)
        if(!memo.has(key)) memo.set(key,expand(item.raw,stack.concat(key)))
        // A cached subtree still consumes its full depth at this call site.
        const child=memo.get(key)
        depth=Math.max(depth,child.depth+1)
        check(stack.length+depth<=24,'limit',key)
        return child.text
      })
      check(result.length<=4096,'limit',stack.at(-1))
      clean(result,4096,true)
      check(!/[{}]/.test(result),'syntax')
      return {text:result,depth}
    }
    function resolve(row,vars=false){
      row.value=''
      if(!row.active) row.status='disabled'
      else if(row.exclude) row.status='excluded'
      else if(!vars && sensitive(row.key)){
        row.status='external'
        row.value=row.raw
      } else {
        try{
          row.value=expand(row.raw,vars?[row.key]:[]).text
          row.status=row.conflict?'override':'active'
        }catch(e){
          if(!e.code) throw e
          row.status='error'
          row.issue=e.code
          row.detail=e.detail || row.key
        }
      }
      return row
    }
    for(const v of variables.values()) resolve(v,true)
    function preview(group,request){
      return Array.from(merge([m,group,request],false).values(),row=>resolve(row))
    }
    return {variables,preview}
  }
  function inspect(m,g,r){
    validate(m)
    const {variables,preview}=resolver(m)
    const group=m.groups[g]
    return {variables,rows:preview(group,group.requests[r])}
  }
  function pack(model,kind='collection'){
    validate(model)
    const m=structuredClone(model)
    const {variables,preview}=resolver(m)
    for(const row of variables.values()){
      if(row.issue && !(kind==='rules' && row.issue==='missing')) check(false,row.issue,row.detail)
    }
    if(kind==='rules'){
      m.kind=kind
      for(const g of m.groups){
        // Validate shared values independently of local overrides and exclusions.
        for(const row of preview(g,{headers:[]})){
          if(row.issue && row.issue!=='missing') check(false,row.issue,row.detail)
        }
        delete g.requests
      }
    } else {
      check(kind==='collection' && m.kind===kind)
      let budget=maxBytes
      for(const group of m.groups) for(const req of group.requests){
        const rows=preview(group,req)
        for(const row of rows) if(row.issue) check(false,row.issue,req.name+' / '+row.detail)
        req.resolved=rows.filter(row=>row.active && !row.exclude).map(({key,value})=>({key,value}))
        budget-=JSON.stringify(req.resolved).length
        check(budget>=0,'limit')
      }
    }
    return size(JSON.stringify(m,null,2)+'\n')
  }
  function unpack(text,base=blank(),initialRequest='Request 1'){
    let m
    size(text)
    try {m=JSON.parse(text)} catch {check(false,'json')}
    if(m?.kind==='rules'){
      validate(m)
      const out=structuredClone(base)
      out.headers=m.headers
      out.environments=m.environments
      for(const g of m.groups){
        const target=out.groups.find(x=>x.name===g.name)
        if(target) target.headers=g.headers
        else out.groups.push({...g,requests:[request(initialRequest)]})
      }
      return validate(out)
    }
    const cached=[]
    for(const group of array(m?.groups,32,1)){
      for(const req of array(group?.requests,128,1)){
        if(req && Object.hasOwn(req,'resolved')){
          cached.push([group,req,req.resolved])
          delete req.resolved
        }
      }
    }
    validate(m)
    if(cached.length){
      const {preview}=resolver(m)
      for(const [group,req,cache] of cached){
        const rows=preview(group,req).filter(row=>row.active && !row.exclude)
        check(Array.isArray(cache) && cache.length===rows.length,'stale')
        rows.forEach((row,i)=>{
          shape(cache[i],['key','value'])
          check(!row.issue && row.key===cache[i].key && row.value===cache[i].value,'stale')
        })
      }
    }
    return m
  }
  function bulk(text,vars){
    const result=[]
    for(const line of size(text).split(/\r?\n/)){
      if(!line.trim()) continue
      check(!line.includes('\r'),'control')
      const pos=line.indexOf(vars?'=':':')
      check(pos>0,'bulk')
      result.push((vars?variable:field)(line.slice(0,pos).trim(),line.slice(pos+1).trim()))
      check(result.length<=100,'limit')
    }
    check(result.length>0,'bulk')
    return result
  }
  return {blank,sample,inspect,validate,pack,unpack,bulk,field,variable,request,methods,maxBytes}
})()
if(typeof module!=='undefined') module.exports=Twill
