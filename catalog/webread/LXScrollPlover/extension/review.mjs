import {get,t,translate} from './lang.mjs'
import {checkSize,strip,valid,parts} from './core.mjs'

const params=new URLSearchParams(location.hash.slice(1))
const tab=Number(params.get('tab')),win=Number(params.get('win'))
history.replaceState(null,'',location.pathname)
const fields=['x','y','width','height']
const tiles=[],historyStack=[]
let invalid=false,saving=false
let W,H,end=0,zoom=1,fitted=true,join=-1,box,drag,draw=false,notice='',failure='',port,aborted,own
const state=()=>document.body.dataset.state
const setState=s=>{document.body.dataset.state=s;render()}
const size=r=>r.width+' × '+r.height
const whole=()=>({x:0,y:0,width:W,height:H})
function render(){
  if(state()!=='done'){
    get('status').textContent=t(failure||'running')
    get('return').textContent=t(failure?'again':'stop')
    if(!tab)get('return').hidden=true
    return
  }
  get('message').hidden=true
  get('size').textContent=size(whole())
  get('count').textContent=tiles.length===1?t('single'):(join+1)+' / '+(tiles.length-1)
  get('arrows').hidden=tiles.length===1
  get('drawText').textContent=t(draw?'drawing':'draw')
  get('draw').setAttribute('aria-pressed',draw)
  get('paper').classList.toggle('draw',draw)
  get('undo').disabled=!historyStack.length
  get('feedback').textContent=invalid?t('bad'):(notice?t(notice):'')
  get('save').disabled=invalid||saving
  get('result').textContent=size(box)
  const list=parts(box),menu=get('part'),index=Math.max(menu.selectedIndex,0)
  get('pieces').hidden=list.length<2
  menu.replaceChildren(...list.map((p,i)=>new Option(t('part',{i:i+1,n:list.length})+' · '+p.height+' px',i)))
  menu.selectedIndex=Math.min(index,list.length-1)
}
translate(render,params.get('lang'))

function stop(error){
  if(state()!=='loading'||aborted)return
  aborted=error
  try{port?.postMessage({type:'abort',error})}catch{}
}
const switched=({tabId,windowId})=>{if(windowId===win&&tabId!==tab)stop('switched')}
const focus=id=>{if(id!==win)stop('switched')}
async function guard(){
  const active=await chrome.tabs.query({windowId:win,active:true})
  const windowInfo=await chrome.windows.get(win)
  if(aborted||active[0]?.id!==tab||!windowInfo.focused)throw Error(aborted||'switched')
}
get('return').onclick=async()=>{
  if(state()==='loading')stop('cancel')
  try{await chrome.tabs.update(tab,{active:true});window.close()}catch{get('return').hidden=true}
}

async function capture(f){
  await guard()
  performance.mark('capture')
  const url=await chrome.tabs.captureVisibleTab(win,{format:'png'})
  await guard()
  // Image.decode can wait for a paint indefinitely in an inactive editor.
  const bytes=Uint8Array.fromBase64(url.slice(url.indexOf(',')+1))
  const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
  if(aborted||state()!=='loading'){image.close();throw Error('switched')}
  const scale=f.ratio
  if(Math.abs(image.width-f.vw*scale)>2||Math.abs(image.height-f.vh*scale)>2)throw Error('moved')
  const width=Math.round(f.w*scale),height=Math.round(f.total*scale)
  checkSize(width,height)
  if(end&&(W!==width||H!==height))throw Error('moved')
  W=width;H=height
  const segment=strip(end,f.yOffset,f.h,f.total,scale)
  const x=Math.round(f.x*scale),y=Math.round(f.y*scale)+segment.skip
  if(x<0||y<0||x+W>image.width||y+segment.height>image.height)throw Error('moved')
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=segment.height
  canvas.getContext('2d').drawImage(image,x,y,W,segment.height,0,0,W,segment.height)
  image.close()
  tiles.push({start:end,canvas})
  end+=canvas.height
  document.title=Math.round(end/H*100)+'% · LXScrollPlover'
  if(f.final&&end!==H)throw Error('moved')
}
async function run(){
  own=await chrome.tabs.getCurrent()
  if(!tab||!win||!params.get('doc'))throw Error('lost')
  chrome.tabs.onActivated.addListener(switched)
  chrome.windows.onFocusChanged.addListener(focus)
  await guard()
  port=chrome.tabs.connect(tab,{name:params.get('key'),documentId:params.get('doc')})
  await new Promise((resolve,reject)=>{
    port.onDisconnect.addListener(()=>{
      void chrome.runtime.lastError
      reject(Error(aborted||'lost'))
    })
    port.onMessage.addListener(async msg=>{
      if(msg.type==='end'){
        if(msg.error||aborted)reject(Error(msg.error||aborted))
        else resolve()
        return
      }
      try{
        await capture(msg.frame)
        await guard()
        port.postMessage({type:'next'})
      }catch(e){stop(e.message==='moved'||e.message==='large'||e.message==='switched'?e.message:'failed')}
    })
  })
  await guard()
  if(end!==H)throw Error('moved')
}

