'use strict'
// This module is also inlined into the standalone page. Keep it free of I/O.
const BranchCorm = (() => {
  const str = maxLength => ({type:'string',maxLength})
  const list = (items,maxItems,minItems=0) => ({type:'array',items,maxItems,minItems})
  const record = (properties,required) => ({type:'object',properties,required,additionalProperties:false})
  const task = record({
    name:str(100),mode:{type:'string',enum:['new','reuse']},base:str(240),
    branch:str(240),root:str(1024),folder:str(255)
  },['name','mode','branch','root','folder'])
  const schema = record({
    branches:list(str(240),2000,1),worktrees:str(262144),
    occupied:list(str(1024),1000),tasks:list(task,100,1)
  },['branches','worktrees','tasks'])

  function valid(s,v){
    if(s.type==='object') return v!==null && typeof v==='object' && !Array.isArray(v) &&
      s.required.every(k=>Object.hasOwn(v,k)) &&
      Object.keys(v).every(k=>Object.hasOwn(s.properties,k)&&valid(s.properties[k],v[k]))
    if(s.type==='array') return Array.isArray(v)&&v.length>=s.minItems&&v.length<=s.maxItems&&v.every(x=>valid(s.items,x))
    return typeof v==='string' && (s.enum?s.enum.includes(v):v.length<=s.maxLength)
  }
  const messages = {
    shape:['Check the input fields and limits. Supply local branches and 1–100 tasks.','请核对字段和长度，提供本地分支和 1 至 100 项任务。'],
    branches:['Use unique local branch names, one per line. Check spelling, case and punctuation.','请每行输入一个不同的本地分支短名，检查大小写和标点。'],
    inventory:['Invalid worktree list. Paste complete git worktree list --porcelain output.','工作树清单无效，请完整粘贴 git worktree list --porcelain 的输出。'],
    known:['Check the absolute paths in the occupied list.','请检查已占用目录清单中的绝对路径。'],
    name:['Enter a short task name without shell syntax.','请填写不含命令语法的简短任务名。'],
    root:['Use an absolute drive path or /path without traversal or shell syntax.','请填写盘符绝对路径或 /路径，去除越界段或命令语法。'],
    folder:['Use one valid folder name, without separators or shell syntax.','请填写单层有效目录名，去除路径分隔符和命令语法。'],
    ref:['Enter a valid local branch short name.','请填写有效的本地分支短名。'],
    base:['Select an exact base from the local branch list.','请选择清单中大小写一致的基线分支。'],
    mode:['Remove the base when reusing a branch.','复用分支时请移除基线。'],
    missing:['This branch is missing. Check the case or choose New.','找不到该分支，请核对大小写或选择新建。'],
    exists:['Branch name overlaps an existing ref. Rename it or choose Reuse.','分支名与已有引用冲突，请改名或选择复用。'],
    busy:['Branch already checked out. Choose a free branch.','分支已被工作树使用，请选择空闲分支。'],
    duplicate:['Branch overlaps another task.','分支与其他任务冲突。'],
    directory:['Folder overlaps another task.','目录与其他任务重叠。'],
    worktree:['Path overlaps an existing worktree.','路径与已有工作树重叠。'],
    occupied:['Path overlaps a reserved directory.','路径与已占用目录重叠。']
  }
  const fold = s=>s.normalize('NFC').toUpperCase().toLowerCase()
  const overlaps = (a,b)=>a===b || a.startsWith(b.endsWith('/')?b:b+'/') || b.startsWith(a.endsWith('/')?a:a+'/')
  const literal = s=>s.length>0 && s===s.trim() && /^[\p{L}\p{M}\p{N} _.'+@=-]+$/u.test(s)
  const component = s=>literal(s) && !s.endsWith('.') && !/^\.git$/i.test(s) &&
    !/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(s) && new TextEncoder().encode(s).length<=255
  const ref = s=>s.length<=240 && !s.startsWith('-') && !s.includes('..') && !s.includes(' ') &&
    !/^(@|head|refs\/.*|[a-f0-9]{40}|[a-f0-9]{64})$/i.test(s) &&
    s.split('/').every(x=>component(x)&&!x.startsWith('.')&&!/\.lock$/i.test(x))
  function absolute(raw){
    if(raw.length>1024) return null
    const win=/^[A-Za-z]:[\\/]/.test(raw)
    if(!win&&!raw.startsWith('/')) return null
    const path=win?raw.replaceAll('\\','/'):raw
    const prefix=win?path.slice(0,3):'/'
    if(path===prefix) return path
    const tail=path.slice(prefix.length).replace(/\/$/,'')
    return tail.split('/').every(component)?prefix+tail:null
  }
  function parseTrees(text,fail){
    const reject=()=>fail('inventory')
    const clean=text.replaceAll('\r\n','\n').replace(/\n+$/,'')
    if(!clean||/[\r\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(clean.replaceAll('\n',''))) reject()
    const blocks=clean.split('\n\n'),seen=new Set()
    if(blocks.length>1000) reject()
    return blocks.map(block=>{
      const lines=block.split('\n')
      if(!lines[0].startsWith('worktree ')) reject()
      const path=absolute(lines[0].slice(9))
      if(!path||seen.has(fold(path))) reject()
      seen.add(fold(path))
      let branch=null, state, start
      if(lines[1]==='bare'){ state='bare'; start=2 }
      else {
        if(!/^HEAD (?:[\da-f]{40}|[\da-f]{64})$/i.test(lines[1])) reject()
        if(/^HEAD 0+$/.test(lines[1]))reject()
        state=lines[2]
        if(state?.startsWith('branch refs/heads/')){
          branch=state.slice(18)
          if(!ref(branch)) reject()
          state='branch'
        } else if(state!=='detached') reject()
        start=3
      }
      const flags=[]
      for(const line of lines.slice(start)){
        const k=line.split(' ',1)[0]
        if(!['locked','prunable'].includes(k)||flags.includes(k)) reject()
        flags.push(k)
      }
      return {path,branch,state,flags}
    })
  }
  function plan(input,lang='en'){
    const message=key=>messages[key][lang==='zh-CN'?1:0]
    function fail(key){ throw new Error(message(key)) }
    if(!valid(schema,input)) fail('shape')
    const {tasks,branches,worktrees,occupied=[]}=input
    const known=new Set(branches.map(fold))
    if(known.size!==branches.length||!branches.every(ref)) fail('branches')
    const trees=parseTrees(worktrees,fail)
    const used=trees.filter(t=>t.branch)
    const paths=trees.map(t=>fold(t.path))
    const reserved=occupied.map(p=>{const v=absolute(p);if(!v)fail('known');return fold(v)})
    const inventory=new Map(branches.map(s=>[fold(s),s]))
    const checked=new Set()
    for(const tree of used){
      const k=fold(tree.branch)
      if((inventory.has(k)&&inventory.get(k)!==tree.branch)||checked.has(k))fail('inventory')
      checked.add(k)
      known.add(k)
    }
    for(const k of known){
      for(let pos=k.indexOf('/');pos>=0;pos=k.indexOf('/',pos+1)){
        if(known.has(k.slice(0,pos)))fail('branches')
      }
    }
    const rows=tasks.map(t=>({...t,issues:[]}))
    const add=(row,code,detail='')=>row.issues.push({code,message:message(code),detail})
    const location=[],refs=[]
    rows.forEach((row,i)=>{
      const {name,root,folder,mode,base,branch}=row
      if(!literal(name))add(row,'name')
      const dir=absolute(root)
      if(!dir)add(row,'root')
      if(!component(folder))add(row,'folder')
      else if(dir){
        row.path=dir.replace(/\/$/,'')+'/'+folder
        location[i]=fold(row.path)
        const w=paths.findIndex(p=>overlaps(location[i],p))
        if(w>=0)add(row,'worktree',trees[w].path)
        const d=reserved.findIndex(p=>overlaps(location[i],p))
        if(d>=0)add(row,'occupied',occupied[d])
      }
      if(!ref(branch)) add(row,'ref')
      else {
        refs[i]=fold(branch)
        const busy=used.find(t=>fold(t.branch)===refs[i])
        if(mode==='new'){
          const match=[...known].find(k=>overlaps(refs[i],k))
          if(busy)add(row,'busy',busy.path)
          else if(match)add(row,'exists',branches.find(b=>fold(b)===match)||used.find(t=>fold(t.branch)===match).branch)
        } else if(!branches.includes(branch)) add(row,'missing')
        else if(busy)add(row,'busy',busy.path)
      }
      if(mode==='new'&&!branches.includes(base)) add(row,'base')
      if(mode==='reuse'&&base!==undefined)add(row,'mode')
      function check(values,code){
        if(!values[i])return
        for(let j=0;j<i;j++){
          if(!values[j]||!overlaps(values[i],values[j]))continue
          if(!row.issues.some(x=>x.code===code))add(row,code,'#'+(j+1))
          if(!rows[j].issues.some(x=>x.code===code))add(rows[j],code,'#'+(i+1))
        }
      }
      check(refs,'duplicate')
      check(location,'directory')
    })
    let ready=0
    for(const r of rows){
      if(r.issues.length)continue
      ready++
      const args=r.mode==='new'?['-b',r.branch,r.path,'refs/heads/'+r.base]:[r.path,r.branch]
      r.argv=['git','worktree','add',...args]
      const render=quote=>'git worktree add '+args.map(s=>"'"+s.replaceAll("'",quote)+"'").join(' ')
      r.powershell=render("''")
      r.posix=render("'\\''")
    }
    return {ok:ready===rows.length,ready,blocked:rows.length-ready,trees,rows}
  }
  return {plan,schema}
})()
if(typeof module==='object') module.exports=BranchCorm
