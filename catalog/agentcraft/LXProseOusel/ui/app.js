const $=id=>document.getElementById(id)
const show=(id,on)=>{$(id).hidden=!on}
const put=(id,text)=>{$(id).textContent=text}
const bind=(id,fn)=>{$(id).onclick=fn}
const paths={
  book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2.2Q12 12 12 14m0 3v.1',
  plus:'M12 4v16M4 12h16',
  folder:'M3 17V5Q3 4 4 4h5l2 3h8q2 0 2 2v2M3 19l2-8h17l-2 8Q20 20 19 20H4Z',
  sample:'M6 3h9l4 4v4M6 3Q4 3 4 5v14q0 2 2 2h6M14 3v5h5M8 11h4M8 15h2m8-2 1.5 3.5L23 18l-3.5 1.5L18 23l-1.5-3.5L13 18l3.5-1.5Z',
  undo:'M9 5 3 11l6 6M4 11h9q7 0 8 8',
  down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  pen:'M4 17 17 4l3 3L7 20l-4 1ZM14 7l3 3M12 20h9',
  doc:'M5 3h9l5 5v13H5ZM14 3v5h5M9 12h6M9 16h6',
  edit:'M12 5H4v15h15v-8M10 14l1-4 8-8 3 3-8 8Z',
  copy:'M9 8h11v13H9ZM5 16H3V3h11v2',lock:'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',arrow:'M3 12h18m-6-6 6 6-6 6',
  check:'m4 12 5 5L20 6',skip:'m5 6 7 6-7 6m13-12v12',close:'M5 5l14 14M5 19 19 5',
  pending:'M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0'
}
function icon(key){
  const node=document.createElementNS('http://www.w3.org/2000/svg','svg')
  node.setAttribute('viewBox','0 0 24 24')
  node.setAttribute('aria-hidden','true')
  node.setAttribute('class','ico')
  const p=document.createElementNS(node.namespaceURI,'path')
  for(const [k,v] of Object.entries({d:paths[key],fill:'none',stroke:'currentColor','stroke-width':1.8,
    'stroke-linecap':'round','stroke-linejoin':'round'}))p.setAttribute(k,v)
  node.append(p)
  return node
}
function element(tag,text,cls){
  const e=document.createElement(tag)
  if(text!==undefined)e.textContent=text
  if(cls)e.className=cls
  return e
}
for(const e of document.querySelectorAll('[data-t][data-icon]')){
  const span=element('span')
  span.dataset.t=e.dataset.t
  delete e.dataset.t
  e.append(span)
}
for(const e of document.querySelectorAll('[data-icon]'))e.prepend(icon(e.dataset.icon))
const langKey='LXProseOusel.lang'
let lang='en'
try{if(localStorage.getItem(langKey)==='zh-CN')lang='zh-CN'}catch{}
function t(key,values={}){
  const phrase=labels[lang][key] || errors[lang][key] || labels[lang].invalid
  return phrase.replace(/\{(\w+)\}/g,(_,k)=>String(values[k]))
}
let timer
function tell(key){
  clearTimeout(timer)
  put('status',key?t(key):'')
  timer=setTimeout(()=>put('status',''),3500)
}
function error(id,key){
  $(id).dataset.key=key||''
  show(id,!!key)
  put(id,key?(errors[lang][key]||t(key)):'')
}
function localize(){
  document.documentElement.lang=lang
  document.title='LXProseOusel · '+t('subtitle')
  for(const e of document.querySelectorAll('[data-t]'))e.textContent=t(e.dataset.t)
  for(const e of document.querySelectorAll('[data-label]')){
    e.setAttribute('aria-label',t(e.dataset.label))
    e.title=t(e.dataset.label)
  }
  for(const e of document.querySelectorAll('.alert'))if(e.dataset.key)error(e.id,e.dataset.key)
  $('en').setAttribute('aria-pressed',lang==='en')
  $('zh').setAttribute('aria-pressed',lang==='zh-CN')
}

