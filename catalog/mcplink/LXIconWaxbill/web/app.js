'use strict'
const $=id=>document.getElementById(id)
const {MAX_INPUT,MAX_PNG,MAX_ITEMS}=Waxbill
let lang='en'
try{if(localStorage.getItem('lxiw.language')==='zh-CN')lang='zh-CN'}catch{}
const t=key=>words[lang][key]||Waxbill.msg(key,lang)
const paths={
  search:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.01',
  undo:'M4 4v6h6M4 10a9 9 0 1 1 2 9',
  clear:'M4 7h16M7 12h10M10 17h4',
  upload:'M12 16V3m-6 6 6-6 6 6M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  up:'M12 20V4m-7 7 7-7 7 7',down:'M12 4v16m-7-7 7 7 7-7',
  replace:'M4 9a8.5 8.5 0 0 1 16-1M20 3v6h-6M20 15a8.5 8.5 0 0 1-16 1M4 21v-6h6',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  plus:'M4 12h16M12 4v16',
  light:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  dark:'M21 14A9 9 0 1 1 10 3a8 8 0 0 0 11 11Z',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  report:'M5 2h10l4 4v16H5zM14 3v5h4M8 15l2 2 5-5',
  copy:'M9 8h12v13H9zM5 16H3V3h12v2',
  download:'M12 15V2m-5 8 5 5 5-5M3 16v5h18v-5',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  ok:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
  alert:'M12 3 1 21h22L12 3ZM12 10v4m0 3h.01'
}
function symbol(key){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
  for(const [name,v] of Object.entries({d:paths[key],stroke:'currentColor','stroke-linecap':'round','stroke-linejoin':'round','stroke-width':1.75,fill:'none'})) path.setAttribute(name,v)
  svg.append(path);return svg
}
function el(tag,cls='',text=''){
  const node=document.createElement(tag);node.className=cls;node.textContent=text;return node
}
function label(node,text){node.title=text;node.setAttribute('aria-label',text)}
function press(node,on){node.setAttribute('aria-pressed',String(on))}
function image(src,alt=''){
  const img=new Image();img.alt=alt;img.src=src;return img
}
function localize(){
  document.documentElement.lang=lang
  document.title='LXIconWaxbill · '+t('title')
  document.querySelectorAll('[data-t]').forEach(e=>{e.textContent=t(e.dataset.t)})
  document.querySelectorAll('[data-a]').forEach(e=>label(e,t(e.dataset.a)))
  document.querySelectorAll('[data-i]').forEach(e=>{if(!e.querySelector('svg')) e.prepend(symbol(e.dataset.i))})
  press($('en'),lang==='en');press($('zh'),lang==='zh-CN')
}
let timer
function toast(key,hold=false){
  clearTimeout(timer);$('toast').textContent=key?t(key):''
  if(!hold)timer=setTimeout(()=>$('toast').textContent='',3600)
}

