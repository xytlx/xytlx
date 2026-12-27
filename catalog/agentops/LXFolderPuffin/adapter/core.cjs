'use strict'
const licenseNotice="MIT License\n\nCopyright (c) 2026 xytlx\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE."
const Directory = (() => {
  const errors={
    format:['Check the JSON, CSV headers or GitHub links.','请检查 JSON、CSV 表头或 GitHub 链接。'],
    name:['Use owner/repo or a GitHub repository URL without extra paths.','请用 owner/repo 或不含额外路径的 GitHub 仓库网址。'],
    limit:['Limit: 1,000 rows, 200 folders and 100 rules. Check field lengths.','最多 1,000 行、200 个文件夹和 100 条规则。请检查字段长度。'],
    folder:['Use unique sibling names, 1–60 characters each. No slashes or cycles. Maximum depth is six.','同层名称需唯一，长度 1–60 个字符，不含斜杠。禁止循环，最多六层。'],
    rule:['Check the rule field, match text and destination.','请检查规则字段、匹配文字和目标文件夹。'],
    project:['Invalid project. Check folder references and public visibility.','项目无效，请检查文件夹引用和公开状态。'],
    title:['Use a title of 1–80 characters.','标题请使用 1–80 个字符。']
  }
  const tr=(lang,en,zh)=>lang==='zh-CN'?zh:en
  const message=(err,lang)=>(errors[err?.code]||errors.format)[lang==='zh-CN'?1:0]
  function check(ok,code='format'){if(!ok)throw Object.assign(new Error(code),{code})}
  const obj=v=>v && typeof v==='object' && !Array.isArray(v)
  const key=v=>v.normalize('NFKC').toLowerCase()
  function clean(v,n,why='limit'){
    check(typeof v==='string' && v.length<=n && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(v),why)
    return v.replace(/[\r\n\t\u2028\u2029]+/g,' ').trim()
  }
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
  const md=v=>v.replace(/(?!\.(?:\s|$))[^\p{L}\p{N} ,，。！？-]/gu,c=>'&#'+c.codePointAt(0)+';')
  function identity(s){
    const m=typeof s==='string' && /^(?:https:\/\/github\.com\/)?([a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?)\/([a-z0-9_.-]{1,100})\/?$/i.exec(s.trim())
    check(m && !m[1].includes('--') && !/^\.\.?$/.test(m[2]),'name')
    return m[1]+'/'+m[2]
  }
  function fullName(r){
    const claims=[r.full_name,r.nameWithOwner,r.html_url].filter(v=>v!=null)
    if(!claims.length && r.url)claims.push(r.url)
    if(!claims.length && r.name){
      const owner=r.owner?.login||r.owner
      check(typeof owner==='string' && typeof r.name==='string','name')
      claims.push(owner+'/'+r.name)
    }
    check(claims.length,'name')
    const first=identity(claims[0])
    check(claims.every(v=>key(identity(v))===key(first)),'name')
    return first
  }
  function declared(r){
    const flag=k=>k.toLowerCase().replaceAll('_','')
    const fields=Object.keys(r).filter(k=>['visibility','private','isprivate','public'].includes(flag(k)))
    return fields.length && fields.every(k=>{
      const value=r[k]
      if(flag(k)==='visibility')return typeof value==='string' && value.trim().toLowerCase()==='public'
      const yes=flag(k)==='public'
      return value===yes || (typeof value==='string' && value.trim().toLowerCase()===String(yes))
    })
  }
  function record(r,full_name){
    let tags=r.topics??[]
    if(typeof tags==='string')tags=tags.split(/[|,;]/).filter(Boolean)
    check(Array.isArray(tags) && tags.length<=30,'limit')
    return {full_name,visibility:'public',language:clean(r.language??r.primaryLanguage?.name??'',60),
      description:clean(r.description??'',500),topics:tags.map(t=>clean(t,60)).filter(Boolean)}
  }
  // Four states: start/normal field, quoted field, just after closing quote, end of record.
  function csv(text){
    const rows=[]
    let row=[],cell='',quoted=false,end=false
    for(let i=0;i<=text.length;i++){
      const c=i===text.length?'\n':text[i]
      if(quoted){
        if(c!=='"')cell+=c
        else if(text[i+1]==='"'){cell+='"';i++}
        else{quoted=false;end=true}
      }else if(c===','||c==='\n'||c==='\r'){
        row.push(cell.trim());cell='';end=false
        check(row.length<=100,'limit')
        if(c!==','){
          if(row.some(Boolean))rows.push(row)
          row=[]
          if(c==='\r' && text[i+1]==='\n')i++
          check(rows.length<=1001,'limit')
        }
      }else{
        check(!end)
        if(c==='"'){check(!cell);quoted=true}
        else cell+=c
      }
    }
    check(!quoted && rows.length>=2)
    const headers=rows.shift().map(h=>({isprivate:'isPrivate',namewithowner:'nameWithOwner'})[h.toLowerCase()]||h.toLowerCase())
    check(headers.every(h=>typeof h==='string' && /^[a-z_][a-z0-9_]*$/i.test(h)) && new Set(headers).size===headers.length)
    return rows.map(row=>{
      check(row.length===headers.length)
      return Object.fromEntries(headers.map((k,i)=>[k,row[i]]))
    })
  }
  function parse(inventory,confirmLinks){
    check(typeof inventory==='string' && inventory.length<=2000000,'limit')
    const s=inventory.trim()
    let list
    if(/^[\[{]/.test(s)){
      const data=JSON.parse(s)
      list=Array.isArray(data)?data:data.repositories||[data]
    }else if(s.includes(','))list=csv(s)
    else list=s.split(/\r?\n/).filter(Boolean).map(full_name=>({full_name,public:confirmLinks===true}))
    check(Array.isArray(list) && list.length)
    check(list.length<=1000,'limit')
    const rows=new Map(),denied=new Set()
    for(const r of list){
      check(obj(r))
      const name=fullName(r),id=key(name)
      if(!declared(r))denied.add(id)
      else rows.set(id,record(r,name))
    }
    for(const id of denied)rows.delete(id)
    return {rows,denied,skipped:list.length-rows.size}
  }
  const validId=id=>typeof id==='string' && /^f[1-9][0-9]{0,5}$/.test(id)
  function validateRule(r){
    check(obj(r) && ['name','language','topic'].includes(r.field) && typeof r.folder==='string','rule')
    const value=clean(r.value,100,'rule')
    check(value,'rule')
    return {field:r.field,value,folder:r.folder}
  }
  function restore(p){
    check(obj(p) && p.version===1 && [p.repos,p.folders,p.rules].every(Array.isArray),'project')
    check(p.repos.length<=1000 && p.folders.length<=200 && p.rules.length<=100,'limit')
    const title=clean(p.title,80,'title')
    check(title,'title')
    const map=new Map(),siblings=new Set(),seen=new Set()
    const folders=p.folders.map(f=>{
      check(obj(f) && validId(f.id) && !map.has(f.id) && (f.parent===''||validId(f.parent)),'folder')
      const name=clean(f.name,60,'folder'), tag=f.parent+'/'+key(name)
      check(name && !/[/\\]/.test(key(name)) && !siblings.has(tag),'folder')
      map.set(f.id,f.parent);siblings.add(tag)
      return {id:f.id,parent:f.parent,name}
    })
    for(let id of map.keys()){
      let d=0
      while(id){check(map.has(id) && ++d<=6,'folder');id=map.get(id)}
    }
    const rules=p.rules.map(r=>{
      const rule=validateRule(r)
      check(map.has(rule.folder),'rule')
      return rule
    })
    const repos=p.repos.map(r=>{
      check(obj(r) && declared(r),'project')
      const item=record(r,fullName(r)),id=key(item.full_name)
      check(!seen.has(id),'project');seen.add(id)
      if(Object.hasOwn(r,'manual')){
        check(r.manual==='' || map.has(r.manual),'project')
        item.manual=r.manual
      }
      return item
    })
    const project={version:1,title,folders,rules,repos}
    if(p.defaultTitle===true)project.defaultTitle=true
    if(p.sample===true)project.sample=true
    check(JSON.stringify(project).length<=1900000,'limit')
    return project
  }
  function blank(title='Repositories'){return {version:1,title,folders:[],rules:[],repos:[]}}
  function merge(p,inventory,confirmLinks=false){
    const {rows,denied,skipped}=parse(inventory,confirmLinks)
    const repos=[]
    for(const r of p.repos){
      const id=key(r.full_name)
      if(denied.has(id))continue
      repos.push({...r,...rows.get(id)})
      rows.delete(id)
    }
    return {project:restore({...p,repos:repos.concat([...rows.values()])}),skipped}
  }
  function nextId(p){
    let i=1
    while(p.folders.some(f=>f.id==='f'+i))i++
    return 'f'+i
  }
  function create(options){
    check(obj(options) && Object.keys(options).every(k=>['inventory','rules','title','confirmLinks'].includes(k)))
    const {inventory,title,rules=[],confirmLinks=false}=options
    check(Array.isArray(rules) && rules.length<=100 && typeof confirmLinks==='boolean','rule')
    const p=blank(title)
    for(const item of rules){
      const rule=validateRule(item)
      check(rule.folder.length<=365 && Object.keys(item).every(k=>['field','folder','value'].includes(k)),'rule')
      let parent=''
      for(const part of rule.folder.split('/')){
        const name=part.trim()
        let f=p.folders.find(v=>v.parent===parent && key(v.name)===key(name))
        if(!f){
          check(p.folders.length<200,'limit')
          f={id:nextId(p),name,parent}
          p.folders.push(f)
        }
        parent=f.id
      }
      p.rules.push({...rule,folder:parent})
    }
    return merge(p,inventory,confirmLinks)
  }
  function location(p,r){
    if('manual' in r)return r.manual
    const found=p.rules.find(rule=>{
      const v=key(rule.value)
      if(rule.field==='topic')return r.topics.some(t=>key(t)===v)
      if(rule.field==='language')return key(r.language)===v
      return key(r.full_name.split('/')[1]).includes(v)
    })
    return found?.folder||''
  }
  function shift(list,item,offset,filter=()=>true){
    const peers=list.filter(filter),other=peers[peers.indexOf(item)+offset]
    if(!other)return false
    const i=list.indexOf(item),j=list.indexOf(other)
    ;[list[i],list[j]]=[list[j],list[i]]
    return true
  }
  function groups(p){
    const g=new Map([['',[]],...p.folders.map(f=>[f.id,[]])])
    for(const r of p.repos)g.get(location(p,r)).push(r)
    return g
  }
  function output(p,lang){
    const g=groups(p),lines=['# '+md(p.title),'']
    function section(label,rows,depth){
      lines.push('#'.repeat(Math.min(depth+1,6))+' '+md(label),'')
      for(const r of rows){
        lines.push('- ['+r.full_name+'](https://github.com/'+r.full_name+')'+(r.description?' — '+md(r.description):''))
      }
      if(rows.length)lines.push('')
    }
    const names=rows=>rows.map(r=>r.full_name)
    function walk(parent,depth,parentLabel=''){
      const result=[]
      for(const f of p.folders.filter(f=>f.parent===parent)){
        const start=lines.length,rows=g.get(f.id)
        section(depth===6?parentLabel+' / '+f.name:f.name,rows,depth)
        const children=walk(f.id,depth+1,f.name)
        if(rows.length||children.length)result.push({name:f.name,repos:names(rows),children})
        else lines.length=start
      }
      return result
    }
    const tree=walk('',1),left=g.get('')
    if(left.length)section(tr(lang,'Unclassified','未归类'),left,1)
    return {tree,unclassified:names(left),markdown:lines.join('\n')}
  }
  function build(options,lang){
    const {project,skipped}=create(options)
    return {...output(project,lang),skipped}
  }
  const bookCSS=
    '.book{color:#173e35;background:#fffef9;overflow-wrap:anywhere;line-height:1.5;font:15px/1.5 "Segoe UI","Microsoft YaHei",sans-serif}'+
    '.cover{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #235144;gap:10px;min-height:132px;padding-top:8px;background:#f8f6ec}'+
    '.cover>div{padding:18px 0 18px 5%;min-width:0}.cover svg{width:40%;align-self:flex-end;flex:none}.cover h1,.cover h2{font:normal 38px/1.1 Georgia,"Songti SC",SimSun,serif;letter-spacing:-.025em;margin:0 0 11px}'+
    '.cover p{font-size:13px;margin:0;color:#425f54}.chapters{padding:0 5% 28px}.chapter{margin:24px 0 12px}.chapter .chapter{margin:17px 0 10px 2%;border-left:1px solid #bccbc0;padding-left:3%}'+
    '.chapter h2,.chapter h3,.chapter h4,.chapter h5,.chapter h6{font:normal 25px/1.25 Georgia,"Songti SC",SimSun,serif;margin:0 0 5px;padding-bottom:9px;border-bottom:1px solid #b5c6b9;display:flex;align-items:center;gap:12px}'+
    '.chapter .chapter :is(h3,h4,h5,h6){font:600 16px/1.3 "Segoe UI","Microsoft YaHei",sans-serif;color:#2e584b}.chapter small{margin-left:auto;font:14px Georgia,serif;color:#52675e}'+
    '.entry{padding:12px 0;border-bottom:1px solid #e4e6dc}.entry p{margin:3px 0 0;color:#4b6159;font-size:14px}.entry a{font-weight:600;color:#125845;text-underline-offset:4px;text-decoration:none}.entry a:hover,.entry a:focus{text-decoration:underline}.entry a span{color:#577063;font-weight:400}.entry a b{font-size:16px}.entry a i{font-style:normal;margin-left:7px}.entry em{float:right;font-size:12px;color:#435d53;font-style:normal;margin:4px 0 5px 9px}.entry em:before{display:inline-block;width:8px;height:8px;content:"";border-radius:50%;background:var(--dot);margin-right:6px}'
  function coast(){
    // A two-ink coastal woodcut. Strata and water lines stay sharp at any zoom.
    let lines=''
    for(let i=0;i<16;i++){
      const x=6+((i*41)%80),y=109+i*2.8
      lines+='<path d="M'+x+' '+y+'h'+(13+(i*23%44))+'m7 0h'+(18+i%6*7)+'m9 0h30"/>'
    }
    for(let i=0;i<10;i++)lines+='<path stroke="#8ea89a" d="M'+(113+i*6)+' '+(151-i*3)+'l43 -22 28 -3 60 -14 43 6"/>'
    return '<svg viewBox="0 0 300 150" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'+
      '<circle cx="146" cy="57" r="35" fill="#ecb66e"/><path fill="#cad8c8" d="M4 102l42-15 14 1 28-13 20-2 19-11 22 8 24 2 40 25L300 60v46H4Z"/>'+
      '<path fill="#87a496" d="M29 106l40-7 38-16 25 1 41-16 17 4 46-12 42 19 22-3v31Z"/>'+
      '<path fill="#426c5b" d="M96 106l30-10 30-1 43-19 30-1 39-15 32-6v52Z"/>'+
      '<g stroke="#1b4a40" stroke-width="2" fill="#fffbed"><path d="M177 92l7-46h12l6 44z"/><path fill="#1b4a40" d="M180 36l10-8 10 8zm-1 9h22v3h-22zM190 28v-6"/><path d="M184 36v9h12v-9zm6 0v9m1 12v6m1 7v5"/></g>'+
      '<path fill="#163f35" d="M78 150l38-14 18-14 25-5 9-21 15-10 35-4 24-8 16-18 42-19v113Z"/>'+
      '<g fill="none" stroke="#668e80" stroke-width="1.2">'+lines+
      '<path stroke="#184437" stroke-width="2.4" d="M49 53q7-1 12 4 3-7 12-8m-1-13q6-1 10 3 4-6 11-6M25 70q5-1 9 3 4-6 9-6"/></g>'+
      '<path fill="#143e33" d="M241 81l10-28 9 21zm16-13 11-43 10 35zm15-9 8-30 10 25zm10-6 14-48 8 37zm-55 28 7-19 7 18z"/></svg>'
  }
  function color(lang){
    const palette={JavaScript:'#c99825',Python:'#4079ad',TypeScript:'#327e9e',Rust:'#ac5941',Go:'#359693',Swift:'#c65737',HTML:'#cc7144',CSS:'#80669d'}
    return Object.hasOwn(palette,lang)?palette[lang]:'#727b74'
  }
  function book(p,lang,preview=false){
    const g=groups(p)
    function entry(r){
      const [owner,name]=r.full_name.split('/')
      return '<div class="entry">'+(r.language?'<em style="--dot:'+color(r.language)+'">'+esc(r.language)+'</em>':'')+
        '<a target="_blank" rel="noopener noreferrer" href="https://github.com/'+r.full_name+'"><span>'+owner+'/</span><b>'+name+'</b><i aria-hidden="true">↗</i></a>'+
        (r.description?'<p>'+esc(r.description)+'</p>':'')+'</div>'
    }
    function chapter(f,level){
      const rows=g.get(f.id),subs=f.id?p.folders.filter(v=>v.parent===f.id).map(v=>chapter(v,level+1)):[]
      const count=rows.length+subs.reduce((n,v)=>n+v.count,0)
      const h='h'+Math.min(6,level)
      const html=count?'<section class="chapter"><'+h+'>'+esc(f.name)+'<small>'+count+'</small></'+h+'>'+rows.map(entry).join('')+subs.map(s=>s.html).join('')+'</section>':''
      return {html,count}
    }
    const heading=preview?'h2':'h1'
    const roots=p.folders.filter(f=>!f.parent).concat({id:'',name:tr(lang,'Unclassified','未归类')})
    return '<div class="cover"><div><'+heading+'>'+esc(p.title)+'</'+heading+'><p><span id="total">'+p.repos.length+'</span>'+tr(lang,' public repositories',' 个公开仓库')+'</p></div>'+coast()+'</div>'+
      '<div class="chapters">'+roots.map(f=>chapter(f,preview?3:2).html).join('')+'</div>'
  }
  function page(p,lang='en'){
    lang=lang==='zh-CN'?lang:'en'
    const search=tr(lang,'Search repositories and folders','搜索仓库和文件夹')
    return '<!doctype html><!-- '+licenseNotice+' --><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(p.title)+'</title><style>'+
      bookCSS+'body{margin:0;background:#edeee6}main{max-width:880px;margin:auto;min-height:100vh}label{display:block;padding:24px 5% 0}input{font:inherit;padding:10px 14px;width:100%;box-sizing:border-box;border:1px solid #788e83;border-radius:5px;margin-top:6px}#none{padding:0 5%}</style></head><body><main class="book">'+
      book(p,lang).replace('<div class="chapters">','<label>'+search+'<input type="search" id="query"></label><p id="none" role="status" hidden>'+tr(lang,'No matches','没有匹配结果')+'</p><div class="chapters">')+
      '</main><script>document.getElementById("query").oninput=function(){const q=this.value.trim().toLowerCase();let n=0;for(const el of document.querySelectorAll(".entry")){let s=el.textContent;for(let c=el.parentElement;c.classList.contains("chapter");c=c.parentElement)s+=" "+c.firstElementChild.firstChild.textContent;el.hidden=!s.toLowerCase().includes(q);if(!el.hidden)n++}for(const c of document.querySelectorAll(".chapter")){const count=c.querySelectorAll(".entry:not([hidden])").length;c.hidden=!count;c.firstElementChild.querySelector("small").textContent=count}document.getElementById("none").hidden=n>0;document.getElementById("total").textContent=n}<\/script></body></html>'
  }
  return {create,merge,restore,blank,build,shift,output,page,book,bookCSS,esc,color,groups,location,nextId,message}
})()
if(typeof module!=='undefined')module.exports=Directory
