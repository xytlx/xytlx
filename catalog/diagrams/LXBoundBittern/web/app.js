'use strict'
const $=(s,root=document)=>root.querySelector(s)
const all=(s,root=document)=>[...root.querySelectorAll(s)]
const {esc:e,types,peer}=Bittern
const key='LXBoundBittern.language',modal=$('dialog')
let lang='en',m=sample,view='map',selected={node:1},zoom=1,query='',history=[],origin='sample',popup='',timer
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
const t=k=>messages[lang][k],zh=()=>lang==='zh-CN'
const icons={
 map:'M4 4h6v6H4zM14 14h6v6h-6zM14 7h3v4M7 14v3h4',
 terms:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 links:'M9 3h10v18H5V7zM9 3v5H5m4 4h6m-6 4h6',
 review:'M12 3 2 20h20ZM12 9v4m0 3v.4',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.3 9a2.8 2.8 0 1 1 4 2.5Q12 12 12 14m0 3v.2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15.5 15.5 21 21',
 source:'m7 8-4 4 4 4m10-8 4 4-4 4m-3-12-4 16',
 export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 open:'M12 17V4m-5 5 5-5 5 5M4 15v5h16v-5',
 undo:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v3',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',fit:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 team:'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20q0-6 7-6t7 6m0-16q6 4 0 8m2 3q4 1 4 5',
 node:'M4 7 12 3l8 4v10l-8 4-8-4zM4 7l8 5 8-5m-8 5v9',
 edit:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
 arrow:'M4 12h16m-6-6 6 6-6 6',both:'M3 12h18m-5-5 5 5-5 5M8 7l-5 5 5 5',in:'M20 12H4m6-6-6 6 6 6',
 close:'M6 6l12 12M6 18 18 6',next:'M9 5l7 7-7 7',down:'M6 9l6 6 6-6',
 ok:'M4 12l5 5L20 6',link:'M10 7l2-2a5 5 0 0 1 7 7l-3 3M14 17l-2 2a5 5 0 0 1-7-7l3-3m4 7 6-6',
 trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
 dots:'M5 12h.1M12 12h.1M19 12h.1',globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q8 9 0 18-8-9 0-18'
}
const ico=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[name]||name}"/></svg>`
function btn(id,label,icon='',cls='',attrs=''){
 const title=t(label)
 return `<button id="${id}" class="${cls}" aria-label="${title}" title="${title}" ${attrs}>${icon?ico(icon):''}${cls.includes('iconOnly')?'':title}</button>`
}
const langs=id=>`<div class="langs" role="group" aria-label="${t('language')}">${['en','zh-CN'].map(k=>`<button lang="${k}" ${k===lang?'aria-pressed="true" class="on"':'aria-pressed="false" id="'+id+'"'}>${k==='en'?'English':'简体中文'}</button>`).join('')}</div>`
const note=s=>`<p class="note">${s}</p>`
const danger=s=>`<span class="alert">${ico('review',16)}${s}</span>`
const relation=c=>types[c.type][+zh()]
const chip=c=>`<b class="code">${c.type}</b>`
const arr=c=>peer(c.type)?'↔':'→'
const context=name=>m.contexts.findIndex(c=>c.name===name)
const nodeLink=i=>`<button data-go="n${i}" class="jump">${e(m.contexts[i].name)}</button>`
const missing=c=>!c.owner?.trim()
const count=(n,k)=>n+' '+(n===1&&!zh()?t(k).slice(0,-1):t(k))
function toast(msg){
 clearTimeout(timer);$('#toast').textContent=msg
 timer=setTimeout(()=>$('#toast').textContent='',2600)
}
function head(){
 document.documentElement.lang=lang
 document.title=t(view)+' · LXBoundBittern'
 const n=Bittern.warnings(m,lang).length
 $('nav').setAttribute('aria-label',t('nav'))
 $('nav').innerHTML=['map','terms','links','review'].map(k=>`<button id="${k}" ${view===k?'aria-current="page"':''}>${ico(k)}${t(k)}${k==='review'?`<b>${n}</b>`:''}</button>`).join('')
 $('#actions').innerHTML=`<button id="search" aria-label="${t('search')}" title="${t('search')}">${ico('search')}<kbd>Alt /</kbd></button>`+btn('help','help','help','iconOnly flat')+langs('language')
}
function toolbar(){
 return `<div id="toolbar"><div class="name"><div><h1 title="${e(m.title)}">${e(m.title)}</h1><span class="tag">${t(origin)}</span></div>
 <small>${count(m.contexts.length,'contextCount')} &nbsp;·&nbsp; ${count(new Set(m.contexts.filter(c=>!missing(c)).map(c=>c.owner)).size,'teamCount')} &nbsp;·&nbsp; ${count(m.contracts.length,'linkCount')}</small></div>
 <div class="row">${history.length?btn('undo','undo','undo','iconOnly'):''}${btn('model','source','source')}${btn('export','export','export','primary')}</div></div>`
}
function board(){
 const legend=[...new Set(m.contracts.map(c=>c.type))].map(k=>`<span><svg aria-hidden="true" width="28" height="12"><path d="M0 6h28" stroke="${types[k][2]}" stroke-width="3" stroke-dasharray="${types[k][3]||'none'}"/></svg><b>${k}</b> ${types[k][+zh()]}</span>`).join('')
 return `<section id="board" aria-label="${t('map')}">
 <div class="strip"><div class="row joined">${btn('addContext','addContext','plus')}${btn('addContract','addContract','link')}</div>
 <div class="row joined">${btn('minus','minus','minus','iconOnly')}<output id="scale">${Math.round(zoom*100)}%</output>${btn('plus','plus','plus','iconOnly')}${btn('fit','fit','fit','iconOnly')}</div></div>
 <div id="viewport" tabindex="0" role="region" aria-label="${t('map')}"><div id="stage">${Bittern.svg(m,lang,selected)}</div></div>
 <div class="legend">${legend||t('select')}</div></section>`
}
function detail(){
 const {node,edge}=selected
 const isNode=node!==undefined,c=isNode?m.contexts[node]:m.contracts[edge]
 const top=`<div class="detailHead"><span>${ico(isNode?'node':'link')}${t(isNode?'context':'contract')}</span>${btn('edit','edit','edit','flat')}</div>`
 const warnings=Bittern.warnings(m,lang)
 if(isNode){
  const links=m.contracts.map((v,j)=>{
   if(v.from!==c.name&&v.to!==c.name)return ''
   const out=v.from===c.name,kind=peer(v.type)?'both':out?'out':'in'
   return `<button class="connection" data-go="e${j}">${chip(v)}<span>${e(v.name)}<small>${ico(kind==='out'?'arrow':kind,16)}${e(out?v.to:v.from)}</small></span>${ico('next',16)}</button>`
  }).filter(Boolean)
  const list=c.terms.map(v=>{
   const warn=warnings.some(w=>w.members.some(x=>x.index===node&&x.term===v.name))
   return `<div class="entry"><strong>${e(v.name)}${warn?`<button class="issue" data-go="review" title="${t('risky')}" aria-label="${t('risky')}">${ico('review',16)}</button>`:''}</strong>
   <p>${e(v.definition)}</p>${v.aliases?.length?`<small>${t('alias')} · ${e(v.aliases.join(', '))}</small>`:''}</div>`
  }).join('')
  return top+`<h2>${e(c.name)}</h2><div class="owner">${missing(c)?danger(t('missing')):ico('team')+e(c.owner)}</div>
  <h3>${t('vocabulary')} <b>${c.terms.length}</b></h3>${list||note(t('empty'))}
  <h3>${t('related')} <b>${links.length}</b></h3>${links.join('')||note(t('empty'))}`
 }
 const from=m.contexts[context(c.from)],to=m.contexts[context(c.to)]
 const ends=[from,to].map((v,i)=>`<div class="end"><small>${t(peer(c.type)?i?'right':'left':i?'to':'from')}</small>${nodeLink(context(v.name))}<p>${e(v.owner||t('missing'))}</p></div>`)
 const pairs=(c.mappings||[]).map(v=>`<div class="pair"><strong>${e(v.from)} → ${e(v.to)}</strong><p>${e(v.rule||'')}</p>
 <small>${e(v.from)} · ${e(from.terms.find(x=>x.name===v.from).definition)}</small>
 <small>${e(v.to)} · ${e(to.terms.find(x=>x.name===v.to).definition)}</small></div>`)
 return top+`<h2>${e(c.name)}</h2><div class="owner">${chip(c)}${relation(c)}</div><div class="ends">${ends.join(ico(peer(c.type)?'both':'arrow'))}</div>
 <h3>${t('pairs')} <b>${pairs.length}</b></h3>${pairs.join('')||note(t('note'))}`
}
function records(){
 let heads,rows=[]
 if(view==='terms'){
  heads=['context','term','definition','alias','team']
  m.contexts.forEach((c,i)=>c.terms.forEach(v=>rows.push([nodeLink(i),'<strong>'+e(v.name)+'</strong>',e(v.definition),e(v.aliases?.join(', ')||'—'),missing(c)?danger(t('missing')):e(c.owner)])))
 }else if(view==='links'){
  heads=['contract','type','direction','pairs']
  m.contracts.forEach((c,i)=>{
   const pairs=(c.mappings||[]).map(v=>`<div class="mapping">${e(v.from)} → ${e(v.to)}<small>${e(v.rule||'')}</small></div>`)
   rows.push([`<button class="jump" data-go="e${i}">${e(c.name)}</button>`,chip(c)+' '+relation(c),nodeLink(context(c.from))+' '+arr(c)+' '+nodeLink(context(c.to)),pairs.join('')||'—'])
  })
 }else{
  heads=['review','item','context','definition']
  for(const w of Bittern.warnings(m,lang)){
   rows.push([danger(w.message),'<strong>'+e(w.label)+'</strong>',w.members.map(x=>'<div>'+nodeLink(x.index)+'</div>').join(''),w.members.map(x=>x.term?`<p><strong>${e(x.context)} · ${e(x.term)}</strong> — ${e(x.definition)}</p>`:`<button data-assign="${x.index}">${t('ownerReview')}</button>`).join('')])
  }
 }
 return `<section id="records"><div class="tableHead"><h2>${t(view)} <b>${rows.length}</b></h2>
 <label class="filter">${ico('search')}<input id="filter" value="${e(query)}" placeholder="${t('searchData')}" aria-label="${t('searchData')}"></label></div>
 ${view==='review'?note(t('reviewTip')):''}
 <div class="tableWrap" tabindex="0" role="region" aria-label="${t(view)}"><table><thead><tr>${heads.map(k=>'<th scope="col">'+t(k)+'</th>').join('')}</tr></thead>
 <tbody>${rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table>
 <p id="empty">${t(rows.length?'none':view==='review'?'clean':'empty')}</p></div></section>`
}
function filterRows(){
 let n=0
 for(const tr of all('tbody tr')){
  tr.hidden=!tr.textContent.toLowerCase().includes(query.trim().toLowerCase())
  if(!tr.hidden)n++
 }
 $('#empty').hidden=!!n
}
function rescale(){
 const stage=$('#stage')
 if(!stage)return
 const svg=$('svg',stage),v=$('#viewport'),w=+svg.getAttribute('width'),h=+svg.getAttribute('height')
 const factor=Math.min(1.3,v.clientWidth/w,v.clientHeight/h)
 svg.style.width=w*factor*zoom+'px';svg.style.height=h*factor*zoom+'px'
 $('#scale').textContent=Math.round(zoom*100)+'%'
 $('#minus').disabled=zoom<=0.5;$('#plus').disabled=zoom>=10
}
function render(){
 head()
 $('main').innerHTML=`<div id="work">${toolbar()}${view==='map'?board():records()}</div>${view==='map'?`<aside id="detail" aria-label="${t('panel')}">${detail()}</aside>`:''}`
 if(view==='map')rescale()
 else filterRows()
}
function go(code){
 if(['map','review','links','terms'].includes(code)){
  query='';view=code;render();$('#'+code).focus();return
 }
 selected=code[0]==='n'?{node:+code.slice(1)}:{edge:+code.slice(1)}
 if(view!=='map'){view='map';query='';render()}
 else{
  $('#stage').innerHTML=Bittern.svg(m,lang,selected)
  $('#detail').innerHTML=detail();$('#detail').scrollTop=0;rescale()
 }
 const target=$('[aria-pressed=true]')
 target.focus({preventScroll:true})
 target.scrollIntoView({block:'nearest',inline:'nearest'})
}