// A folded waxbill drawn directly into each sample PNG at its target size.
function bird(n,dark){
  const canvas=el('canvas');canvas.width=canvas.height=n
  const g=canvas.getContext('2d');g.scale(n/160,n/160)
  function shape(path,a,b){
    const color=g.createLinearGradient(32,20,116,131)
    color.addColorStop(0,a);color.addColorStop(1,b||a)
    g.fillStyle=color;g.fill(new Path2D(path))
  }
  shape('M12 143L54 88L90 98L64 124Z',dark?'#9575ff':'#3326a6','#6445fe')
  shape('M9 148L57 103L69 116Z',dark?'#42e5ff':'#00b7cc','#247dff')
  shape('M37 67L8 37L81 58L96 91L53 102Z',dark?'#9089ff':'#6c52fd','#5531d6')
  shape('M61 119L89 72Q94 29 118 35Q131 36 138 50L130 72Q122 116 61 119Z',dark?'#c7fffd':'#0199dd',dark?'#49dcd5':'#1336bc')
  shape('M54 116L91 75L114 75Q94 107 54 116Z',dark?'#e4fbff':'#6af9fc','#12dacc')
  shape('M94 74Q96 28 120 35L138 50L122 59L113 73Z',dark?'#8be0ff':'#0a47dd',dark?'#87fff0':'#1645b8')
  shape('M134 45L155 56L131 60Z',dark?'#c3b9ff':'#1a235d')
  shape('M131 60L155 56L129 66Z',dark?'#53cfed':'#1682cd')
  shape('M100 51L124 42L134 50L116 55Z',dark?'#162765':'#101b5e')
  g.beginPath();g.arc(119,48,2.8,0,Math.PI*2);g.fillStyle='#fff';g.fill()
  shape('M104 87L51 91L14 9L81 39Z',dark?'#60fce7':'#16cbe6',dark?'#1984ff':'#1951ed')
  shape('M14 9L81 39L104 87Z',dark?'#a8fff7':'#40eee1',dark?'#39d2eb':'#078cd4')
  shape('M14 9L104 87L53 72Z',dark?'#1ce3f7':'#138aea','#2745e5')
  shape('M30 58L104 87L59 104Z',dark?'#a989ff':'#694bfa',dark?'#6da2ff':'#3036bb')
  shape('M59 104L104 87L62 117Z',dark?'#73cdff':'#2543bd')
  return canvas.toDataURL('image/png')
}
let state={rows:[],sample:false,index:0,target:128},history=[],tab='config',fit=true,dots=true,busy=false
const selected=()=>state.rows[state.index]
const summary=()=>Waxbill.summarize(state.rows,lang)
const json=()=>JSON.stringify({icons:summary().icons},null,2)
function update(rows,index=0,sample=state.sample,remember=true){
  if(rows.length>MAX_ITEMS) throw Error('count')
  if(rows.reduce((total,r)=>total+(r.icon?.src.length||0)+150,0)>MAX_INPUT) throw Error('large')
  if(remember){history.push(state);if(history.length>12)history.shift()}
  index=Math.max(0,Math.min(index,rows.length-1))
  state={rows,index,sample,target:rows[index]?.width||128}
  if(rows.some(r=>!r.icon)||summary().report.some(r=>r.status==='error')) tab='reportTab'
  render();reveal()
}
function reveal(){
  const box=$('assets'),item=box.querySelector('.selected')
  if(!item){box.scrollTop=0;return}
  const r=item.getBoundingClientRect(),b=box.getBoundingClientRect()
  if(r.bottom>b.bottom)box.scrollTop+=r.bottom-b.bottom+4
  else if(r.top<b.top)box.scrollTop+=r.top-b.top-4
}
function choose(index){
  state={...state,index,target:state.rows[index]?.width||state.target}
  render();reveal()
}
function edit(index,row){
  const rows=state.rows.slice()
  if(row)rows[index]=row
  else rows.splice(index,1)
  update(rows,index)
}
function list(info){
  const box=$('assets');box.replaceChildren()
  $('mode').textContent=t(!state.rows.length?'emptySet':state.sample?'sample':'custom')
  $('mode').classList.toggle('own',!state.sample)
  if(!state.rows.length)box.append(el('p','blank',t('empty')))
  state.rows.forEach((r,i)=>{
    const {status,messages}=info.report[i],chosen=i===state.index
    const row=el('div','asset '+status+(chosen?' selected':''))
    const entry=el('button','entry'), thumb=el('span','thumb '+(r.icon?.theme||'')),desc=el('span')
    if(r.icon)thumb.append(image(r.icon.src));else thumb.append(symbol('alert'))
    desc.append(el('b','',r.name),el('small','',r.icon?r.width+' × '+r.height+' · '+formatBytes(r.bytes):t('error')))
    entry.append(thumb,desc);entry.title=r.name;press(entry,chosen)
    entry.onclick=()=>{choose(i);focusEntry()}
    const select=el('select')
    label(select,t('theme')+' · '+r.name)
    for(const v of ['both','light','dark'])select.add(new Option(t(v),v))
    if(r.codes.includes('theme')){
      const issue=new Option('—','invalid');issue.disabled=true;select.add(issue)
    }
    select.value=r.codes.includes('theme')?'invalid':r.icon?.theme||'both';select.disabled=!r.icon
    select.onchange=()=>{
      const icon={...r.icon}
      if(select.value==='both')delete icon.theme
      else icon.theme=select.value
      edit(i,{...r,icon,codes:r.codes.filter(c=>c!=='theme')})
      box.querySelector('.selected select').focus({preventScroll:true})
    }
    const mark=el('span','mark');mark.append(symbol(status==='ok'?'ok':'alert'))
    mark.setAttribute('role','img');label(mark,messages.join(' '))
    row.append(entry,select,mark);box.append(row)
  })
  $('up').disabled=!state.index
  $('down').disabled=state.index>=state.rows.length-1
  for(const id of ['remove','clear','replace'])$(id).disabled=!selected()
  $('derive').disabled=!selected()?.icon||selected().codes.includes('theme')||Math.max(selected().width,selected().height)<2||state.rows.length>=MAX_ITEMS
  $('undo').disabled=!history.length
}
function focusEntry(){($('assets').querySelector('.selected .entry')||$('drop')).focus({preventScroll:true})}
function formatBytes(n){return n<1024?n+' B':(n/1024).toFixed(1)+' KiB'}
function match(theme,n){
  let best,score=Infinity
  for(const r of state.rows){
    if(!r.icon||r.codes.includes('theme')||(r.icon.theme&&r.icon.theme!==theme)) continue
    const value=(r.icon.theme?0:2048)+Math.abs(n-r.width)
    if(value<score || (value===score&&(r===selected()||best!==selected()&&r.width>best.width))){best=r;score=value}
  }
  return best
}
function preview(){
  const size=state.target
  press($('grid'),dots);press($('fit'),fit);press($('actual'),!fit)
  $('canvases').classList.toggle('dots',dots)
  for(const theme of ['light','dark']){
    const box=$(theme),r=match(theme,size)
    box.classList.toggle('native',!fit)
    box.replaceChildren(r?image(r.icon.src,r.name):el('span','',t('noMatch')))
    if(r&&!fit){
      const img=box.firstElementChild
      img.style.width=size+'px'
      img.style.height=Math.max(1,Math.round(size*r.height/r.width))+'px'
      box.tabIndex=0;label(box,t(theme)+' · '+size+' px')
    } else {box.removeAttribute('tabindex');box.removeAttribute('aria-label');box.removeAttribute('title')}
    box.nextElementSibling.textContent=r?r.name+'  ·  '+r.width+' × '+r.height:''
  }
  const rail=$('sizes');rail.replaceChildren()
  $('target').textContent=t('selectedSize')+' '+size+' px'
  for(const n of [...new Set([16,24,32,48,64,96,128,size])].sort((a,b)=>a-b)){
    const btn=el('button'),view=el('span'),r=match('light',n)||match('dark',n)
    if(r){
      const img=image(r.icon.src)
      img.width=img.height=Math.min(n,46);view.append(img)
      if(r.icon.theme==='dark')view.className='thumb dark'
    }
    btn.append(view,el('b','',n+''))
    label(btn,t('newSize')+' '+n+' px');press(btn,n===size)
    btn.onclick=()=>{fit=false;state={...state,target:n};preview();rail.querySelector('[aria-pressed=true]').focus({preventScroll:true})}
    rail.append(btn)
  }
}
function showOutput(info){
  const reports=tab==='reportTab', count=info.report.length
  const changed=info.report.filter(r=>r.status!=='ok').length
  press($('reportTab'),reports);press($('config'),!reports)
  $('badge').textContent=changed||count
  $('copy').hidden=reports;$('downloadReport').hidden=!reports
  $('downloadReport').disabled=!count
  $('copy').disabled=$('export').disabled=!info.ok
  const result=$('result'),bar=$('summary')
  result.replaceChildren();bar.replaceChildren()
  const status=el('b',!info.ok||changed?'review':'',t(!count?'emptySet':!info.ok?'blocked':changed?'review':'ready'))
  bar.append(symbol(info.ok&&!changed?'ok':'alert'),status,el('span','','·  '+count+' '+t('icons')))
  if(info.ok)bar.append(el('span','','·  '+formatBytes(json().length)))
  if(!count){result.append(el('p','blank',t('empty')));return}
  if(reports){
    const wrap=el('div');wrap.id='reportList'
    info.report.forEach(({index,messages,status})=>{
      const row=el('button','msg '+status),name=state.rows[index].name
      row.append(symbol(status==='ok'?'ok':'alert'),el('b','',name),el('span','',messages.join(' ')))
      row.title=name;row.onclick=()=>{choose(index);focusEntry()}
      wrap.append(row)
    })
    result.append(wrap);return
  }
  if(!info.ok){result.append(el('p','blank',t('openReport')));return}
  bar.append(el('span','spring'),el('small','',t('excerpt')))
  const code=el('div','code'),pre=el('pre'),expand=el('button','',t('snippet'))
  expand.onclick=showFull
  pre.tabIndex=0;label(pre,t('output'))
  pre.append('{\n  ',el('i','','"icons"'),': [\n')
  info.icons.forEach((icon,i)=>{
    pre.append('    { ',el('i','','"src"'),': ',el('em','','"'+icon.src.slice(0,30)+'…"'),', "mimeType": "image/png", ',el('i','','"sizes"'),': ["'+icon.sizes[0]+'"]',icon.theme?', "theme": "'+icon.theme+'"':'',' }'+(i===count-1?'':',')+'\n')
  })
  pre.append('  ]\n}');code.append(pre,expand);result.append(code)
}
function render(){
  const info=summary()
  list(info);preview();showOutput(info)
}

