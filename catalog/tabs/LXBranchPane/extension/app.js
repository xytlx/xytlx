'use strict'
;(()=>{
  const $=id=>document.getElementById(id)
  const {icon,stamp}=Art
  const live=window.live, pref='LXBranchPane.lang'
  let lang='en'
  try{if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN'}catch{}
  let records=[],manual=new Map(),folded=new Set(),selected=null,mode=live?'live':'sample'
  let model=Branch.tree(records),shown=[],notice='',failed=false,activeDialog='',pending=null,loaded=!live
  const t=(key,obj={})=>messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>obj[k])
  const label=n=>n.restricted?t('restricted')+' · '+n.ordinal:n.title||n.host||t('untitled')
  function el(tag,cls,...kids){
    const e=document.createElement(tag)
    if(cls)e.className=cls
    e.append(...kids)
    return e
  }
  function btn(cls,action,...kids){
    const b=el('button',cls,...kids)
    b.type='button'
    b.onclick=action
    return b
  }
  function name(b,text){b.setAttribute('aria-label',text);b.title=text;return b}
  function flash(key='',error=false){
    notice=key
    failed=error
    $('notice').textContent=key?t(key):''
    $('notice').className=error?'error':''
    $('notice').hidden=!key
  }
  function sample(){
    const data=[
      ['atlas','Pacific Northwest field guide'],
      ['flora','Old-growth forests',1],
      ['herbarium','Western red cedar',2],
      ['maps','Cedar range map',3],
      ['journal','Reading annual growth rings',3],
      ['flora','Douglas fir',2],
      ['maps','Coastal ecoregions',1],
      ['trails','Olympic Peninsula trails'],
      ['notes','Hoh River field notes',8],
      ['maps','Elevation profile',8],
      ['climate','Seasonal rainfall',8],
      ['archive','Natural history collection'],
      ['journal','Forest succession studies',12],
      ['herbarium','Tree identification key',12],
      ['notes','Weekend reading list']
    ]
    const tabs=data.map(([host,title,openerTabId],i)=>({id:i+1,windowId:1,openerTabId,title,url:'https://'+host+'.example/'}))
    replace({records:Branch.observe(tabs,1,0),manual:new Map(),folded:new Set(),selected:3},'sample')
  }
  function replace(a,type){
    beforeFilter=undefined
    mode=type
    records=a.records
    manual=a.manual
    folded=a.folded
    selected=a.selected??records[0]?.id??null
    $('search').value=''
    $('rows').scrollTop=0
    flash(type==='unverified'?'loaded':'')
    render()
    reveal()
  }
  function language(code,write=true){
    lang=code==='zh-CN'?code:'en'
    if(write)try{localStorage.setItem(pref,lang)}catch{flash('noStorage')}
    render()
  }
  window.addEventListener('storage',ev=>{if(ev.key===pref)language(ev.newValue,false)})
  function controls(){
    document.documentElement.lang=lang
    document.title='LXBranchPane · '+t('tree')
    $('en').setAttribute('aria-pressed',lang==='en')
    $('zh').setAttribute('aria-pressed',lang==='zh-CN')
    $('mode').classList.toggle('snapshot',mode==='unverified')
    $('mode').replaceChildren(icon(live?'window':'book',16),t(live?'live':mode==='sample'?'offline':mode))
    $('treeTitle').textContent=t('tree')
    $('detailTitle').textContent=t(selected!=null&&Branch.path(model,selected).some(n=>manual.has(n.id))?'viewTrail':'trail')
    $('showTrail').replaceChildren($('detailTitle').textContent,icon('down',16))
    $('sample').hidden=!!live
    $('sample').replaceChildren(icon(mode==='sample'?'leaf':'reset',16),t(mode==='sample'?'sample':'reset'))
    $('sample').title=t('reset')
    for(const [id,k,g] of [['guide','guide','book'],['export','export','export'],['open',live?'refresh':'open',live?'refresh':'open'],['expand','expand','expand'],['collapse','collapse','collapse']]){
      $(id).replaceChildren(icon(g),el('span','',t(k)))
      name($(id),t(k))
    }
    $('export').disabled=!records.length||!loaded
    $('glass').replaceChildren(icon('search',20))
    $('search').placeholder=t('search')
    $('search').setAttribute('aria-label',t('search'))
    $('clear').replaceChildren(icon('x'))
    name($('clear'),t('clear'))
    $('keys').replaceChildren(el('kbd','','↑'),el('kbd','','↓'),t('navigate'),el('kbd','','Enter'),t('select'))
    $('privacy').replaceChildren(icon('lock',15),t('privacy'))
    flash(notice,failed)
  }
  const query=()=>$('search').value.trim().toLowerCase()
  function reveal(focus=false){
    const row=$('rows').querySelector('.pick[aria-current="true"]')
    if(row){
      const box=$('rows')
      const r=row.getBoundingClientRect(),b=box.getBoundingClientRect()
      if(r.top<b.top||r.bottom>b.bottom)box.scrollTop+=r.top-b.top-(b.height-r.height)/2
      if(focus)row.focus({preventScroll:true})
    }
  }
  function choose(id,locate=false,focus=false){
    if(!model.nodes.has(id))return
    if(locate){
      beforeFilter=undefined
      $('search').value=''
      for(const n of Branch.path(model,id).slice(0,-1))folded.delete(n.id)
    }
    selected=id
    flash()
    render()
    reveal(focus)
    if(locate&&innerWidth<840)$('ledger').scrollIntoView({block:'start'})
  }
  function fold(n){
    if(folded.has(n.id))folded.delete(n.id)
    else {
      folded.add(n.id)
      if(Branch.path(model,selected).some(x=>x.id===n.id))selected=n.id
    }
    render()
    $('fold'+n.id)?.focus({preventScroll:true})
  }
  async function jump(id){
    try{await live.jump(id)}catch{flash('blocked',true)}
  }
  function drawRows(){
    const q=query()
    const hit=n=>n.title.toLowerCase().includes(q)
    shown=Branch.visible(model,folded,q)
    $('clear').hidden=!q
    document.querySelector('.finder kbd').hidden=!!q
    const hits=q?shown.filter(hit).length:0
    let count=q?t('hits',{n:hits}):t('count',{n:records.length,r:model.roots.length})
    if(lang==='en'){
      if(hits===1)count=count.replace('matches','match')
      if(records.length===1)count=count.replace('tabs','tab')
      if(model.roots.length===1)count=count.replace('roots','root')
    }
    $('counts').textContent=count
    $('collapse').disabled=$('expand').disabled=!!q||records.length===model.roots.length
    const frag=document.createDocumentFragment()
    if(!shown.length){
      const box=el('div','nothing',icon(q?'search':'branch',36),el('strong','',t(!loaded?'loading':q?'none':'empty')))
      if(q)box.append(btn('outline',()=>clearSearch(),t('clear')))
      else if(loaded)box.append(el('span','',t(live?'emptyLive':'emptyFile')))
      const row=el('div','',box)
      row.setAttribute('role','listitem')
      frag.append(row)
    }
    const last=new Map()
    for(const n of shown)last.set(n.up,n.id)
    const continuing=[]
    for(const [idx,n] of shown.entries()){
      const active=selected===n.id
      const row=el('div','row'+(active?' active':'')+(n.depth===0?' top':''))
      row.setAttribute('role','listitem')
      row.dataset.id=n.id
      const indent=el('span','indent')
      indent.setAttribute('aria-hidden','true')
      const d=Math.min(n.depth,6)
      for(let i=0;i<d;i++){
        const end=i===d-1
        indent.append(el('i',end?(last.get(n.up)===n.id?'end':'fork'):continuing[i]?'stem':''))
      }
      continuing[n.depth-1]=last.get(n.up)!==n.id
      row.append(indent)
      const open=q||!folded.has(n.id)
      if(n.count){
        const twist=btn('twist',()=>fold(n),icon(open?'down':'right',16))
        twist.id='fold'+n.id
        twist.disabled=!!q
        name(twist,t(open?'fold':'unfold',{title:label(n)}))
        twist.setAttribute('aria-expanded',!!open)
        row.append(twist)
      }else row.append(el('span','spacer'))
      const title=el('span','title',label(n))
      const b=btn('pick',()=>choose(n.id,false,true),stamp(n),title)
      b.id='pick'+n.id
      b.dataset.index=idx
      name(b,t('item',{title:label(n),level:n.depth+1}))
      b.setAttribute('aria-current',active)
      if(q&&hit(n))title.classList.add('match')
      if(n.depth>6)b.append(el('small','deep','↳ '+(n.depth+1)))
      if(!open&&n.count)b.append(el('small','number','+'+n.count))
      if(manual.has(n.id))b.append(el('small','flag',icon('edit',13),t('manual')))
      else if(n.reassigned&&n.parent!==null)b.append(el('small','flag',t('relinked')))
      else if(['missing','closed','cycle'].includes(n.status))b.append(el('small','flag',t(n.status)))
      b.append(el('span','host',n.host))
      row.append(b)
      if(live&&!n.restricted){
        const go=name(btn('go',()=>jump(n.id),icon('jump',16)),t('switch',{title:label(n)}))
        go.id='jump'+n.id
        row.append(go)
      }else if(active)row.append(el('span','chosen',icon('check',16)))
      frag.append(row)
    }
    $('rows').replaceChildren(frag)
  }
  function buildDetail(){
    const detail=$('detail')
    const n=model.nodes.get(selected)
    detail.replaceChildren()
    if(!n){detail.append(el('p','muted',t('pick')));return}
    const path=Branch.path(model,n.id),custom=path.some(x=>manual.has(x.id))
    const trail=el('ol','trail')
    trail.id='trail'
    path.forEach((item,i)=>{
      const current=item===n
      const node=el('span','point')
      const info=el('span','info',el('b','',label(item)))
      const sub=[item.host,manual.has(item.id)?t('manual'):['missing','closed','cycle'].includes(item.status)?t(item.status):''].filter(Boolean)
      if(sub.length)info.append(el('span','subtitle',sub.join(' · ')))
      const step=btn('step'+(current?' here':''),()=>choose(item.id,true,true),node,info,icon(current?'branch':'right',17))
      step.id='step'+item.id
      step.title=current?t('full'):label(item)
      if(current)step.setAttribute('aria-current','step')
      trail.append(el('li',i===0?'first':'',step))
    })
    detail.append(trail)
    const facts=el('div','facts')
    if(custom)facts.append(el('div','hint',icon('edit',16),t('manualHint')))
    const original=n.parent!==null?model.nodes.get(n.parent):null
    facts.append(el('span','source',icon('branch',16),t(original?(live?'linked':'reported'):n.status)))
    if(original&&custom)facts.append(btn('original',()=>choose(original.id,true,true),label(original),icon('right',15)))
    if(n.reassigned&&n.parent!==null)facts.append(el('p','muted',t('reassigned')))
    if(n.restricted)facts.append(el('p','muted',t('limited')))
    detail.append(facts)
    const kids=el('div','children')
    kids.id='children'
    kids.append(el('h3','',t('children'),el('span','childCount',n.children.length)))
    for(const x of n.children){
      const child=btn('kid',()=>choose(x.id,true,true),stamp(x),el('span','',label(x)),icon('right',16))
      child.id='child'+x.id
      kids.append(child)
    }
    if(!n.children.length)kids.append(el('p','muted',t('leaf')))
    detail.append(kids)
    const actions=el('div','actions')
    if(live){
      const go=btn('lime',()=>jump(n.id),icon('jump'),t('jump'))
      go.id='jump'
      go.disabled=n.restricted||!loaded
      actions.append(go)
    }
    const edit=btn('ghost',()=>dialog('edit'),icon('edit'),t('edit'))
    edit.id='edit'
    actions.append(edit)
    if(manual.has(n.id)){
      const reset=btn('ghost',()=>adjust(n.id,undefined),icon('reset'),t('restore'))
      reset.id='restore'
      actions.append(reset)
    }
    if(manual.size>1)actions.append(btn('plain',()=>{manual.clear();flash('restored');render();reveal()},t('undoAll')))
    actions.append(el('p','muted',t('view')))
    detail.append(actions)
  }
  function render(){
    const focus=document.activeElement.id
    model=Branch.tree(records,manual)
    if(query()&&!Branch.visible(model,folded,query()).some(n=>n.id===selected)){
      selected=model.rows.find(x=>x.title.toLowerCase().includes(query()))?.id??null
    }
    controls()
    drawRows()
    buildDetail()
    if(focus&&$(focus)&&document.activeElement.id!==focus)$(focus).focus({preventScroll:true})
  }
  function adjust(id,value){
    const n=model.nodes.get(id)
    if(!n){flash('stale',true);return}
    const next=new Map(manual)
    if(value===undefined||value===n.parent)next.delete(id)
    else next.set(id,value)
    try{Branch.tree(records,next)}catch{flash(value===undefined?'parentGone':'stale',true);return}
    manual=next
    model=Branch.tree(records,next)
    choose(id,true)
    flash(next.has(id)?'changed':'restored')
    $('edit')?.focus({preventScroll:true})
  }
  function dismiss(){
    $('dialog').close()
    activeDialog=''
  }
  function dialog(kind){
    const body=$('body')
    activeDialog=kind
    const old=$('parent')?.value,withTitles=$('titles')?.checked??true
    $('dialogTitle').textContent=t(kind==='export'?'save':kind)
    name($('close'),t('close')).replaceChildren(icon('x'))
    body.replaceChildren()
    const para=k=>el('p','',t(k))
    if(kind==='guide'){
      body.append(para('how'),para(live?'howLive':'howFile'),para('limit'))
      if(!live){
        body.append(el('h3','',t('install')))
        const list=el('ol','steps')
        for(const [key,g] of [['unzip','open'],['dev','window'],['choose','check'],['click','branch']]){
          list.append(el('li','',icon(g,22),el('span','',t(key))))
        }
        body.append(list)
      }
    }else{
      const bar=el('div','bar',btn('outline',dismiss,t('cancel')))
      if(kind==='edit'){
        const n=model.nodes.get(selected)
        if(!n){dismiss();return}
        const select=el('select')
        select.id='parent'
        select.add(new Option(t('root'),'root'))
        const pos=model.rows.indexOf(n)
        for(const [i,x] of model.rows.entries())if(i<pos||i>pos+n.count){
          select.add(new Option((i+1)+' · '+label(x)+'  '+x.host,String(x.id)))
        }
        select.value=old??String(n.up??'root')
        const header=el('label','',t('parent'))
        header.htmlFor='parent'
        body.append(el('strong','target',label(n)),header,select,para('view'))
        const apply=btn('solid',()=>{
          const val=select.value
          dismiss()
          adjust(n.id,val==='root'?null:Number(val))
        },t('apply'))
        apply.id='apply'
        bar.append(apply)
      }else if(kind==='export'){
        const input=el('input')
        input.type='checkbox'
        input.id='titles'
        input.checked=withTitles
        body.append(el('p','',t('copy',{n:records.length})),el('label','option',input,t('titles')),para('redact'))
        const save=btn('solid',()=>{
          dismiss()
          try{
            const json=Branch.save(records,manual,folded,selected,input.checked)
            const a=el('a')
            const url=URL.createObjectURL(new Blob([json],{type:'application/json'}))
            a.href=url
            a.download='LXBranchPane.json'
            a.click()
            setTimeout(()=>URL.revokeObjectURL(url),30000)
            flash('saved')
          }catch{flash('oversize',true)}
        },icon('export'),t('download'))
        save.id='save'
        bar.append(save)
      }else{
        body.append(para('replaceText'))
        bar.append(btn('solid',()=>{dismiss();pending();pending=null},t('proceed')))
      }
      body.append(bar)
    }
    if(!$('dialog').open)$('dialog').showModal()
  }
  function request(next){
    if(!manual.size){next();return}
    pending=next
    dialog('replace')
  }
  let beforeFilter
  function filter(){
    const q=query()
    if(q){
      if(beforeFilter===undefined)beforeFilter=selected
      selected=model.rows.find(x=>x.title.toLowerCase().includes(q))?.id??null
    }else{
      if(model.nodes.has(beforeFilter))selected=beforeFilter
      else if(!model.nodes.has(selected))selected=model.roots[0]?.id??null
      beforeFilter=undefined
    }
    render()
    if(q)$('rows').scrollTop=0
    reveal()
  }
  function clearSearch(){
    $('search').value=''
    filter()
    $('search').focus()
  }
  $('art').append(Art.forest())
  $('showTrail').onclick=()=>{
    $('detailTitle').focus({preventScroll:true})
    $('detailTitle').scrollIntoView({block:'start'})
  }
  $('guide').onclick=()=>dialog('guide')
  $('close').onclick=dismiss
  $('dialog').oncancel=()=>{activeDialog=''}
  $('dialog').onclose=()=>{$('body').replaceChildren();activeDialog=''}
  $('export').onclick=()=>dialog('export')
  $('open').onclick=()=>live?live.reload():$('file').click()
  $('sample').onclick=()=>request(sample)
  $('file').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file||live)return
    flash('reading')
    $('open').disabled=true
    try{
      if(file.size>Branch.maxBytes)throw Error()
      const input=Branch.read(await file.text())
      flash()
      request(()=>replace(input,'unverified'))
    }catch{flash('error',true)}
    finally{$('open').disabled=false}
  }
  $('en').onclick=()=>language('en')
  $('zh').onclick=()=>language('zh-CN')
  $('search').oninput=filter
  $('clear').onclick=clearSearch
  $('expand').onclick=()=>{folded.clear();render();reveal()}
  $('collapse').onclick=()=>{
    folded=new Set(model.rows.filter(x=>x.count).map(x=>x.id))
    selected=Branch.path(model,selected)[0]?.id??null
    render()
  }
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||$('dialog').open)return
    if(e.key==='/'&&e.target!==$('search')){e.preventDefault();$('search').focus();return}
    if(e.target===$('search')){
      if(e.key==='Escape')clearSearch()
      if(e.key==='ArrowDown'||e.key==='Enter'){
        e.preventDefault()
        const n=shown.find(x=>x.title.toLowerCase().includes(query()))??shown[0]
        if(n)choose(n.id,false,true)
      }
      return
    }
    if(!e.target.classList.contains('pick'))return
    const i=Number(e.target.dataset.index),n=shown[i]
    let next
    switch(e.key){
      case 'Home':next=shown[0];break
      case 'End':next=shown.at(-1);break
      case 'ArrowUp':next=shown[i-1];break
      case 'ArrowDown':next=shown[i+1];break
      case 'ArrowLeft':
        if(n.count&&!query()&&!folded.has(n.id)){fold(n);next=n}
        else next=model.nodes.get(n.up)
        break
      case 'ArrowRight':
        if(n.count&&!query()&&folded.has(n.id)){fold(n);next=n}
        else if(shown[i+1]?.up===n.id)next=shown[i+1]
        break
      default:return
    }
    e.preventDefault()
    if(next)$('pick'+next.id)?.focus()
  })
  if(!live)sample()
  else{
    render()
    live.start((data,initial,moved)=>{
      if(loaded&&!moved&&initial===null&&JSON.stringify(records)===JSON.stringify(data))return
      if(activeDialog==='edit'||activeDialog==='export'){dismiss();flash('stale',true)}
      if(moved){
        manual.clear()
        folded.clear()
        $('search').value=''
      }
      const ids=new Set(data.map(x=>x.id))
      for(const [id,up] of manual)if(!ids.has(id)||(up!==null&&!ids.has(up))){
        manual.delete(id)
        flash('removed',true)
      }
      for(const x of folded)if(!ids.has(x))folded.delete(x)
      try{Branch.tree(data,manual)}catch{manual.clear();flash('removed',true)}
      records=data
      loaded=true
      if(notice==='loadFail')flash()
      selected=ids.has(initial)?initial:ids.has(selected)?selected:records[0]?.id??null
      render()
      if(ids.has(initial))choose(initial,true)
    },()=>{loaded=false;flash('loadFail',true);render()})
  }
})()
