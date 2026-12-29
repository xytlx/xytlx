'use strict'
function application(){
  const $=s=>document.querySelector(s),key='LXLanePalisade.language'
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  let lang='en'
  try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
  const tr=k=>Object.hasOwn(messages[lang],k)?messages[lang][k]:''
  let g=Lane.sample(lang==='zh-CN'),sel='stock',tab='inspector',issues=[],trace=null,zoom=null
  // Translate only untouched built-in models. Imported and edited labels are user data.
  const examples=new WeakMap([[g,1]])
  let noticeTimer,editing=false
  const past=[],future=[],timeline=[]
  function uid(items,prefix){
    let i=1
    while(items.some(x=>x.id===prefix+i))i++
    return prefix+i
  }
  const ui=views(),modal=modals()
  function notice(k){
    clearTimeout(noticeTimer)
    $('#toast').textContent=tr(k)
    noticeTimer=setTimeout(()=>$('#toast').textContent='',3000)
  }
  function render(){
    const prev=document.activeElement?.id
    ui.shell();ui.graph();ui.sidebar();ui.consoleView()
    if(prev&&document.getElementById(prev))document.getElementById(prev).focus({preventScroll:true})
  }
  function language(value){
    const left=$('#viewport').scrollLeft,top=$('#viewport').scrollTop,side=$('#side').scrollTop
    lang=value
    if(examples.has(g))g=modal.example(examples.get(g))
    try{localStorage.setItem(key,value)}catch{}
    $('#toast').textContent=''
    render()
    $('#viewport').scrollTo(left,top);$('#side').scrollTop=side
  }
  function reset(){
    trace=null;timeline.length=0
  }
  function remember(){
    past.push({g,sel})
    if(past.length>100)past.shift()
    future.length=0
  }
  function commit(next,selected){
    remember();reset()
    g=next;sel=selected;tab='inspector';zoom=null
    render()
    reveal(sel)
  }
  function restore(from,to){
    if(!from.length)return
    to.push({g,sel})
    ;({g,sel}=from.pop())
    reset();zoom=null;tab='inspector'
    render();reveal(sel)
  }
  function reveal(id){
    const node=$(`[data-node="${id}"]`)
    if(!node)return
    const vp=$('#viewport'),b=node.getBoundingClientRect(),r=vp.getBoundingClientRect()
    if(b.left<r.left||b.right>r.right)vp.scrollLeft+=(b.left+b.right-r.left-r.right)/2
    if(b.top<r.top||b.bottom>r.bottom)vp.scrollTop+=(b.top+b.bottom-r.top-r.bottom)/2
  }
  function pick(id,focus=false){
    sel=id;tab='inspector'
    ui.graph();ui.sidebar();$('#side').scrollTop=0;reveal(id)
    if(focus)$(`[data-node="${id}"]`)?.focus({preventScroll:true})
  }
  function advance(action,choice){
    if(action==='reset')reset()
    else if(action==='run'){
      if(!g.nodes.some(n=>n.type==='start')){tab='checks';ui.sidebar();notice('noStart');return}
      trace=Lane.start(g)
    }else if(action==='previous')trace=timeline.pop()
    else{
      timeline.push(trace)
      trace=Lane.advance(g,trace,choice)
    }
    if(trace)pick(trace.queue[0]||trace.path.at(-1))
    else ui.graph()
    ui.consoleView()
    $('#side').scrollTop=0
    const target=$('[data-choice]')||$('#next')||$('#reset')||$('#run')
    target.focus({preventScroll:true})
  }
  function download(svg){
    const data=svg?diagram(g,{translate:tr}):JSON.stringify(g,null,2)
    const url=URL.createObjectURL(new Blob([data],{type:svg?'image/svg+xml':'application/json'}))
    const a=document.createElement('a')
    a.href=url;a.download='LXLanePalisade.'+(svg?'svg':'json')
    document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
    notice('downloaded')
  }
  $('#side').addEventListener('input',e=>{
    if(e.target.id!=='label'||!e.target.value.trim())return
    const next=structuredClone(g)
    Lane.byId(next,sel).label=e.target.value
    try{Lane.valid(next)}catch{return}
    if(!editing)remember()
    editing=true;g=next;reset()
    ui.graph();ui.consoleView()
  })
  $('#side').addEventListener('focusout',e=>{
    if(e.target.id==='label'){
      editing=false
      if(e.target.value!==Lane.byId(g,sel)?.label){e.target.value=Lane.byId(g,sel)?.label||'';notice('invalid')}
    }
  })
  $('#side').addEventListener('change',e=>{
    const id=e.target.id
    if(id!=='type'&&id!=='lane')return
    const next=structuredClone(g)
    Lane.byId(next,sel)[id]=e.target.value
    commit(next,sel)
  })
  document.addEventListener('keydown',e=>{
    if($('#dialog').open)return
    if(e.target.closest('[data-node],[data-lane]')&&['Enter',' '].includes(e.key)){
      e.preventDefault()
      if(e.target.dataset.node)pick(e.target.dataset.node,true)
      else modal.open('lanes')
    }
    if(e.target.matches('input,textarea,select'))return
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
      e.preventDefault();e.shiftKey?restore(future,past):restore(past,future)
    }
  })
  document.addEventListener('click',e=>{
    if(e.target.closest('dialog'))return
    const el=e.target.closest('button,[data-node],[data-lane]')
    if(!el||el.disabled)return
    const {id,dataset:d}=el
    if(d.node)return pick(d.node)
    if(d.lane)return modal.open('lanes')
    if(d.jump)return pick(d.jump,true)
    if(d.edge)return modal.open('editEdge',d.edge)
    if(d.choice)return advance('choose',d.choice)
    if('fix' in d)return d.fix?pick(d.fix,true):modal.open('add',d.code)
    switch(id){
      case 'en':case 'zh':language(id==='en'?'en':'zh-CN');break
      case 'undo':restore(past,future);break
      case 'redo':restore(future,past);break
      case 'import':case 'new':case 'sample':case 'lanes':case 'help':case 'rename':case 'add':case 'connect':modal.open(id);break
      case 'startAdd':case 'addFirst':modal.open('add');break
      case 'checks':case 'inspector':tab=id;ui.sidebar();$('#'+id).focus();break
      case 'delete':{
        const next=structuredClone(g)
        next.nodes=next.nodes.filter(n=>n.id!==sel)
        next.edges=next.edges.filter(r=>r.from!==sel&&r.to!==sel)
        commit(next,next.nodes[0]?.id||'');notice('updated');break
      }
      case 'in':case 'out':case 'fit':
        if(!$('#canvas>svg'))break
        zoom=id==='fit'?'fit':Math.max(.1,Math.min(2.5,Number.parseInt($('#scale').textContent||'100')/100*(id==='in'?1.2:1/1.2)))
        ui.resize();reveal(sel);break
      case 'save':case 'export':download(id==='export');break
      case 'run':case 'previous':case 'next':case 'reset':advance(id);break
    }
  })
  function reflow(){
    document.body.classList.toggle('compact',document.body.clientWidth<940)
  }
  reflow()
  render()
  new ResizeObserver(reflow).observe(document.body)
  new ResizeObserver(ui.resize).observe($('#viewport'))
