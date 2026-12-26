'use strict'
;(() => {
  const $ = id => document.getElementById(id)
  const key = 'LXSnapshotReel.language'
  let lang='en'
  try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN' } catch {}
  const t=(id,values={})=>messages[lang][id].replace(/\{(\w+)\}/g,(_,k)=>values[k])
  const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const svg={
    upload:'M12 16V4m-5 5 5-5 5 5M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 2.5M12 16.6v.1',
    file:'M6 2h8l5 5v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Zm7 1v5h5M9 12h6m-6 4h4',
    down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',
    close:'M5 5l14 14M19 5 5 19',
    reset:'M4 5v6h6M4 11a8 8 0 1 1 1 5',
    lock:'M6 10h12v11H6zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
    snap:'M3 6h7l2 2h9v12H3zM5 3h6l2 2h6',
    missing:'M4 7h6l2 2h8v11H4zM10 14h4',
    appeared:'M12 5v14M5 12h14',
    changed:'m5 16-1 4 4-1L20 7l-3-3ZM14 7l3 3',
    match:'m5 12 5 5 9-10',
    metadataChanged:'M5 7h14M5 17h14M10 4v6m5 4v6',
    metadataSame:'M5 9h14M5 15h14',
    present:'M5 12h14m-6-6 6 6-6 6',
    disappeared:'M5 12h14',absent:'M5 12h14',
    returned:'M6 10h8a5 5 0 1 1 0 10H9M11 4l-6 6 6 6',
    unknown:'M8 9a4 4 0 1 1 6 3.46c-1.5.7-2 1.5-2 2.5m0 4v.2',
    conflict:'M12 5v9m0 5v.2',
    upSort:'M6 20V4m-4 4 4-4 4 4m3-2h4m-4 6h6m-6 6h8',
    downSort:'M6 4v16m-4-4 4 4 4-4m3-14h8m-8 6h6m-6 6h4',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6'
  }
  const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+svg[name]+'"/></svg>'
  document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon)})
  let data, path, history, isDemo, confirmed, mixed, descending, selected, notice, busy=false
  let open=new Set()
  const primary='/Studio/Atlas/Field notes.pdf'

  function load(set,demo,verify=false) {
    data=set
    isDemo=demo
    mixed=new Set(set.snapshots.filter(s=>s.kind==='restic').map(s=>JSON.stringify([s.host,s.roots]))).size>1
    confirmed=verify && !mixed && set.snapshots.some(s=>s.kind==='restic')
    descending=false
    notice=demo?'':'loaded'
    selectPath(demo?primary:data.paths[0])
    $('snapshots').scrollTop=0
  }
  function selectPath(p) {
    path=p
    history=Reel.timeline(data,path,confirmed)
    selected=-1
    open.clear()
    $('main').scrollTop=0
    render()
  }

  function date(row,year=false) {
    const d=new Date(row.time)
    return d.toLocaleDateString(lang,{timeZone:'UTC',month:'short',day:'numeric',...(year?{year:'numeric'}:{})})
  }
  function size(row) {
    const n=row.file?.size
    if(n==null) return '—'
    const k=Math.min(5,Math.floor(Math.log(Math.max(n,1))/Math.log(1024)))
    return Number((n/1024**k).toFixed(1))+' '+['B','KiB','MiB','GiB','TiB','PiB'][k]
  }
  function group(row) {
    if(row.file) return 'listed'
    return ['missing','unknown'].includes(row.event)?'gap':'absent'
  }
  function rail() {
    $('count').textContent=history.length
    $('snapshots').innerHTML=history.map((r,i)=>
      '<button data-row="'+i+'" class="'+group(r)+'" aria-pressed="'+(selected===i)+'">'+
      icon(r.event==='missing'?'missing':'snap')+'<span><b>'+date(r,true)+'</b><small dir="auto">'+esc(r.source)+'</small></span>'+
      '<span class="number">'+(r.event==='missing'?'?':String(i+1).padStart(2,'0'))+'</span></button>').join('')
    $('snapshots').querySelectorAll('button').forEach(b=>b.title=b.innerText)
    $('reset').hidden=isDemo
  }

  function chart() {
    $('chart').hidden=!path || history.length>40
    if($('chart').hidden) return
    const peak=Math.max(1,...history.map(r=>r.file?.size||0))
    const legend=['listed','absent','gap','noSize'].filter(g=>history.some(r=>g==='noSize'?r.file?.size===null:group(r)===g && !(g==='listed' && r.file?.size===null)))
      .map(g=>'<span class="'+g+'"><i></i>'+t(g)+'</span>').join('')
    $('chart').innerHTML='<div class="chart-head"><h2>'+t('sizeTrend')+'</h2><div class="legend">'+legend+'</div></div>'+
      '<div class="plot">'+history.map((r,i)=>{
        const label=date(r,true)+' · '+(r.file && r.file.size===null?t('noSize'):size(r))+' · '+t(r.event)
        const h=r.file?.size==null?0:Math.max(4,Math.round(r.file.size/peak*100))
        const caption=history.length<=10?date(r):history.length>20 && i%5!==0?'':(i+1)
        return '<button data-row="'+i+'" class="'+group(r)+(r.file && !h?' noSize':'')+
          '" title="'+esc(label)+'" aria-label="'+esc(label)+'" aria-pressed="'+(selected===i)+'">'+
          '<span class="track"><i style="height:'+h+'%"></i></span>'+
          '<span class="tick">'+caption+'</span></button>'
      }).join('')+'</div>'
  }

  function details(r) {
    const pairs=[['source',r.source],['id',r.id],['time',r.time],['coverage',t(r.effective)]]
    if(r.index) pairs.push(['index',r.index])
    if(r.host) pairs.push(['host',r.host])
    if(r.roots?.length) pairs.push(['roots',r.roots.join('\n')])
    if(r.compared) pairs.push(['compared',r.compared])
    if(r.file) {
      pairs.push(['size',r.file.size],['mtime',r.file.mtime],['hash',r.file.sha256])
      const baseline=history.find(row=>row.id===r.compared)?.file
      if(baseline?.sha256 && r.file.sha256) pairs.push(['priorHash',baseline.sha256])
      if(baseline && r.fields.includes('size')) pairs.push(['priorSize',baseline.size])
      if(baseline && r.fields.includes('mtime')) pairs.push(['priorTime',baseline.mtime])
      if(r.fields.length) pairs.push(['changedFields',r.fields.map(k=>t(k)).join(' · ')])
    }
    return '<dl>'+pairs.map(([k,v])=>'<div><dt>'+t(k)+'</dt><dd dir="auto">'+
      esc(v==null || v===''?t('unavailable'):v)+'</dd></div>').join('')+'</dl>'
  }
  function list() {
    const indices=history.map((_,i)=>i)
    if(descending) indices.reverse()
    $('history').innerHTML=indices.map(i=>{
      const r=history[i], e=r.event
      const stamp=new Date(r.time).toISOString().slice(11,16)
      return '<details data-id="'+i+'" class="'+e+(i===selected?' active':'')+'" '+(open.has(i)?'open':'')+'>'+
        '<summary><span class="when">'+date(r,true)+'<small>'+stamp+' UTC</small></span>'+
        '<span class="node">'+icon(e)+'</span><span class="description"><b>'+t(e)+'</b><small>'+t('why_'+e)+'</small></span>'+
        '<span class="measure">'+size(r)+'</span><span class="evidence">'+
        (r.file?.sha256?'SHA-256 · '+esc(r.file.sha256.slice(0,8)):esc(r.id))+'</span>'+icon('down')+'</summary>'+
        details(r)+'</details>'
    }).join('')
    $('history').querySelectorAll('details').forEach(el=>{
      let restoring=el.open
      el.ontoggle=()=>{
        if(!el.isConnected) return
        const i=+el.dataset.id
        if(el.open) open.add(i)
        else open.delete(i)
        if(el.open && selected!==i && !restoring) highlight(i)
        else if(!el.open && selected===i) highlight(-1)
        restoring=false
      }
    })
  }
  function highlight(i) {
    selected=i
    document.querySelectorAll('[data-row]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.row===i))
    document.querySelectorAll('[data-id]').forEach(el=>el.classList.toggle('active',+el.dataset.id===i))
  }
  function jump(e) {
    const b=e.target.closest('button[data-row]')
    if(!b) return
    const i=+b.dataset.row
    const el=document.querySelector('details[data-id="'+i+'"]')
    highlight(i)
    el.open=true
    open.add(i)
    el.querySelector('summary').focus({preventScroll:true})
    el.scrollIntoView({block:'start'})
  }

  function render() {
    document.documentElement.lang=lang
    document.title='LXSnapshotReel · '+t('title')
    $('en').setAttribute('aria-pressed',lang==='en')
    $('zh').setAttribute('aria-pressed',lang==='zh-CN')
    document.querySelectorAll('[data-t]').forEach(el=>{el.textContent=t(el.dataset.t)})
    document.querySelectorAll('[data-label]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.label)))
    $('sample').hidden=!isDemo
    $('notice').textContent=notice?t(notice,{n:history.length}):''
    $('name').textContent=path?.split(/[\\/]/).pop() || path || t('none')
    $('path').textContent=path || t('emptyList')
    $('choose').setAttribute('aria-label',t('choose')+(path?' · '+path:''))
    $('choose').disabled=$('export').disabled=!path
    $('export').hidden=!path
    $('context').textContent=mixed?t('scopeHelp'):''
    $('summary').textContent=t('observations',{n:history.filter(r=>r.file).length,total:history.length})
    $('sort').innerHTML=icon(descending?'downSort':'upSort')+t(descending?'newest':'oldest')
    rail()
    chart()
    list()
  }
  function language(next) {
    const pos=['main','snapshots'].map(k=>$(k).scrollTop)
    lang=next
    try { localStorage.setItem(key,lang) } catch {}
    render()
    $('main').scrollTop=pos[0]
    $('snapshots').scrollTop=pos[1]
  }
  $('skip').onclick=() => $(path?'choose':'sort').focus()
  $('en').onclick=()=>language('en')
  $('zh').onclick=()=>language('zh-CN')
  addEventListener('storage',e=>{
    if(e.key===key) {
      lang=e.newValue==='zh-CN'?'zh-CN':'en'
      if(!$('modal').open) render()
    }
  })
  $('sort').onclick=()=>{descending=!descending;render()}
  $('chart').onclick=$('snapshots').onclick=jump

  function modal(title,html) {
    $('dialog-title').textContent=t(title)
    $('panel').innerHTML=html
    if(!$('modal').open) $('modal').showModal()
    $('panel').scrollTop=0
    $('close').focus()
  }
  function close() { if(!busy) $('modal').close() }
  $('close').onclick=close
  $('modal').oncancel=e=>{if(busy) e.preventDefault()}
  $('modal').onclose=()=>{ if(document.documentElement.lang!==lang) render() }
  $('choose').onclick=()=>{
    modal('choose','<p>'+t('selectHint')+'</p><label class="search">'+icon('search')+
      '<input type="search" id="search" aria-label="'+t('search')+'" placeholder="'+t('search')+'"></label>'+
      '<p id="found" role="status"></p><div id="choices"></div>')
    const search=$('search')
    function find(limit=60) {
      const query=search.value.toLowerCase()
      const paths=data.paths.filter(p=>p.toLowerCase().includes(query))
      $('found').textContent=paths.length?t('nowShowing',{n:Math.min(paths.length,limit),total:paths.length}):t('noResults')
      $('choices').innerHTML=paths.slice(0,limit).map((p,i)=>'<button data-p="'+i+
        '" aria-pressed="'+(p===path)+'">'+icon('file')+'<bdi>'+esc(p)+'</bdi></button>').join('')+
        (limit<paths.length?'<button id="more">'+t('more')+'</button>':'')
      $('choices').onclick=e=>{
        const b=e.target.closest('button')
        if(!b) return
        if(b.id==='more') {
          find(limit+60)
          $('choices').children[limit].focus()
        } else {
          close()
          notice=''
          selectPath(paths[+b.dataset.p])
          $('choose').focus()
        }
      }
    }
    search.oninput=()=>find()
    search.onkeydown=e=>{if(e.key==='Enter' && !e.isComposing) {
      e.preventDefault()
      $('choices').querySelector('button')?.click()
    }}
    find()
    search.focus()
  }

  function download(name,text,type) {
    const a=document.createElement('a')
    const url=URL.createObjectURL(new Blob([text],{type}))
    a.href=url
    a.download=name
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  const button=(id,label,style='')=>'<button id="'+id+'" class="'+style+'">'+t(label)+'</button>'
  function template() {
    const rows=Reel.demo().map(f=>f.text.split('\r\n'))
    download('snapshot-example.csv','\ufeff'+rows[0][0]+'\r\n'+rows.map(r=>r.slice(1).join('\r\n')).join(''),'text/csv;charset=utf-8')
  }
  function guide() {
    modal('guide','<p>'+t('guideIntro')+'</p><h3>restic</h3><p>'+t('getRestic')+'</p>'+
      '<pre>restic snapshots --json &gt; index.json\nrestic ls --json ID &gt; list-ID.jsonl</pre>'+
      '<p>'+t('indexHelp')+'</p><h3>'+t('csvTitle')+'</h3><p>'+t('csvHelp')+'</p><p>'+t('coverageHelp')+'</p>'+
      button('template','template','outline')+'<h3>'+t('evidence')+'</h3><p>'+t('evidenceHelp')+'</p><p>'+t('note')+'</p>'+
      button('start','import','solid'))
    $('template').onclick=template
    $('start').onclick=importDialog
  }
  $('help').onclick=guide
  $('reset').onclick=()=>{
    modal('resetTitle','<p>'+t('resetHelp')+'</p><div class="actions">'+button('cancel','cancel','outline')+
      button('replace','reset','solid')+'</div>')
    $('cancel').onclick=close
    $('replace').onclick=()=>{
      close()
      load(Reel.readBatch(Reel.demo()),true)
      $('import').focus()
    }
  }
  function importDialog() {
    modal('import','<p>'+t('importIntro')+'</p><div id="drop">'+icon('upload')+'<strong>'+t('drop')+'</strong>'+
      '<small>'+t('formats')+'</small>'+button('pick','chooseFiles','solid')+'</div>'+
      '<p id="result" role="alert" tabindex="-1"></p><label class="check"><input type="checkbox" id="confirm"><span>'+
      t('confirm')+'</span></label><small>'+t('confirmHelp')+'</small><p class="limits">'+t('limits')+'</p>'+
      '<div class="actions">'+button('template','template','outline')+button('instructions','instructions','outline')+'</div>')
    $('pick').onclick=()=>$('files').click()
    $('instructions').onclick=guide
    $('template').onclick=template
    $('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')}
    $('drop').ondragleave=()=>$('drop').classList.remove('over')
    $('drop').ondrop=e=>{
      e.preventDefault()
      $('drop').classList.remove('over')
      ingest([...e.dataTransfer.files])
    }
  }
  $('import').onclick=importDialog
  $('files').onchange=()=>{
    const files=[...$('files').files]
    $('files').value=''
    if(files.length) ingest(files)
  }
  for(const type of ['dragover','drop']) document.addEventListener(type,e=>e.preventDefault())

  async function ingest(files) {
    if(busy) return
    busy=true
    const result=$('result')
    result.textContent=t('loading')
    const controls=$('modal').querySelectorAll('button,input')
    controls.forEach(b=>{b.disabled=true})
    let next
    try {
      if(files.length>Reel.limits.files || files.reduce((n,f)=>n+f.size,0)>Reel.limits.bytes) throw new Error('limit')
      const batch=[]
      for(const f of files) {
        const bytes=await f.arrayBuffer()
        let text
        try { text=new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
        catch { throw Object.assign(new Error('encoding'),{source:f.name}) }
        batch.push({name:f.name,text})
      }
      next=Reel.readBatch(batch)
    } catch(err) {
      const code='err_'+err.message
      const where=err.line?t('errorAt',{file:err.source,n:err.line}):err.source
      result.textContent=(where?where+'\n':'')+t(Object.hasOwn(messages.en,code)?code:'err_read')+' '+t('unchanged')
      result.focus()
    } finally {
      busy=false
      controls.forEach(b=>{b.disabled=false})
    }
    if(next) {
      const verify=$('confirm').checked
      close()
      load(next,false,verify)
      $(path?'choose':'import').focus()
    }
  }

  function report(format) {
    const rows=descending?[...history].reverse():history
    const review=Reel.review(rows,path,lang,confirmed)
    review.note=t('note')+' '+t('evidenceHelp')+(mixed?' '+t('scopeHelp'):'')
    review.rows=rows.map(r=>({...r,label:t(r.event),evidence:t('why_'+r.event)}))
    const name='LXSnapshotReel-review.'
    if(format==='json') download(name+format,JSON.stringify(review,null,2)+'\n','application/json')
    else {
      const columns=['path','id','time','source','index','coverage','event','reason','compared','size','mtime','hash','changedFields','note']
      const safe=x=>typeof x==='string' && /^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(x)?"'"+x:x??''
      const values=review.rows.map(r=>[path,r.id,r.time,r.source,r.index,t(r.effective),r.label,r.evidence,
        r.compared,r.file?.size,r.file?.mtime,r.file?.sha256,r.fields.map(k=>t(k)).join(' / '),review.note].map(safe))
      download(name+format,'\ufeff'+Reel.csv([columns.map(k=>t(k)),...values]),'text/csv;charset=utf-8')
    }
    close()
    notice='reportReady'
    $('notice').textContent=t(notice)
  }
  $('export').onclick=()=>{
    modal('exportTitle','<p>'+t('exportHelp')+'</p><p class="exact" dir="auto">'+esc(path)+'</p><p>'+t('csvSafe')+'</p>'+
      '<div class="actions">'+button('json','jsonReport','solid')+button('csv','csvReport','outline')+'</div>')
    $('json').onclick=()=>report('json')
    $('csv').onclick=()=>report('csv')
  }
  load(Reel.readBatch(Reel.demo()),true)
})()
