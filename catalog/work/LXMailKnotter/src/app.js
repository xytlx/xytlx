;(() => {
  'use strict'
  const by = id => document.getElementById(id)
  const key = 'LXMailKnotter.language'
  let lang = 'en', format = 'csv', sample = false, busy = false, storage = true
  let rows = [], history = null, report = null, progress = null, note = null, active = -1
  const nodes = []
  try { if (localStorage.getItem(key)==='zh-CN') lang='zh-CN' } catch { storage=false }
  const t = (id, values={}) => messages[lang][id].replace(/\{(\w+)\}/g,(_,name)=>values[name])
  const tag = (el,label) => {
    el.setAttribute('aria-label',label)
    el.title = label
  }
  function make(name,cls,text) {
    const node = document.createElement(name)
    if (cls) node.className = cls
    if (text!==undefined) node.textContent = text
    return node
  }
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(ns,'svg')
    svg.classList.add('ico')
    svg.setAttribute('aria-hidden','true')
    const use = document.createElementNS(ns,'use')
    use.setAttribute('href','#i-'+name)
    svg.append(use)
    return svg
  }
  const label = () => format==='csv'?'CSV':'Markdown'
  const selected = () => rows.filter(r=>r.checked)
  const out = () => Mail.output(rows,format,lang)
  const titleOf = row => row.subject || t('noSubject')
  const sender = row => row.from.replace(/\s*<[^<>]*>$/,'').trim().replace(/^"|"$/g,'') || row.from || t('noSender')
  const summary = row => [
    row.duplicate && t('duplicate',{n:row.duplicate}),
    row.thread && t('thread',{n:row.thread}),
    ...row.issues.map(issue=>t(issue))
  ].filter(Boolean)
  const show = id => by(id).showModal()
  const close = id => by(id).close()
  const pressed = (id,state) => by(id).setAttribute('aria-pressed',String(state))
  const setNote = (id,values) => { note = id ? [id,values] : null; refresh() }

  // Sample headers pass through the same parser and grouping as a file import.
  function example() {
    const demo = [
      ['Design studio','Review the summer catalog','studio','proof',18,''],
      ['Events team','Confirm workshop dates','events','dates',17,''],
      ['Print desk','Re: Review the summer catalog','print','reply',17,'proof'],
      ['Field office','Share the visitor guide','field','guide',16,''],
      ['Events team','Confirm workshop dates','events','dates',17,''],
      ['Research group','Send the field notes','research','notes',15,'']
    ]
    rows = demo.map(([from,subject,mail,id,day,parent],i) => {
      const row = Mail.parse(['Subject: '+subject,'From: '+from+' <'+mail+'@example.invalid>',
        'Date: '+day+' May 2026 10:35:00 +0800','Message-ID: <'+id+'@example.invalid>',
        parent ? 'In-Reply-To: <'+parent+'@example.invalid>' : ''].join('\r\n'),(i+1)+'-'+id+'.eml')
      row.due = ['2026-05-21','2026-05-23','','2026-05-28','',''][i]
      return row
    })
    Mail.index(rows)
    sample = true
    report = history = note = null
    render()
  }

  function drawReport() {
    const box = by('report')
    box.replaceChildren()
    box.hidden = !report && !progress
    if (progress) {
      box.textContent = t('pending',progress)
    } else if (report) {
      const header = make('div','summary')
      header.append(make('span','',report.limit ? t('batchLimit') : t('summary',{
        n:report.n,bad:report.errors.length,copies:rows.filter(r=>r.duplicate).length
      })))
      const dismiss = make('button','link',t('close'))
      tag(dismiss,t('discard'))
      dismiss.onclick = () => { report=null; drawReport(); by('pick').focus() }
      header.append(dismiss)
      box.append(header)
      if (report.errors.length) {
        const list = make('ul','errors')
        list.tabIndex=0
        for (const {name,code} of report.errors) list.append(make('li','',name+' — '+t(code)))
        box.append(list)
      }
    }
  }

  async function add(input) {
    const files = Array.from(input)
    if (busy || !files.length) return
    if (files.length>500) {
      report = {limit:true,errors:[]}
      drawReport()
      by('report').scrollIntoView({block:'nearest'})
      return
    }
    busy = true
    history = note = null
    refresh()
    const batch = [], errors = []
    for (const file of files) {
      progress = {n:batch.length+errors.length+1,total:files.length}
      drawReport()
      try {
        if ((sample?0:rows.length)+batch.length>=500) throw Error('full')
        batch.push(await Mail.read(file))
      } catch (err) {
        const code = ['invalid','large','wrong','full'].includes(err.message) ? err.message : 'unreadable'
        errors.push({name:file.name,code})
      }
    }
    if (batch.length) {
      if (sample) rows = []
      rows.push(...batch)
      Mail.index(rows)
      sample = false
      by('search').value = ''
    }
    progress = null
    busy = false
    report = {n:batch.length,errors}
    render()
    by('report').scrollIntoView({block:'nearest'})
  }

  function highlight(i) {
    if (nodes[active]) {
      nodes[active].source.removeAttribute('aria-current')
      nodes[active].line.classList.remove('current')
    }
    active = i
    if (nodes[i]) {
      nodes[i].source.setAttribute('aria-current','true')
      nodes[i].line.classList.add('current')
    }
  }

  function details(i) {
    const r = rows[i]
    highlight(i)
    const meta = by('meta')
    meta.replaceChildren()
    for (const [key,value] of [['file',r.name],['subject',r.subject],['from',r.from],['sent',r.sent||r.date],
      ['Message-ID',r.id],['refs',r.refs.join(', ')],['inbox',summary(r).join(' · ')]]) {
      if (!value && (key==='refs' || key==='inbox')) continue
      meta.append(make('dt','',key==='Message-ID'?key:t(key)),make('dd','',value||t('unknown')))
    }
    by('edit').onclick = () => {
      close('detail')
      nodes[i].title.focus()
      nodes[i].title.select()
    }
    show('detail')
  }

  function addSource(r,i) {
    const source = make('button','source')
    const words = sender(r).split(/\s+/)
    const monogram = words.slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase()
    const initials = make('span','avatar tone'+i%5,r.from ? monogram : '?')
    initials.setAttribute('aria-hidden','true')
    const body = make('span','mailText')
    const heading = make('span','mailTop')
    heading.append(make('strong','',sender(r)),make('span','stamp',r.sent.slice(5,10)))
    const subject = make('span','subject')
    if (r.duplicate || r.refs.length) subject.append(icon(r.duplicate?'copy':'thread'))
    subject.append(make('span','',titleOf(r)))
    body.append(heading,subject)
    source.append(initials,body)
    source.title = [r.name,titleOf(r),r.from,r.sent].join('\n')
    source.onclick = () => details(i)
    by('sources').append(source)
    return source
  }

  function addLine(r,i) {
    const n = i+1
    const line = make('div','task grid')
    const check = make('input','check')
    check.type='checkbox'
    check.checked=r.checked
    tag(check,t('check',{n}))
    check.onchange = () => { r.checked=check.checked; setNote(null) }
    const body = make('div','taskBody')
    const title = make('input','title')
    title.value=r.title
    title.placeholder=t('enter')
    title.autocomplete='off'
    title.spellcheck=false
    tag(title,t('taskLabel',{n}))
    title.title=r.title || t('enter')
    title.oninput = () => {
      r.title=title.value
      title.title=r.title || t('enter')
      setNote(null)
    }
    const info = make('div','info')
    info.append(make('span','sender',sender(r)))
    if (r.sent) info.append(make('span','time',r.sent.slice(0,10)))
    if (r.thread) info.append(make('span','thread',t('thread',{n:r.thread})))
    if (r.duplicate) info.append(make('span','warn',t('duplicate',{n:r.duplicate})))
    if (r.issues.length) info.append(make('span','warn',r.issues.map(issue=>t(issue)).join(' · ')))
    body.append(title,info)
    const date = make('input','date')
    date.type='date'
    date.max='9999-12-31'
    date.value=r.due
    tag(date,t('dateLabel',{n}))
    date.oninput = () => { r.due=date.value; history=null; setNote(null) }
    const detail = make('button','detail')
    detail.append(icon('mail'))
    tag(detail,t('sourceLabel',{n}))
    detail.onclick=()=>details(i)
    const box = make('div','dateBox')
    const hint = make('span','dateHint',t('unset'))
    hint.setAttribute('aria-hidden','true')
    box.append(date,hint)
    line.append(check,body,box,detail)
    line.onfocusin = () => highlight(i)
    by('rows').append(line)
    nodes.push({source:addSource(r,i),line,check,title,date,hint})
  }

  function filter() {
    const term = by('search').value.trim().toLowerCase()
    let shown = 0
    rows.forEach((r,i)=>{
      const ok = !term || [r.from,r.subject,r.name,r.sent].join('\n').toLowerCase().includes(term)
      nodes[i].source.hidden=!ok
      if (ok) shown++
    })
    by('nmail').textContent=term ? shown+' / '+rows.length : rows.length
    by('noMatch').hidden=!!shown || !term
  }

  function refresh() {
    const n = selected().length
    let invalid = -1
    rows.forEach((r,i)=>{
      const el = nodes[i]
      const bad = r.checked && (!r.title.trim() || !el.date.validity.valid)
      el.title.setAttribute('aria-invalid',String(r.checked && !r.title.trim()))
      el.line.classList.toggle('off',!r.checked)
      el.check.checked=r.checked
      el.hint.hidden=!!r.due || !el.date.validity.valid
      if (bad && invalid<0) invalid=i
    })
    by('all').checked=n>0 && n===rows.length
    by('all').indeterminate=n>0 && n<rows.length
    by('count').textContent=t('count',{n,total:rows.length})
    by('batch').disabled=busy || !n
    by('save').disabled=by('preview').disabled=busy || !n || invalid>=0
    for (const id of ['pick','clear','example','all']) by(id).disabled=busy
    by('sheet').inert=busy
    by('undo').hidden=!history
    pressed('csv',format==='csv')
    pressed('md',format==='md')
    by('exportLabel').textContent=by('download').textContent=t('save',{format:label()})
    const message = invalid>=0 ? t('fix',{n:invalid+1}) : !n ? t('none') : note ? t(...note) : ''
    by('notice').textContent = [message,!storage?t('storage'):''].filter(Boolean).join(' ')
    by('notice').classList.toggle('problem',invalid>=0)
  }

  function render() {
    document.documentElement.lang=lang
    document.title='LXMailKnotter · '+t('route')
    document.querySelectorAll('[data-t]').forEach(el=>{ el.textContent=t(el.dataset.t) })
    document.querySelectorAll('[data-label]').forEach(el=>tag(el,t(el.dataset.label)))
    pressed('en',lang==='en')
    pressed('zh',lang==='zh-CN')
    by('search').placeholder=t('search')
    by('guide').textContent=t(sample?'demo':'guide')
    by('sample').hidden=!sample
    by('sheet').hidden=!rows.length
    by('empty').hidden=!!rows.length
    by('rows').replaceChildren()
    by('sources').replaceChildren()
    nodes.length=0
    rows.forEach(addLine)
    const msg = make('p','noMatch',t('noMatch'))
    msg.id='noMatch'
    by('sources').append(msg)
    highlight(active>=0 && active<rows.length ? active : 0)
    filter()
    drawReport()
    refresh()
  }

  function language(choice) {
    const positions = ['sources','board'].map(id => document.querySelector('#'+id+',.'+id))
    const scroll = positions.map(e=>e.scrollTop)
    lang=choice
    try { localStorage.setItem(key,lang); storage=true } catch { storage=false }
    render()
    positions.forEach((el,i)=>{ el.scrollTop=scroll[i] })
  }

  function schedule(value) {
    history=selected().map(r=>[r,r.due])
    for (const [r] of history) r.due=value
    nodes.forEach(({date},i)=> { date.value=rows[i].due })
    close('schedule')
    setNote('changed',{n:history.length})
  }
  function download() {
    if (by('save').disabled) return
    try {
      const type = format==='csv'?'text/csv':'text/markdown'
      const url = URL.createObjectURL(new Blob([out()],{type:type+';charset=utf-8'}))
      const link = make('a')
      link.href=url
      link.download='LXMailKnotter-tasks.'+format
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(()=>URL.revokeObjectURL(url),15000)
      setNote('downloaded',{n:selected().length})
    } catch { setNote('failed') }
  }
  by('en').onclick=()=>language('en')
  by('skipInbox').onclick=()=>by('help').focus()
  by('skipTasks').onclick=()=>by('csv').focus()
  by('zh').onclick=()=>language('zh-CN')
  by('help').onclick=()=>show('about')
  by('example').onclick=example
  by('clear').onclick=()=>show('confirmBox')
  by('confirm').onclick=()=>{
    close('confirmBox')
    rows=[]
    history=report=note=null
    sample=false
    by('search').value=''
    render()
    by('pick').focus()
  }
  document.querySelectorAll('.close').forEach(el=>{el.onclick=()=>el.closest('dialog').close()})
  by('pick').onclick=()=>by('files').click()
  by('files').onchange=e=>{ add(e.target.files); e.target.value='' }
  window.ondragover=e=>{
    e.preventDefault()
    if (!busy && !document.querySelector('dialog[open]') && e.dataTransfer.types.includes('Files')) {
      document.body.classList.add('drag')
      document.body.dataset.drop=t('add')
    }
  }
  window.ondragleave=e=>{ if (!e.relatedTarget) document.body.classList.remove('drag') }
  window.ondrop=e=>{
    e.preventDefault()
    document.body.classList.remove('drag')
    if (!document.querySelector('dialog[open]')) add(e.dataTransfer.files)
  }
  by('find').onclick=()=>{
    const s = by('search')
    s.hidden=!s.hidden
    by('find').setAttribute('aria-expanded',String(!s.hidden))
    if (s.hidden) {s.value='';filter()} else s.focus()
  }
  by('search').oninput=filter
  by('all').onchange=()=>{
    rows.forEach(r=>{r.checked=by('all').checked})
    setNote(null)
  }
  by('batch').onclick=()=>{
    by('batchHint').textContent=t('batchHint',{n:selected().length})
    by('bulkDate').value=''
    by('apply').disabled=true
    show('schedule')
  }
  by('bulkDate').oninput=e=>{by('apply').disabled=!e.target.value || !e.target.validity.valid}
  by('apply').onclick=()=>schedule(by('bulkDate').value)
  by('removeDates').onclick=()=>schedule('')
  by('undo').onclick=()=>{
    for (const [r,value] of history) r.due=value
    history=null
    nodes.forEach(({date},i)=>{date.value=rows[i].due})
    by('batch').focus()
    setNote('restored')
  }
  for (const f of ['md','csv']) by(f).onclick=()=>{format=f;setNote(null)}
  by('preview').onclick=()=>{
    by('caption').textContent=t('caption',{format:label()})
    by('content').textContent=out()
    show('view')
  }
  by('view').onclose=()=>{by('content').textContent=''}
  by('detail').onclose=()=>by('meta').replaceChildren()
  by('save').onclick=download
  by('download').onclick=()=>{ close('view'); download() }
  example()
})()