function views(){
  const paths={
    new:'M12 5v14M5 12h14',sample:'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z',
    import:'M3 14v6h18v-6M12 16V3M7 8l5-5 5 5',save:'M5 3h12l4 4v14H3V3zM8 3v6h8V3M8 21v-8h8v8',
    export:'M3 15v5h18v-5M12 3v12M7 10l5 5 5-5',help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2.3c-1.5 1.2-2 1.2-2 2.7M12 17h.01',
    undo:'M8 5 3 10l5 5M4 10h10a6 6 0 0 1 6 6v3',redo:'M16 5l5 5-5 5M20 10H10a6 6 0 0 0-6 6v3',
    lanes:'M3 4h18v16H3zM3 12h18M9 4v16',edit:'m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4',
    out:'M5 12h14',fit:'M3 9V4h6M15 4h6v5M3 15v5h6M15 20h6v-5',checks:'M21 12a9 9 0 1 1-9-9M8 11l4 4 9-10',
    del:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    arrow:'M4 12h16M14 6l6 6-6 6',previous:'M20 12H4M10 6l-6 6 6 6',close:'M6 6l12 12M6 18 18 6',
    down:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6',run:'M7 4v16l13-8z',history:'M3 5v6h6M4 10a8.5 8.5 0 1 1 2 8M12 7v6l3 2',
    route:'M4 7h6a3 3 0 0 1 3 3v4a3 3 0 0 0 3 3h5M17 13l4 4-4 4M4 4a3 3 0 1 1 0 6 3 3 0 1 1 0-6',
    offline:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    inspector:'M3 6h4m5 0h9M3 18h10m5 0h3M7 4h5v4H7zM13 16h5v4h-5z',
    warn:'M12 3 2 21h20zM12 10v4m0 3h.01',reset:'M5 5h14v14H5z'
  }
  function icon(k){
    return `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="${k==='run'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[k]}"/></svg>`
  }
  function button(id,key,art='',cls='',disabled=false){
    return `<button type="button" id="${id}" class="${cls}" ${disabled?'disabled':''} title="${tr(key)}" aria-label="${tr(key)}">${art?icon(art):''}${cls.includes('square')?'':tr(key)}</button>`
  }
  function field(id,key,value,max=80){
    return `<label>${tr(key)}<input autocomplete="off" id="${id}" maxlength="${max}" value="${esc(value)}"></label>`
  }
  function select(id,key,list,val){
    return `<label>${tr(key)}<select id="${id}">${list.map(x=>`<option value="${x.id}" ${x.id===val?'selected':''}>${esc(x.label)}</option>`).join('')}</select></label>`
  }
  const types=()=>Lane.types.map(id=>({id,label:tr(id)}))
  function shell(){
    document.documentElement.lang=lang
    $('#header').innerHTML=`<div class="brand"><span aria-hidden="true">${logo}</span>LXLanePalisade</div>
      <div class="group">${button('new','new','new')}${button('sample','sample','sample')}${button('import','import','import')}</div>
      <div class="spacer"></div><div class="languages" role="group" aria-label="${tr('lang')}"><button id="en" lang="en" aria-pressed="${lang==='en'}">English</button><button id="zh" lang="zh-CN" aria-pressed="${lang==='zh-CN'}">简体中文</button></div>
      ${button('help','help','help','square')}<div class="group">${button('save','save','save','border')}${button('export','export','export','primary')}</div>`
    $('#toolbar').innerHTML=`<div class="group">${button('add','add','new','primary')}${button('lanes','lanes','lanes','border')}</div>
      <div class="group ruled">${button('undo','undo','undo','square',!past.length)}${button('redo','redo','redo','square',!future.length)}</div>
      <div class="spacer"></div>
      <div class="group zoom">${button('out','out','out','square')}<output id="scale"></output>${button('in','in','new','square')}${button('fit','fit','fit','square')}</div>`
    $('#legend').innerHTML=['start','activity','decision','parallel','end'].map(k=>`<span><i class="mark ${k}"></i>${tr(k)}</span>`).join('')+`<span class="local">${icon('offline')}${tr('offline')}</span>`
    $('#viewport').setAttribute('aria-label',g.title)
    $('#board').setAttribute('aria-label',g.title)
    $('#console').setAttribute('aria-label',tr('preview'))
  }
  function graph(){
    issues=Lane.check(g)
    const info=`${g.lanes.length} ${tr('laneCount')}  ·  ${g.nodes.length} ${tr('steps')}  ·  ${g.edges.length} ${tr('routes')}`
    $('#heading').innerHTML=`<h1>${esc(g.title)}</h1>${button('rename','rename','edit','square')}<span class="summary">${info}</span>`
    $('#canvas').innerHTML=g.nodes.length?diagram(g,{ui:true,selected:sel,trace,issues,translate:tr}):`<div class="empty">${icon('lanes')}<p>${tr('empty')}</p>${button('addFirst','add','new','primary')}</div>`
    resize()
    $('#undo').disabled=!past.length
    $('#redo').disabled=!future.length
  }
  function resize(){
    const svg=$('#canvas>svg')
    for(const id of ['#out','#in','#fit'])$(id).disabled=!svg
    if(!svg){$('#scale').textContent='—';return}
    const vp=$('#viewport')
    const {width,height}=svg.viewBox.baseVal
    const fit=Math.min((vp.clientWidth-6)/width,(vp.clientHeight-6)/height)
    const scale=zoom==='fit'?Math.min(1.4,fit):zoom??Math.max(.50,Math.min(1.4,fit))
    svg.style.width=width*scale+'px'
    svg.style.height=height*scale+'px'
    $('#scale').textContent=Math.round(scale*100)+'%'
    $('#in').disabled=scale>=2.5
    $('#out').disabled=scale<=.1
  }
  function sidebar(){
    const isCheck=tab==='checks'
    $('#side').innerHTML=`<div class="tabs">
      <button id="inspector" aria-pressed="${!isCheck}">${icon('inspector')}${tr('inspector')}</button>
      <button id="checks" aria-pressed="${isCheck}">${icon('checks')}${tr('checks')}<span id="count" class="${issues.length?'bad':''}">${issues.length}</span></button>
      </div><div id="properties"></div>`
    let html=''
    const n=Lane.byId(g,sel)
    if(isCheck){
      html=`<p class="note">${tr('checkNote')}</p>`
      if(!issues.length)html+=`<div class="allgood">${icon('checks')} ${tr('ok')}</div>`
      else html+=`<p>${tr('fixed')}</p>`+issues.map(i=>`<button class="finding" data-code="${i.code}" data-fix="${i.id||''}">${icon('warn')}<span>${i.id?`<strong>${esc(Lane.byId(g,i.id).label)}</strong>`:''}${tr(i.code)}</span></button>`).join('')
    }else if(!n){
      html=`<p>${tr(g.nodes.length?'editHint':'empty')}</p>${button('startAdd','add','new','primary')}`
    }else{
      const links=Lane.outgoing(g,sel),incoming=Lane.incoming(g,sel)
      const hint=['fork','join','merge'].includes(n.type)?n.type+'Hint':n.type==='decision'?'guardHint':''
      html=`<div class="row panelTitle"><i class="mark ${n.type}"></i><h2>${tr(n.type)}</h2><span class="spacer"></span>${button('delete','del','del','square danger')}</div>
        ${field('label','label',n.label)}${select('type','type',types(),n.type)}${select('lane','lane',g.lanes,n.lane)}
        <div class="section"><h3>${tr('outgoing')} <span>${links.length}</span></h3>
        ${links.map(e=>`<button class="edge" data-edge="${e.to}">${e.guard||n.type==='decision'?`<span class="badge">${esc(e.guard||tr('missing'))}</span>`:''}${icon('arrow')}<span>${esc(Lane.byId(g,e.to).label)}</span>${icon('edit')}</button>`).join('')||`<p>${tr('noRoutes')}</p>`}
        ${n.type!=='end'?button('connect','connect','new','border full'):''}
        ${hint?`<p class="hint">${tr(hint)}</p>`:''}</div>
        <div class="section"><h3>${tr('incoming')} <span>${incoming.length}</span></h3>
        ${incoming.map(e=>`<button class="jump" data-jump="${e.from}">${icon('route')}${esc(Lane.byId(g,e.from).label)}</button>`).join('')||`<p>${tr('noInputs')}</p>`}</div>
        <p class="note">${tr(trace?'changes':'editHint')}</p>`
    }
    $('#properties').innerHTML=html
  }
  function consoleView(){
    const n=trace&&Lane.byId(g,trace.queue[0]),live=trace?.status==='live'
    const routes=n?Lane.outgoing(g,n.id):[]
    const choice=live&&routes.length>0&&(n.type==='decision'||(n.type!=='fork'&&routes.length>1))
    const other=trace?.queue.slice(1).map(id=>Lane.byId(g,id).label).join(', ')
    const info=trace?[other&&`${tr('pending')} · ${other}`,trace.wait.length&&`${tr('wait')} · ${trace.wait.length}`].filter(Boolean).join('   '):''
    const stepNo=trace?String(trace.path.length+1).padStart(2,'0'):''
    const headline=!trace?tr('preview'):live?`${tr('step')} ${stepNo} · ${esc(n.label)}`:tr(trace.status)
    const desc=!trace?tr('intro'):live?choice?tr('choose'):esc(info||g.lanes.find(l=>l.id===n.lane).label):tr('history')+' · '+trace.path.length
    $('#console').innerHTML=`<div class="consoleBar">
      <div class="signal">${icon(trace?.status==='done'?'checks':'route')}</div>
      <div class="prompt"><h2>${headline}</h2><p>${desc}</p></div>
      <div class="actions">${!trace?button('run','run','run','bright'):button('previous','previous','previous','square',!timeline.length)+
      (choice?routes.map(r=>`<button class="choice" data-choice="${r.to}">${esc(r.guard||tr('missing'))} ${icon('arrow')} ${esc(Lane.byId(g,r.to).label)}</button>`).join(''):live?button('next','next','arrow','bright'):'')+button('reset','reset','close','square')}</div>
      </div>${trace?`<div id="trail" tabindex="0" aria-label="${tr('history')}">${trace.path.map(id=>`<span>${esc(Lane.byId(g,id).label)}</span>`).join(icon('arrow'))}${live?(trace.path.length?icon('arrow'):'')+`<b>${esc(n.label)}</b>`:''}</div>`:''}`
    const trail=$('#trail')
    if(trail)trail.scrollLeft=trail.scrollWidth
  }
  return {shell,graph,sidebar,consoleView,resize,button,field,select,types,icon}
}
function modals(){
  const {button,field,select,types,icon}=ui
  const dialog=$('#dialog')
  let mode='',edgeId='',draft=[],session=0
  const claim=()=>lang==='zh-CN'?`title | 报销审核
lane | a | 申请人
lane | b | 审核员
step | s | start | a | 开始
step | send | activity | a | 提交单据
step | d | decision | b | 合规？
step | ok | activity | b | 批准
step | no | activity | a | 收到驳回
step | m | merge | b | 汇合
step | e | end | b | 归档
route | s | send
route | send | d
route | d | ok | 是
route | d | no | 否
route | ok | m
route | no | m
route | m | e`:`title | Expense review
lane | a | Employee
lane | b | Reviewer
step | s | start | a | Start
step | send | activity | a | File claim
step | d | decision | b | Valid?
step | ok | activity | b | Approve
step | no | activity | a | Get notice
step | m | merge | b | Merge
step | e | end | b | Archive
route | s | send
route | send | d
route | d | ok | Yes
route | d | no | No
route | ok | m
route | no | m
route | m | e`
  function lanes(){
    $('#laneRows').innerHTML=draft.map((l,i)=>`<div class="laneRow">
      <label><span>${tr('lane')} ${i+1}</span><input id="name${i}" value="${esc(l.label)}" maxlength="40"></label>
      ${button('up'+i,'up','up','square',!i)}${button('down'+i,'down','down','square',i===draft.length-1)}
      ${button('remove'+i,'remove','del','square danger',draft.length===1||g.nodes.some(n=>n.lane===l.id))}</div>`).join('')
    $('#addlane').disabled=draft.length>=12
  }
  function open(key,param='',preserve=false){
    mode=key;edgeId=param
    let title=key,body='',submit='apply'
    const n=Lane.byId(g,sel)
    switch(key){
      case 'add':
        body=field('newName','label','')+select('newType','type',types(),param==='noEnd'?'end':param==='noStart'||!g.nodes.length?'start':'activity')+
          select('newLane','lane',g.lanes,n?.lane||g.lanes[0].id)+
          select('source','after',[{id:'',label:tr('none')},...g.nodes.filter(x=>x.type!=='end')],param==='noStart'?'':sel)+field('guard','guardOptional','',48)
        submit='add';break
      case 'connect':case 'editEdge':{
        const e=g.edges.find(e=>e.from===sel&&e.to===param)
        const dest=g.nodes.filter(x=>x.id===param||!Lane.outgoing(g,sel).some(r=>r.to===x.id)).map(x=>({...x,label:x.label+' · '+x.id}))
        const first=dest.find(x=>x.id!==sel&&x.type!=='start')
        body=`<p>${esc(n.label)} ${icon('arrow')}</p>`+select('target','to',dest,e?.to||first?.id)+field('guard',n.type==='decision'?'guardName':'guardOptional',e?.guard||'',48)
        if(!e)submit='connect'
        break
      }
      case 'new':case 'rename':
        if(key==='new')title='newflow'
        body=field('diagramName','title',key==='new'?tr('blank'):g.title)
        if(key==='new')body+=field('firstLane','lanename',tr('first'),40)+`<p>${tr('reversible')}</p>`
        break
      case 'sample':
        submit=''
        body=[1,2].map(i=>`<button type="button" class="example" id="example${i}"><strong>${tr('example'+i)}</strong>${tr('ex'+i)}</button>`).join('')+`<p>${tr('reversible')}</p>`
        break
      case 'import':
        title='importTitle';submit='import'
        body=`<div class="row">${button('chooseFile','file','import','border')}${button('fillExample','useText')}</div>
          <input type="file" hidden aria-label="${tr('file')}" id="file" accept=".txt,.json,text/plain,application/json">
          <p id="fileStatus" role="status">${tr('localOnly')}</p>
          <label>${tr('paste')}<textarea spellcheck="false" id="data" rows="8"></textarea></label>
          <details><summary>${tr('format')}</summary><p>${tr('formatHelp')}</p><pre>${esc(claim())}</pre><code>${Lane.types.join(' · ')}</code></details><p>${tr('reversible')}</p>`
        break
      case 'lanes':
        if(!preserve)draft=structuredClone(g.lanes)
        body=`<p>${tr('laneHelp')}</p><div id="laneRows"></div>`+button('addlane','addlane','new','border')
        break
      case 'help':
        body=`<strong>LXLanePalisade 0.1.1</strong>`+['help1','help2','help3','help4','restore','localOnly'].map(k=>`<p>${tr(k)}</p>`).join('')
        submit='';break
    }
    dialog.innerHTML=`<form id="form" novalidate><div class="row"><h2 id="modalTitle">${tr(title)}</h2><div class="spacer"></div><button id="swap" type="button">${lang==='en'?'简体中文':'English'}</button>${button('close','close','close','square')}</div>
      ${body}<div role="alert" id="error"></div>
      <div class="row foot">${key==='editEdge'?button('deleteRoute','remove','del','danger'):''}<div class="spacer"></div>${button('cancel',submit?'cancel':'close','','border')}${submit?`<button class="primary" id="apply" type="submit">${tr(submit)}</button>`:''}</div></form>`
    if(mode==='lanes')lanes()
    if(!dialog.open)dialog.showModal()
    const target=dialog.querySelector('input:not([hidden]),textarea')
    if(target){target.focus();target.select()}
  }
  function showError(err){
    const [code,line]=err.message.split(':')
    $('#error').textContent=(tr(code)||tr('invalid'))+(line?' '+line:'')
  }
  function apply(){
    try{
      let next=structuredClone(g),selected=sel
      const val=id=>$('#'+id).value
      switch(mode){
        case 'new':next={title:val('diagramName'),lanes:[{id:'a',label:val('firstLane')}],nodes:[],edges:[]};selected='';break
        case 'rename':next.title=val('diagramName');break
        case 'lanes':next.lanes=draft;break
        case 'import':next=Lane.parse(val('data'));selected=next.nodes[0]?.id||'';break
        case 'add':
          selected=uid(g.nodes,'s')
          next.nodes.push({id:selected,label:val('newName'),lane:val('newLane'),type:val('newType')})
          if(val('source'))next.edges.push({from:val('source'),to:selected,guard:val('guard')})
          break
        case 'editEdge':case 'connect':{
          const e={from:sel,to:val('target'),guard:val('guard')}
          if(mode==='connect')next.edges.push(e)
          else next.edges[next.edges.findIndex(r=>r.from===sel&&r.to===edgeId)]=e
          break
        }
        default:return
      }
      const clean=Lane.valid(next)
      dialog.close()
      commit(clean,selected)
      if(['new','import'].includes(mode))notice('updated')
    }catch(err){showError(err)}
  }
  dialog.addEventListener('submit',e=>{e.preventDefault();apply()})
  dialog.addEventListener('close',()=>session++)
  dialog.addEventListener('input',e=>{
    if(mode==='lanes'&&e.target.id.startsWith('name'))draft[Number(e.target.id.slice(4))].label=e.target.value
  })
  dialog.addEventListener('change',async e=>{
    if(e.target.id!=='file'||!e.target.files.length)return
    const file=e.target.files[0],ticket=++session
    $('#error').textContent=''
    $('#fileStatus').textContent=tr('reading')
    $('#apply').disabled=true
    try{
      if(file.size>250000)throw Error()
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      if(ticket!==session)return
      $('#data').value=text;$('#fileStatus').textContent=file.name
    }catch{
      if(ticket===session){$('#fileStatus').textContent=tr('localOnly');showError(Error('fileErr'))}
    }finally{
      if(ticket===session){$('#apply').disabled=false;e.target.value=''}
    }
  })
  dialog.addEventListener('click',e=>{
    const id=e.target.closest('button')?.id
    if(!id)return
    if(id==='cancel'||id==='close')dialog.close()
    if(id==='swap'){
      const fields=Array.from(dialog.querySelectorAll('input:not([hidden]),select,textarea')).map(x=>[x.id,x.value])
      session++
      language(lang==='en'?'zh-CN':'en')
      open(mode,edgeId,true)
      fields.forEach(([k,v])=>$('#'+k).value=v)
    }
    if(id==='chooseFile')$('#file').click()
    if(id==='fillExample'){$('#data').value=claim();$('#error').textContent=''}
    if(id.startsWith('example')){
      dialog.close()
      const first=id==='example1'
      commit(example(first?1:2),first?'stock':'d')
      notice('updated')
    }
    if(id==='deleteRoute'){
      const next=structuredClone(g)
      next.edges=next.edges.filter(r=>r.from!==sel||r.to!==edgeId)
      dialog.close();commit(next,sel)
    }
    if(id==='addlane'){
      draft.push({id:uid(draft,'l'),label:''});lanes();$('#name'+(draft.length-1)).focus()
    }
    const m=id.match(/^(up|down|remove)(\d+)$/)
    if(m){
      const i=Number(m[2]),j=m[1]==='remove'?i:i+(m[1]==='up'?-1:1)
      const row=draft.splice(i,1)[0]
      if(i!==j)draft.splice(j,0,row)
      lanes();$('#name'+Math.min(j,draft.length-1)).focus()
    }
  })
  function example(index){
    const model=index===1?Lane.sample(lang==='zh-CN'):Lane.parse(claim())
    examples.set(model,index)
    return model
  }
  return {open,example}
}
}
application()