let draft,idx,initial,returnTo,readId=0,commands=[]
const clone=v=>structuredClone(v)
const parseJson=s=>JSON.parse(s)
const json=v=>JSON.stringify(v,null,2)
const input=(id,label,value='')=>`<label>${t(label)}<input id="${id}" value="${e(value)}" autocomplete="off"></label>`
const select=(id,label,items,value)=>`<label>${t(label)}<select id="${id}">${items.map(([v,label])=>`<option value="${e(v)}" ${v===value?'selected':''}>${e(label)}</option>`).join('')}</select></label>`
function pull(){
 if(popup==='model')draft.raw=$('#raw').value
 if(popup==='new')draft.title=$('#title').value
 if(['new','editContext','addContext'].includes(popup)){
  draft.name=$('#name').value;draft.owner=$('#owner').value
  draft.terms=all('.termRow').map(row=>({
   at:+row.dataset.at,name:$('input',row).value,definition:$('.def',row).value,lines:$('textarea',row).value
  }))
 }
 if(['addContract','editContract'].includes(popup)&&$('#name')){
  draft.name=$('#name').value
  for(const k of ['from','to','type'])draft[k]=$('#'+k).value
  draft.mappings=all('.pairRow').map(row=>({
   from:$('select',row).value,to:all('select',row)[1].value,rule:$('input',row).value
  }))
 }
 if(popup==='search')draft.query=$('#finder').value
}
const fresh=()=>({at:-1,name:'',definition:'',lines:''})
function open(kind,i){
 idx=i;popup=kind;returnTo=document.activeElement
 draft={}
 if(kind==='model')draft={raw:json(m),sample:origin==='sample'}
 if(['addContext','editContext','new'].includes(kind)){
  const c=m.contexts[i]
  draft={title:'',name:c?.name||'',owner:c?.owner||'',terms:(c?.terms||[]).map((v,at)=>({at,name:v.name,definition:v.definition,lines:(v.aliases||[]).join('\n')}))}
 }
 if(kind==='addContract'||kind==='editContract'){
  const a=m.contexts[selected.node||0].name
  const c=m.contracts[i]
  draft=c?{...clone(c),mappings:clone(c.mappings||[]).map(x=>({...x,rule:x.rule||''}))}:{name:'',from:a,to:m.contexts.find(v=>v.name!==a)?.name,type:'ACL',mappings:[]}
 }
 if(kind==='search'){
  draft.query=''
  commands=all('header button,main button:not(.issue)').filter(b=>!b.disabled&&b.isConnected).map(b=>({b,s:b.getAttribute('aria-label')||b.innerText.replace(/\n/g,' ')}))
 }
 initial=json(draft)
 draw()
 modal.showModal()
 $('#finder,#raw,#title,#name',modal)?.focus()
}
function form(){
 if(popup==='model')return `<div class="row wrap">${btn('open','open','open')}<input type="file" accept=".json,application/json" id="file" hidden aria-label="${t('file')}">${btn('load','load','undo')}${btn('new','new','plus')}</div>
 ${note(t('draft'))}<label>${t('format')}<textarea spellcheck="false" id="raw">${e(draft.raw)}</textarea></label>${note(t('sourceInfo')+' '+t('limits'))}`
 if(popup==='export')return note(t('exportTip'))+['svg','csv1','csv2','json'].map(k=>btn(k,k,k==='svg'?'map':k==='json'?'source':k==='csv2'?'links':'terms','option')).join('')
 if(popup==='help')return ['guide1','guide2','guide3','guide4','limits'].map(k=>'<p>'+t(k)+'</p>').join('')+'<p><kbd>Alt /</kbd> '+t('search')+' · '+t('hint')+'</p>'+Object.entries(types).map(([k,v])=>`<p><b class="code">${k}</b> ${v[+zh()]}</p>`).join('')
 if(popup==='search')return `<input id="finder" type="search" aria-label="${t('search')}" placeholder="${t('search')}" value="${e(draft.query)}">${note(t('hint'))}<div id="results"></div>`
 if(['new','editContext','addContext'].includes(popup)){
  const rows=draft.terms.map((v,j)=>`<fieldset class="termRow" data-at="${v.at}"><legend>${t('term')} ${j+1}</legend>
  <div class="fields">${input('term'+j,'term',v.name)}<label>${t('aliasesTip')}<textarea rows="2">${e(v.lines)}</textarea></label></div>
  <label>${t('definition')}<input class="def" value="${e(v.definition)}"></label>
  ${btn('remove'+j,'remove','trash','flat small')}</fieldset>`).join('')
  return (popup==='new'?note(t('titleHelp'))+input('title','title',draft.title):'')+
   `<div class="fields">${input('name','context',draft.name)}${input('owner','team',draft.owner)}</div>${popup==='editContext'?note(t('changeTip')):''}
   ${rows}${btn('addTerm','addTerm','plus','',draft.terms.length===24?'disabled':'')}`
 }
 if(m.contexts.length<2)return note(t('addFirst'))
 const ns=m.contexts.map(c=>[c.name,c.name])
 const sides=['from','to'].map(k=>[['',t('choose')],...m.contexts[context(draft[k])].terms.map(v=>[v.name,v.name])])
 const ok=sides.every(v=>v.length>1)
 return input('name','contract',draft.name)+select('type','type',Object.entries(types).map(([k,v])=>[k,k+' · '+v[+zh()]]),draft.type)+
 `<div class="fields">${select('from',peer(draft.type)?'left':'from',ns,draft.from)}${select('to',peer(draft.type)?'right':'to',ns,draft.to)}</div>
 <h3>${t('pairs')}</h3>${draft.mappings.map((v,j)=>`<fieldset class="pairRow"><legend>${j+1}</legend>
 <div class="fields">${select('src'+j,'origin',sides[0],v.from)}${select('dest'+j,'target',sides[1],v.to)}</div>
 ${input('rule'+j,'rule',v.rule)}${btn('remove'+j,'remove','trash','flat small')}</fieldset>`).join('')}
 ${ok?btn('addPair','addPair','plus','',draft.mappings.length>=24?'disabled':''):note(t('chooseBoth'))}`
}
function find(){
 const list=commands.map(({s},i)=>s.toLowerCase().includes(draft.query.toLowerCase().trim())?`<button class="option" data-command="${i}">${e(s)}</button>`:'').join('')
 $('#results').innerHTML=list||note(t('none'))
}
function draw(){
 const canApply=!['export','help','search'].includes(popup)&&!(popup==='addContract'&&m.contexts.length<2)
 const del=popup==='editContext'?'deleteContext':popup==='editContract'?'deleteContract':''
 modal.className=popup
 modal.innerHTML=`<div class="modHead"><h2 id="caption">${t(popup==='model'?'source':popup)}</h2>${langs('switch')}${btn('close','close','close','flat iconOnly')}</div>
 <div id="body">${form()}</div>
 <div id="error" role="alert"></div>${canApply?`<div class="modFoot">${del?btn('delete',del,'trash','flat'):''}<span></span>${btn('cancel','cancel')}${btn('apply',popup==='new'?'create':popup==='model'?'apply':'save','ok','primary')}</div>`:''}`
 if(popup==='search')find()
}
function redraw(id){
 const scroll=$('#body').scrollTop
 draw();$('#body').scrollTop=scroll
 if(id)$('#'+id)?.focus()
}
function close(force=false){
 if(!force&&$('#apply')){
  pull()
  if(json(draft)!==initial&&!confirm(t('sampleLost')))return false
 }
 readId++;popup='';modal.close();modal.innerHTML='';returnTo?.focus()
 return true
}
function error(msg){$('#error').textContent=msg}
function commit(next,sel,src='mine'){
 Bittern.validate(next,lang)
 history.push({m,selected,origin,zoom})
 if(history.length>15)history.shift()
 m=next;selected=sel;origin=src
 close(true);view='map';zoom=1;query='';render();toast(t('done'))
}
function apply(){
 pull()
 try{
  if(popup==='model'){
   if(Bittern.size(draft.raw)>1048576)return error(t('jsonLimit'))
   const v=parseJson(draft.raw)
   return commit(v,{node:0},draft.sample&&json(v)===json(sample)?'sample':'mine')
  }
  const next=clone(m)
  if(['addContract','editContract'].includes(popup)){
   const i=idx??next.contracts.length
   next.contracts[i]=clone(draft)
   return commit(next,{edge:i})
  }
  const i=idx??next.contexts.length
  const {name,owner,terms}=draft
  const c={name,owner,terms:terms.map(v=>({name:v.name,definition:v.definition,aliases:v.lines.split('\n').filter(s=>s.trim())}))}
  if(popup==='new')return commit({title:draft.title,contexts:[c],contracts:[]},{node:0})
  const prev=m.contexts[i]
  if(prev)for(const link of next.contracts)for(const side of ['from','to']){
   if(link[side]!==prev.name)continue
   link[side]=name
   for(const pair of link.mappings||[]){
    const at=prev.terms.findIndex(v=>v.name===pair[side])
    const replacement=terms.find(v=>v.at===at)
    if(!replacement)return error(t('badRef'))
    pair[side]=replacement.name
   }
  }
  next.contexts[i]=c
  commit(next,{node:i})
 }catch(err){error(err instanceof SyntaxError?t('invalid'):err.message.startsWith('model')?err.message:t('unknown'))}
}
function remove(){
 const next=clone(m)
 if(popup==='editContext'){
  if(next.contexts.length===1)return error(t('last'))
  const [c]=next.contexts.splice(idx,1)
  next.contracts=next.contracts.filter(v=>v.from!==c.name&&v.to!==c.name)
 }else next.contracts.splice(idx,1)
 if(confirm(t('confirm')))commit(next,{node:0})
}
function download(k){
 const r=Bittern.map(m,lang)
 const [suffix,data,type]={
  svg:['map.svg',r.svg,'image/svg+xml'],csv1:['terms.csv','\uFEFF'+r.termsCsv,'text/csv'],
  csv2:['contracts.csv','\uFEFF'+r.contractsCsv,'text/csv'],json:['model.json',json(m)+'\n','application/json']
 }[k]
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type:type+';charset=utf-8'}))
 a.download='LXBoundBittern-'+suffix;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 close(true);toast(t('downloaded'))
}

