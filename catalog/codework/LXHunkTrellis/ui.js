'use strict'
;(()=>{
const $=s=>document.querySelector(s)
const host=typeof acquireVsCodeApi==='function' ? acquireVsCodeApi() : null
const key='LXHunkTrellis.lang'
let lang='en',files=[],hunks=[],decisions=[],history=[],current=0,label='',demo=false
let problem='',timer,folded=new Set(),busy=false
if(!host)try{if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'}catch{}
const t=(k,args={})=>messages[lang][k].replace(/\{(\w+)\}/g,(_,name)=>args[name])
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
 folder:'M3 18V5h7l2 3h9v3H6l-3 8h16l3-8',
 paste:'M8 5H5v16h14V5h-3 M9 3h6v4H9z M9 12h6 M9 16h4',
 undo:'M9 5 3 11l6 6 M4 11h10q7 0 7 8',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9c0-5 8-4 6 0-1 2-3 2-3 5M12 17v.1',
 shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8 12l3 3 5-6',
 eye:'M2 12Q12-3 22 12 12 27 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 close:'M6 6l12 12M18 6 6 18',right:'M9 6l6 6-6 6',left:'M15 6l-6 6 6 6',down:'M5 9l7 7 7-7',
 keep:'M4 12l5 5L20 6',defer:'M8 6v12 M16 6v12',pending:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 gap:'M7 6l5-4 5 4M12 2v6m-5 10 5 4 5-4M12 22v-6M3 12h18',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',all:'M2 12l4 4L16 6M10 14l3 3 9-10',
 list:'M4 5h16M4 12h16M4 19h16'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
function notice(k,hold=false){
 clearTimeout(timer)
 $('#notice').textContent=k?t(k):''
 if(k&&!hold)timer=setTimeout(()=>notice(''),2700)
}
function warn(k=''){
 problem=k
 $('#warning').hidden=!k
 $('#issue').textContent=k?t(k):''
}
function translate(){
 document.documentElement.lang=lang
 for(const e of document.querySelectorAll('[data-label]')){
   e.title=t(e.dataset.label);e.setAttribute('aria-label',e.title)
 }
 for(const e of document.querySelectorAll('[data-i],[data-t]')){
   e.innerHTML=(e.dataset.i?icon(e.dataset.i):'')+(e.dataset.t?t(e.dataset.t):'')
 }
 for(const id of ['en','zh']) $('#'+id).setAttribute('aria-pressed',String(lang.startsWith(id)))
 $('#guide').innerHTML=[host?'hostGuide':'g1','g2','g3','g4','g5'].map(k=>'<p>'+t(k)+'</p>').join('')
 $('#paste').hidden=!!host
 warn(problem)
}
const stateName={keep:'kept',defer:'deferred',pending:'pending'}
function stats(items){
 let a=0,d=0
 for(const h of items){a+=h.add;d+=h.del}
 return '<span class="stats"><span class="plus">+'+a+'</span><span class="minus">−'+d+'</span></span>'
}
function tag(path){
 const ext=path.split('.').pop().toLowerCase()
 const label=['ts','js','py','md','rs','go','css'].includes(ext)?ext:'other'
 return '<span aria-hidden="true" class="type '+label+'">'+(label==='other'?'&lt;&gt;':label.toUpperCase())+'</span>'
}
function fileName(path){
 const pos=path.lastIndexOf('/')+1
 return [esc(path.slice(0,pos)),esc(path.slice(pos))]
}
function info(){
 const ids=hunks.filter(h=>decisions[h.id]==='keep')
 const d=decisions.filter(x=>x==='defer').length, n=ids.length
 $('#undo').disabled=!history.length||busy
 $('#preview').disabled=$('#save').disabled=!n||busy
 $('#selection').innerHTML=n?t(hunks.length===1?'oneChosen':'chosen',{n,total:hunks.length})+stats(ids):t('emptyChoice')
 $('#progress').innerHTML='<div class="row"><strong>'+t('progress')+'</strong><span class="muted">'+(d+n)+' / '+hunks.length+'</span></div>'+
   '<div class="track">'+decisions.map(k=>'<span class="'+k+'"></span>').join('')+'</div>'+
   ['keep','defer','pending'].map((k,i)=>'<div class="meterText"><span class="dot '+k+'"></span>'+t(stateName[k])+'<b>'+[n,d,hunks.length-n-d][i]+'</b></div>').join('')
 for(const el of document.querySelectorAll('[data-jump]')){
   const state=decisions[+el.dataset.jump]
   el.lastElementChild.innerHTML=icon(state)+t(stateName[state])
   el.lastElementChild.className=state+'State'
 }
 for(const el of document.querySelectorAll('[data-decide]')){
   el.setAttribute('aria-pressed',String(decisions[el.dataset.id]===el.dataset.decide))
 }
 if($('#all'))$('#all').disabled=files[current].hunks.every(h=>decisions[h.id]==='keep')
}
function index(){
 $('#source').innerHTML='<strong title="'+esc(label)+'">'+esc(label)+'</strong>'+(demo?'<small>'+t('sample')+'</small>':'')+
   (host?'':'<button id="sample" title="'+t('reset')+'" aria-label="'+t('reset')+'">'+icon('reset')+'</button>')
 $('#meta').innerHTML=t(hunks.length===1?'oneHunk':'hunks',{n:hunks.length})+stats(hunks)
 $('#total').textContent=files.length
 $('#files').innerHTML=files.map((f,i)=>{
   const [dir,base]=fileName(f.path)
   return '<button class="file" data-file="'+i+'" title="'+esc(f.path)+'" aria-current="'+(i===current)+'">'+tag(f.path)+
    '<span class="fname"><span>'+base+'</span><small>'+(dir||'./')+'</small></span>'+stats(f.hunks)+'</button>'+
    (i!==current?'':f.hunks.map(h=>'<button class="navh" data-jump="'+h.id+'"><span>'+t('lines',{a:h.a||h.b,b:h.a?Math.max(h.a,h.a+h.ac-1):h.bc})+'</span><span></span></button>').join(''))
 }).join('')
}
function highlight(s){
 return esc(s).replace(/\b(export|function|const|let|return|if|else|import|from|new|class|async|def|await|true|false|null)\b|\b\d[\d_]*\b|\b[A-Za-z_$]\w*(?=\()/g,
  (token,keyword)=>'<span class="'+(keyword?'kw':/^\d/.test(token)?'num':'fn')+'">'+token+'</span>')
}
function code(h){
 let a=h.a,b=h.b
 return h.rows.map(row=>{
   const sign=row[0],cls=sign==='+'?'add':sign==='-'?'del':''
   if(sign==='\\')return '<div class="line"><i></i><i></i><b>\\</b><code>'+t('eof')+'</code></div>'
   const text=row.slice(1).replace(/\r$/,'')
   return '<div class="line '+cls+'"><i>'+(sign==='+'?'':a++)+'</i><i>'+(sign==='-'?'':b++)+'</i><b>'+sign+'</b><code>'+(cls?esc(text):highlight(text))+'</code></div>'
 }).join('')
}
function body(){
 const file=files[current]
 const jump=(k,i)=>'<button data-file="'+i+'" aria-label="'+t(k)+'" title="'+t(k)+'" '+(!files[i]?'disabled':'')+'>'+icon(k==='prev'?'left':'right')+'</button>'
 $('#filebar').innerHTML='<button id="toggle" aria-label="'+t('showFiles')+'">'+icon('list')+'</button>'
 if(!file){$('#review').textContent=t('noData');return}
 const [dir,base]=fileName(file.path)
 $('#filebar').innerHTML+='<div class="path">'+tag(file.path)+'<div><span>'+dir+'</span><strong>'+base+'</strong></div></div>'+
   '<span class="kind">'+t(file.kind)+'</span>'+stats(file.hunks)+'<button id="all">'+icon('all')+t('all')+'</button><div class="jump">'+jump('prev',current-1)+jump('next',current+1)+'</div>'
 $('#review').innerHTML=file.hunks.map((h,i)=>{
   const prev=file.hunks[i-1],gap=prev?h.start-prev.start-prev.ac:0
   const action=k=>'<button class="'+k+'" data-decide="'+k+'" data-id="'+h.id+'">'+icon(k)+t(k)+'</button>'
   return (i?'<div class="gap">'+icon('gap')+t(gap===1?'oneOmitted':'omitted',{n:gap})+'</div>':'')+
    '<section class="hunk" id="h'+h.id+'" aria-labelledby="title'+h.id+'"><div class="hhead">'+
    '<button class="fold" data-fold="'+h.id+'" aria-label="'+t('fold')+'" aria-expanded="'+!folded.has(h.id)+'">'+icon('down')+'</button>'+
    '<strong id="title'+h.id+'">'+t('hunk',{n:i+1})+'</strong><span class="range" title="'+esc(h.head)+'">'+esc(h.head)+'</span>'+
    '<div class="choice">'+action('defer')+action('keep')+'</div></div>'+
    '<div class="code" tabindex="0" '+(folded.has(h.id)?'hidden':'')+'><div class="lines">'+code(h)+'</div></div></section>'
 }).join('')
}
function render(preserve=false){
 const old=$('#review').scrollTop, scroll=[...document.querySelectorAll('.code')].map(el=>el.scrollLeft)
 index();body();info()
 $('#review').scrollTop=preserve?old:0
 if(preserve)document.querySelectorAll('.code').forEach((el,i)=>{el.scrollLeft=scroll[i]||0})
}
function locale(next,persist=false){
 lang=next==='zh-CN'?'zh-CN':'en'
 notice('');translate();render(true)
 if(persist){
   if(host)host.postMessage({type:'lang',lang})
   else try{localStorage.setItem(key,lang)}catch{notice('pref')}
 }
}
function load(text,name,isDemo=false){
 const parsed=Trellis.parse(text)
 if(history.length&&!host&&!confirm(t('replace')))return false
 files=parsed;current=0;label=name;demo=isDemo
 hunks=files.flatMap(f=>f.hunks)
 decisions=hunks.map(()=> 'pending');history=[];folded.clear()
 warn();notice('');render();$('nav').classList.remove('visible')
 return true
}
const errorKey=e=>['syntax','size','empty','unsupported','binary','unsafe'].includes(e.message)?e.message:'readError'
function choose(items,k){
 if(busy)return
 const changes=items.filter(i=>decisions[i]!==k).map(i=>[i,decisions[i]])
 if(!changes.length)return
 history.push({changes,current})
 for(const [i] of changes)decisions[i]=k
 notice('');info()
}
function undo(){
 if(!history.length||busy)return
 const step=history.pop()
 for(const [i,state] of step.changes)decisions[i]=state
 if(current!==step.current){current=step.current;render()}else info()
 notice('undoDone')
}
const selection=()=>hunks.filter(h=>decisions[h.id]==='keep').map(h=>h.id)
function save(){
 if(!selection().length||busy)return
 $('dialog').close()
 if(host){
   busy=true;info();notice('saveWait',true)
   host.postMessage({type:'save',ids:selection()})
 }else{
   const url=URL.createObjectURL(new Blob([Trellis.exportPatch(files,selection())],{type:'text/plain;charset=utf-8'}))
   const a=document.createElement('a')
   a.href=url;a.download='reviewed.patch';a.click()
   setTimeout(()=>URL.revokeObjectURL(url),30000)
   notice('exported')
 }
}
function dialog(id,title){
 for(const box of ['guide','entry','result'])$('#'+box).hidden=box!==id
 $('#title').textContent=t(title)
 $('dialog').showModal()
 if(id==='entry')$('#input').focus()
}
$('#picker').onchange=async e=>{
 const f=e.target.files[0]
 if(!f)return
 e.target.value=''
 busy=true;info();notice('reading',true);warn()
 try{
  if(f.size>Trellis.limit)throw Error('size')
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
  if(load(text,f.name))notice('ready')
  else notice('')
 }catch(e){warn(errorKey(e));notice('')}
 finally{busy=false;info()}
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('button')
 if(!btn || btn.disabled)return
 const {file,jump,fold,decide,id}=btn.dataset
 if(file!==undefined||jump!==undefined){
   $('nav').classList.remove('visible')
   if(file!==undefined){
     current=+file;render()
     const target='#h'+files[current].hunks[0].id+' .fold'
     $(target)?.focus({preventScroll:true})
   }else{
     const el=$('#h'+jump)
     el.querySelector('button').focus({preventScroll:true});el.scrollIntoView({block:'start'})
   }
 }else if(fold!==undefined){
   if(folded.has(+fold))folded.delete(+fold);else folded.add(+fold)
   btn.setAttribute('aria-expanded',String(!folded.has(+fold)))
   $('#h'+fold+' .code').hidden=folded.has(+fold)
 }else if(decide)choose([+id],decisions[id]===decide?'pending':decide)
 else switch(btn.id){
  case 'en':locale('en',true);break
  case 'zh':locale('zh-CN',true);break
  case 'toggle':$('nav').classList.add('visible');$('#hide').focus();break
  case 'hide':$('nav').classList.remove('visible');$('#toggle').focus();break
  case 'sample':if(!busy)load(sample,'route-time.patch',true);break
  case 'all':choose(files[current].hunks.map(h=>h.id),'keep');break
  case 'undo':undo();break
  case 'open':if(!busy){if(host)host.postMessage({type:'open'});else $('#picker').click()}break
  case 'paste':if(!busy){$('#entryError').textContent='';dialog('entry','paste')}break
  case 'load':
   try{if(load($('#input').value,'pasted.diff')){$('dialog').close();$('#input').value=''}}
   catch(e){$('#entryError').textContent=t(errorKey(e))}
   break
  case 'help':dialog('guide','guide');break
  case 'dismiss':warn();break
  case 'close':$('dialog').close();break
  case 'preview':$('#output').textContent=Trellis.exportPatch(files,selection());dialog('result','preview');break
  case 'saveCopy':case 'save':save();break
 }
})
document.addEventListener('keydown',e=>{
 if(!$('dialog').open && (e.ctrlKey||e.metaKey) && !e.shiftKey && e.key.toLowerCase()==='z'){
  e.preventDefault();undo()
 }
})
if(host){
 window.addEventListener('message',e=>{
   const m=e.data
   if(m.type==='init'){
     locale(m.lang)
     try{load(m.text,m.name)}catch(e){warn(errorKey(e))}
   }
   if(m.type==='lang')locale(m.lang)
   if(m.type==='pref')notice('pref')
   if(m.type==='status'){busy=false;info();warn(m.key==='filename'?m.key:'');notice(m.key==='filename'?'':m.key)}
 })
 host.postMessage({type:'ready'})
}else{translate();load(sample,'route-time.patch',true)}
})()