function dimensions(){
  const desk=get('desk')
  return desk.clientWidth-2*parseFloat(getComputedStyle(desk).paddingLeft)
}
function layout(){
  const paper=get('paper'),desk=get('desk')
  if(fitted)zoom=Math.min(1,dimensions()/W)
  paper.style.width=W*zoom+'px'
  paper.style.height=H*zoom+'px'
  get('scale').textContent=Math.round(zoom*100)+'%'
  get('minus').disabled=zoom<=.1
  get('plus').disabled=zoom>=3
  const mini=get('mini')
  const available=get('rail').clientWidth-2*parseFloat(getComputedStyle(get('rail')).paddingLeft)-12
  const ratio=Math.min(available/W,Math.max(140,desk.clientHeight-228)/H)
  mini.style.width=Math.max(8,W*ratio)+'px'
  mini.style.height=H*ratio+'px'
  range()
}
function range(){
  const desk=get('desk'),paper=get('paper')
  const y=desk.getBoundingClientRect().top-paper.getBoundingClientRect().top
  const top=Math.max(0,y),bottom=Math.min(H*zoom,y+desk.clientHeight)
  Object.assign(get('range').style,{top:top/(H*zoom)*100+'%',height:(bottom-top)/(H*zoom)*100+'%'})
}
function focusAt(y){
  const desk=get('desk')
  desk.scrollTop=y*zoom-desk.clientHeight/2+parseFloat(getComputedStyle(desk).paddingTop)
  range()
}
function setup(){
  box=whole()
  setState('done')
  const map=get('map')
  const ratio=Math.min(320/W,1600/H)
  map.width=Math.max(1,Math.round(W*ratio))
  map.height=Math.max(1,Math.round(H*ratio))
  for(const {start,canvas} of tiles){
    const y=start/H*100+'%'
    Object.assign(canvas.style,{top:y,height:canvas.height/H*100+'%'})
    get('frames').append(canvas)
    map.getContext('2d').drawImage(canvas,0,start/H*map.height,map.width,canvas.height/H*map.height)
    if(start){
      const tick=document.createElement('div')
      tick.className='tick'
      tick.style.top=y
      get('mini').append(tick)
    }
  }
  for(const k of fields)get(k).value=box[k]
  layout()
  get('desk').onscroll=range
  window.onresize=layout
  get('mini').onclick=e=>{
    const r=get('mini').getBoundingClientRect()
    focusAt((e.clientY-r.top)/r.height*H)
  }
  for(const [id,factor] of [['minus',.8],['plus',1.25],['fit',1]]){
    get(id).onclick=()=>{
      const desk=get('desk')
      const anchor=(desk.scrollTop+desk.clientHeight/2)/zoom
      fitted=id==='fit'
      zoom=Math.min(3,Math.max(.1,zoom*factor))
      layout()
      if(desk.scrollTop>0)focusAt(anchor)
    }
  }
  for(const [id,dir] of [['next',1],['prev',-1]]){
    get(id).onclick=()=>{
      const n=tiles.length-1
      join=(join===-1?(dir===1?0:n-1):(join+n+dir)%n)
      const y=tiles[join+1].start
      focusAt(y)
      document.querySelector('.mark')?.remove()
      const mark=document.createElement('div')
      mark.className='mark'
      mark.style.top=100*y/H+'%'
      get('paper').append(mark)
      setTimeout(()=>mark.remove(),1200)
      render()
    }
  }
}

