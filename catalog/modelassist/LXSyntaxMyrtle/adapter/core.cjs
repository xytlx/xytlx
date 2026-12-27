'use strict'

// A single implementation shared by the offline page, stdio and CLI.
const Myrtle = (() => {
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x)
  const kind = x => x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x
  const choose = lang => (en, zh) => lang === 'zh-CN' ? zh : en
  const pointer = (p,k) => p + '/' + String(k).replaceAll('~','~0').replaceAll('/','~1')
  const clip = s => s.length > 120 ? s.slice(0,117)+'…' : s
  const preview = v => clip(JSON.stringify(v))
  const list = t => Array.isArray(t) ? t : [t]
  const digits = s => {
    const [m,e] = s.toLowerCase().split('e')
    let n = m.replace('-','').replace('.','').replace(/^0+/,'')
    if (!n) return '0'
    let exp = Number(e||0) - (m.split('.')[1]?.length||0)
    while (n.endsWith('0')) { n=n.slice(0,-1); exp++ }
    return n+'e'+exp
  }

  // Parse the original text, retaining UTF-16 source spans even for escaped member names.
  function parse(text,lang='en',max=65536,depth=32) {
    const t=choose(lang)
    let i=0, nodes=0
    const spans=new Map(), lines=[0]
    function fail(en='Invalid JSON',zh='JSON 格式错误',at=i) {
      const pos=locate(at)
      throw Object.assign(new Error(t(en,zh)+' · '+t('line ','行 ')+pos.line+t(', column ','，列 ')+pos.column),pos)
    }
    function locate(at) {
      let lo=0,hi=lines.length
      while (lo+1<hi) {
        const mid=(lo+hi)>>1
        if(lines[mid]<=at) lo=mid
        else hi=mid
      }
      return {start:at,end:Math.min(at+1,text.length),line:lo+1,column:at-lines[lo]+1}
    }
    if(typeof text!=='string'||text.length>max) throw Error(t('Input too long or not text','输入过长或不是文本'))
    for (const m of text.matchAll(/\r\n?|\n/g)) lines.push(m.index+m[0].length)
    function space(){while(i<text.length && ' \n\t\r'.includes(text[i])) i++}
    function string(){
      const start=i
      if(text[i]!=='"') fail('Expected a quoted key','字段名需要双引号')
      i++
      while(i<text.length) {
        const c=text[i++]
        if(c==='\\') i++
        if(c==='"'){
          try {return JSON.parse(text.slice(start,i))}
          catch {fail('Invalid JSON string','字符串格式错误',start)}
        }
      }
      fail('Unclosed string','字符串未闭合',start)
    }
    const token=/(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y
    function value(p,d) {
      space()
      if(d>depth || ++nodes>40000 || p.length>1024) fail('Reduce depth, values or path length','请缩短嵌套深度、值数量或路径长度')
      const pos=locate(i), c=text[i]
      let v
      if(c==='{'||c==='[') {
        const arr=c==='[', close=arr?']':'}'
        v=arr?[]:Object.create(null)
        i++; space()
        if(text[i]!==close) {
          for (;;) {
            if(arr) v.push(value(pointer(p,v.length),d+1))
            else {
              const start=i,k=string()
              if(k.length>192) fail('Key exceeds 192 characters','字段名超过 192 个字符',start)
              if(Object.hasOwn(v,k)) fail('Duplicate key','重复字段',start)
              space()
              if(text[i]!==':') fail('Missing colon','缺少冒号')
              i++
              v[k]=value(pointer(p,k),d+1)
            }
            space()
            if(text[i]===close) break
            if(text[i]!==',') fail('Expected a comma or closing bracket','需要逗号或右括号')
            i++; space()
          }
        }
        i++
      } else if(c==='"') v=string()
      else {
        token.lastIndex=i
        const raw=token.exec(text)?.[0]
        if(!raw) fail('Expected a JSON value','需要 JSON 值')
        v=JSON.parse(raw)
        if(typeof v==='number' && (raw.length>128 || !Number.isFinite(v) ||
            Math.abs(v)>Number.MAX_SAFE_INTEGER || digits(raw)!==digits(String(v)))) {
          fail('Number outside supported precision','数值超出支持的精度')
        }
        i+=raw.length
      }
      spans.set(p,{...pos,end:i})
      return v
    }
    const result=value('',0)
    space()
    if(i!==text.length) fail('Unexpected trailing content','末尾有多余内容')
    return {value:result,spans}
  }

  function bounds(rows,lang) {
    if(!Array.isArray(rows)||!rows.length||rows.length>200||
       rows.some(s=>typeof s!=='string'||s.length>65536)||
       rows.reduce((a,b)=>a+b.length,0)>524288)
      throw Error(choose(lang)('Use 1–200 JSON texts, up to 65,536 characters each and 524,288 total.',
        '请提供 1–200 条 JSON 文本，每条最多 65,536 字符，合计最多 524,288 字符。'))
    return rows
  }
  function batch(text,mode,lang) {
    const t=choose(lang)
    if(typeof text!=='string'||text.length>524288||!text.length)
      throw Error(t('Enter 1–524,288 characters.','请输入 1–524,288 个字符。'))
    if(mode==='single') return bounds([text],lang)
    if(mode==='jsonl') {
      const rows=text.split(/\r\n|\n|\r/,202)
      if(rows.at(-1)==='') rows.pop()
      return bounds(rows,lang)
    }
    if(mode==='array') {
      const {value,spans}=parse(text,lang,524288,33)
      if(Array.isArray(value)) return bounds(value.map((_,i)=>{
        const {start,end}=spans.get('/'+i)
        return text.slice(start,end)
      }),lang)
    }
    throw Error(t('Provide a JSON array or choose another format.','请输入 JSON 数组或选择其他格式。'))
  }

  function canonical(v){
    if(Array.isArray(v)) return '['+v.map(canonical).join(',')+']'
    if(object(v)) return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'
    return JSON.stringify(v)
  }
  const types=['array','object','number','integer','null','boolean','string']
  const counts=['minLength','maxLength','minItems','maxItems','minProperties','maxProperties']
  const limits=['minimum','maximum','exclusiveMinimum','exclusiveMaximum']
  function compile(schema,lang) {
    const t=choose(lang), enums=new Map()
    const invalid=(p,unknown=false)=>{
      throw Error(t(unknown?'Unsupported schema keyword':'Invalid schema rule',
        unknown?'不支持的模式关键字':'模式规则无效')+' · '+(p||t('root','根节点')))
    }
    if(!object(schema)) invalid('')
    const root=parse(JSON.stringify(schema),lang,32768).value
    function visit(s,p) {
      if(!object(s)) invalid(p)
      for(const [k,v] of Object.entries(s)){
        const q=pointer(p,k)
        let ok=true
        if(k==='type') {
          const a=list(v)
          ok=a.length>0 && a.every(n=>types.includes(n)) && new Set(a).size===a.length
        } else if(k==='properties') {
          if(!object(v)) invalid(q)
          for(const [field,sub] of Object.entries(v)) visit(sub,pointer(q,field))
        } else if(k==='items') visit(v,q)
        else if(k==='required') ok=Array.isArray(v)&&v.every(n=>typeof n==='string'&&n.length<=192)&&new Set(v).size===v.length
        else if(k==='additionalProperties') ok=typeof v==='boolean'
        else if(k==='enum') {
          if(!Array.isArray(v)||!v.length) invalid(q)
          const set=new Set(v.map(canonical))
          ok=set.size===v.length
          enums.set(s,set)
        } else if(counts.includes(k)) ok=Number.isSafeInteger(v)&&v>=0
        else if(limits.includes(k)) ok=typeof v==='number'&&Number.isFinite(v)
        else if(k==='title'||k==='description') ok=typeof v==='string'
        else if(k==='$schema' && !p) ok=v==='https://json-schema.org/draft/2020-12/schema'
        else invalid(q,true)
        if(!ok) invalid(q)
      }
    }
    visit(root,'')
    return {root,enums}
  }

  function audit(schema,replies,lang='en') {
    const t=choose(lang)
    bounds(replies,lang)
    const {root,enums}=compile(schema,lang)
    let remaining=1000, steps=250000
    function spend(n=1) {
      steps-=n
      if(steps<0 || remaining<0) throw Error(t('Too many checks or issues. Split this batch.',
        '检查项或问题过多，请分批验收。'))
    }
    function inspect(raw,index){
      const issues=[]
      let data
      function add(issue) {remaining--; spend(); issues.push(issue)}
      try {data=parse(raw,lang)}
      catch(e) {
        const {start,end,line,column}=e
        add({path:'',rule:'json',message:e.message,expected:t('Valid JSON','有效 JSON'),
          actual:t('Parse error','解析错误'),start,end,line,column})
      }
      function visit(s,v,p) {
        spend()
        const type=kind(v)
        const issue=(rule,message,expected,actual,path=p,at=p)=>{
          add({path,rule,message,expected:clip(expected),actual:clip(actual),...data.spans.get(at)})
        }
        if(s.type&&!list(s.type).some(k=>k===type||k==='integer'&&Number.isInteger(v)))
          issue('type',t('Wrong type','类型不符'),list(s.type).join(' | '),type)
        if(s.enum&&!enums.get(s).has(canonical(v)))
          issue('enum',t('Not in allowed values','不在可选值中'),preview(s.enum),preview(v))
        function range(k,actual,op,valid,label) {
          if(Object.hasOwn(s,k)&&!valid) issue(k,label,op+' '+s[k],String(actual))
        }
        if(type==='number'){
          const m=t('Out of range','超出数值范围')
          range('minimum',v,'≥',v>=s.minimum,m)
          range('maximum',v,'≤',v<=s.maximum,m)
          range('exclusiveMinimum',v,'>',v>s.exclusiveMinimum,m)
          range('exclusiveMaximum',v,'<',v<s.exclusiveMaximum,m)
        }
        if(['string','array','object'].includes(type)) {
          const [suffix,n,label]=type==='string'?['Length',[...v].length,t('String length','字符串长度')]:
            type==='array'?['Items',v.length,t('Item count','元素个数')]:
            ['Properties',Object.keys(v).length,t('Field count','字段个数')]
          range('min'+suffix,n,'≥',n>=s['min'+suffix],label)
          range('max'+suffix,n,'≤',n<=s['max'+suffix],label)
        }
        if(type==='array'&&s.items) v.forEach((x,i)=>visit(s.items,x,pointer(p,i)))
        if(type==='object'){
          for(const k of s.required||[]){
            spend()
            if(!Object.hasOwn(v,k)) issue('required',t('Missing field','缺少必填字段'),
              t('Required','必填'),t('Missing','缺失'),pointer(p,k))
          }
          for(const k of Object.keys(v)) {
            const q=pointer(p,k)
            if(s.properties && Object.hasOwn(s.properties,k)) visit(s.properties[k],v[k],q)
            else if(s.additionalProperties===false) issue('additionalProperties',
              t('Unexpected field','多余字段'),t('Not allowed','不允许'),preview(v[k]),q,q)
          }
        }
      }
      if(data) visit(root,data.value,'')
      return {index:index+1,valid:!issues.length,issues}
    }
    const results=replies.map(inspect),passed=results.filter(r=>r.valid).length
    return {total:results.length,passed,failed:results.length-passed,results}
  }
  return {audit,parse,batch,compile,pointer,bounds,object,choose}
})()
if(typeof module==='object') module.exports=Myrtle
