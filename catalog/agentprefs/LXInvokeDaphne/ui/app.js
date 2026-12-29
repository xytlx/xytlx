'use strict'
const $=id=>document.getElementById(id)
const key='LXInvokeDaphne.lang'
let lang='en'
try {if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'} catch {}
const tr=k=>messages[k][Number(lang==='zh-CN')]
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const tri=x=>tr(x===null?'unknown':x?'yes':'no')
const paths={
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8.5 11.5l2.5 2.5 5-5',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3',
  open:'M3 18V5h7l2 3h8v3M3 19l3-8h16l-3 8z',
  paste:'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 11h6m-6 4h4',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.5 9a2.5 2.5 0 1 1 4 2q-1.5 1-1.5 2.5M12 17h.01',
  moon:'M10 3a9 9 0 1 0 11 11A8 8 0 0 1 10 3Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  matrix:'M3 4h18v16H3zM3 9h18M3 14.5h18M9 4v16m6-16v16',
  tune:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  x:'M6 6l12 12M6 18 18 6',plus:'M12 5v14M5 12h14',reset:'M4 11a8 8 0 1 1 2 7M4 4v7h6',
  bin:'M4 6h16m-14 0 1 15h10l1-15M9 5V3h6v2m-5 5v7m4-7v7',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  file:'M6 2h8l5 5v15H6zM14 2v6h5m-10 5h7m-7 4h5',
  manual:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 21v-2a7 6 0 0 1 14 0v2',
  model:'M12 3q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9ZM19 3v4m-2-2h4',
  visible:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  both:'M7 8a3 3 0 1 0 .01 0M2 20a5 5 0 0 1 10 0M17 3q0 6 5 6-5 0-5 6 0-6-5-6 5 0 5-6Z',
  neither:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 6l12 12',
  conflict:'M12 3 1.8 21h20.4zM12 9v5m0 3h.01',check:'M4 12l5 5L20 6',
  edit:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',code:'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  box:'M12 2 2 7l10 5 10-5zM2 7v10l10 5 10-5V7M12 12v10',
  layers:'M2 7 12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  cloud:'M7 19a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8z',
  list:'M9 6h12m-12 6h12M9 18h12M3 5l1 1 2-2m-3 7 1 1 2-2m-3 7 1 1 2-2'
}
function icon(k){return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'}
const sampleHosts=()=>[
  {name:'Atlas',visible:true,manual:true,model:true,honorManual:true,honorModel:true,hideWhenDisabled:true},
  {name:'Orbit',visible:true,manual:true,model:true,honorManual:false,honorModel:false,hideWhenDisabled:false},
  {name:'Nimbus',visible:true,manual:true,model:true,honorManual:true,honorModel:null,hideWhenDisabled:null}
]
function examples(){
  return [
    ['publish-notes','Publish release notes.',true,true],
    ['trace-imports','Map local imports.',true,false],
    ['index-context','Index background terms.',false,false],
    ['archive-drafts','Archive completed drafts.',true,'yes'],
    ['extract-tables','Read column headings.',true,undefined],
    ['sync-labels','Compare label lists.',true,false,'\nuser-invocable: false']
  ].map(([name,desc,user,model,extra=''])=>({file:'SKILL.md',text:['---','name: '+name,'description: '+desc,'user-invocable: '+user+extra,...(model===undefined?[]:['disable-model-invocation: '+model]),'---','',desc].join('\n')}))
}
let docs=examples(),hosts=sampleHosts(),demo=true,custom=false,filter='all',selected=1,hostIndex=1,report,expanded=false
let errorCode='',mode='',draft=[],asJSON=false,dialogCode='',toastTimer,revision=0
const btn=(id,k,symbol,style='')=>'<button type="button" class="'+style+'" id="'+id+'">'+(symbol?icon(symbol):'')+tr(k)+'</button>'
function inform(code){
  clearTimeout(toastTimer)
  $('toast').textContent=tr(code)
  $('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,3200)
}
const errorString=k=>Object.hasOwn(messages,k)?tr(k):Daphne.errorText(k,lang)
function error(code=''){
  errorCode=code
  $('error').hidden=!code
  $('error').textContent=code?errorString(code):''
}
function localize(){
  document.documentElement.lang=lang
  document.title=tr('title')+' · LXInvokeDaphne'
  document.querySelectorAll('[data-text]').forEach(e=>e.textContent=tr(e.dataset.text))
  document.querySelectorAll('[data-icon]').forEach(e=>{
    e.querySelector(':scope > .ic')?.remove()
    e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon))
  })
  document.querySelectorAll('[data-label]').forEach(e=>{
    const txt=tr(e.dataset.label)
    e.setAttribute('aria-label',txt)
    if(e.tagName==='INPUT') e.placeholder=txt
    else e.title=txt
  })
  $('en').setAttribute('aria-pressed',lang==='en')
  $('zh').setAttribute('aria-pressed',lang==='zh-CN')
  $('dialogLang').textContent=lang==='en'?'简体中文':'English'
  $('dialogLang').lang=lang==='en'?'zh-CN':'en'
  error(errorCode)
}
function setLanguage(next){
  if(mode==='hosts'&&!asJSON) readGrid()
  lang=next
  $('toast').hidden=true
  try{localStorage.setItem(key,lang)}catch{inform('memory')}
  const whyOpen=$('why')?.open, previous=$('scroll').scrollTop
  const codeScroll=document.querySelector('.source')?.scrollTop
  localize()
  render()
  $('scroll').scrollTop=previous
  if(whyOpen&&$('why')) $('why').open=true
  if(codeScroll) document.querySelector('.source').scrollTop=codeScroll
  if(mode) drawDialog(true)
}
function status(row){
  return tr(({ok:'ok',review:'statusReview',conflict:'statusConflict',unknown:'statusUnknown'})[row.status])
}
function access(row) {
  if(row.manual===null || row.model===null) return ['unknown','help']
  return row.manual?(row.model?['both','both']:['manualOnly','manual']):(row.model?['modelOnly','model']:['neither','neither'])
}
function fieldCount(n){return n===1?tr('fieldOne'):tr('fieldCount').replace('{n}',n)}
function cell(s,row,i){
  const [key,symbol]=access(row), gap=row.status==='conflict'
  const detail=[row.host,tr(key),tr('visible')+' '+tri(row.visible),tr('manual')+' '+tri(row.manual),tr('model')+' '+tri(row.model),status(row),...(s.issues.length?[fieldCount(s.issues.length)]:[])].join(' · ')
  return '<td><button class="cell '+key+(gap?' gap':'')+'" data-h="'+i+'" data-s="'+s.id+'" aria-pressed="'+(selected===s.id&&hostIndex===i)+'" title="'+esc(detail)+'" aria-label="'+esc((s.name||s.file)+' · '+detail)+'">'+
    '<span>'+icon(symbol)+tr(key)+'</span>'+(gap?icon('conflict'):'')+'</button></td>'
}
function render(){
  report=docs.length?Daphne.audit({documents:docs,hosts,lang}):{skills:[]}
  $('origin').textContent=tr(demo?'sampleTag':'ownTag')
  $('origin').hidden=!docs.length
  $('hint').textContent=tr(demo?'sampleHint':'hint')
  $('open').title=tr(demo?'sampleHint':'start')
  $('sample').hidden=demo&&!custom&&docs.length===examples().length
  for(const id of ['matrixSave','listSave','clear']) $(id).disabled=!docs.length
  renderTable()
}
function renderTable(){
  const q=$('query').value.trim().toLowerCase()
  const {skills}=report
  const groups={all:skills,conflict:skills.filter(s=>s.rows.some(r=>r.status==='conflict')),
    review:skills.filter(s=>s.issues.length||s.rows.some(r=>['unknown','review'].includes(r.status)))}
  for(const [id,arr] of Object.entries(groups)){
    $(id).innerHTML=tr(id)+' <span>'+arr.length+'</span>'
    $(id).setAttribute('aria-pressed',filter===id)
  }
  const shown=groups[filter].filter(s=>[s.name,s.file,String(s.id)].some(x=>x&&x.toLowerCase().includes(q)))
  if(!shown.some(s=>s.id===selected)) {selected=shown[0]?.id||0;expanded=false}
  const header=hosts.map((h,i)=>'<th scope="col">'+icon(['layers','box','cloud'][i%3])+'<bdi>'+esc(h.name)+'</bdi></th>').join('')
  const rows=shown.map(s=>'<tr class="'+(selected===s.id?'current':'')+'"><th scope="row"><div class="doc">'+
    '<span class="docicon">'+icon('file')+'</span><span><bdi>'+esc(s.name||s.file)+'</bdi><small><bdi>'+esc(s.file)+'</bdi> · #'+String(s.id).padStart(2,'0')+'</small></span>'+
    (s.issues.length?'<span class="warn" role="img" title="'+fieldCount(s.issues.length)+'" aria-label="'+fieldCount(s.issues.length)+'">'+icon('conflict')+'</span>':'')+'</div></th>'+
    s.rows.map((r,i)=>cell(s,r,i)).join('')+'</tr>').join('')
  $('matrix').innerHTML='<thead><tr><th scope="col">'+tr('skill')+'</th>'+header+'</tr></thead><tbody>'+rows+'</tbody>'
  $('count').textContent=tr('count').replace('{n}',shown.length).replace('{total}',skills.length).replace('{hosts}',hosts.length)
  $('empty').hidden=!!shown.length
  $('empty').innerHTML=docs.length?tr('empty')+btn('reset','reset','reset','link'):tr('noDoc')
  if($('reset')) $('reset').onclick=resetView
  inspect()
}
function resetView(){
  $('query').value=''
  filter='all'
  render()
}
function inspect(){
  const s=report.skills[selected-1]
  if(!s){$('inspector').innerHTML='<div class="blank">'+icon('matrix')+tr(docs.length?'choose':'noDoc')+'</div>';return}
  const h=hosts[hostIndex],row=s.rows[hostIndex],gap=row.status==='conflict'
  const lines=docs[selected-1].text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).slice(0,s.end+1)
  const focus=new Set(s.issues.map(x=>x.line))
  for(const f of row.findings) {
    if(f.startsWith('model')) focus.add(s.lines['disable-model-invocation'])
    if(f.startsWith('manual')) focus.add(s.lines['user-invocable'])
  }
  const code=s.end?lines.map((line,i)=>{
    if(!expanded&&lines.length>8 && ![0,s.end].includes(i)&&!focus.has(i+1)&&!Object.values(s.lines).includes(i+1)) return ''
    const m=/^([^:]+:)(.*)$/.exec(line)
    return '<div class="line '+(focus.has(i+1)?'hot':'')+'"><span>'+(i+1)+'</span><code>'+(m?'<b>'+esc(m[1])+'</b>'+esc(m[2]):esc(line))+'</code></div>'
  }).join(''):'<p>'+tr('noHeader')+'</p>'
  const details=['visible','manual','model'].map(k=>'<div class="decision">'+icon(k)+tr(k)+'<strong class="v'+row[k]+'">'+icon(row[k]===null?'help':row[k]?'check':'x')+tri(row[k])+'</strong></div>').join('')
  const findings=s.issues.map(i=>'<p><b>'+(i.line?'L'+i.line+' ':'')+esc(i.field)+'</b> '+Daphne.say(i.code,lang)+'</p>').join('')+
    row.findings.map(k=>'<p>'+Daphne.say(k,lang)+'</p>').join('')
  const options=hosts.map((a,i)=>'<option value="'+i+'" '+(i===hostIndex?'selected':'')+'>'+esc(a.name)+'</option>').join('')
  $('inspector').innerHTML='<div class="code"><div class="codebar">'+icon('code')+'<strong>'+tr('header')+' · #'+String(s.id).padStart(2,'0')+'</strong><div class="spacer"></div>'+btn('edit','edit','edit','link')+'</div>'+
    '<div class="source">'+code+'</div>'+(lines.length>8?btn('expand',expanded?'hideExtra':'showAll',null,'link'):'')+'</div>'+
    '<div class="analysis"><div class="verdict"><h2>'+tr('result')+'</h2><select id="focus" aria-label="'+tr('focus')+'">'+options+'</select></div>'+
    '<div class="decisions">'+details+'</div><div class="notice '+row.status+'"><strong>'+icon(gap?'conflict':row.status==='ok'?'check':'help')+status(row)+'</strong>'+
    (findings||'<p>'+tr('noConflict')+'</p>')+'</div>'+
    '<details id="why"><summary>'+tr('reasons')+'</summary>'+Daphne.keys.map(k=>'<div>'+tr(k)+'<b>'+tri(h[k])+'</b></div>').join('')+'<p>'+tr('hostHelp')+'</p></details>'+
    '<div class="asidefoot"><span>'+tr(custom?'custom':'demo')+'</span>'+btn('remove','remove','bin','link')+'</div></div>'
  $('focus').onchange=e=>selectCell(selected,Number(e.target.value),'focus')
  $('edit').onclick=()=>show('edit')
  $('remove').onclick=()=>show('remove')
  if($('expand')) $('expand').onclick=()=>{expanded=!expanded;inspect();$('expand').focus()}
}
function selectCell(id,i,focus){
  selected=id;hostIndex=i;expanded=false
  document.querySelectorAll('.cell').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.s)===id && Number(b.dataset.h)===i))
  document.querySelectorAll('tbody tr').forEach(r=>r.classList.toggle('current',!!r.querySelector('[aria-pressed=true]')))
  inspect()
  if(focus){
    $(focus).focus({preventScroll:true})
    $('matrix').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
}

