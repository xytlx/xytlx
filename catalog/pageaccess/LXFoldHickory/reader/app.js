'use strict'
const $ = s=>document.querySelector(s)
const paths = {
  puzzle:'M4 4h6a3 3 0 1 1 5 0h5v6a3 3 0 1 0 0 5v5h-6a3 3 0 1 0-5 0H4v-6a3 3 0 1 0 0-5z',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  import:'M3 18v2h18v-2M12 16V3m-5 5 5-5 5 5',
  rules:'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z',
  tree:'M4 3v14q0 2 2 2h4M4 6h6M12 3h8v6h-8zM12 16h8v6h-8z',
  fold:'M5 3l7 6 7-6M5 21l7-6 7 6M4 12h16',
  undo:'M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  arrow:'M8 5l7 7-7 7', code:'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16'
}
function icon(key) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
  for(const [attr,value] of Object.entries({class:'i',viewBox:'0 0 24 24',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round',fill:'none','aria-hidden':'true'})) svg.setAttribute(attr,value)
  const path = document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',paths[key])
  svg.append(path)
  return svg
}
function make(tag,cls,text){
  const el=document.createElement(tag)
  if(cls) el.className=cls
  if(text!==undefined) el.textContent=text
  return el
}
let lang = 'en', sample = true, selected = 0, waiting, fileSource=null
try { lang = Hickory.language(localStorage.getItem('lx-fold-lang')) } catch {}
const zh = ()=>lang==='zh-CN'
const t = (k,v)=>words[k][+zh()].replace('{a}',v)
let view = Hickory.parse(demo(zh())), closed = new Set(Hickory.fold(view.nodes,2,10))
function changeLanguage(next,persist){
  const top = window.scrollY
  lang=Hickory.language(next)
  if(persist) try { localStorage.setItem('lx-fold-lang',lang) } catch {}
  document.documentElement.lang=lang
  for(const el of document.querySelectorAll('[data-t]')){
    el.textContent=t(el.dataset.t)
    if(el.dataset.icon) el.prepend(icon(el.dataset.icon))
  }
  $('#save').title=t('saveTip')
  $('#source').placeholder=t('editHint')
  $('#en').setAttribute('aria-pressed',!zh())
  $('#zh').setAttribute('aria-pressed',zh())
  if(sample) view=Hickory.parse(demo(zh()))
  render()
  window.scrollTo(0,top)
}
const shades=[['#d3e9df','#15594f'],['#dbe5fb','#234ea3'],['#dce4f5','#38557e'],['#d8e3f7','#663b97'],['#e3e2ef','#52497e']]
const postNumber = id=>String(view.nodes[id].position).padStart(2,'0')
const postName = n=>n.name || t('post')+' '+postNumber(n.id)
function drawCode(n,el){
  const area=make('pre')
  area.tabIndex=0
  area.id='code-'+n.id
  if(n.lines>500 || n.text.length>25000){
    area.textContent=n.text
    area.className='plain'
  } else for(const [i,row] of n.text.split('\n').entries()){
    if(i) area.append('\n')
    const line=make('span')
    line.dataset.ln=i+1
    for(const bit of row.split(/(\b(?:function|const|let|of|return|for|new|if|Set|while)\b|\b\w+(?=\())/g)){
      if(/^(function|const|let|of|return|for|new|if|Set|while)$/.test(bit)) line.append(make('em','',bit))
      else if(/^\w+$/.test(bit)) line.append(make('b','',bit))
      else line.append(bit)
    }
    area.append(line)
  }
  const button=make('button')
  button.append(icon('code'),n.name || t('code'),make('strong','',t(n.lines===1?'line':'rows',n.lines)),icon('arrow'))
  bind(n,button,area)
  el.append(button,area)
}
function bind(n,button,container){
  button.setAttribute('aria-controls',container.id)
  button.dataset.toggle=n.id
  button.onclick=()=>{
    if(closed.has(n.id)) closed.delete(n.id)
    else closed.add(n.id)
    update()
  }
}
function update(){
  for(const b of document.querySelectorAll('[data-toggle]')){
    const id=Number(b.dataset.toggle), n=view.nodes[id]
    const folded=closed.has(id)
    document.getElementById(b.getAttribute('aria-controls')).hidden=folded
    b.setAttribute('aria-expanded',!folded)
    b.setAttribute('aria-label',t(folded?'show':'hide')+' · '+(n.kind==='code'?t('code'):postName(n))+' · '+b.textContent)
  }
  $('#status').replaceChildren(icon('fold'),closed.size?t('folded',closed.size):t('expanded'))
}
function render(){
  const posts=view.nodes.filter(n=>n.kind==='post')
  posts.forEach((post,i)=>post.position=i+1)
  const outline=$('#outline'), scroll=outline.scrollLeft, y=$('aside').scrollTop
  const thread=$('#thread')
  $('#kind').textContent=t(sample?'example':'own')
  $('h1').textContent=t(sample?'title':'untitled')
  $('#summary').replaceChildren(...[t('posts',posts.length),t('blocks',view.nodes.length-posts.length),t('levels',Math.max(0,...posts.map(n=>n.depth)))].map(s=>make('span','',s)))
  thread.replaceChildren()
  outline.replaceChildren()
  const groups=[], colors=new Map()
  for(const n of view.nodes){
    const parent=n.parent<0?thread:groups[n.parent]
    if(n.kind==='code'){
      const block=make('div','code')
      drawCode(n,block)
      if(n.parent===-1) parent.append(block)
      else parent.before(block)
      continue
    }
    const name=postName(n)
    const link=make('button',selected===n.id?'selected':'')
    link.dataset.id=n.id
    link.style.paddingLeft=(8+Math.min(n.depth-1,7)*14)+'px'
    if(n.depth>1) link.append(make('i'))
    link.append(make('b','',postNumber(n.id)),make('span','',name))
    link.title=n.text.slice(0,160)
    link.onclick=()=>{
      selected=n.id
      closed=new Set(Hickory.reveal(view.nodes,closed,n.id))
      for(const a of outline.children) a.classList.toggle('selected',a===link)
      update()
      item.focus({preventScroll:true})
      item.scrollIntoView({block:'center'})
    }
    outline.append(link)
    const item=make('article','post')
    item.id='post-'+n.id
    if(n.depth>=4) item.dataset.deep=''
    item.tabIndex=-1
    const author=make('div','author')
    const initials=name.trim().split(/\s+/).length>1?name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join(''):name.slice(0,2)
    const avatar=make('span','avatar',initials.toUpperCase())
    avatar.setAttribute('aria-hidden','true')
    if(!colors.has(name)) colors.set(name,shades[colors.size%shades.length])
    const [shade,tone]=colors.get(name)
    avatar.style.setProperty('--shade',shade)
    avatar.style.setProperty('--tone',tone)
    author.append(avatar,name,make('span','number','#'+postNumber(n.id)))
    item.append(author,make('p','',n.text))
    const group=make('div','branch')
    group.id='branch-'+n.id
    groups[n.id]=group
    if(n.count){
      const button=make('button','tag')
      button.append(icon('arrow'),t(n.count===1?'reply':'replies',n.count))
      bind(n,button,group)
      item.append(button)
    }
    item.append(group)
    parent.append(item)
  }
  update()
  outline.scrollLeft=scroll
  $('aside').scrollTop=y
}
function guard(action){
  if(sample) return action()
  waiting=action
  $('#confirm').showModal()
}
function load(next,isSample){
  sample=isSample
  selected=0
  view=next
  $('#depth').value=next.depth
  $('#lines').value=next.lines
  closed=new Set(sample?Hickory.fold(next.nodes,2,10):next.closed)
  $('#input').close()
  render()
  window.scrollTo(0,0)
}
function rules(){
  if(!['#depth','#lines'].every(id=>$(id).validity.valid)){
    $('#status').textContent=t('numbers')
    return null
  }
  return [$('#depth').valueAsNumber,$('#lines').valueAsNumber]
}
$('#apply').onclick=()=>{
  const values=rules()
  if(!values) return
  closed=new Set(Hickory.fold(view.nodes,...values))
  update()
}
$('#restore').onclick=()=>{closed.clear();update()}
$('#open').onclick=()=>{ $('#problem').textContent=''; $('#input').showModal(); $('#source').focus() }
$('#guide').onclick=()=>$('#setup').showModal()
$('#choose').onclick=()=>$('#file').click()
$('#replace').onclick=()=>{$('#confirm').close();waiting()}
for(const el of document.querySelectorAll('[data-close]')) el.onclick=()=>el.closest('dialog').close()
$('#sample').onclick=()=>guard(()=>load(Hickory.parse(demo(zh())),true))
$('#file').onchange=async()=>{
  const file=$('#file').files[0]
  if(!file) return
  $('#file').value=''
  $('#problem').textContent=t('busy')
  for(const k of ['read','choose','source']) $('#'+k).disabled=true
  try{
    if(file.size>4000000) throw Error('size')
    const data=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    $('#filename').textContent=file.name
    fileSource=data
    $('#source').value=data
    $('#problem').textContent=''
  }catch{ $('#problem').textContent=t('failed') }
  finally{ for(const k of ['read','choose','source']) $('#'+k).disabled=false }
}
$('#source').oninput=()=>{ fileSource=null; $('#filename').textContent='';$('#problem').textContent='' }
$('#read').onclick=()=>{
  try{
    const text=fileSource ?? $('#source').value
    const next=text.trimStart().startsWith('{')?Hickory.load(text):Hickory.parse(text)
    guard(()=>load(next,false))
  }catch(e){ $('#problem').textContent=t(words[e.message]?e.message:'invalid') }
}
$('#save').onclick=()=>{
  const values=rules()
  if(!values) return
  const blob=new Blob([Hickory.save(view,[...closed],...values)],{type:'application/json'})
  const a=make('a')
  a.href=URL.createObjectURL(blob)
  a.download='LXFoldHickory-view.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  $('#status').textContent=t('saved')
}
$('#en').onclick=()=>changeLanguage('en',true)
$('#zh').onclick=()=>changeLanguage('zh-CN',true)
window.addEventListener('storage',e=>{if(e.key==='lx-fold-lang') changeLanguage(e.newValue,false)})
changeLanguage(lang,false)