const sampleText=`A morning in the reed beds

At dawn we made our way to the observation deck. The tide was low, and a pair of rails moved quietly through the reeds.

We utilized a pocket recorder to capture the calls. In order to hear the softer notes, we waited for the wind to drop.

Our team will leverage these recordings for the spring field guide. The next survey will commence in April.

观察笔记：我们将对录音进行分类，并标注每只鸟的鸣叫时间。`
const sampleRules=Prose.normalize([
  {from:'made our way',to:'walked',wholeWord:true,exceptions:['made our way back']},
  {from:'utilized',to:'used',wholeWord:true},
  {from:'In order to',to:'To',caseSensitive:true,wholeWord:true},
  {from:'leverage',to:'use',wholeWord:true},
  {from:'commence',to:'begin',wholeWord:true},
  {from:'进行分类',to:'分类'}
])
let text=sampleText,rules=sampleRules,filename='',example=true,exampleRules=true
let marks=Prose.analyze({text,rules}).matches,decisions=[],historyStack=[],active=0,preview=false
let dirty=false,glossDirty=false,editIndex=-1
const approved=()=>marks.filter((m,i)=>decisions[i]==='accepted').map(m=>m.id)
const revised=()=>Prose.apply(text,marks,approved()).text
const state=i=>decisions[i]||'pending'
const valid=i=>i>=0 && i<marks.length
function resetReview(newMarks){
  marks=newMarks
  decisions=[]
  historyStack=[]
  active=marks.length?0:-1
  preview=false
  $('scroll').scrollTop=0
  $('list').scrollTop=0
  render()
  reveal('scroll','[aria-current=true]')
}
function choice(m){
  const e=element('span',undefined,'choice')
  e.append(element('span',m.from),icon('arrow'),element('span',m.to))
  e.title=m.from+' → '+m.to
  return e
}
function markButton(m,i){
  const btn=element('button',state(i)==='accepted'?m.to:m.from,'hit '+state(i))
  btn.setAttribute('aria-current',active===i)
  btn.title=m.from+' → '+m.to
  btn.setAttribute('aria-label',btn.title+' · '+t(state(i))+' · '+t('line',m))
  btn.onclick=()=>select(i,true)
  return btn
}
function drawPaper(){
  const paper=$('paper')
  paper.replaceChildren()
  paper.classList.toggle('cleanSample',example && preview)
  if(preview){
    paper.textContent=revised()
    return
  }
  // Build safe text nodes. For long, line-dense drafts skip costly gutters.
  const numbered=text.split(/\r\n|\n|\r/,2002).length<=2000
  const lines=numbered?text.split(/\r\n|\n|\r/):[text]
  let index=0,offset=0
  const fragment=document.createDocumentFragment()
  for(const [n,line] of lines.entries()){
    const node=element('div',undefined,'line'+(!line?' blank':''))
    if(numbered)node.dataset.line=n+1
    let start=offset
    while(index<marks.length && marks[index].start<offset+line.length){
      const m=marks[index]
      node.append(text.slice(start,m.start),markButton(m,index))
      start=m.end
      index++
    }
    node.append(text.slice(start,offset+line.length))
    if(example && !n){
      node.classList.add('opening')
      node.insertAdjacentHTML('beforeend',picture)
    }
    fragment.append(node)
    offset+=line.length
    offset+=text.startsWith('\r\n',offset)?2:1
  }
  paper.append(fragment)
}
function drawList(){
  const fragment=document.createDocumentFragment()
  for(const [i,m] of marks.entries()){
    const btn=element('button')
    btn.setAttribute('aria-current',i===active)
    btn.setAttribute('aria-label',t('line',m)+' · '+m.from+' → '+m.to+' · '+t(state(i)))
    btn.append(icon(({accepted:'check',skipped:'skip'})[state(i)]||'pending'),choice(m),element('span',t('short',m),'loc'))
    btn.onclick=()=>select(i,true)
    fragment.append(btn)
  }
  $('list').replaceChildren(fragment)
}
function drawReview(){
  const total=marks.length, n=decisions.filter(Boolean).length
  put('total',total)
  put('progress',t('done',{n,total}))
  const bar=element('span')
  bar.style.width=(total?100*n/total:0)+'%'
  $('meter').replaceChildren(bar)
  show('selection',valid(active))
  show('clear',!total)
  show('complete',total && !valid(active))
  if(valid(active)){
    const m=marks[active]
    put('position',t('line',m)+' · '+t(state(active)))
    put('before',m.from)
    put('after',m.to)
    $('prev').disabled=$('next').disabled=total===1
  }else put('summary',t('results',{a:approved().length,s:n-approved().length}))
  $('undo').disabled=!historyStack.length
}
function render(){
  const pos=$('scroll').scrollTop, listPos=$('list').scrollTop
  put('source',example?t('sampleName'):filename||t('untitled'))
  put('size',t('characters',{n:[...(preview?revised():text)].length}))
  put('ruleCount',rules.length)
  put('dictLabel',t(exampleRules?'sampleGloss':'ownGloss')+' · '+rules.length)
  $('review').setAttribute('aria-pressed',!preview)
  $('preview').setAttribute('aria-pressed',preview)
  show('copy',preview)
  show('edit',!preview)
  show('legend',!preview)
  show('see',!preview)
  drawPaper()
  drawReview()
  drawList()
  $('scroll').scrollTop=pos
  $('list').scrollTop=listPos
}
function reveal(parent,selector){
  const container=$(parent), e=container.querySelector(selector)
  if(!e)return
  const box=container.getBoundingClientRect(), rect=e.getBoundingClientRect()
  if(rect.top<box.top+5 || rect.bottom>box.bottom-5)
    container.scrollTop+=rect.top-box.top-box.height/2+rect.height/2
}
function select(i,focus=false){
  active=i
  preview=false
  render()
  reveal('scroll','[aria-current=true]')
  reveal('list','[aria-current=true]')
  if(focus && valid(i))$('accept').focus()
  if(!valid(i) && marks.length)$('see').focus()
}
function decide(value){
  if(!valid(active))return
  historyStack.push({index:active,was:decisions[active]})
  decisions[active]=value
  dirty=true
  let next=marks.findIndex((_,i)=>i>active && !decisions[i])
  if(next<0)next=marks.findIndex((_,i)=>!decisions[i])
  select(next,true)
}
bind('accept',()=>decide('accepted'))
bind('skip',()=>decide('skipped'))
bind('undo',()=>{
  const last=historyStack.pop()
  if(!last)return
  decisions[last.index]=last.was
  dirty=true
  select(last.index,true)
})
bind('prev',()=>select((active+marks.length-1)%marks.length))
bind('next',()=>select((active+1)%marks.length))
bind('review',()=>select(active))
function view(){preview=true;render();$('scroll').scrollTop=0}
bind('preview',view)
bind('see',view)
function changeLanguage(next,remember=true){
  lang=next
  tell()
  localize()
  render()
  if($('drawer').open)drawRules()
  if(remember)try{localStorage.setItem(langKey,lang)}catch{tell('inSession')}
}
bind('en',()=>changeLanguage('en'))
bind('zh',()=>changeLanguage('zh-CN'))
window.addEventListener('storage',e=>{if(e.key===langKey)changeLanguage(e.newValue==='zh-CN'?'zh-CN':'en',false)})
const languages=document.querySelector('.languages')
const home=languages.parentNode
function openDialog(id){
  const modal=$(id)
  modal.prepend(languages)
  modal.onclose=()=>home.append(languages)
  modal.showModal()
}
bind('help',()=>openDialog('guide'))
for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>{
  const dialog=button.closest('dialog')
  if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close()
}