function save(name,s,type='text/plain'){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([s],{type:type+';charset=utf-8'}))
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),15000)
  inform('saved')
}
function saveJSON(name,data){save(name+'.json',JSON.stringify(data,null,2)+'\n','application/json')}
function changeDocs(next,idx=1,sample=false){
  if(next.length) Daphne.audit({documents:next,hosts,lang})
  docs=next
  selected=idx;expanded=false;demo=sample
  revision++
  error()
  resetView()
  $('matrix').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function addDocs(add){
  const prev=demo?[]:docs
  changeDocs([...prev,...add],prev.length+1)
}
async function read(file){
  const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer())
  if(text.includes('\0')) throw Error('invalidFile')
  return text
}
async function importFiles(files){
  if(!files.length)return
  const stamp=++revision
  $('busy').hidden=false
  $('open').disabled=true
  error()
  try{
    if(files.length+(demo?0:docs.length)>40) throw Error('documents')
    if(files.some(f=>f.size>131072)||files.reduce((a,f)=>a+f.size,0)>524288) throw Error('size')
    const add=await Promise.all(files.map(async file=>({file:file.name,text:await read(file)})))
    if(stamp===revision)addDocs(add)
  }catch(e){if(stamp===revision)error(['documents','size'].includes(e.message)?e.message:'invalidFile')}
  finally{$('busy').hidden=true;$('open').disabled=false}
}
function dialogError(code=''){
  dialogCode=code
  $('dialogError').hidden=!code
  $('dialogError').textContent=code?errorString(code):''
}
function readGrid(){
  draft=Array.from($('grid').rows).slice(2).map(row=>{
    const h={name:row.querySelector('input').value}
    row.querySelectorAll('select').forEach((select,i)=>h[Daphne.keys[i]]=JSON.parse(select.value))
    return h
  })
}
function hostGrid(){
  const header=Daphne.keys.map(k=>'<th scope="col">'+tr(k)+'</th>').join('')
  return '<div class="scroll"><table id="grid"><thead><tr><th rowspan="2">'+tr('host')+'</th><th colspan="3">'+tr('defaults')+'</th><th colspan="3">'+tr('rules')+'</th><th rowspan="2"></th></tr><tr>'+header+'</tr></thead><tbody>'+
    draft.map((h,i)=>'<tr><td><input aria-label="'+tr('host')+' '+(i+1)+'" maxlength="48" value="'+esc(h.name)+'"></td>'+
      Daphne.keys.map(k=>'<td><select aria-label="'+tr('host')+' '+(i+1)+' · '+tr(k)+'">'+[true,false,null].map(x=>'<option value="'+x+'" '+(h[k]===x?'selected':'')+'>'+tri(x)+'</option>').join('')+'</select></td>').join('')+
      '<td><button class="plain" data-delete="'+i+'" aria-label="'+tr('remove')+' '+(i+1)+'" '+(draft.length<2?'disabled':'')+'>'+icon('bin')+'</button></td></tr>').join('')+'</tbody></table></div>'
}
function currentHosts(){if(asJSON)return Daphne.parseHosts($('json').value);readGrid();return Daphne.validateHosts(draft)}
function show(type){
  if(!$('busy').hidden) return
  mode=type
  asJSON=false
  draft=hosts.map(h=>({...h}))
  dialogCode=''
  drawDialog()
  $('dialog').showModal()
  if(type==='paste'||type==='edit') $('source').focus()
  else $('cancel').focus()
}
function drawDialog(preserve=false){
  const saved={}
  for(const id of ['json','source','fileName']) if(preserve&&$(id)) saved[id]=$(id).value
  const content=$('body')
  $('dialog').className=mode
  $('dialogTitle').textContent=tr(mode)
  $('apply').textContent=tr(({hosts:'apply',paste:'add',edit:'update',help:'close'})[mode]||mode)
  $('cancel').hidden=mode==='help'
  dialogError(dialogCode)
  if(mode==='hosts'){
    content.innerHTML='<p>'+tr('hostNote')+'</p>'+(!custom?'<p class="callout">'+tr('demoNote')+'</p>':'')+
      '<div class="tools">'+btn('jsonMode',asJSON?'formMode':'jsonMode',asJSON?'matrix':'code')+
      btn('import','import','open')+btn('saveHosts','saveHosts','download')+'<input type="file" id="hostFile" accept=".json" hidden><div class="spacer"></div>'+
      (!asJSON?btn('addHost','addHost','plus'):'')+'</div>'+
      (asJSON?'<textarea aria-label="'+tr('table')+'" id="json" spellcheck="false"></textarea>':hostGrid())+'<p>'+tr('hostHelp')+'</p>'
    if(asJSON) $('json').value=saved.json??JSON.stringify(draft,null,2)
    else {
      $('addHost').disabled=draft.length>=8
      $('addHost').onclick=()=>{
        readGrid()
        draft.push({...Object.fromEntries(Daphne.keys.map(k=>[k,null])),name:''})
        drawDialog()
        document.querySelector('#grid tbody tr:last-child input').focus()
      }
      document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{
        readGrid();draft.splice(Number(b.dataset.delete),1);drawDialog()
      })
    }
    $('jsonMode').onclick=()=>{
      try{
        if(asJSON) draft=currentHosts()
        else readGrid()
        asJSON=!asJSON;dialogError();drawDialog()
      }catch(e){dialogError(e.message)}
    }
    $('saveHosts').onclick=()=>{try{saveJSON('hosts',currentHosts())}catch(e){dialogError(e.message)}}
    $('import').onclick=()=>$('hostFile').click()
    $('hostFile').onchange=async e=>{
      const target=e.target,f=target.files[0]
      if(!f)return
      target.value=''
      if(f.size>32768)return dialogError('hostSize')
      try{
        const parsed=Daphne.parseHosts((await read(f)).replace(/^\uFEFF/,''))
        if(target!==$('hostFile')||mode!=='hosts')return
        draft=parsed
        asJSON=false;dialogError();drawDialog()
      }catch(e){if(target===$('hostFile')) dialogError(['hosts','sameHost','json','duplicateJSON'].includes(e.message)?e.message:'invalidFile')}
    }
  } else if(mode==='paste'||mode==='edit'){
    const doc=mode==='edit'?docs[selected-1]:{file:'SKILL.md',text:''}
    content.innerHTML='<p>'+tr('pasteHint')+'</p>'+(mode==='edit'&&demo?'<p class="callout">'+tr('exampleEdit')+'</p>':'')+'<label>'+tr('file')+'<input id="fileName" maxlength="255"></label><label>'+tr('source')+'<textarea id="source" spellcheck="false"></textarea></label>'
    $('source').value=saved.source??doc.text
    $('fileName').value=saved.fileName??doc.file
  } else if(mode==='help'){
    content.innerHTML=['start','read','hostHelp','limits','privacy','findHint'].map(k=>'<p>'+tr(k)+'</p>').join('')
  } else content.innerHTML='<p>'+tr(mode+'Note')+'</p>'
}
$('apply').onclick=()=>{
  try{
    if(mode==='hosts'){
      const next=currentHosts()
      hosts=next;hostIndex=Math.min(hostIndex,hosts.length-1)
      custom=JSON.stringify(hosts)!==JSON.stringify(sampleHosts())
      render()
    }else if(mode==='paste'||mode==='edit'){
      const item={file:$('fileName').value,text:$('source').value}
      if(!item.text.trim())return dialogError('blank')
      if(mode==='paste'||demo) addDocs([item])
      else changeDocs(docs.map((d,i)=>i===selected-1?item:d),selected)
    }else if(mode==='clear')changeDocs([])
    else if(mode==='sample'){hosts=sampleHosts();hostIndex=1;custom=false;changeDocs(examples(),1,true)}
    else if(mode==='remove')changeDocs(docs.filter((_,i)=>i!==selected-1),Math.max(1,selected-1),demo&&docs.length>1)
    $('dialog').close()
  }catch(e){dialogError(e.message)}
}
$('dialog').onclose=()=>{mode='';$('body').replaceChildren();draft=[]}
$('close').onclick=$('cancel').onclick=()=>$('dialog').close()
$('dialogLang').onclick=()=>setLanguage(lang==='en'?'zh-CN':'en')
$('open').onclick=()=>$('files').click()
$('files').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';importFiles(files)}
$('en').onclick=()=>setLanguage('en')
$('zh').onclick=()=>setLanguage('zh-CN')
$('theme').onclick=()=>{
  $('theme').dataset.icon=document.body.classList.toggle('dark')?'sun':'moon'
  $('theme').innerHTML=icon($('theme').dataset.icon)
}
for(const k of ['help','hosts','paste','clear','sample'])$(k).onclick=()=>show(k)
for(const k of ['all','conflict','review'])$(k).onclick=()=>{filter=k;renderTable()}
$('query').oninput=renderTable
$('matrix').onclick=e=>{
  const b=e.target.closest('[data-h]')
  if(b) selectCell(Number(b.dataset.s),Number(b.dataset.h))
}
$('matrixSave').onclick=()=>saveJSON('invocation-matrix',{...report,sampleDocuments:demo,exampleHosts:!custom})
$('listSave').onclick=()=>save('migration-checklist.txt',(demo?tr('sampleTag')+'\n':'')+(!custom?tr('demoNote')+'\n':'')+report.checklist)
let matches=[],prior
function find(){
  const q=$('find').value.toLowerCase().trim()
  matches=['hosts','open','paste','query','all','conflict','review','matrixSave','listSave','help','theme','sample','clear','edit','remove'].filter(k=>{
    const b=$(k)
    return b&&!b.disabled&&!b.hidden&&tr(k).toLowerCase().includes(q)
  })
  $('hits').innerHTML=matches.map(k=>'<button data-target="'+k+'">'+tr(k)+'</button>').join('')||tr('none')
}
function palette(){
  if($('dialog').open||$('palette').open)return
  prior=document.activeElement
  $('find').value=''
  find()
  $('palette').showModal()
  $('find').focus()
}
function target(id){
  $('palette').close()
  $(id)?.focus()
}
$('commands').onclick=palette
$('find').oninput=find
$('find').onkeydown=e=>{if(e.key==='Enter'&&matches.length){e.preventDefault();target(matches[0])}}
$('hits').onclick=e=>{if(e.target.dataset.target) target(e.target.dataset.target)}
$('escape').onclick=()=>{$('palette').close();prior?.focus()}
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.key==='/'||e.code==='Slash')){e.preventDefault();palette()}
  if(e.key==='Escape'&&$('palette').open){e.preventDefault();$('escape').click()}
})
localize()
render()