function language(){
 const scroll=['#viewport','#detail','.tableWrap','#body'].map(s=>[s,$(s)?.scrollLeft,$(s)?.scrollTop])
 if(popup)pull()
 lang=zh()?'en':'zh-CN'
 toast('')
 try{localStorage.setItem(key,lang)}catch{toast(t('stored'))}
 render()
 if(popup){draw();$('dialog .langs .on').focus()}
 else $('header .langs .on').focus()
 for(const [s,x,y] of scroll)$(s)?.scrollTo(x,y)
}
function refocus(v){
 const b=commands[v]?.b
 close(true);b?.focus()
}
document.addEventListener('click',event=>{
 const target=event.target.closest('button,[data-node],[data-edge]')
 if(!target)return
 const {id,dataset:d}=target
 if(d.node!==undefined)return go('n'+d.node)
 if(d.edge!==undefined)return go('e'+d.edge)
 if(d.go)return go(d.go)
 if(d.assign!==undefined)return open('editContext',+d.assign)
 if(d.command!==undefined)return refocus(d.command)
 if(['language','switch'].includes(id))return language()
 if(['map','terms','review','links'].includes(id))return go(id)
 if(['model','help','export','addContext','addContract','search'].includes(id))return open(id)
 if(id==='edit')return selected.node!==undefined?open('editContext',selected.node):open('editContract',selected.edge)
 if(id==='cancel'||id==='close')return close()
 if(id==='apply')return apply()
 if(id==='delete')return remove()
 if(id==='undo'){
  const old=history.pop()
  ;({m,selected,origin,zoom}=old)
  render();toast(t('undone'));return
 }
 if(['plus','minus','fit'].includes(id)){
  const v=$('#viewport'),cx=(v.scrollLeft+v.clientWidth/2)/v.scrollWidth,cy=(v.scrollTop+v.clientHeight/2)/v.scrollHeight
  zoom=id==='fit'?1:Math.max(.5,Math.min(10,zoom+(id==='plus'?1:-1)*(zoom>2?.5:.25)))
  rescale();v.scrollTo(cx*v.scrollWidth-v.clientWidth/2,cy*v.scrollHeight-v.clientHeight/2);return
 }
 if(['svg','csv1','csv2','json'].includes(id))return download(id)
 if(id==='open')return $('#file').click()
 if(id==='load'||id==='new'){
  pull()
  if(draft.raw!==initialRaw()&&!confirm(t('draftLoss')))return
  if(id==='new'){readId++;popup='';modal.close();open('new');return}
  draft.raw=json(sample);draft.sample=true;redraw('raw');return
 }
 if(id==='addTerm'||id==='addPair'||id.startsWith('remove')){
  pull()
  if(id==='addTerm'){draft.terms.push(fresh());return redraw('term'+(draft.terms.length-1))}
  if(id==='addPair'){draft.mappings.push({from:'',to:'',rule:''});return redraw('src'+(draft.mappings.length-1))}
  ;(draft.terms||draft.mappings).splice(+id.slice(6),1);redraw()
 }
})
const initialRaw=()=>JSON.parse(initial).raw
document.addEventListener('input',ev=>{
 const {id,value}=ev.target
 if(id==='filter'){query=value;filterRows()}
 if(id==='finder'){draft.query=value;find()}
 if(id==='raw'){readId++;error('')}
})
document.addEventListener('change',async ev=>{
 const {id,files}=ev.target
 if(['type','from','to'].includes(id)){
  pull()
  if(id!=='type')for(const v of draft.mappings)v[id]=''
  redraw(id);return
 }
 if(id!=='file'||!files.length)return
 const file=files[0];ev.target.value=''
 if(file.size>1048576)return error(t('tooLarge'))
 pull()
 if(draft.raw!==initialRaw()&&!confirm(t('draftLoss')))return
 const request=++readId
 error(t('busy'))
 try{
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
  if(request!==readId)return
  draft.raw=text;draft.sample=false;redraw('raw')
 }catch{if(request===readId)error(t('readFail'))}
})
modal.addEventListener('cancel',ev=>{ev.preventDefault();close()})
document.addEventListener('keydown',ev=>{
 if(ev.isComposing)return
 const target=ev.target
 if(ev.altKey&&(ev.code==='Slash'||ev.key==='/')&&!popup){ev.preventDefault();open('search')}
 if(target.id==='finder'&&ev.key==='Enter'){
  ev.preventDefault()
  const first=$('[data-command]')
  if(first)refocus(first.dataset.command)
 }
 if(target.matches('[data-node],[data-edge]')&&[' ','Enter'].includes(ev.key)){
  ev.preventDefault();target.dispatchEvent(new MouseEvent('click',{bubbles:true}))
 }
})
window.addEventListener('resize',rescale)
render()
