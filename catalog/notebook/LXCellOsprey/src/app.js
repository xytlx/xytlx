'use strict'
const {read,analyze,trace,plan,report}=require('./core')
const messages=require('./messages.json')
const host=typeof acquireVsCodeApi==='function'?acquireVsCodeApi():null
const $=selector=>document.querySelector(selector)
const all=selector=>document.querySelectorAll(selector)
const key='LXCellOsprey.lang'
let lang='en', t=messages.en, g, baseline, selected=-1, filter='all',direction='up',view='focus'
let name='', rows=[], notice='', timer, rev=0, loading=0, traceLimit=60, limit=150, back=[], choice='impact'
const paths={
 open:'M3 19V5h7l2 3h9v3M3 19l3-8h16l-3 8z',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 close:'M5 5l14 14M5 19 19 5',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
 figure:'M3 3v17h18M6 15l5-6 4 3 6-8',
 errors:'M12 3 2 21h20L12 3zm0 6v5m0 3v.2',
 heads:'M5 4v16M19 4v16M5 12h14',
 code:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
 text:'M4 5h16M4 12h16M4 19h9',
 expand:'M3 9V3h6M15 3h6v6M3 15v6h6m6 0h6v-6',
 prev:'m18 15-6-6-6 6',next:'m18 9-6 6-6-6',
 jump:'M14 4h6v6m0-6L10 14M9 5H4v15h15v-5',
 trace:'M6 8v8M6 9c0 4 12 1 12 7M9 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0zM9 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0zM21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0z',
 back:'M7 4 2 9l5 5M3 9h12a6 6 0 0 1 0 12h-3'
}
function el(tag,cls='',text){
 const n=document.createElement(tag)
 if(cls)n.className=cls
 if(text!==undefined)n.textContent=text
 return n
}
function icon(k,size=17){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('width',size);svg.setAttribute('height',size);svg.setAttribute('viewBox','0 0 24 24')
 svg.setAttribute('aria-hidden','true')
 const path=document.createElementNS(svg.namespaceURI,'path')
 for(const [a,v] of Object.entries({d:paths[k],fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round'})) path.setAttribute(a,v)
 svg.append(path);return svg
}
function label(n,v){n.title=v;n.setAttribute('aria-label',v);return n}
function button(v,click,cls='',pic){
 const b=el('button',cls)
 if(pic)b.append(icon(pic))
 else b.textContent=v
 b.onclick=click
 return label(b,v)
}
function status(id=''){
 clearTimeout(timer);notice=id
 $('#notice').hidden=!id;$('#notice').textContent=t[id]||''
 if(id && id!=='loading')timer=setTimeout(()=>status(),6000)
}
function tr(k){return t[k]||k}
function kind(c){return c.error?'errors':c.figure?'figure':c.heading?'heads':c.code?'code':'text'}
function typeName(c){
 const k=kind(c)
 return tr(({figure:'plot',errors:'error',heads:'heading',code:'codeCell'})[k]||k)
}
function title(c){return c.title||t.empty}
function tag(i){return '#'+(i+1)}
function number(c){return c.count==null?'[ ]':'['+c.count+']'}
function current(){return g?.cells[selected]}
function language(value,persist=false){
 lang=value==='zh-CN'?value:'en';t=messages[lang]
 document.documentElement.lang=lang
 $('#lang').value=lang;label($('#lang'),t.locale)
 for(const n of all('[data-icon]')){
   n.replaceChildren(icon(n.dataset.icon))
   if(n.dataset.label)n.append(el('span','',t[n.dataset.label]))
   label(n,t[n.dataset.label||n.dataset.icon])
 }
 $('#hint').textContent=host?t.noBook:t.drop
 $('#map').textContent=t.map
 label($('#search'),t.search).placeholder=t.search
 label($('#scope'),t.export);$('#planTitle').textContent=t.export
 $('#notice').textContent=t[notice]||''
 if(g){
   const offsets=['#list','#detail','#trace','#steps'].map(s=>$(s).scrollTop)
   render(false)
   ;['#list','#detail','#trace','#steps'].forEach((s,i)=>$(s).scrollTop=offsets[i])
 }
 if(persist){
   if(host)host.postMessage({type:'language',value:lang})
   else try{localStorage.setItem(key,lang)}catch{status('storage')}
 }
}
function sections(){
 const main=$('main')
 if(innerWidth>690 && view==='map')view='focus'
 main.dataset.view=view
 $('#sections').replaceChildren(...['map','focus','trace'].map(k=>{
  const b=button(t[k],()=>{view=k;sections();if(view==='map')locate()})
  b.setAttribute('aria-pressed',view===k);return b
 }))
}
function filterList(scroll=true){
 $('#filters').replaceChildren(...['all','figure','errors','heads'].map(k=>{
  const b=button(t[k],()=>{filter=k;filterList()})
  b.dataset.filter=k;b.setAttribute('aria-pressed',filter===k)
  return b
 }))
 const q=$('#search').value.trim().toLowerCase()
 const byIndex=/^#\d+$/.test(q)
 let y=0
 rows=[]
 g.cells.forEach((c,i)=>{
   if(filter!=='all' && !(filter==='figure'?c.figure:kind(c)===filter))return
   if(q && !(byIndex?tag(i)===q:(c.source+'\n'+c.output).toLowerCase().includes(q)))return
   const height=c.images.length?154:72
   rows.push({i,y,height});y+=height
 })
 $('#total').textContent=rows.length===g.cells.length?rows.length+' '+t.cells:rows.length+' / '+g.cells.length
 $('#spacer').style.height=y+'px'
 resetControl()
 if(scroll)$('#list').scrollTop=0
 paint()
}
function image(src,alt,c){
 const img=el('img')
 img.alt=alt
 img.onerror=()=>{
   if(!c.flags.includes('broken'))c.flags.push('broken')
   img.replaceWith(el('span','tag',t.broken))
   if(current()===c)flags(c)
 }
 img.src=src
 return img
}
function resetControl(){
 const reset=$('#reset')
 reset.hidden=!current() || rows.some(r=>r.i===selected)
 label(reset,t.hidden+' · '+t.clear)
 reset.textContent=t.clear+' · '+t.cell+' '+tag(selected)
 reset.onclick=()=>{filter='all';$('#search').value='';filterList();locate();$('#list').focus({preventScroll:true})}
}
function paint(){
 const list=$('#list'), top=list.scrollTop, bottom=top+list.clientHeight
 const layer=$('#spacer')
 const focused=document.activeElement?.dataset.i
 if(!rows.length){layer.replaceChildren(el('span','empty',g.cells.length?t.none:t.noCells));return}
 let a=0,b=rows.length
 while(a<b){const m=(a+b)>>1;if(rows[m].y<top-250)a=m+1;else b=m}
 const frag=document.createDocumentFragment()
 for(let j=a;j<rows.length && rows[j].y<bottom+250;j++){
   const {i,y,height}=rows[j], c=g.cells[i], k=kind(c)
   const row=button(tag(i)+' '+title(c),()=>select(i),'row')
   row.replaceChildren()
   row.dataset.i=i;row.dataset.kind=k;row.setAttribute('aria-current',selected===i)
   row.style.top=y+'px';row.style.height=(height-4)+'px'
   const meta=el('span','kind')
   meta.append(icon(k,15),el('span','',typeName(c)+(c.code?'  '+number(c):'')))
   if(c.flags.includes('stale'))meta.append(el('span','cut',t.stale))
   const text=el('div')
   text.append(el('strong','',title(c)),meta)
   row.append(el('span','index',tag(i)),text)
   if(c.images.length)row.append(image(c.images[0],t.plot+' '+tag(i),c))
   frag.append(row)
 }
 layer.replaceChildren(frag)
 if(focused)layer.querySelector('[data-i="'+focused+'"]')?.focus({preventScroll:true})
}
function locate(){
 const r=rows.find(x=>x.i===selected),list=$('#list')
 if(r && (r.y<list.scrollTop || r.y+r.height+16>list.scrollTop+list.clientHeight))
    list.scrollTop=Math.max(0,r.y-(list.clientHeight-r.height)/2)
 paint()
}
function reveal(){
 if(host && current())host.postMessage({type:'reveal',id:current().id})
}
function select(i,jump=true,remember=true){
 if(!g?.cells[i])return
 if(selected!==i && current() && remember){back.push(current().id);if(back.length>80)back.shift()}
 selected=i;traceLimit=60
 if(view==='map')view='focus'
 sections();resetControl();locate();details();links()
 $('#trace').scrollTop=0;$('#detail').scrollTop=0
 $('#export').disabled=!current().code && !g.changed.length
 if(jump)reveal()
}
function flags(c){
 $('#flags')?.replaceChildren(...c.flags.map(k=>el('span','tag',tr(k))))
}
function sourceCode(source,python){
 const pre=el('pre')
 pre.tabIndex=0
 const lines=source.split('\n')
 if(!python || source.length>60000){pre.textContent=source;return pre}
 lines.forEach((s,i)=>{
   pre.append(el('span','num',i+1))
   const re=/(#.*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b(?:import|from|as|def|class|return|for|in|if|else|while|True|False|None|with|and|or|not|try|except)\b)|(\b[\w]+(?=\())/g
   let at=0
   for(const m of s.matchAll(re)){
    pre.append(s.slice(at,m.index),el('span',m[1]?'comment':m[2]?'literal':m[3]?'keyword':'call',m[0]))
    at=m.index+m[0].length
   }
   pre.append(s.slice(at)+(i<lines.length-1?'\n':''))
 })
 return pre
}
function sheet(heading,node,c){
 const body=el('div','sheet'),bar=el('div','line')
 bar.append(el('h3','',heading))
 if(c?.code)bar.append(el('span','sub',t.cell+' '+tag(selected)))
 body.append(bar,node)
 return body
}
function details(){
 const c=current(), box=$('#focus')
 box.replaceChildren()
 if(!c){box.append(el('p','empty',t.noCells));return}
 const top=el('div','line'), tagLine=el('div','eyebrow'), tools=el('div','tools')
 tagLine.append(icon(kind(c),19),t.cell+' '+tag(selected)+'  ·  '+typeName(c))
 if(back.length)tools.append(button(t.back,()=>{
   const id=back.pop()
   select(g.cells.findIndex(x=>x.id===id),true,false)
 },'','back'))
 if(host)tools.append(button(t.jump,reveal,'','jump'))
 for(const [step,k] of [[-1,'prev'],[1,'next']]){
  const b=button(t[k],()=>select(selected+step),'',k)
  b.disabled=!g.cells[selected+step];tools.append(b)
 }
 top.append(tagLine,tools)
 const badges=el('div');badges.id='flags'
 box.append(top,el('h1','',title(c)),badges);flags(c)
 c.images.forEach((src,i)=>{
   const alt=t.plot+' '+tag(selected)+' · '+(i+1)
   const b=button(t.expand,()=>{
     const z=$('#zoom')
     z.replaceChildren(button(t.close,()=>z.close(),'icon','close'),image(src,alt,c));z.showModal()
   },'figure','expand')
   b.prepend(image(src,alt,c));box.append(b)
 })
 if(c.output)box.append(sheet(c.error?t.errors:t.result,el('pre','',c.output)))
 box.append(sheet(c.code?t.code:t.text,sourceCode(c.source,c.code && c.py),c))
 if(!c.code)return
 const evidence=el('div');evidence.id='evidence'
 const lex=el('section'),run=el('section')
 lex.append(el('h3','',t.static));run.append(el('h3','',t.history))
 const field=(container,k,v)=>{
   const p=el('p','sub',t[k]);p.append(el('code','',v||'—'));container.append(p)
 }
 field(lex,'defs',c.defs.join(', '));field(lex,'reads',c.reads.join(', '))
 if(c.missing.length)field(lex,'missing',c.missing.join(', '))
 field(run,'execution',c.count==null?t.notRecorded:number(c))
 const observed=g.up[selected].map(e=>e.name+' ← '+(e.observed==null?'?':tag(e.observed)))
 if(observed.length)field(run,'candidate',observed.join(', '))
 evidence.append(lex,run);box.append(evidence)
}
function connector(e){
 const other=tag(e.from)
 const alt=e.forward||g.cells[e.to].flags.includes('order')
 const bar=el('div','connector'+(alt?' dashed':''))
 const svg=icon('next',20),p=svg.firstChild
 p.setAttribute('d','M1 12h21m-6-6 6 6-6 6')
 if(alt)p.setAttribute('stroke-dasharray','4 2')
 bar.append(el('span','',other),svg,el('span','',tag(e.to)),el('code','',e.name))
 return bar
}
function links(){
 const box=$('#trace'),top=$('#traceTop')
 top.replaceChildren();box.replaceChildren()
 if(!current())return
 const titlebar=el('div','line')
 titlebar.append(el('h2','',t.trace),icon('trace',20))
 const tabs=el('div','tabs')
 let ids
 for(const k of ['up','down']){
  const list=trace(g,selected,k)
  if(k===direction)ids=list
  const b=button(t[k],()=>{direction=k;traceLimit=60;links();box.scrollTop=0})
  b.append(el('span','',list.length));b.dataset.dir=k;b.setAttribute('aria-pressed',direction===k);tabs.append(b)
 }
 top.append(titlebar,tabs)
 const origin=el('div','origin')
 origin.append(el('code','',tag(selected)),el('span','cut',title(current())));box.append(origin)
 if(!ids.length){box.append(el('div','empty',t.noLinks));return}
 const visited=new Set([selected])
 for(const i of ids.slice(0,traceLimit)){
   const c=g.cells[i]
   const rel=(direction==='up'?g.down[i]:g.up[i]).filter(e=>visited.has(direction==='up'?e.to:e.from))
   visited.add(i)
   const b=button(t.jump+' '+tag(i)+' '+title(c),()=>select(i),'node');b.dataset.go=i;b.replaceChildren()
   const bar=el('div','line')
   bar.append(el('code','',t.cell+' '+tag(i)),el('span','sub',t.execution+' '+number(c)))
   b.append(bar,el('strong','',title(c)))
   if(rel.length>1)b.append(el('span','via',rel.slice(1).map(e=>tag(e.from)+' → '+tag(e.to)+' · '+e.name).join(', ')))
   if(c.flags.length)b.append(el('span','via',c.flags.map(tr).join(' · ')))
   box.append(connector(rel[0]),b)
 }
 if(ids.length>traceLimit)box.append(button(t.more,()=>{traceLimit+=100;links()}))
}
function seeds(){
 if(choice==='changes')return g.changed
 if(choice==='inputs')return [selected,...trace(g,selected,'up')]
 return [selected]
}
function steps(){
 const scope=$('#scope'),box=$('#steps')
 const modes=[...(g.changed.length?['changes']:[]),...(current()?.code?['impact','inputs']:[])]
 if(!modes.length){$('#plan').close();return}
 if(!modes.includes(choice))choice=modes[0]
 scope.replaceChildren(...modes.map(k=>new Option(t[k],k)))
 scope.value=choice
 const {order,blocked}=plan(g,seeds(),choice==='inputs')
 box.replaceChildren(el('h3','',t.rerun+' · '+order.length))
 for(const [n,i] of order.slice(0,limit).entries()){
   const row=el('div','step'),c=g.cells[i], body=el('div')
   body.append(el('strong','cut',title(c)),el('div','sub',[number(c),...(c.error?[t.errors]:[]),...c.flags.map(tr)].join(' · ')))
   row.append(el('span','sub',n+1),el('code','',tag(i)),body);box.append(row)
 }
 if(order.length>limit)box.append(button(t.more,()=>{limit+=150;steps()}))
 if(blocked.length)box.append(el('h3','',t.manual),el('p','',blocked.map(tag).join(', ')))
}
function download(){
 const md=report(g,seeds(),lang,choice==='inputs')
 if(host)host.postMessage({type:'save',md,rev})
 else{
  const a=el('a')
  a.href=URL.createObjectURL(new Blob([md],{type:'text/markdown;charset=utf-8'}))
  a.download='LXCellOsprey-rerun.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 $('#plan').close()
}
function render(center=true){
 $('#blank').hidden=true;$('main').hidden=false;$('#sections').hidden=false
 $('#book').textContent=name;$('#book').title=name
 $('#export').disabled=!current()?.code && !g.changed.length
 if(g.changed.length)$('#export span').textContent=t.changes+' · '+g.changed.length
 else $('#export span').textContent=t.export
 sections();filterList(false);details();links()
 if(center)locate()
 if($('#plan').open)steps()
}
function load(data,file,revision=0){
 const saved=current()?.id
 const fresh=!host || !g
 const next=analyze(read(data),fresh?undefined:baseline)
 if(fresh){
  baseline=next;back=[];filter='all';direction='up';view='focus';$('#search').value=''
  $('#detail').scrollTop=0;$('#trace').scrollTop=0
 }
 name=file;rev=revision;g=next
 const pos=fresh?-1:g.cells.findIndex(c=>c.id===saved)
 const first=g.cells.findIndex(c=>c.figure)
 selected=pos>=0?pos:first>=0?first:g.cells.length?0:-1
 if(!fresh && pos<0)back=[]
 if($('#zoom').open)$('#zoom').close()
 render(fresh || pos<0)
 status($('#plan').open?'sourceChanged':'')
}
async function open(file){
 if(!file)return
 const token=++loading
 if(file.size>80*1024*1024)return status('big')
 status('loading')
 try{
   const data=await file.text()
   if(token===loading)load(JSON.parse(data),file.name)
 }catch{if(token===loading)status('invalid')}
}
$('#lang').onchange=e=>language(e.target.value,true)
$('#file').onchange=e=>{open(e.target.files[0]);e.target.value=''}
$('#open').onclick=$('#choose').onclick=()=>$('#file').click()
$('#search').oninput=()=>filterList()
$('#search').onkeydown=e=>{if(e.key==='Enter' && rows.length)select(rows[0].i)}
$('#list').onscroll=paint
$('#list').onkeydown=e=>{
 if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key)||!rows.length)return
 e.preventDefault()
 const pos=rows.findIndex(r=>r.i===selected)
 const j=e.key==='Home'?0:e.key==='End'?rows.length-1:Math.min(rows.length-1,Math.max(0,pos+(e.key==='ArrowUp'?-1:1)))
 select(rows[j].i)
 $('#list').focus({preventScroll:true})
}
$('#export').onclick=()=>{choice=g.changed.length?'changes':'impact';limit=150;steps();$('#plan').showModal();$('#steps').scrollTop=0}
$('#close').onclick=()=>$('#plan').close()
$('#scope').onchange=e=>{choice=e.target.value;limit=150;steps();$('#steps').scrollTop=0}
$('#save').onclick=download
$('.search').prepend(icon('search'))
window.addEventListener('resize',()=>{if(g){sections();locate()}})
if(host){
 $('#open').hidden=true;$('#choose').hidden=true
 window.addEventListener('message',({data:m})=>{
   if(m.type==='notebook'){
    if(!g)language(m.lang)
    try{load(m.book,m.file,m.rev)}catch{status('invalid')}
   }else if(m.type==='language')language(m.value)
   else if(m.type==='status')status(m.value)
 })
 host.postMessage({type:'ready'})
}else{
 let v
 try{v=localStorage.getItem(key)}catch{}
 language(v)
 window.addEventListener('storage',e=>{if(e.key===key)language(e.newValue)})
 document.addEventListener('dragover',e=>e.preventDefault())
 document.addEventListener('drop',e=>{e.preventDefault();open(e.dataTransfer.files[0])})
}