function showCrop(r){
  const el=get('crop')
  el.hidden=r.width===W&&r.height===H
  Object.assign(el.style,{left:100*r.x/W+'%',top:100*r.y/H+'%',width:100*r.width/W+'%',height:100*r.height/H+'%'})
}
function update(r,push=true){
  invalid=!valid(r,W,H)
  if(invalid){render();return}
  if(push&&fields.some(k=>r[k]!==box[k]))historyStack.push(box)
  box=r
  for(const k of fields)get(k).value=r[k]
  showCrop(r)
  notice=''
  get('part').selectedIndex=0
  render()
}
for(const field of fields){
  get(field).oninput=()=>{
    const r=Object.fromEntries(fields.map(k=>[k,get(k).valueAsNumber]))
    update(r)
  }
}
get('undo').onclick=()=>update(historyStack.pop(),false)
get('reset').onclick=()=>{draw=false;update(whole())}
get('draw').onclick=()=>{draw=!draw;render()}
const paper=get('paper')
function point(e){
  const r=paper.getBoundingClientRect()
  return [Math.max(0,Math.min(W,Math.round((e.clientX-r.left)*W/r.width))),
    Math.max(0,Math.min(H,Math.round((e.clientY-r.top)*H/r.height)))]
}
function selection(e){
  const [x,y]=point(e),[a,b]=drag
  return {x:Math.min(a,x),y:Math.min(b,y),width:Math.abs(x-a),height:Math.abs(y-b)}
}
paper.onpointerdown=e=>{
  if(!draw||e.button!==0)return
  drag=point(e)
  paper.setPointerCapture(e.pointerId)
}
paper.onpointermove=e=>{if(drag)showCrop(selection(e))}
paper.onpointerup=e=>{
  if(!drag)return
  const r=selection(e)
  draw=false;drag=null
  update(valid(r,W,H)?r:box)
}
function cancelDrag(){drag=null;draw=false;showCrop(box);render()}
paper.onpointercancel=cancelDrag
addEventListener('keydown',e=>{if(e.key==='Escape'&&draw)cancelDrag()})

get('part').onchange=()=>{notice='';render()}
get('save').onclick=async()=>{
  const index=get('part').selectedIndex,list=parts(box),r=list[index]
  const canvas=document.createElement('canvas')
  if(invalid||saving)return
  saving=true
  get('save').disabled=true
  try{
    canvas.width=r.width;canvas.height=r.height
    const ctx=canvas.getContext('2d')
    for(const {start,canvas:tile} of tiles){
      const a=Math.max(start,r.y),b=Math.min(start+tile.height,r.y+r.height)
      if(b>a)ctx.drawImage(tile,r.x,a-start,r.width,b-a,0,a-r.y,r.width,b-a)
    }
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
    if(!blob)throw Error()
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob)
    link.download='LXScrollPlover'+(list.length>1?'-'+String(index+1).padStart(3,'0'):'')+'.png'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
    notice='requested'
  }catch{notice='saveError'}finally{saving=false;canvas.width=0;render()}
}

try{
  await run()
  setup()
}catch(e){
  failure=e.message
  tiles.length=0
  setState('error')
}finally{
  chrome.tabs.onActivated.removeListener(switched)
  chrome.windows.onFocusChanged.removeListener(focus)
  port?.disconnect()
  document.title='LXScrollPlover'
  if(own&&!['switched','cancel'].includes(failure))await chrome.tabs.update(own.id,{active:true}).catch(()=>{})
  if(failure==='cancel')window.close()
}
