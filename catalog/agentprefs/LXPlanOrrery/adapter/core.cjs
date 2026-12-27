'use strict'

// Pure project-level operations. Neither client needs a filesystem or a clock.
const Orrery = (() => {
  const DEFAULT = 'PLAN-{n}-{slug}.md'
  const messages = {
    input:['Check the input fields and types.', '请检查输入字段和类型。'],
    project:['Use a project name of 1–60 characters without path symbols.', '请输入 1–60 个字符的项目名，不能含路径符号。'],
    index:['Invalid index. Open a v1 index for this project.', '索引无效，请打开本项目的 v1 索引。'],
    filename:['Use plain .md filenames up to 200 bytes. Remove paths, device names and unsafe characters.', '请使用 200 字节以内的 .md 文件名，移除路径、设备名和不安全字符。'],
    duplicate:['Remove duplicate filenames, including case variants.', '请移除重复文件名，大小写不同也算重复。'],
    template:['Use one {n} or {n:1}…{n:6} and end with .md. Use each token once. Separate numbers from other digits.', '请保留一个 {n} 或 {n:1}…{n:6}，以 .md 结尾。字段不能重复，序号需与其他数字分隔。'],
    date:['Enter a valid date in YYYY-MM-DD format.', '请输入 YYYY-MM-DD 格式的有效日期。'],
    branch:['Enter a branch up to 80 characters without traversal segments.', '请输入 80 个字符以内的分支，不能包含路径穿越。'],
    plans:['Add 1–50 plans to this batch.', '请添加 1–50 份计划。'],
    title:['Enter a title with letters or numbers, up to 120 characters. Remove paths.', '请输入含文字或数字的标题，最多 120 个字符，请移除路径。'],
    body:['Use plain text up to 65,536 characters per plan and 256 KiB per batch.', '请输入纯文本，每份最多 65,536 个字符，每批最多 256 KiB。'],
    limit:['Keep at most 2,000 filenames per project.', '每个项目最多保留 2,000 个文件名。'],
    number:['Use numbers from 1 to 999999. Check the start and remaining range.', '序号范围为 1–999999，请检查起点和剩余可用编号。'],
    undo:['There is no recent reservation to undo.', '没有可撤回的预留。']
  }
  function check(ok, code='input', at='') {
    if (!ok) throw Object.assign(new Error(messages[code][0]), {code,at})
  }
  function explain(e, lang) {
    const key=Object.hasOwn(messages,e.code) ? e.code : 'input'
    return (e.at ? '#'+ e.at +' · ' : '') + messages[key][lang==='zh-CN'?1:0]
  }
  const size=s=>new TextEncoder().encode(s).length
  const valid=(s,max)=>typeof s==='string' && s.length<=max && !/[\uD800-\uDFFF]/u.test(s)
  const unsafe=/[<>:"/\\|?*\p{Cc}\p{Cf}]|(?:^|\s)\.\.(?:$|\s)/u
  const device=/^(?:con|prn|aux|nul|clock\$|conin\$|conout\$|(?:com|lpt)[0-9¹²³]) *(?:\.|$)/iu
  const plain=s=>!unsafe.test(s) && !device.test(s) && !/^[. ]|[. ]$/.test(s) && s.trim()===s
  const fold=s=>s.normalize('NFC').toUpperCase().toLowerCase().normalize('NFC')
  const number=n=>Number.isInteger(n)&&n>0&&n<=999999
  function fields(o, allowed, code) {
    check(o && typeof o==='object' && !Array.isArray(o) &&
      Object.keys(o).every(k=>allowed.split(' ').includes(k)),code)
  }
  function filename(s,i) {
    check(valid(s,200) && size(s)<=200 && plain(s) && /^.+\.md$/i.test(s),'filename',i)
  }
  function project(s) {
    check(valid(s,60) && !!s.trim() && plain(s),'project')
  }
  const token=/\{(n(?::[1-6])?|date|slug|branch)\}/g
  function compile(template) {
    check(valid(template,100) && template.endsWith('.md') && plain(template.replace(token,'x')),'template')
    const parts=template.normalize('NFC').split(token)
    const keys=parts.filter((p,i)=>i%2).map(s=>s.split(':')[0])
    check(keys.includes('n') && new Set(keys).size===keys.length, 'template')
    let width=3
    const pattern=parts.map((s,i)=>{
      if (i%2===0) {
        check(!/[{}]/.test(s),'template')
        return s.replace(/[.*+?^$()|[\]\\]/g,'\\$&')
      }
      if(s==='date') return '\\d{4}-\\d{2}-\\d{2}'
      if(s==='branch'||s==='slug') return '.+?'
      check(!/\d$/.test(parts[i-1]) && !/^\d/.test(parts[i+1]) &&
        (i===1||parts[i-1]) && (i===parts.length-2||parts[i+1]),'template')
      width=Number(s.split(':')[1]||3)
      return '(\\d{1,6})'
    }).join('')
    const matcher=new RegExp('^'+pattern+'$','iu')
    return {width,keys,
      read:s=>Number(matcher.exec(s.normalize('NFC'))?.[1]||/^PLAN[-_](\d{1,6})(?=[-_. ])/i.exec(s)?.[1]||0),
      make:(n,values)=>template.replace(token,(_,k)=>k.startsWith('n')?
        String(n).padStart(width,'0'):values[k])}
  }
  function validateIndex(v) {
    fields(v,'version project template existing reservations last','index')
    check(v.version===1 && Array.isArray(v.existing) && Array.isArray(v.reservations)
      && Number.isInteger(v.last) && v.last>=0 && v.last<=Math.min(50,v.reservations.length),'index')
    check(v.existing.length+v.reservations.length<=2000,'limit')
    project(v.project)
    compile(v.template)
    const names=new Set(), ids=new Set()
    function add(name,i) {
      filename(name,i)
      check(!names.has(fold(name)),'duplicate',i)
      names.add(fold(name))
    }
    v.existing.forEach((s,i)=>add(s,i+1))
    for(const r of v.reservations) {
      fields(r,'name number','index')
      add(r.name)
      check(number(r.number) && !ids.has(r.number) &&
        r.name.match(/\d+/g)?.some(s=>Number(s)===r.number),'index')
      ids.add(r.number)
    }
    return {version:1,project:v.project,template:v.template,existing:[...v.existing],
      reservations:v.reservations.map(r=>({number:r.number,name:r.name})),last:v.last}
  }
  function slug(s) {
    return s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'-').replace(/^-|-$/g,'')
  }
  function run(a) {
    fields(a,'project template existing plans index start action date branch')
    const action=a.action===undefined?'preview':a.action
    check(['preview','reserve','undo'].includes(action))
    let index = a.index===undefined ?
      validateIndex({version:1,project:a.project,template:a.template===undefined?DEFAULT:a.template,
        existing:[],reservations:[],last:0}) : validateIndex(a.index)
    if (action==='undo') {
      fields(a,'action index')
      check(index.last>0,'undo')
      index.reservations.splice(-index.last)
      index.last=0
      return {action,index,files:[],skipped:[]}
    }
    check(a.project===undefined||a.project===index.project,'index')
    if (a.template!==undefined) index.template=a.template
    if (a.existing!==undefined) {
      check(Array.isArray(a.existing) && a.existing.length<=2000,'limit')
      const known=new Set([...index.existing,...index.reservations.map(r=>r.name)])
      index.existing.push(...a.existing.filter(s=>!known.has(s)))
    }
    index=validateIndex(index)
    const rule=compile(index.template)
    const {date,branch}=a
    if(date!==undefined||rule.keys.includes('date')) {
      check(valid(date,10)&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&
        Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date),'date')
    }
    if(branch!==undefined||rule.keys.includes('branch')) {
      check(valid(branch,80) && branch.split('/').every(s=>s && plain(s)) && slug(branch),'branch')
    }
    check(Array.isArray(a.plans) && a.plans.length>0 && a.plans.length<=50,'plans')
    check(index.existing.length+index.reservations.length+a.plans.length<=2000,'limit')
    const used=new Map(), byName=new Map()
    for (const name of index.existing) {
      const n=rule.read(name)
      if(n) used.set(n,name)
      byName.set(fold(name),name)
    }
    for(const r of index.reservations) {
      used.set(r.number,r.name)
      byName.set(fold(r.name),r.name)
    }
    const highest=Math.max(0,...used.keys())
    let next=a.start===undefined?highest+1:a.start
    const skipped=[], files=[]
    let bytes=0
    for(const [i,plan] of a.plans.entries()) {
      fields(plan,'title body')
      const {title,body}=plan
      check(valid(title,120)&&slug(title) && !/[/\\\p{Cc}\p{Cf}]/u.test(title),'title',i+1)
      const content=body===undefined?'# '+title+'\n':body
      check(valid(content,65536)&&!content.includes('\0')&&(bytes+=size(content))<=262144,'body',i+1)
      for(;;next++) {
        check(number(next),'number')
        const name=rule.make(next,{date,branch:branch&&slug(branch),slug:slug(title)})
        filename(name,i+1)
        const collision=used.get(next)||byName.get(fold(name))
        if(collision){skipped.push({number:next,name:collision});continue}
        files.push({number:next,name,content})
        used.set(next,name)
        byName.set(fold(name),name)
        next++
        break
      }
    }
    if(action==='reserve') {
      index.reservations.push(...files.map(({number,name})=>({number,name})))
      index.last=files.length
    }
    return {action,files,index,skipped,highest,width:rule.width}
  }
  return {run,validateIndex,explain,fold,DEFAULT,compile,slug}
})()
if(typeof module!=='undefined') module.exports=Orrery
