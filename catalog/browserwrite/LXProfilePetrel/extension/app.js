'use strict'
;(async function(){
  const $ = id=>document.getElementById(id)
  const node = (tag,text)=>{
    const item=document.createElement(tag)
    if(text!==undefined) item.textContent=text
    return item
  }
  const icons={
    lock:'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2M8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
    up:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
    down:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.01',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 16v-5m0-3h.01',
    moon:'M21 14a9.2 9.2 0 0 1-11-11A9.3 9.3 0 1 0 21 14Z',
    warn:'M12 3 1.8 21h20.4ZM12 10v4m0 3h.01',
    plus:'M5 12h14M12 5v14',
    flag:'M5 21V4q3-2 7 0t7 0v10q-3 2-7 0t-7 0',
    link:'M10 14l4-4m-6 1L5 14a4 4 0 1 0 5 5l3-3m3-3 3-3a4 4 0 1 0-5-5l-3 3',
    user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
    note:'M4 3h11v5h5v13H4zM15 3l5 5M8 12h8m-8 4h5',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    check:'M4 12l5 5L20 6'
  }
  function icon(key){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 24 24')
    svg.setAttribute('class','i')
    svg.setAttribute('aria-hidden','true')
    const path=document.createElementNS(svg.namespaceURI,'path')
    path.setAttribute('d',icons[key])
    svg.append(path)
    return svg
  }
  function caption(el,text){
    el.replaceChildren()
    if(el.dataset.icon)el.append(icon(el.dataset.icon))
    el.append(document.createTextNode(text))
  }
  document.querySelectorAll('[data-icon]:not([data-t])').forEach(el=>el.prepend(icon(el.dataset.icon)))

  const DATA='LXProfilePetrel.records', LANG='LXProfilePetrel.lang', THEME='LXProfilePetrel.dark'
  let lang='en',rows=[],snapshot=null,temporary=false,dirty=false,selected=null,demo=false
  let pending=false,letter='',status=null,baseline='',startUrl='',writing=false
  const samples=[
    ['Avery Stone','atelier','Met at the print workshop. Makes small editions of coastal maps and hand-bound field guides.','Ask about the April print exchange.'],
    ['Elena Park','fieldnotes','Studies the sounds of the harbor. Shared a recording of a foghorn at dawn.','Send the pier map.'],
    ['Jon Bell','studio','Builds foldable bird hides. Recommended the footpath by the old lighthouse.','',false],
    ['Mira Chen','sketchbook','We compared watercolor studies at the harbor sketch walk.\n\nMira is collecting drawings for a pocket guide to the islands. She prefers a short brief and a sample spread.','Share the first two sketches and check the print size.'],
    ['Noah Reed','makers','Runs the weekend bookbinding table. Helped choose a heavier cover stock.','Return the stitching frame.',true],
    ['Sofia Lin','coast','Organizes shoreline walks for new volunteers. Best time to meet is early morning.','Confirm the next meeting point.'],
    ['Theo Moss','archive','Keeps a public archive of lighthouse postcards. Interested in old contour maps.','',false]
  ].map(([name,site,note,next,done=false])=>({url:'https://'+site+'.example.org/'+name.split(' ')[0].toLowerCase(),name,note,next,done}))
  function t(key,args={}){
    return messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>String(args[k]))
  }
  function pref(key,value){
    try{localStorage.setItem(key,value)}catch{$('pref').hidden=false}
  }
  try{
    lang=localStorage.getItem(LANG)==='zh-CN'?'zh-CN':'en'
    document.documentElement.classList.toggle('dark',localStorage.getItem(THEME)==='true')
    snapshot=localStorage.getItem(DATA)
    if(snapshot!==null) rows=Petrel.parse(snapshot)
    localStorage.setItem(DATA+'.probe','1')
    localStorage.removeItem(DATA+'.probe')
  }catch{
    temporary=true
    $('memory').hidden=false
  }
  function flash(key='',kind='',args={}){
    status=[key,kind,args]
    $('notice').dataset.kind=kind
    $('notice').dataset.icon=kind==='error'?'warn':kind==='ok'?'check':''
    caption($('notice'),key?t(key,args):'')
  }
  function fail(e){
    const label=e.message==='url'?'badUrl':e.message
    flash(Object.hasOwn(messages.en,label)?label:'invalid','error')
  }
  function markStale(){
    $('stale').hidden=false
    flash('stale','error')
  }
  async function commit(records){
    const data=Petrel.backup(records)
    const checked=Petrel.parse(data)
    function write(){
      if(!temporary){
        if(localStorage.getItem(DATA)!==snapshot) {markStale();throw Error('stale')}
        localStorage.setItem(DATA,data)
        snapshot=data
      }
      rows=checked
    }
    try{
      if(!temporary && navigator.locks) await navigator.locks.request(DATA,write)
      else write()
    }catch(e){throw Error(e.message==='stale'?'stale':'space')}
  }
  function value(){
    return {url:$('url').value,name:$('name').value,note:$('note').value,next:$('next').value,done:$('done').checked}
  }
  const title=r=>r.name.trim()||new URL(r.url).host
  const initial=r=>Array.from(title(r).toUpperCase())[0]
  function initials(r){
    return title(r).split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase().slice(0,4)
  }
  function setPressed(id,state){$(id).setAttribute('aria-pressed',String(state))}
  function resetFilters(){
    $('search').value=''
    letter=''
    pending=false
  }
  function renderList(){
    const container=$('list'), top=container.scrollTop
    const directory=rows.length?rows:samples
    const sorted=directory.slice().sort((a,b)=>title(a).localeCompare(title(b),'en'))
    setPressed('all',!pending)
    setPressed('pending',pending)
    $('letters').replaceChildren()
    const groups=[...new Set(sorted.map(initial))]
    for(const key of groups){
      const button=node('button',key)
      button.setAttribute('aria-pressed',String(key===letter))
      button.onclick=()=>{
        letter=letter===key?'':key
        renderList()
        $('letters').children[groups.indexOf(key)].focus()
      }
      $('letters').append(button)
    }
    const shown=Petrel.find(sorted,$('search').value,pending).filter(r=>!letter||initial(r)===letter)
    $('source').textContent=t(rows.length?'mine':'samples')
    $('count').textContent=shown.length+' / '+directory.length
    caption($('legend'),t(rows.length?'mineHint':'sampleHint'))
    $('export').disabled=!rows.length
    container.replaceChildren()
    for(const r of shown){
      const button=node('button')
      button.className='entry'
      button.title=r.url
      button.setAttribute('aria-current',String(selected?.url===r.url))
      const avatar=node('b',initials(r))
      avatar.dataset.ink=String(directory.indexOf(r)%4)
      avatar.setAttribute('aria-hidden','true')
      const details=node('span')
      const sub=r.name.trim()?new URL(r.url).host:r.url
      details.append(node('strong',title(r)),node('small',sub))
      button.append(avatar,details)
      if(r.next.trim()){
        button.append(icon(r.done?'check':'flag'))
        button.setAttribute('aria-label',[title(r),r.url,t(r.done?'done':'pending')].join(' · '))
      }
      button.onclick=async()=>{
        if(await mayLeave()) {open(r,!rows.length);$('note').focus()}
      }
      container.append(button)
    }
    if(!shown.length){
      const clear=node('button',t('reset'))
      clear.onclick=()=>{resetFilters();renderList();$('search').focus()}
      container.append(node('p',t('noResults')),clear)
    }
    container.scrollTop=top
  }
  function editor(){
    $('heading').textContent=selected?title(selected):t('new')
    $('heading').title=$('heading').textContent
    $('intro').textContent=t(demo?'example':selected?'savedIntro':'intro')
    $('delete').hidden=!selected||demo
    $('length').textContent=$('note').value.length+' / 4000'
    $('done').disabled=!$('next').value.trim()
    $('discard').disabled=!dirty
    $('sheet').dataset.state=dirty?'draft':selected?'saved':'new'
    caption($('save'),t(demo?'saveExample':'save'))
    let same
    let hint=t('hint')
    if(selected) hint=t('known')
    else if($('url').value.trim()){
      try{
        const url=Petrel.key($('url').value)
        same=rows.find(r=>r.url===url)
        hint=same?t('linked'):t('key',{value:url})
      }catch{hint=t('badUrl')}
    }
    $('canonical').textContent=hint
    if(same){
      const jump=node('button',t('see'))
      jump.id='reopen'
      jump.onclick=async()=>{
        if(($('name').value||$('note').value||$('next').value)&&!await mayLeave())return
        resetFilters()
        open(same)
        $('note').focus()
      }
      $('canonical').append(jump)
    }
  }
  function open(record=null,sample=false,url=''){
    selected=record
    demo=sample
    startUrl=url
    for(const id of ['url','name','note','next'])$(id).value=record?.[id]??(id==='url'?url:'')
    $('url').readOnly=!!record
    $('done').checked=!!record?.done
    baseline=JSON.stringify(value())
    dirty=false
    flash()
    editor()
    renderList()
  }
  function translate(language){
    lang=language==='zh-CN'?'zh-CN':'en'
    document.documentElement.lang=lang
    document.querySelectorAll('[data-t]').forEach(el=>caption(el,t(el.dataset.t)))
    document.querySelectorAll('[data-placeholder]').forEach(el=>el.placeholder=t(el.dataset.placeholder))
    document.querySelectorAll('[data-label]').forEach(el=>{
      el.setAttribute('aria-label',t(el.dataset.label))
      el.title=t(el.dataset.label)
    })
    setPressed('en',lang==='en')
    setPressed('zh',lang==='zh-CN')
    if(status)flash(...status)
    editor()
    renderList()
  }
  $('en').onclick=()=>{translate('en');pref(LANG,lang)}
  $('zh').onclick=()=>{translate('zh-CN');pref(LANG,lang)}
  $('theme').onclick=()=>pref(THEME,String(document.documentElement.classList.toggle('dark')))
  $('search').oninput=renderList
  $('all').onclick=()=>{pending=false;letter='';renderList()}
  $('pending').onclick=()=>{pending=true;letter='';renderList()}
  for(const id of ['url','name','note','next','done']) $(id).oninput=()=>{
    if(!$('next').value.trim()) $('done').checked=false
    dirty=JSON.stringify(value())!==baseline
    editor()
    flash(dirty?'draft':'')
  }

  function ask(heading,content,action,allowCancel=true){
    const modal=$('modal')
    $('dialogTitle').textContent=t(heading)
    $('detail').replaceChildren(...content)
    $('cancel').hidden=!allowCancel
    $('confirm').textContent=t(action)
    modal.returnValue=''
    modal.showModal()
    $('detail').scrollTop=0
    return new Promise(resolve=>{
      modal.onclose=()=>resolve(modal.returnValue==='yes')
    })
  }
  $('cancel').onclick=()=>$('modal').close('no')
  $('confirm').onclick=()=>$('modal').close('yes')
  const mayLeave=()=>!dirty||ask('discardTitle',[node('p',t('discardText'))],'discardOk')
  $('new').onclick=async()=>{
    if(await mayLeave()){
      resetFilters()
      open()
      $('url').focus()
    }
  }
  $('discard').onclick=async()=>{
    if(await mayLeave())open(selected,demo,startUrl)
  }
  $('help').onclick=()=>ask('help',['first','rules','privacy','move','shortcut'].map(k=>node('p',t(k))),'close',false)
  $('refresh').onclick=async()=>{
    if(await mayLeave()){dirty=false;location.reload()}
  }
  window.addEventListener('beforeunload',event=>{
    if(dirty){event.preventDefault();event.returnValue=true}
  })
  window.addEventListener('storage',e=>{
    if(e.key===LANG)translate(e.newValue)
    if(e.key===THEME)document.documentElement.classList.toggle('dark',e.newValue==='true')
    if(!temporary&&(e.key===null||(e.key===DATA&&snapshot!==e.newValue)))markStale()
  })
  // Render user data only as text. A comparison never modifies the original records.
  function comparison(local,incoming,manual=false){
    const block=node('fieldset')
    block.append(node('b',local.url))
    const versions=node('div')
    versions.className='versions'
    block.append(versions)
    for(const [key,r] of [['local',local],[manual?'draftVersion':'incoming',incoming]]){
      const side=node('div')
      side.append(node('strong',t(key)))
      for(const field of ['name','note','next']){
        if(!r[field])continue
        const label=node('small',t(field)+(field==='next'?' · '+t(r.done?'done':'pending'):''))
        side.append(label,node('p',r[field]))
      }
      versions.append(side)
    }
    if(!manual){
      const label=node('label')
      label.className='check'
      const check=node('input')
      check.className='replace'
      check.type='checkbox'
      label.append(check,node('span',t('replace')))
      block.insertBefore(label,versions)
    }
    return block
  }
  async function run(fn){
    if(writing)return
    writing=true
    const focus=document.activeElement
    const controls=['sheet','import','new','list','refresh'].map($)
    try{
      for(const el of controls)el.inert=true
      $('sheet').setAttribute('aria-busy','true')
      await fn()
    }catch(e){ fail(e) }
    finally{
      writing=false
      for(const el of controls)el.inert=false
      $('sheet').removeAttribute('aria-busy')
      if(focus?.isConnected && !focus.hidden && !focus.disabled && document.activeElement===document.body){
        focus.focus({preventScroll:true})
      }
    }
  }
  $('save').onclick=()=>run(async()=>{
    const draft=Petrel.clean(value())
    if(demo){
      samples[samples.indexOf(selected)]=draft
      open(draft,true)
      flash('tempSaved','ok')
      return
    }
    const existing=rows.find(r=>r.url===draft.url)
    if(!selected&&existing){
      const replace=await ask('overwrite',[comparison(existing,draft,true)],'replaceDraft')
      if(!replace)return
    }
    await commit(existing?rows.map(r=>r===existing?draft:r):[...rows,draft])
    resetFilters()
    open(rows.find(r=>r.url===draft.url))
    flash(temporary?'tempSaved':'saved','ok')
  })
  $('delete').onclick=()=>run(async()=>{
    if(!selected||demo)return
    if(!await ask('remove',[node('p',selected.url),node('p',t('removeText'))],'delete'))return
    await commit(rows.filter(r=>r.url!==selected.url))
    resetFilters()
    open()
    flash('deleted','ok')
  })
  $('export').onclick=()=>{
    if(!rows.length)return
    const link=node('a')
    link.href=URL.createObjectURL(new Blob([Petrel.backup(rows)],{type:'application/json'}))
    link.download='LXProfilePetrel-'+new Date().toISOString().slice(0,10)+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    flash('exported','ok')
  }
  $('import').onclick=()=>$('file').click()
  $('file').onchange=()=>run(async()=>{
    const file=$('file').files[0]
    $('file').value=''
    if(!file)return
    if(file.size>Petrel.limit)throw Error('limit')
    flash('busy')
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    const plan=Petrel.review(rows,Petrel.parse(raw))
    flash()
    if(!await mayLeave())return
    const content=[node('p',t('summary',{value:plan.add.length,same:plan.same,conflicts:plan.conflicts.length}))]
    for(const r of plan.add)content.push(node('p',title(r)+'\n'+r.url))
    if(plan.conflicts.length)content.push(node('p',t('choice')))
    const cards=plan.conflicts.map(c=>comparison(c.local,c.incoming))
    if(!await ask('review',[...content,...cards],'apply'))return
    const replace=new Set()
    cards.forEach((card,i)=>{
      if(card.querySelector('.replace').checked)replace.add(plan.conflicts[i].local.url)
    })
    const current=selected?.url
    const target=plan.add[0]?.url||current
    await commit(Petrel.apply(rows,plan,replace))
    resetFilters()
    open(rows.find(r=>r.url===target)||rows[0])
    flash('imported','ok',{value:plan.add.length+replace.size})
  })
  const commands=['new','search','url','name','note','next','done','save','delete','import','export','help','theme']
  function findCommands(){
    const out=$('options')
    out.replaceChildren()
    for(const id of commands){
      const control=$(id)
      const label=t(id==='search'?'searchAction':id)
      if(control.hidden||control.disabled||!label.toLowerCase().includes($('command').value.trim().toLowerCase()))continue
      const button=node('button',label)
      button.onclick=()=>{
        $('palette').close()
        control.focus()
      }
      out.append(button)
    }
    if(!out.childElementCount)out.append(node('p',t('noResults')))
  }
  function palette(){
    if(document.querySelector('dialog[open]')||writing)return
    $('command').value=''
    findCommands()
    $('palette').showModal()
    $('command').focus()
  }
  $('finder').onclick=palette
  $('command').oninput=findCommands
  $('command').onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('options').querySelector('button')?.click()}
  }
  $('closeCmd').onclick=()=>$('palette').close()
  document.addEventListener('keydown',e=>{
    if(e.isComposing||document.querySelector('dialog[open]'))return
    if(e.altKey&&(e.code==='Slash'||e.key==='/')){e.preventDefault();palette()}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();$('save').click()}
  })
  const extension=location.protocol==='chrome-extension:'
  let address=''
  const ticket=extension?location.hash.slice(1):''
  if(ticket){
    try{address=await chrome.runtime.sendMessage(ticket)||''}catch{address=''}
    history.replaceState(null,'',location.pathname)
  }
  translate(lang)
  const match=rows.find(r=>r.url===address)
  open(match||null,false,address)
  if(ticket&&!address)flash('unsupported','error')
  if(match)$('list').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
  document.body.dataset.ready='true'
})()
