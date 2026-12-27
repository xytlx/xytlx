function download(name,data,mime){
  const url=URL.createObjectURL(new Blob([data],{type:mime+';charset=utf-8'}))
  const link=el('a')
  link.href=url;link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
async function readFile(){
  const file=$('file').files[0]
  $('file').value=''
  if(!file||busy)return
  busy=true
  tell('loading')
  $('import').disabled=true
  $('ticket').inert=true
  try {
    if(file.size>262144)throw Error()
    const parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))
    if(!Quota.exact(parsed,['entries']))throw Error()
    Quota.validate(parsed.entries)
    if((mine.length||draft)&&!confirm(tr('replace'))){tell(null);return}
    mine=parsed.entries;sample=false;filter='all';dirty=false
    clearEditor();tell('loaded')
  }catch(ex){tell(ex instanceof Quota.InputError?ex:'invalidFile',true)}
  finally{busy=false;$('ticket').inert=false;translate()}
}
function preview(plan){
  const text=tr('calSummary',{list:tr(sample?'demo':'mine'),n:plan.events.length})
  const summary=(sample?tr('sampleWarning')+' ':'')+text
  if($('calSummary').textContent===summary)return
  set($('calSummary'),summary)
  const nodes=plan.events.map(e=>{
    const node=el('div','',[e.service,e.label,tr(e.type)].filter(Boolean).join(' · '))
    node.append(el('small','',formatTime(e.local,true)))
    return node
  })
  $('preview').replaceChildren(...(nodes.length?nodes:[el('p','',tr('noFuture'))]))
  $('ics').disabled=!nodes.length
}
function openCalendar(){
  if(draft){tell('draftWarning',true);return}
  $('calSummary').textContent=''
  $('alarm').replaceChildren(...[0,5,15,30,60,1440].map(n=>new Option(n?tr('minutes',{n}):tr('off'),String(n))))
  preview(makePlan())
  $('calendar').showModal()
}
function writeCalendar(){
  const plan=makePlan(Number($('alarm').value))
  if(!plan.events.length){preview(plan);return}
  download('LXResetGnomon'+(sample?'-Sample':'')+'.ics',Quota.calendar(plan,lang),'text/calendar')
  $('calendar').close()
  tell('calendarDone')
}
function pick(id){
  const input=$(id)
  const parts=input.value.match(/^(\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d)?)/)
  $('chosen').value=parts?parts[1].replace(' ','T'):''
  $('chosen').required=true
  set($('pickLabel'),tr(input.closest('.time').querySelector('button').dataset.a))
  set($('pickedZone'),tr('zone')+' · '+$('zone').value)
  $('apply').onclick=()=>{
    if(!$('chosen').reportValidity())return
    input.value=$('chosen').value.replace('T',' ')
    input.dispatchEvent(new Event('input',{bubbles:true}))
    $('picker').close()
  }
  $('picker').showModal()
}
function markDraft(){
  draft=true
  $('cancel').hidden=false
  error(null)
  tell(null)
}
$('editor').oninput=markDraft
$('editor').onsubmit=submit
$('local').onclick=()=>{$('zone').value=zone;markDraft()}
$('demo').onclick=()=>scope(true)
$('mine').onclick=()=>scope(false)
$('back').onclick=()=>{clearEditor();translate();focusTicket()}
$('cancel').onclick=()=>{if(discard()){clearEditor();translate()}}
$('edit').onclick=editEntry
$('used').onclick=()=>{
  const item=mine.find(r=>r.id===selected)
  item.used=!item.used;dirty=true
  clearEditor();tell('done');translate()
}
$('remove').onclick=()=>{
  if(!confirm(tr('deletePrompt')))return
  mine=mine.filter(r=>r.id!==selected)
  dirty=true;clearEditor();tell('deleted');translate()
}
$('order').onchange=()=>draw()
$('help').onclick=()=>$('guide').showModal()
$('export').onclick=openCalendar
$('ics').onclick=writeCalendar
$('import').onclick=()=>$('file').click()
$('file').onchange=readFile
$('save').onclick=()=>{
  if(draft){tell('draftWarning',true);return}
  download('LXResetGnomon.json',JSON.stringify({entries:mine},null,2)+'\n','application/json')
  dirty=false;tell('saved')
}
for(const b of all('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;draw()}
for(const b of all('[data-close]'))b.onclick=()=>b.closest('dialog').close()
for(const b of all('[data-pick]'))b.onclick=()=>pick(b.dataset.pick)
for(const id of ['recovery','reset'])$(id).onclick=()=>{
  if(kind!==id){chooseKind(id);markDraft()}
}
for(const id of ['en','zh'])$(id).onclick=()=>{
  lang=id==='zh'?'zh-CN':'en'
  try{localStorage.setItem(key,lang)}catch{}
  translate()
}
for(const z of new Set([zone,'UTC','+08:00','+05:30','-04:00','-07:00','Asia/Shanghai','Asia/Tokyo',
  'America/New_York','America/Los_Angeles','Europe/London',...(Intl.supportedValuesOf?.('timeZone')||[])]))
  $('zones').append(new Option(z,z))
window.addEventListener('beforeunload',e=>{if(draft||dirty){e.preventDefault();e.returnValue=true}})
clearEditor()
translate()
setInterval(()=>{if(!document.hidden)draw(false)},1000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw()})
new ResizeObserver(()=>draw(false)).observe($('axis'))