async function run(job,issue){
  if(busy)return
  busy=true;document.body.setAttribute('aria-busy','true')
  $('library').inert=$('output').inert=$('studio').inert=true
  const dialog=document.querySelector('dialog[open]')
  if(dialog)dialog.inert=true
  if(issue)$(issue).textContent=t('busy')
  toast('busy',true)
  try {await job();toast('')}
  catch(e){
    const key=Object.hasOwn(Waxbill.messages,e.message)||Object.hasOwn(words.en,e.message)?e.message:'failed'
    if(issue)$(issue).textContent=t(key)
    toast(key)
  } finally{
    document.body.removeAttribute('aria-busy');busy=false
    $('library').inert=$('output').inert=$('studio').inert=false
    if(dialog)dialog.inert=false
  }
}
async function sample(remember=true){
  const items=[],names=[]
  for(const n of [32,64,128])for(const theme of ['light','dark']){
    items.push({src:bird(n,theme==='dark'),theme})
    names.push('Waxbill-'+n+'-'+theme+'.png')
  }
  const rows=await Waxbill.read(items)
  rows.forEach((r,i)=>r.name=names[i])
  tab='config';update(rows,4,true,remember)
}
function encode(bytes){
  let s=''
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(s)
}
async function importFiles(files,replace=false){
  if(!files.length)return
  // Never carry demonstration images into a personal set.
  const base=state.sample?[]:state.rows.slice()
  if(!replace&&base.length+files.length>MAX_ITEMS)throw Error('count')
  if(files.reduce((n,f)=>n+(f.size>MAX_PNG?0:f.size),0)>MAX_INPUT)throw Error('large')
  const rows=[]
  for(const file of files){
    let row
    if(file.size>MAX_PNG || file.size===0) row={codes:[file.size?'size':'png']}
    else{
      const item={base64:encode(new Uint8Array(await file.arrayBuffer())),mimeType:file.type||undefined}
      if(replace)item.theme=selected()?.icon?.theme
      ;[row]=await Waxbill.read([item])
    }
    rows.push({...row,name:file.name})
  }
  const index=replace&&base.length?state.index:base.length
  base.splice(index,replace?1:0,...rows)
  tab='config';update(base,index,false)
}
function pick(id){
  const input=$(id)
  input.value='';input.click()
}
for(const id of ['files','replacement']){
  $(id).onchange=()=>run(()=>importFiles([...$(id).files],id==='replacement'))
}
$('drop').onclick=()=>pick('files')
$('replace').onclick=()=>pick('replacement')
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>e.preventDefault())
$('drop').ondragover=()=>$('drop').classList.add('over')
$('drop').ondragleave=()=>$('drop').classList.remove('over')
$('drop').ondrop=e=>{
  $('drop').classList.remove('over')
  run(()=>importFiles([...e.dataTransfer.files]))
}
$('jsonOpen').onclick=()=>{
  $('issue').textContent='';$('choose').hidden=true
  $('importer').showModal()
}
$('draft').oninput=()=>{$('choose').hidden=true;$('issue').textContent=''}
$('load').onclick=()=>run(async()=>{
  const s=$('draft').value
  if(s.length>MAX_INPUT||new TextEncoder().encode(s).length>MAX_INPUT)throw Error('large')
  let doc
  try{doc=JSON.parse(s)}catch{throw Error('invalid')}
  const groups=Waxbill.groups(doc)
  if(groups.length>1&&$('choose').hidden){
    $('group').replaceChildren()
    groups.forEach((g,i)=>$('group').add(new Option((i+1)+' · '+g.name,String(i))))
    $('choose').hidden=false;$('issue').textContent=''
    return
  }
  const g=groups[groups.length===1?0:Number($('group').value)]
  const rows=await Waxbill.read(g.items,g.codes)
  rows.forEach((r,i)=>r.name=g.name+' ['+(i+1)+']')
  tab=rows.some(r=>r.codes.length)?'reportTab':'config'
  update(rows,rows.reduce((best,r,i)=>r.width>(rows[best].width||0)?i:best,0),false)
  $('importer').close()
},'issue')
$('derive').onclick=()=>{
  const r=selected(),n=Math.max(r.width,r.height)
  $('pixels').max=n-1
  $('pixels').value=[64,48,32,24,16].find(v=>v<n&&!state.rows.some(x=>x.width===v&&r.icon.theme===x.icon?.theme))||Math.max(1,n>>1)
  $('sizeError').textContent='';$('resize').showModal()
}
$('make').onclick=()=>run(async()=>{
  const r=selected(),n=Number($('pixels').value),long=Math.max(r.width,r.height)
  if(!Number.isInteger(n)||n<1||n>=long) throw Error('smaller')
  const canvas=el('canvas'),img=image(r.icon.src)
  canvas.width=Math.max(1,Math.round(r.width*n/long))
  canvas.height=Math.max(1,Math.round(r.height*n/long))
  if(state.rows.some(x=>x.width===canvas.width&&x.height===canvas.height&&r.icon.theme===x.icon?.theme)) throw Error('same')
  await img.decode()
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height)
  const [row]=await Waxbill.read([{src:canvas.toDataURL(),theme:r.icon.theme}])
  if(!row.icon)throw Error(row.codes.at(-1))
  row.name=r.name.replace(/\.png$/i,'').replace(/-\d+-(light|dark)$/,'-$1')+'-'+n+'.png'
  const rows=state.rows.slice()
  rows.splice(state.index+1,0,row);update(rows,state.index+1)
  $('resize').close()
},'sizeError')
function move(offset){
  const rows=state.rows.slice(),i=state.index
  rows.splice(i+offset,0,rows.splice(i,1)[0])
  update(rows,i+offset)
}
$('up').onclick=()=>move(-1);$('down').onclick=()=>move(1)
$('clear').onclick=()=>update([],0,false)
$('remove').onclick=()=>edit(state.index)
$('undo').onclick=()=>{
  if(history.length){state=history.pop();render();reveal();toast('restored')}
}
$('sample').onclick=()=>run(()=>sample())
$('grid').onclick=()=>{dots=!dots;preview()}
for(const id of ['fit','actual'])$(id).onclick=()=>{fit=id==='fit';preview()}
for(const id of ['config','reportTab'])$(id).onclick=()=>{tab=id;showOutput(summary())}
for(const id of ['en','zh'])$(id).onclick=()=>{
  lang=id==='zh'?'zh-CN':'en'
  try{localStorage.setItem('lxiw.language',lang)}catch{}
  localize();render();reveal();toast(busy?'busy':'',busy)
}
function save(name,value){
  const link=el('a'),url=URL.createObjectURL(new Blob([value+'\n'],{type:'application/json'}))
  link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
  toast('saved')
}
function showFull(){
  $('text').value=json();$('full').showModal();$('text').select()
}
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(json());toast('copied')}
  catch{showFull()}
}
$('export').onclick=()=>save('mcp-icons.json',json())
$('downloadReport').onclick=()=>{
  const {ok,report}=summary()
  save('icon-report.json',JSON.stringify({ok,sample:state.sample,report:report.map((r,i)=>({...r,name:state.rows[i].name}))},null,2))
}
document.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close())
$('help').onclick=()=>$('guide').showModal()
function commands(){
  const needle=$('query').value.trim().toLowerCase(),box=$('matches')
  box.replaceChildren()
  for(const id of ['drop','jsonOpen','export','copy','reportTab','config','derive','up','down','replace','remove','clear','undo','sample','grid','actual','fit','help','en','zh']){
    const target=$(id),name=target.dataset.a?t(target.dataset.a):target.textContent.trim()
    if(target.disabled||target.hidden||!name.toLowerCase().includes(needle))continue
    const btn=el('button','',name)
    btn.onclick=()=>{$('finder').close();target.focus()}
    box.append(btn)
  }
  if(!box.childElementCount)box.append(el('p','',t('noActions')))
}
$('query').oninput=commands
$('query').onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('matches').querySelector('button')?.click()}
}
function find(){
  if(document.querySelector('dialog[open]')||busy)return
  $('query').value='';commands();$('finder').showModal()
}
$('search').onclick=find
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.code==='Slash'||e.key==='/')){e.preventDefault();find()}
  if(e.key==='Escape'&&busy)e.preventDefault()
})
localize();run(()=>sample(false))
