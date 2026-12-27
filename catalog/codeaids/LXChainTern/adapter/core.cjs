'use strict'

// Shared by the offline page and the adapter. All state belongs to one call.
const Stack = (() => {
  const MAX = 1048576
  const rootsDefault = ['main','master','develop','trunk']
  const labels = {
    ready:['Ready','可合并'], waiting:['Waiting','等待前置'], draft:['Draft','草稿'],
    review:['Review','待审查'], changes:['Changes requested','需修改'],
    merged:['Merged','已合并'], closed:['Closed','已关闭'], stopped:['Parent closed','前置已关闭'],
    cross:['Check repository','核对仓库'], missing:['Missing link','缺少依赖'],
    ambiguous:['Multiple matches','多个匹配'], cycle:['Cycle','循环依赖']
  }
  const tips = {
    ready:['Approved with no unmet prerequisites. Verify checks and the target branch before merging.','已通过审查，前置条件均满足。实际合并前请核实检查结果和目标分支。'],
    waiting:['Wait for the listed prerequisites to merge.','请等待列出的前置项合并。'],
    draft:['Finish the draft and request review.','完成草稿后再请求审查。'],
    review:['Request or confirm approval. Missing reviews are treated as pending.','请请求或核实审查。未提供审查结论时视为待审。'],
    changes:['Resolve the requested changes and seek approval.','请按审查意见修改后重新送审。'],
    merged:['Check each dependent branch against the proposed target.','请逐项核对下游分支的新目标。'],
    closed:['Closing leaves dependent work blocked. Recheck the dependency.','关闭不会满足依赖，请重新核对下游工作。'],
    stopped:['A prerequisite was closed without merging. Check its changes before editing the stack.','前置项未经合并就已关闭。请核实其更改再编辑堆栈。'],
    cross:['A branch matches only outside this repository. Verify its owner and target.','只有其他仓库的分支同名，请核实来源仓库和目标。'],
    missing:['Add the missing PR or declare a trusted base in roots.','请补齐缺少的 PR 或在 roots 中声明可信根分支。'],
    ambiguous:['Several heads match this base. Resolve the duplicate branches in the input.','多个来源分支与此目标匹配，请核实输入中的重名分支。'],
    cycle:['A dependency leads back to this PR. Fix the branches or explicit links.','依赖链回到了本项，请检查分支或显式依赖。']
  }
  const errors = {
    size:['Use up to 1 MiB of UTF-8 input.','请使用不超过 1 MiB 的 UTF-8 输入。'],
    json:['Invalid JSON. Check quotes, brackets and commas.','JSON 格式无效，请检查引号、括号和逗号。'],
    format:['Use a PR array or an object with prs, optional roots and steps.','请输入 PR 数组，或带 prs 和可选 roots、steps 的对象。'],
    prs:['Provide 1 to 100 pull requests.','请输入 1 至 100 个拉取请求。'],
    repo:['Use owner/repository for each repository.','仓库请使用 owner/repository 格式。'],
    ref:['Check head, base and roots. Use valid branch names up to 128 characters.','请检查来源、目标和根分支。分支名须有效且不超过 128 个字符。'],
    number:['Use a positive integer PR number.','PR 编号须为正整数。'],
    duplicate:['Duplicate repository and PR number.','仓库与 PR 编号重复。'],
    data:['Check title, state, draft and review types or values.','请检查标题、状态、草稿及审查字段的类型和值。'],
    deps:['Use up to 16 dependencies per PR, as numbers or owner/repo#number.','每项最多 16 个依赖，填写编号或 owner/repo#编号。'],
    steps:['Use one merge or close per open PR. Only ready items can merge.','每个开放项只能合并或关闭一次。仅可合并就绪项。']
  }
  const pick = (pair,lang)=>pair[lang==='zh-CN'?1:0]
  const explain = (key,lang)=>pick(tips[key],lang)
  const label = (key,lang)=>pick(labels[key],lang)
  const message = (err,lang)=>(err.at ? '#'+err.at+' · ' : '')+pick(errors[err.code] || errors.format,lang)
  function check(ok,code,at) {
    if (!ok) throw Object.assign(new Error(code),{code,at})
  }
  const record = x=>x!==null && typeof x==='object' && !Array.isArray(x)
  const exact = (x,keys)=>record(x) && Object.keys(x).every(k=>keys.includes(k))
  const clean = x=>typeof x==='string' && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(x)
  function ref(x,at) {
    check(clean(x) && x.length && x.length<=128 && !/[\s~^:?*\[\\]|\.{2}|@\{|\/\/|(^|\/)\.|\.lock(\/|$)|[./]$|^-|^@$/.test(x),'ref',at)
    return x
  }
  function repoName(x,at) {
    check(typeof x==='string' && /^[a-z0-9][a-z0-9-]{0,38}\/[\w.-]{1,100}$/i.test(x) && !/\/\.{1,2}$/.test(x),'repo',at)
    return x
  }
  const positive = n=>Number.isSafeInteger(n) && n>0 && n<=2147483647
  const idOf = (repo,n)=>repo.toLowerCase()+'#'+n
  function identifier(x,repo,at) {
    if (repo && positive(x)) return idOf(repo,x)
    const parts=typeof x==='string' && /^([^#]+)#([1-9]\d*)$/.exec(x)
    check(parts && positive(Number(parts[2])),repo?'deps':'steps',at)
    return idOf(repoName(parts[1],at),parts[2])
  }
  function normalize(x,i) {
    const at=i+1
    check(record(x),'format',at)
    const repo=repoName(x.repo ?? x.base?.repo?.full_name ?? x.repository?.nameWithOwner,at)
    const headRepo=repoName(x.headRepo ?? x.head?.repo?.full_name ?? x.headRepository?.nameWithOwner ?? repo,at)
    check([x.repo,x.base?.repo?.full_name,x.repository?.nameWithOwner].every(value=>value===undefined || repoName(value,at).toLowerCase()===repo.toLowerCase()),'repo',at)
    check([x.headRepo,x.head?.repo?.full_name,x.headRepository?.nameWithOwner].every(value=>value===undefined || repoName(value,at).toLowerCase()===headRepo.toLowerCase()),'repo',at)
    check(x.head?.repo!==null || x.headRepo!==undefined,'repo',at)
    const number=x.number
    check(positive(number),'number',at)
    const head=ref(x.head?.ref ?? x.head ?? x.headRefName,at)
    const base=ref(x.base?.ref ?? x.base ?? x.baseRefName,at)
    const draft=x.draft ?? x.isDraft ?? false
    check([x.draft,x.isDraft].every(v=>v===undefined || v===draft),'data',at)
    check(x.review==null || x.reviewDecision==null || (clean(x.review) && clean(x.reviewDecision) && x.review.toLowerCase()===x.reviewDecision.toLowerCase()),'data',at)
    const title=x.title ?? ''
    const stateRaw=x.state===undefined?'open':x.state
    const reviewRaw=x.review ?? x.reviewDecision ?? 'pending'
    check(clean(title) && title.length<=240 && typeof draft==='boolean' && clean(stateRaw) && clean(reviewRaw),'data',at)
    check((x.merged===undefined || typeof x.merged==='boolean') &&
      (x.merged_at==null || (clean(x.merged_at) && /^\d{4}-\d{2}-\d{2}T/.test(x.merged_at) && Number.isFinite(Date.parse(x.merged_at)))),'data',at)
    const state=x.merged || x.merged_at ? 'merged' : stateRaw.toLowerCase()
    let review=reviewRaw.toLowerCase()
    if (['','review_required','none','commented'].includes(review)) review='pending'
    check(['open','merged','closed'].includes(state) && ['approved','pending','changes_requested'].includes(review),'data',at)
    const deps=x.dependsOn===undefined?[]:x.dependsOn
    check(Array.isArray(deps) && deps.length<=16,'deps',at)
    const dependsOn=[...new Set(deps.map(d=>identifier(d,repo,at)))]
    return {repo,number,head,base,headRepo,title,state,draft,review,dependsOn}
  }
  function parse(text) {
    check(typeof text==='string' && new TextEncoder().encode(text).length<=MAX,'size')
    let x
    try { x=JSON.parse(text.replace(/^\uFEFF/,'')) } catch { check(false,'json') }
    if (Array.isArray(x)) return {prs:x}
    if (record(x) && x.format==='LXChainTern/1') return {prs:x.prs,roots:x.roots,steps:x.steps}
    check(record(x),'format')
    return x
  }
  function plan(input) {
    check(exact(input,['prs','roots','steps']),'format')
    const {prs:rows,roots=rootsDefault,steps=[]}=input
    check(Array.isArray(rows) && rows.length>0 && rows.length<=100,'prs')
    check(Array.isArray(roots) && roots.length>0 && roots.length<=24,'ref')
    roots.forEach(r=>ref(r))
    check(Array.isArray(steps) && steps.length<=rows.length,'steps')
    const prs=rows.map(normalize)
    const nodes=prs.map(r=>({...r,id:idOf(r.repo,r.number),parents:[],children:[],missing:[],matches:[],issues:[],branch:null}))
    const map=new Map(nodes.map(n=>[n.id,n]))
    check(map.size===nodes.length,'duplicate')
    for (const n of nodes) {
      const local=n.repo.toLowerCase()
      const sameHead=nodes.filter(m=>m.head===n.base)
      const localHeads=sameHead.filter(m=>m.repo.toLowerCase()===local && m.headRepo.toLowerCase()===local)
      if (!roots.includes(n.base)) {
        if (localHeads.length===1) n.branch=localHeads[0].id
        else {
          n.matches=(localHeads.length?localHeads:sameHead).map(m=>m.id)
          n.issues.push(localHeads.length?'ambiguous':sameHead.length?'cross':'missing')
        }
      }
      n.parents=[...new Set([...(n.branch?[n.branch]:[]),...n.dependsOn])]
      for (const id of n.parents) {
        if (map.has(id)) map.get(id).children.push(n.id)
        else n.missing.push(id)
      }
      if (n.missing.length && !n.issues.includes('missing')) n.issues.push('missing')
    }
    // Keep the original graph visible, even as simulation changes its effective targets.
    for (const n of nodes) {
      n.fork=n.children.filter(id=>map.get(id).branch===n.id).length>1
      const ancestors=new Set()
      function visit(id) {
        if (ancestors.has(id) || !map.has(id)) return
        ancestors.add(id)
        map.get(id).parents.forEach(visit)
      }
      n.parents.forEach(visit)
      if (ancestors.has(n.id)) n.issues.unshift('cycle')
    }
    const order=[],seen=new Set()
    while (seen.size<nodes.length) {
      const layer=nodes.filter(n=>!seen.has(n.id) && n.parents.every(id=>!map.has(id)||seen.has(id)))
      if (!layer.length) break
      layer.sort((a,b)=>a.repo.toLowerCase().localeCompare(b.repo.toLowerCase(),'en') || a.number-b.number)
      for (const n of layer) { order.push(n.id); seen.add(n.id) }
    }
    nodes.sort((a,b)=>(seen.has(a.id)?order.indexOf(a.id):Infinity)-(seen.has(b.id)?order.indexOf(b.id):Infinity))
    const history=[]
    function refresh() {
      for (const n of nodes) {
        let target=n.base,via=n.branch
        const visited=new Set()
        while (via && !visited.has(via) && map.get(via).state==='merged') {
          visited.add(via)
          const parent=map.get(via)
          if (parent.issues.length) break
          target=parent.base
          via=parent.branch
        }
        n.target=target
        // An already merged middle layer can lead back to a still-open base.
        n.effectiveBranch=via
        n.prerequisites=[...new Set([...n.parents,...(via?[via]:[])])]
        n.unmet=n.prerequisites.filter(id=>map.get(id)?.state!=='merged')
        const closed=n.unmet.some(id=>map.get(id)?.state==='closed')
        const unknown=via && map.get(via).state==='merged'
        n.status=n.state!=='open'?n.state:n.issues[0] || (unknown?'missing':closed?'stopped':n.draft?'draft':
          n.review==='changes_requested'?'changes':n.unmet.length?'waiting':n.review==='approved'?'ready':'review')
      }
    }
    refresh()
    for (const event of steps) {
      check(exact(event,['id','action']) && ['merge','close'].includes(event.action),'steps')
      const n=map.get(identifier(event.id))
      check(n && n.state==='open' && (event.action==='close' || n.status==='ready'),'steps')
      const targets=nodes.map(m=>m.target)
      const affected=nodes.filter(m=>m.state==='open' && m.unmet.includes(n.id)).map(m=>m.id)
      n.state=event.action==='merge'?'merged':'closed'
      refresh()
      const changes=nodes.flatMap((m,i)=>m.state==='open' && targets[i]!==m.target?[{id:m.id,from:targets[i],to:m.target}]:[])
      history.push({id:n.id,action:event.action,changes,affected})
    }
    const retargets=nodes.filter(n=>n.state==='open' && n.target!==n.base).map(n=>({id:n.id,from:n.base,to:n.target,via:n.branch}))
    const batch=status=>nodes.filter(n=>n.status===status).map(n=>n.id)
    return {format:'LXChainTern/1',prs,roots:[...roots],steps:history.map(({id,action})=>({id,action})),nodes,order,
      next:batch('ready'),review:batch('review'),retargets,history}
  }
  function markdown(p,lang='en') {
    const t=(en,zh)=>lang==='zh-CN'?zh:en
    const safe=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/([\\`*_[\]()|~])/g,'\\$1')
    const list=xs=>xs.map(safe).join(', ') || '—'
    const lines=['# LXChainTern · '+t('Stack plan','堆栈计划'),'',
      t('Simulation only. Confirm targets, approvals and checks before merging.','仅供推演。合并前请确认目标分支、审批和检查结果。'),'',
      '- '+t('Merge candidates','可合并')+' · '+list(p.next),
      '- '+t('Review next','下一批审查')+' · '+list(p.review),
      '- '+t('Dependency order (excludes cycles and their descendants)','依赖顺序（排除环和环的下游）')+' · '+list(p.order),
      '','## '+t('Retarget after parent merges','前置合并后的改向'),'']
    const change=c=>safe(c.id)+' · '+safe(c.from)+' → '+safe(c.to)
    for(const c of p.retargets) lines.push('- '+change(c)+' ('+safe(c.via)+')')
    if(!p.retargets.length) lines.push('—')
    lines.push('','## '+t('Pull requests','拉取请求'),'')
    for(const n of p.nodes) {
      lines.push('### '+safe(n.id)+' '+safe(n.title),'',
        '- '+safe(n.head)+' → '+safe(n.target)+' · '+label(n.status,lang),
        '- '+t('Prerequisites','前置项')+' · '+list(n.prerequisites),
        '- '+t('Dependents','下游项')+' · '+list(n.children),
        '- '+explain(n.status,lang)+(n.matches.length?' '+list(n.matches):''),'')
    }
    lines.push('## '+t('Simulation','模拟记录'),'')
    for(const e of p.history) lines.push('- '+(e.action==='merge'?t('Merge','合并'):t('Close','关闭'))+' '+safe(e.id)+' · '+
      t('Affected','影响')+' '+list(e.affected),...e.changes.map(c=>'  - '+change(c)))
    if (!p.history.length) lines.push('—')
    return lines.join('\n')+'\n'
  }
  return {plan,parse,markdown,message,label,explain,MAX,rootsDefault}
})()
if(typeof module!=='undefined') module.exports=Stack