function download(data,name,type){
  const a=element('a')
  a.href=URL.createObjectURL(new Blob([data],{type}))
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
bind('export',()=>{
  download(revised(),/\.md$/i.test(filename)?'revised.md':'revised.txt','text/plain;charset=utf-8')
  tell('exported')
})
bind('copy',async()=>{
  try{await navigator.clipboard.writeText(revised());tell('copied')}
  catch{
    const range=document.createRange()
    range.selectNodeContents($('paper'))
    const selection=window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    tell('manual')
  }
})

function replaceDraft(input,name){
  if(!input.trim())throw Error('empty')
  const checked=Prose.analyze({text:input,rules}).matches
  if(dirty && !confirm(t('replace')))return false
  text=input
  filename=name
  example=false
  dirty=true
  error('error')
  resetReview(checked)
  return true
}
function draftEditor(editing){
  const original=editing?text:''
  $('draftText').value=original
  const initial=$('draftText').value
  error('draftError')
  $('editor').oncancel=e=>{
    if($('draftText').value!==initial && !confirm(t('cancelDraft')))e.preventDefault()
  }
  bind('analyze',()=>{
    const input=$('draftText').value
    if(editing && initial===input)return $('editor').close()
    try{
      if(replaceDraft(input,editing?filename:''))$('editor').close()
    }catch(e){error('draftError',e.message)}
  })
  openDialog('editor')
}
bind('new',()=>draftEditor(false))
bind('edit',()=>draftEditor(true))
bind('sample',()=>{
  if((dirty||glossDirty) && !confirm(t('restore')))return
  text=sampleText
  rules=sampleRules
  example=exampleRules=true
  filename=''
  dirty=glossDirty=false
  error('error')
  resetReview(Prose.analyze({text,rules}).matches)
})
async function readFile(field,handler,errorId){
  const file=$(field).files[0]
  if(!file)return
  $(field).value=''
  error(errorId)
  const target=errorId==='error'?null:$('drawer')
  const oldFocus=document.activeElement
  try{
    if(file.size>2097152)throw Error('size')
    if(target)target.inert=true
    else document.querySelector('main').inert=document.querySelector('header').inert=true
    tell('working')
    const content=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    handler(content,file.name)
  }catch(e){error(errorId,Object.hasOwn(errors[lang],e.message)||e.message==='empty'?e.message:'invalid')}
  finally{
    if(target)target.inert=false
    else document.querySelector('main').inert=document.querySelector('header').inert=false
    oldFocus.focus({preventScroll:true})
    tell()
  }
}
bind('open',()=>$('draftFile').click())
$('draftFile').onchange=()=>readFile('draftFile',replaceDraft,'error')
function formRule(){
  return {from:$('from').value,to:$('to').value,caseSensitive:$('caseSensitive').checked,
    wholeWord:$('wholeWord').checked,exceptions:$('exceptions').value.split('\n').filter(Boolean)}
}
let baseline=''
const unsaved=()=>JSON.stringify(formRule())!==baseline
function canLeave(){return !unsaved()||confirm(t('discard'))}
function drawRules(){
  put('ruleHeading',t(exampleRules?'sampleGloss':'ownGloss')+' · '+rules.length)
  const fragment=document.createDocumentFragment()
  for(const [i,r] of rules.entries()){
    const btn=element('button')
    btn.setAttribute('aria-pressed',editIndex===i)
    btn.append(choice(r),icon('edit'))
    btn.onclick=()=>{if(i!==editIndex && canLeave())loadRule(i)}
    fragment.append(btn)
  }
  $('rulesList').replaceChildren(fragment)
  reveal('rulesList','[aria-pressed=true]')
}
function loadRule(i){
  const rule=rules[i]
  editIndex=rule?i:-1
  $('from').value=rule?.from||''
  $('to').value=rule?.to||''
  $('wholeWord').checked=!!rule?.wholeWord
  $('caseSensitive').checked=!!rule?.caseSensitive
  $('exceptions').value=rule?.exceptions.join('\n')||''
  baseline=JSON.stringify(formRule())
  show('delete',!!rule)
  error('ruleError')
  drawRules()
}
function glossary(){
  openDialog('drawer')
  loadRule(0)
}
for(const id of ['glossary','dictionary','manage'])bind(id,glossary)
$('drawer').oncancel=e=>{if(!canLeave())e.preventDefault()}
bind('addRule',()=>{if(canLeave()){loadRule(-1);$('from').focus()}})
function updateRules(next,index,confirmation){
  const normalized=Prose.normalize(next)
  const checked=Prose.analyze({text,rules:normalized}).matches
  if(confirmation && !confirm(t(confirmation)))return
  rules=normalized
  exampleRules=false
  glossDirty=true
  resetReview(checked)
  loadRule(index)
}
bind('saveRule',()=>{
  const next=rules.slice()
  const i=editIndex<0?rules.length:editIndex
  next[i]=formRule()
  try{
    updateRules(next,i,historyStack.length?'renew':null)
    if(!unsaved())put('ruleHeading',t('saved')+' · '+rules.length)
  }catch(e){error('ruleError',e.message)}
})
bind('delete',()=>updateRules(rules.filter((_,i)=>i!==editIndex),0,'remove'))
bind('reset',()=>updateRules([],0,'wipe'))
bind('importRules',()=>$('rulesFile').click())
$('rulesFile').onchange=()=>readFile('rulesFile',content=>{
  const next=JSON.parse(content)
  updateRules(next,0,(glossDirty || historyStack.length || unsaved())?'wipe':null)
},'ruleError')
bind('exportRules',()=>{
  if(unsaved()){error('ruleError','saveFirst');return}
  download(JSON.stringify(rules,null,2)+'\n','glossary.json','application/json')
})
localize()
render()
