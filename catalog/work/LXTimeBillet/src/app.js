;(async () => {
  const C=Ledger, $=id=>document.getElementById(id)
  const now=()=>Math.floor(Date.now()/1000)
  const key='LXTimeBillet.v1', pref='LXTimeBillet.lang'
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const uid=()=>crypto.randomUUID()
  const text=k=>messages[lang][k]
  const label=o=> /^guide[0-4]?$/.test(o.id) && o.name===messages.en[o.id] ? text(o.id) : o.name
  const paths={
    folder:'M3 6q0-1 1-1h6l2 2h8q1 0 1 1v10q0 1-1 1H4q-1 0-1-1Z M4 10h16',
    play:'M7 4.7q0-1 1-.4L19 11.5q.8.5 0 1L8 19.7q-1 .6-1-.4Z',
    pause:'M6 5h4v14H6zM14 5h4v14h-4z',
    plus:'M12 5v14M5 12h14', down:'m6 9 6 6 6-6',
    pencil:'m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1ZM14 6l4 4',
    export:'M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5',
    save:'M5 4h12l3 3v13H4V4zM8 4v6h8V4M8 20v-6h8v6',
    database:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
    check:'M21 12a9 9 0 1 1-9-9q2 0 3 .5M8 11l4 4 9-10',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9.4 9a2.7 2.7 0 1 1 4.4 2q-1.8 1-1.8 2.5M12 17h.01',
    list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
    time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
    back:'M20 12H4m7-7-7 7 7 7', close:'m6 6 12 12M6 18 18 6',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5M12 7h.01',
    upload:'M12 3v12M7 8l5-5 5 5M4 15v5h16v-5'
  }
  function icon(name) {
    return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`
  }
  function btn(action,k,ic='',cls='',value='',extra='',only=false) {
    const name=esc(text(k)+(extra?' · '+extra:''))
    return `<button type="button" class="${cls}${only?' square':''}" data-act="${action}" data-value="${value}" aria-label="${name}" title="${name}">${ic?icon(ic):''}${only?'':text(k)}</button>`
  }
  const solo=(a,k,ic,v='',extra='')=>btn(a,k,ic,'flat',v,extra,true)
  const hint=(k,ic='info')=>`<p class="hint">${icon(ic)}<span>${text(k)}</span></p>`
  const opt=(v,l,selected)=>`<option value="${v}"${v===selected?' selected':''}>${esc(l)}</option>`
  const when=n=>new Date(n*1000).toLocaleString(lang,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
  const inputTime=n=>{
    const d=new Date(n*1000)
    return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,19)
  }
  let lang='en', temporary=false, original=null, s=C.sample(now()), error='', notice=''
  try { if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN' } catch { temporary=true }
  let db,raw=null,channel
  // IndexedDB serializes a revision check and its replacement across renderers.
  // Broadcasts are refresh hints only. They never carry task names or times.
  function transact(edit) {
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('books',edit?'readwrite':'readonly')
      const books=tx.objectStore('books')
      const read=books.get(location.pathname)
      let result,problem
      tx.oncomplete=()=>resolve(result)
      tx.onabort=()=>reject(problem || Error('writeError'))
      read.onsuccess=()=>{
        try {
          result=read.result
          if(edit) {
            const next=edit(result)
            if(next!==result) books.put(next,location.pathname)
            result=next
          }
        } catch(e) {
          problem=e
          tx.abort()
        }
      }
    })
  }
  try {
    if(temporary || !navigator.locks) throw Error('noStore')
    localStorage.setItem(key+'.available','1')
    db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open(key,1)
      req.onupgradeneeded=()=>req.result.createObjectStore('books')
      req.onsuccess=()=>resolve(req.result)
      req.onerror=req.onblocked=()=>reject(Error('noStore'))
    })
    db.onversionchange=()=>db.close()
    channel=new BroadcastChannel(key)
    raw=await transact(value=>value===undefined?JSON.stringify(s):value)
    s=C.check(JSON.parse(raw),now())
  } catch {
    temporary=true
    original=raw
  }
  let screen='main', tab='tasks', filter='', pid='', tid='', editId='', index=-1, expected=s.rev
  let pending=null, busy=false, flash, ticket=0
  const project=()=>s.projects.find(p=>p.id===pid)
  const selected=()=>project()?.tasks.find(t=>t.id===tid)
  function choose(id) {
    pid=s.projects.find(p=>p.tasks.some(t=>t.id===id))?.id || s.projects[0]?.id || ''
    tid=id || project()?.tasks[0]?.id || ''
  }
  let last={}
  try {last=JSON.parse(localStorage.getItem(key+'.selection')) || {}} catch {}
  if(!C.running(s) && s.projects.some(p=>p.id===last.pid)) {
    pid=last.pid
    tid=last.tid
    reconcile()
  } else choose(C.running(s)?.id || (s.projects[0]?.id==='guide'?'guide1':undefined))
  reconcile()
  function remember() {
    if(temporary) return
    try {localStorage.setItem(key+'.selection',JSON.stringify({pid,tid}))} catch {}
  }
  function reconcile() {
    if(!project()) choose(C.running(s)?.id)
    if(!selected()) tid=project()?.tasks[0]?.id || ''
    if(!project()?.tasks.some(t=>t.id===filter)) filter=''
  }
  function fail(code) {
    error=Object.hasOwn(messages.en,code)?code:'invalid'
    notice=''
    alerts()
    $('message').scrollIntoView({block:'nearest'})
  }
  function alerts() {
    $('warning').innerHTML=temporary?hint(original!==null?'damaged':'noStore')+(original!==null?btn('raw','raw','export'):''):''
    $('message').className=error?'error':''
    $('message').textContent=error?text(error):notice?text(notice):''
  }
  function notify(k) {
    error=''
    notice=k
    alerts()
    clearTimeout(flash)
    flash=setTimeout(()=>{notice='';alerts()},3200)
  }
  async function refresh() {
    if(temporary || busy) return
    try {
      const before=raw
      const disk=await transact()
      if(busy || raw!==before || raw===disk) return
      if(disk===undefined) throw Error('stale')
      if(screen!=='main') return fail('stale')
      s=C.check(JSON.parse(disk),now())
      raw=disk
      reconcile()
      render()
    } catch(e) { fail(e.message==='clock'?'clock':'stale') }
  }
  // Serialize the read/check/write cycle. Never turn a stale start click into a pause.
  async function commit(edit,after,success='changed') {
    if(busy) return
    busy=true
    const revision=screen==='main'?s.rev:expected
    let next
    const write=previous=>{
      if(!temporary && previous!==raw) throw Error('stale')
      const at=now()
      next=C.update(s,revision,at,d=>edit(d,at))
      const data=JSON.stringify(next)
      if(new Blob([data]).size>8000000) throw Error('tooLarge')
      return data
    }
    try {
      if(temporary) write()
      else {
        raw=await navigator.locks.request(key,()=>transact(write))
        channel.postMessage('saved')
      }
      s=next
      after?.()
      reconcile()
      remember()
      go('main')
      notify(temporary && success==='changed'?'applied':success)
    } catch(e) {
      busy=false
      if(e.message==='stale') await refresh()
      if(e.message==='stale' && screen==='main') notify('synced')
      else fail(e.name==='Error'?e.message:'writeError')
    } finally {busy=false}
  }
  function go(next,id='',idx=-1) {
    screen=next
    expected=s.rev
    editId=id
    index=idx
    pending=null
    error=notice=''
    ticket++
    if(screen==='main') reconcile()
    render()
    window.scrollTo(0,0)
    ;(document.querySelector('#view input:not([type=file])') || $('heading'))?.focus({preventScroll:true})
  }
  function dial() {
    const ticks=Array.from({length:60},(_,i)=>`<path d="M80 10v${i%5?5:10}" transform="rotate(${i*6} 80 80)" stroke="${i%5?'#86a9c7':'#204a75'}" stroke-width="${i%5?1.3:2.4}"/>`).join('')
    return `<svg class="dial" viewBox="0 0 160 160" aria-hidden="true">
      <circle cx="80" cy="80" r="76" fill="#f8fcff" stroke="#bdd4e8" stroke-width="2"/>
      ${ticks}<circle cx="80" cy="80" r="55" stroke="#dae7f4" stroke-width="5" fill="none"/>
      <circle id="arc" cx="80" cy="80" r="55" pathLength="100" transform="rotate(-90 80 80)" stroke="#2165b0" stroke-width="5" stroke-linecap="round" fill="none"/>
      <g fill="#325574" text-anchor="middle" font-weight="600" font-size="12"><text x="80" y="43">60</text><text x="121" y="84">15</text><text x="80" y="126">30</text><text x="39" y="84">45</text></g>
      <path id="hand" d="M80 96V13" stroke="#ca4a24" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="80" cy="80" r="6" fill="#153e6f"/><circle cx="80" cy="80" r="2.6" fill="white"/>
    </svg>`
  }
  function timerButton(t,small=false) {
    const active=C.active(t)
    const k=active?'pause':C.running(s)?'switch':t.logs.length?'resume':'start'
    return btn(active?'pause':'start',k,active?'pause':'play',small?'round':active?'dark timer':'primary timer',t.id,label(t),small)
  }
  function dashboard(p,t) {
    const live=C.running(s)
    const banner=live && live!==t?`<div class="other">${icon('time')}<b>${text('running')} · ${esc(label(live))}</b><span id="otherTime"></span>${btn('jump','returnTimer','back','flat',live.id)}${btn('pause','pause','pause','dark',live.id)}</div>`:''
    if(!p) return `<section class="empty"><h1 id="heading" tabindex="-1">${text('empty')}</h1>${btn('newProject','newProject','plus','primary')}</section>`
    const example=C.example(p)
    const top=`<div class="heading">
      <div class="title"><div class="eyebrow">${icon('folder')}${text('project')}${example?' <span class="sample">'+text('example')+'</span>':''}</div>
      <div class="row"><div class="projectPick"><h1 id="heading" tabindex="-1" class="${label(p).length>26?'long':''}">${esc(label(p))}</h1>${icon('down')}
      <select id="project" aria-label="${text('projects')}">${s.projects.map(q=>opt(q.id,label(q),pid)).join('')}</select></div>
      ${solo('editProject','editProject','pencil',pid)}</div></div>
      <div class="row">${btn('newProject','newProject','plus')}${t?btn('export','export','export'):''}</div></div>`
    if(!t) return top+banner+`<section class="empty">${icon('time')}<h2>${text('emptyProject')}</h2>${btn('newTask','newTask','plus','primary')}</section>`
    const active=C.active(t)
    const selectedName=esc(label(t))
    const focus=`<section class="focus">
      <div class="clock">${dial()}<div class="digits">
      <div class="taskLabel">${selectedName}</div>
      <div id="elapsed" aria-label="${selectedName}" role="timer"></div>
      <div class="row">${timerButton(t)}<span class="status ${active?'live':''}">${text(active?'running':t.logs.length?'paused':'idle')}</span></div>
      </div></div>
      <div class="summary">
        <div class="split"><h2>${text('budget')}</h2><strong id="percent"></strong></div>
        <div class="measure"><div id="fill"></div></div>
        <div class="stats"><div>${text('plan')}<b id="plan"></b></div><div>${text('actual')}<b id="actual"></b></div><div><span id="kind"></span><b id="balance"></b></div></div>
      </div>
    </section>`
    const controls=`<div class="subhead"><div class="tabs">${['tasks','log'].map(k=>`<button data-act="${k}" aria-pressed="${tab===k}">${icon(k==='tasks'?'list':'time')}${text(k)}<span>${k==='tasks'?p.tasks.length:p.tasks.reduce((n,v)=>n+v.logs.length,0)}</span></button>`).join('')}</div>
      <div class="row">${tab==='tasks'?btn('newTask','newTask','plus','primary'):`<select aria-label="${text('task')}" id="filter">${opt('',text('all'),filter)}${p.tasks.map(v=>opt(v.id,label(v),filter)).join('')}</select>${btn('newLog','addTime','plus','primary')}`}</div></div>`
    return top+banner+focus+(active?hint(temporary?'temporaryKeep':'keep','time'):'')+controls+
      (tab==='tasks'?taskTable(p):logTable(p))+
      `<div class="foot">${hint(tab==='tasks'?'hint':'editNote')}${example?hint('exampleHint','folder'):''}</div>`
  }
  const head=keys=>'<thead><tr>'+keys.map(k=>' <th scope="col">'+text(k)+'</th>').join('')+'</tr></thead>'
  function taskTable(p) {
    const rows=p.tasks.map(t=>{
      const name=esc(label(t))
      return `<tr data-id="${t.id}" class="${t.id===tid?'current':''} ${C.active(t)?'counting':''}">
        <td><div class="row">${timerButton(t,true)}<button class="pick" data-act="select" data-value="${t.id}" aria-pressed="${t.id===tid}">${name}</button></div></td>
        <td>${C.hms(t.minutes*60)}</td><td class="spent"></td><td class="diff"></td>
        <td class="usage"><div class="meter"><i></i></div><small></small></td>
        <td><div class="row">${solo('entries','more','time',t.id,label(t))}${solo('editTask','editTask','pencil',t.id,label(t))}</div></td></tr>`
    }).join('')
    return `<table aria-label="${text('tasks')}" class="sheet">${head(['task','plan','actual','delta','usage','actions'])}<tbody>${rows}</tbody></table>`
  }
  function logTable(p) {
    const logs=p.tasks.filter(t=>!filter || t.id===filter).flatMap(t=>t.logs.map(([a,b],i)=>({t,a,b,i}))).sort((u,v)=>v.a-u.a)
    if(!logs.length) return `<div class="empty">${text('emptyLog')}</div>`
    return `<table aria-label="${text('log')}" class="entries">${head(['task','from','to','duration','actions'])}<tbody>${logs.map(({t,a,b,i})=>`<tr>
      <td>${esc(label(t))}</td><td>${esc(when(a))}</td><td>${b===null?text('running'):esc(when(b))}</td>
      <td ${b===null?'id="openLog"':''}>${C.hms(Math.max(0,(b??now())-a))}</td>
      <td>${b===null?timerButton(t,true):solo('editLog','editTime','pencil',t.id+':'+i,label(t)+' '+when(a))}</td></tr>`).join('')}</tbody></table>`
  }
  function tick() {
    const at=now(),p=project(),t=selected(),live=C.running(s)
    if($('otherTime') && live) $('otherTime').textContent=C.hms(C.seconds(live,at))
    if(!$('elapsed') || !p || !t) return
    if(live && live.logs.at(-1)[0]>at && error!=='clock') fail('clock')
    const spent=C.seconds(t,at)
    const {plan,actual,delta}=C.total(p,at)
    const progress=actual/plan*100
    $('hand').setAttribute('transform',`rotate(${spent%60*6} 80 80)`)
    $('arc').setAttribute('stroke-dasharray',Math.min(100,spent/(t.minutes*60)*100)+' 100')
    $('elapsed').textContent=C.hms(spent)
    $('percent').textContent=Math.floor(progress)+'% '+text('used')
    $('fill').style.width=Math.min(100,progress)+'%'
    $('fill').parentElement.classList.toggle('over',delta>0)
    $('plan').textContent=C.hms(plan)
    $('actual').textContent=C.hms(actual)
    $('balance').textContent=C.hms(Math.abs(delta))
    $('balance').className=delta>0?'over':''
    $('kind').textContent=text(delta>0?'over':delta===0?'exact':'left')
    if($('openLog') && live) $('openLog').textContent=C.hms(Math.max(0,at-live.logs.at(-1)[0]))
    const rows=document.querySelectorAll('tr[data-id]')
    rows.forEach((row,i)=>{
      const item=p.tasks[i]
      const actual=C.seconds(item,at), plan=item.minutes*60, pct=Math.floor(actual/plan*100)
      row.querySelector('.spent').textContent=C.hms(actual)
      row.querySelector('.diff').textContent=C.signed(actual-plan)
      row.classList.toggle('excess',actual>plan)
      row.querySelector('i').style.width=Math.min(100,pct)+'%'
      row.querySelector('small').textContent=pct+'%'
    })
  }

  const field=(id,k,value,type='text',attrs='')=>`<label>${text(k)}<input id="${id}" name="${id}" type="${type}" value="${esc(value)}" ${attrs}></label>`
  const saveBar=(remove=false,k='save')=>`<div class="formActions">${remove?btn('delete','remove','trash','danger'):''}<span></span>${btn('cancel','cancel')}<button type="submit" class="primary">${text(k)}</button></div>`
  function formView(p) {
    const t=C.task(s,editId), editing=screen.startsWith('edit')
    let title=screen, body=''
    if(screen==='help') {
      title='how'
      body=`<ol>${['step1','step2','keep','step3','step4'].map(k=>`<li>${text(k)}</li>`).join('')}</ol>${hint('storageNote')}`
    } else if(screen==='backup') {
      title='backupTitle'
      body=`<p>${text('storageNote')}</p><h2>${text('backup')}</h2><p>${text('backupNote')}</p>
        ${btn('download','download','export','primary')}
        <hr><h2>${text('restore')}</h2><p>${text('fileNote')}</p>
        <label class="file">${text('chooseFile')}<input id="file" type="file" accept=".json,application/json"></label>
        ${pending?`<div class="confirm"><strong>${esc(pending.name)}</strong>
        <p>${text('projects')} · ${pending.s.projects.length} &nbsp; ${text('tasks')} · ${pending.s.projects.reduce((n,q)=>n+q.tasks.length,0)}</p>
        <p>${text('restoreNote')}</p>${btn('restore','replace','upload','dark')}</div>`:''}`
    } else if(screen==='export') {
      body=`<p>${text('csvNote')}</p><h2>${text('summaryCsv')}</h2><p>${text('summaryNote')}</p>${btn('summary','summaryCsv','export','primary')}
      <hr><h2>${text('detailCsv')}</h2><p>${text('detailNote')}</p>${p.tasks.some(v=>v.logs.length)?btn('detail','detailCsv','export','primary'):hint('noEntries')}`
    } else if(screen==='delete') {
      title='confirm'
      body=`<h2>${esc(label(t||p))}${index>=0?' · '+esc(when(t.logs[index][0])):''}</h2>
        <p>${text('deleteNote')}</p><div class="formActions">${btn('cancel','cancel')}${btn('confirm','remove','trash','destructive')}</div>`
    } else if(screen.endsWith('Project')) {
      body=field('name','projectName',editing?label(p):'','text','maxlength="100"')+saveBar(editing,editing?'save':'create')
    } else if(screen.endsWith('Task')) {
      const mins=t?.minutes??30
      body=field('name','name',t?label(t):'','text','maxlength="100"')+
        `<div class="pair">${field('hours','hours',Math.floor(mins/60),'number','min="0" max="10000"')}${field('minutes','minutes',mins%60,'number','min="0" max="59"')}</div>${hint('budgetHint')}${saveBar(editing)}`
    } else {
      title=editing?'editTime':'addTime'
      const [a,b]=t?.logs[index] || [now()-1800,now()]
      body=`<label>${text('task')}<select id="logTask" name="logTask" ${editing?'disabled':''}>${p.tasks.map(v=>opt(v.id,label(v),editing?t.id:filter||tid)).join('')}</select></label>
       <div class="pair">${field('from','from',inputTime(a),'datetime-local','step="1"')}${field('to','to',inputTime(b),'datetime-local','step="1"')}</div>${hint('editNote')}${saveBar(editing)}`
    }
    const form=/^(edit|new)/.test(screen)
    return `<div class="panel"><div class="split">${btn('cancel','back','back','flat')}<span>${p?esc(label(p)):''}</span></div>
      <section><h1 id="heading" tabindex="-1">${text(title)}</h1>${form?' <form novalidate autocomplete="off">'+body+'</form>':body}</section></div>`
  }
  function render(preserve=false) {
    const draft=preserve?[...document.querySelectorAll('form input,form select')].map(el=>[el.id,el.value]):[]
    const focus=document.activeElement
    document.documentElement.lang=lang
    document.title='LXTimeBillet · '+text('title')
    $('en').setAttribute('aria-pressed',lang==='en')
    $('zh').setAttribute('aria-pressed',lang==='zh-CN')
    $('storage').innerHTML=icon(temporary?'info':'check')+text(temporary?'temporary':'saved')
    $('tools').innerHTML=screen==='main'?btn('backup','backup','database','flat')+btn('help','help','help','flat'):''
    $('view').innerHTML=screen==='main'?dashboard(project(),selected()):formView(project())
    for(const [id,value] of draft) if($(id)) $(id).value=value
    if(preserve && focus?.id && $(focus.id)!==focus) $(focus.id)?.focus({preventScroll:true})
    alerts()
    tick()
  }
  function switchLanguage(next) {
    lang=next==='zh-CN'?next:'en'
    try {localStorage.setItem(pref,lang)} catch { if(!temporary) fail('writeError') }
    render(true)
  }
  function download(name,data,type='application/json') {
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([data],{type:type+';charset=utf-8'}))
    a.download='LXTimeBillet-'+name
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    notify('exported')
  }
  function report(detail) {
    const q=structuredClone(project())
    for(const o of [q,...q.tasks]) o.name=label(o)
    download(detail?'Entries.csv':'Tasks.csv',C.csv(q,now(),text(detail?'detailHeader':'summaryHeader'),detail),'text/csv')
  }
  async function readFile(file) {
    const token=++ticket
    pending=null
    render()
    if(!file) return
    if(file.size>8000000) return fail('tooLarge')
    notify('reading')
    try {
      const data=await file.text()
      if(ticket!==token) return
      const valid=C.check(JSON.parse(data.replace(/^\uFEFF/,'')),now())
      pending={name:file.name,s:C.snapshot(valid,now())}
      notice=''
      render()
      document.querySelector('[data-act=restore]').focus()
    } catch(e) {
      if(token===ticket) fail(e.name==='SyntaxError'?'invalid':e.name==='Error'?e.message:'fileError')
    }
  }
  function editLog(d) {
    const t=C.task(d,$('logTask').value)
    const logs=t.logs
    const dates=['from','to'].map((key,i)=>{
      const value=$(key).value
      // Preserve which occurrence of a repeated local time an existing record used.
      const orig=logs[index]?.[i]
      if(orig!=null && inputTime(orig)===value) return orig
      const n=Date.parse(value)/1000
      if(!Number.isInteger(n) || inputTime(n)!==(value.length===16?value+':00':value)) throw Error('badRange')
      return n
    })
    if(index>=0) logs.splice(index,1)
    logs.push(dates)
    logs.sort((a,b)=>a[0]-b[0])
  }
  function submit(e) {
    e.preventDefault()
    if(screen.endsWith('Log')) return commit(editLog)
    const name=$('name').value.trim()
    if(!name) return fail('badName')
    const isProject=screen.endsWith('Project')
    const items=isProject?s.projects:project().tasks
    if(items.some(o=>o.id!==editId && [o.name,label(o)].includes(name))) return fail('duplicate')
    const id=editId || uid()
    if(isProject) {
      return commit(d=>{
        if(editId) d.projects.find(q=>q.id===id).name=name
        else d.projects.push({id,name,tasks:[]})
      },()=>{pid=id;tab='tasks';filter=''})
    }
    const h=$('hours').value, m=$('minutes').value
    if(!/^\d+$/.test(h) || !/^\d+$/.test(m) || +m>59) return fail('badPlan')
    const minutes=Number(h)*60+Number(m)
    commit(d=>{
      if(editId) Object.assign(C.task(d,id),{name,minutes})
      else d.projects.find(q=>q.id===pid).tasks.push({id,name,minutes,logs:[]})
    },()=>{tid=id;tab='tasks';filter=''})
  }
  function remove() {
    commit(d=>{
      const p=d.projects.find(q=>q.id===pid)
      if(index>=0) C.task(d,editId).logs.splice(index,1)
      else if(editId===pid) d.projects=d.projects.filter(q=>q.id!==pid)
      else p.tasks=p.tasks.filter(v=>v.id!==editId)
    },null,'deleted')
  }
  function click(e) {
    const button=e.target.closest('button')
    if(!button || busy) return
    if(button.id==='en' || button.id==='zh') return switchLanguage(button.id==='zh'?'zh-CN':'en')
    const {act,value}=button.dataset
    if(!act) return
    switch(act) {
      case 'cancel': go('main');refresh();break
      case 'select': tid=value;remember();render();document.querySelector('.timer')?.focus();break
      case 'jump': choose(value);filter='';go('main');break
      case 'start': case 'pause':
        return commit((d,at)=>C.timer(d,value,act,at),()=>{
          if(project()?.tasks.some(v=>v.id===value)) tid=value
        },act==='start'?'started':'stopped').then(()=>document.querySelector('.timer')?.focus({preventScroll:true}))
      case 'entries': tid=filter=value;tab='log';render();$('filter').focus();break
      case 'tasks': case 'log': tab=act;filter='';render();document.querySelector('.tabs [aria-pressed=true]').focus();break
      case 'editLog': {
        const [id,idx]=value.split(':')
        go(act,id,Number(idx));break
      }
      case 'delete': {
        const live=C.running(s)
        if(index<0 && live && (live.id===editId || (editId===pid && project().tasks.includes(live)))) return fail('pauseFirst')
        const rev=expected
        go(act,editId,index)
        expected=rev
        break
      }
      case 'confirm': return remove()
      case 'summary': case 'detail': report(act==='detail');break
      case 'raw': download('Recovery.json',original);break
      case 'download':
        try {download('Backup.json',JSON.stringify(C.snapshot(s,now())))}
        catch(err) {fail(err.message)}
        break
      case 'restore':
        if(pending) return commit(d=>{
          d.projects=structuredClone(pending.s.projects)
          // Imported labels are data, even if they match a built-in example.
          for(const p of d.projects) for(const v of [p,...p.tasks]) if(/^guide[0-4]?$/.test(v.id)) v.id=(v===p?'example-':'')+uid()
        },()=>{choose();tab='tasks';filter=''},'restored')
        break
      default: go(act,value)
    }
  }
  document.addEventListener('click',click)
  document.addEventListener('submit',submit)
  document.addEventListener('change',e=>{
    if(e.target.id==='project') {
      pid=e.target.value
      tid=project().tasks.find(C.active)?.id || project().tasks[0]?.id || ''
      filter=''
      tab='tasks'
      remember()
      render()
      $('project').focus()
    }
    if(e.target.id==='filter') {filter=e.target.value;render();$('filter').focus()}
    if(e.target.id==='file') readFile(e.target.files[0])
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && screen!=='main' && !busy) {go('main');refresh()}
  })
  window.addEventListener('storage',e=>{
    if(e.key===pref || e.key===null) {lang=e.newValue==='zh-CN'?'zh-CN':'en';render(true)}
  })
  if(channel) channel.onmessage=refresh
  window.addEventListener('focus',refresh)
  window.addEventListener('pageshow',refresh)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) {refresh();tick()}})
  setInterval(()=>{if(!document.hidden && C.running(s)) tick()},500)
  render()
})()
