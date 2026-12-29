'use strict'
const $=id=>document.getElementById(id)
const key='LXShardMoraine.lang'
let lang='en'
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN' } catch {}
const labels={
 title:['GGUF shard check','GGUF 分卷检查'], intro:['Check file order and header consistency before loading a model.','加载前核对分卷编号和文件头是否一致。'],
 offline:['Local only','仅在本机处理'],help:['Help','帮助'],pick:['Choose GGUF files','选择 GGUF 文件'],paste:['Paste list','粘贴清单'],sample:['Try sample','试用示例'],
 empty:['No files selected','尚未选择文件'],emptyHint:['Choose all parts together, open a .txt list or try a sample.','一次选中所有分卷，或打开 .txt 清单、试用示例。'],
 inventory:['Shard inventory','分卷清单'],part:['Part','卷号'],file:['Filename','文件名'],status:['Status','状态'],detail:['Inspection details','检查详情'],export:['Export JSON','导出 JSON'],
 limitNote:['Only names and bounded header data are checked. Weights are never verified.','仅检查文件名和有限的头部数据，未验证模型权重。'],
 clear:['Clear results','清空结果'],listHint:['One GGUF filename per line, without folders. Up to 256 entries.','每行一个 GGUF 文件名，不含路径。最多 256 条。'],
 invalid:['Use 1–256 .gguf filenames without paths or control characters, up to 255 characters each.','请提供 1–256 个 .gguf 文件名。每个最多 255 个字符，不含路径和控制字符。'],
 cancel:['Cancel','取消'],check:['Check list','检查清单'],how:['Check one model at a time','每次检查一个模型'],
 help1:['Choose all GGUF parts together. You can also open one UTF-8 .txt file (up to 256 KiB) or paste filenames. A list only shows gaps and naming conflicts.','一次选中同一模型的所有 GGUF 分卷。也可选择一个 UTF-8 的 .txt 文件（最多 256 KiB）或粘贴文件名。纯文件名清单只能判断缺号和命名冲突。'],
 help2:['Names like Firn-00001-of-00012.gguf normally start at 1. A zero filename switches that group to 0. The split.no header normally starts at 0. Different prefixes or totals stay separate.','例如 Firn-00001-of-00012.gguf 通常从 1 编号。发现 0 号文件时，该组按 0 起算。头部 split.no 通常从 0 开始。不同前缀或总卷数分组核对。'],
 help3:['Select a number or a row to inspect it. Up to 256 files, 1,024 positions per group, 16 MiB per file and 256 MiB per batch. Little-endian GGUF v2/v3 only. Missing fields can leave identity uncertain.','点击编号或表格行查看详情。每批最多 256 个文件，每组最多 1024 个编号。每卷最多读取 16 MiB，整批最多 256 MiB。仅支持小端 GGUF v2/v3。字段缺失时无法充分确认身份。'],
 help4:['Export JSON saves all groups in numeric order, including names, available identifiers and warnings. Missing positions are separate. Review before sharing. Only your language choice is remembered.','导出 JSON 会按编号保存所有组，含文件名、可用标识及警告。缺号单列。分享前请核对内容。仅在本机记住语言选择。'],
 close:['Close','关闭'],guard:['Replace current results?','替换当前结果？'],guardHint:['Your current check has not been exported. Keep it to export first, or discard the results. Your files stay unchanged.','本次检查尚未导出。可先保留并导出，或丢弃当前结果。原文件不受影响。'],
 keep:['Keep results','保留结果'],replace:['Discard results','丢弃结果'],demo:['Sample data','合成示例'],files:['Selected files','本机文件'],list:['Filenames only','仅文件名'],
 covered:['positions found','个编号已找到'],aligned:['Headers aligned','头部一致'],unknown:['Limited evidence','证据不足'],issues:['Issues found','发现异常'],
 gaps:['missing','缺失'],dupes:['duplicated','重复'],differences:['Metadata conflict','元数据冲突'],misaligned:['Check headers','检查头部'],
 gap:['Missing','缺失'],duplicate:['Duplicate','重复'],conflict:['Conflict','冲突'],ok:['Aligned','一致'],soft:['Unverified','未确认'],bad:['Review','需检查'],
 all:['Show all','显示全部'],filter:['Issues only','仅看异常'],nothing:['No issues in this group.','此组无异常。'],pickRow:['Select a position to see its evidence.','选择编号查看依据。'],
 expected:['Expected filename','预计文件名'],copy:['Copy filename','复制文件名'],copied:['Copied','已复制'],manual:['Select the filename above and copy it manually.','请选中上方文件名手动复制。'],
 missingHint:['This position is absent from the selection. Find the matching part and select the full set again.','所选清单中缺少此编号。请找到对应分卷，再次选择全套文件。'],
 sourceHint:['This is a synthetic example. Select your files to check a real set.','这是合成示例。请选择自己的文件进行实际检查。'],
 duplicateHint:['This position occurs more than once. Check the source of each copy and select one matching part.','该编号重复出现。请核对各副本来源，只选择其中一份匹配的分卷。'],
 common:['Majority','多数值'],outlier:['Outlier','少数值'],
 commonHint:['This part matches the majority. Check the source before choosing a version.','此卷与多数分卷一致。请根据来源确认所需版本。'],
 outlierHint:['This part differs from the majority. Check the source to confirm which version you need.','此卷与多数分卷不同。请根据来源确认所需版本。'],
 conflictHint:['These values differ across the set. Compare the source versions before loading.','组内字段不一致。请在加载前核对各卷的来源和版本。'],
 good:['Number, total and available identifiers agree. Weight data was not checked.','编号、总数和已有标识一致。未检查权重数据。'],
 fields:['Header fields','头部字段'], metaConflict:['Conflicting values','冲突值'], namesOnly:['Choose the GGUF files to compare their headers.','请选择 GGUF 文件以比对头部。'],
 group:['Model group','模型分组'],mixed:['Different filename prefixes found. Each set is checked separately.','发现不同的文件名前缀，各组独立检查。'],
 totals:['The same prefix declares different totals. Review each group.','同一前缀声明了不同的总卷数。请逐组核对。'],
 zeroNames:['A file starts at 0. Positions below use zero-based numbering.','检测到 0 号文件，本组按 0 起算。'],
 oneHeaders:['Header numbers look one-based. Standard split.no starts at 0.','头部疑似从 1 起算。常规 split.no 从 0 开始。'],
 unparsed:['Unknown filename pattern. Expected a name like Ice-1-of-2.gguf.','无法推断编号。常用格式为 Ice-1-of-2.gguf。'],
 range:['Filename number or total is out of range. Check the original name.','文件名编号或总数超出支持范围。请核对原名。'],
 headerRange:['Invalid split.no or split.count. Check the original part.','split.no 或 split.count 超出范围。请核对原分卷。'],
 number:['split.no does not match the filename offset.','split.no 与文件名换算后的编号不符。'],count:['split.count differs from the filename total.','split.count 与文件名中的总数不同。'],
 noSplit:['Split fields are incomplete.','分卷字段不完整。'],noIdentity:['No model name in this header. Identity is uncertain.','此头部缺少模型名，无法充分确认身份。'],
 repeatedHeader:['The same split.no appears in multiple files.','多个文件的 split.no 相同。'],
 magic:['Invalid GGUF signature. Check the file type.','GGUF 标识无效。请核对文件类型。'],
 malformed:['Malformed header. Compare with a trusted source.','头部结构异常。请与可信来源核对。'],
 truncated:['The header ends early. Check for an incomplete file.','头部被截断。请核对文件是否完整。'],
 unsupported:['Unsupported GGUF version or byte order. Use little-endian v2 or v3.','不支持此 GGUF 版本或字节序。请选小端 v2 或 v3 文件。'],
 limit:['The header exceeds a read or parsing limit. Try a smaller batch or check the source.','达到读取或解析上限。请缩小批次或核对原始文件。'],
 unreadable:['Could not read this file. Check access and select it again.','无法读取文件。请核对访问权限并重新选择。'],
 busy:['Reading headers','正在读取头部'],stop:['Stop','停止'],listError:['Choose up to 256 GGUF files or one UTF-8 .txt list up to 256 KiB.','请选择不超过 256 个 GGUF 文件，或一个不超过 256 KiB 的 UTF-8 .txt 清单。'],
 selected:['Selected part','所选分卷'],noNumber:['Unnumbered','无编号'],noGroup:['Cannot infer a set','无法推断分组'],focusNote:['Select a number to inspect','点击编号查看详情'],
 slot:['Position','编号'],totalGroups:['groups','组'],see:['View details','查看详情'],versionHint:['Available fields only','仅列已知字段']
}
const t=k=>labels[k][lang==='zh-CN'?1:0]
const paths={
 shield:'M12 3 4 6v6q0 6 8 9 8-3 8-9V6z M8.5 12l2 2 5-5',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17h.01',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5 M12 8h.01',
 folder:'M3 18V5h7l2 3h8v3 M3 19l2-8h17l-2 8Z',
 sample:'M12 3 3 8l9 5 9-5z M3 8v9l9 5 9-5V8 M12 13v9 M7.5 5.5l9 5',
 paste:'M8 5H5v16h14V5h-3 M9 3h6v4H9z M9 12h6 M9 16h4',
 save:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
 filter:'M3 5h18l-7 8v5l-4 2v-7z',
 layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
 ok:'M5 12l4 4L19 6',gap:'M4 12h16',bad:'M12 6v8m0 4h.01',
 duplicate:'M9 9h11v11H9z M5 15H4V4h11v1',
 warn:'M12 3 2 20h20z M12 9v4m0 3h.01',
 doc:'M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6m-6 4h4',
 trash:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7m4-7v7'
}
const icon=k=>'<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pad=n=>n===null?'—':String(n).padStart(2,'0')
const badge=(tone,label,mark)=>'<span class="badge '+tone+'">'+icon(mark)+t(label)+'</span>'

// Contour bands are drawn from short local curves, outside the data grid.
for(let i=0;i<57;i++){
  const y=i*3.7
  const d='M0 '+(142+y)+' C150 '+(145+y)+' 215 '+(38+y*1.17)+' 335 '+(64+y)+
    ' S491 '+(39+y*.65)+' 559 '+(10+y*.64)+' S690 '+(64+y*.54)+' 810 '+(-50+y*.88)
  $('bands').insertAdjacentHTML('beforeend','<path d="'+d+'" fill="none" stroke="#89e7c5" opacity="'+(i%10===0?.38:.17)+'" stroke-width="'+(i%10===0?1.3:.8)+'"/>')
}
let report,source,gi=0,selected,dirty=false,filter=false,busy=false,stop=false,progress=0,amount=0
let sampleIndex=0,problem='',pending
const group=()=>report?.groups[gi]
const sample=good=>{
  const stem=good?'Glacier-8B-Q6_K':'Firn-32B-Q4_K_M'
  const total=good?8:12
  return Array.from({length:total},(_,i)=>{
    const n=!good && i===3?9:i+1
    return {name:stem+'-'+String(n).padStart(5,'0')+'-of-'+String(total).padStart(5,'0')+'.gguf',
      meta:{'gguf.version':3,'general.name':stem.split('-')[0],'general.version':'2.1','general.architecture':'llama','split.no':n-1,'split.count':total}}
  })
}
function tone(r) {
  if(r.missing) return 'gap'
  if(!r.flags.length) return 'ok'
  if(r.flags.every(f=>['common','noIdentity','noSplit','limit','unreadable','unsupported','unparsed'].includes(f))) return 'soft'
  return 'bad'
}
function needsAttention(r){
  return r.missing || tone(r)==='bad' || r.flags.some(k=>['limit','unsupported','unreadable','unparsed'].includes(k)) ||
    (source!=='list'&&r.flags.some(k=>k==='noIdentity'||k==='noSplit'))
}
function label(r){
  return ['duplicate','conflict','outlier','common'].find(k=>r.flags.includes(k))||tone(r)
}
function mark(r){
  return r.flags.includes('duplicate')?'duplicate':({bad:'warn',soft:'info',gap:'gap',ok:'ok'})[tone(r)]
}
function items(){
  const g=group()
  if(!g) return []
  const out=g.rows.map((r,i)=>({...r,id:'r'+i}))
  for(const index of g.missing){
    const name=g.rows[0].name.replace(/ \(\d+\)(?=\.gguf$)/i,'').replace(/(\d+)([-_.]of[-_.]\d+\.gguf)$/i,(_,digits,end)=>String(index).padStart(digits.length,'0')+end)
    out.push({index,name,id:'m'+index,flags:[],missing:true,meta:{}})
  }
  return out.sort((a,b)=>(a.index??Infinity)-(b.index??Infinity))
}
function selectFirst(){
  const all=items()
  selected=(all.find(r=>r.missing)||all.find(r=>tone(r)==='bad')||all.find(r=>tone(r)==='soft')||all[0])?.id
}
function change(next,kind){
  report=next
  source=kind
  gi=0
  filter=false
  dirty=!!next && kind!=='demo'
  problem=''
  selectFirst()
  render()
  $('live').textContent=next?t(next.status):t('empty')
}
function showMap(g,all){
  const multi=report.groups.length>1
  const title=multi?'<select id="groups" aria-label="'+t('group')+'">'+report.groups.map((v,i)=>'<option value="'+i+'" '+(gi===i?'selected':'')+'>'+esc(v.stem)+' · '+(v.total||'?')+'</option>').join('')+'</select>':'<h2>'+esc(g.stem)+'</h2>'
  const tag=(style,mark,text)=>'<span class="legend '+style+'">'+icon(mark)+text+'</span>'
  let stats=''
  if(g.missing.length) stats+=tag('gap','warn',g.missing.length+' '+t('gaps'))
  if(g.duplicates.length) stats+=tag('bad','duplicate',g.duplicates.length+' '+t('dupes'))
  if(g.conflicts.length) stats+=tag('bad','warn',t('differences'))
  if(!stats || g.rows.some(r=>tone(r)==='bad'&&!r.flags.some(k=>['conflict','outlier','duplicate'].includes(k))))
    stats+=tag(g.status==='aligned'?'ok':g.status==='unknown'?'':'bad',g.status==='aligned'?'ok':'info',t(g.status))
  const count=g.total?'<strong>'+g.present+' <span>/ '+g.total+'</span></strong><span class="label">'+t('covered')+'</span>':t('noGroup')
  $('summary').innerHTML='<div class="mapline"><div class="summaryTitle">'+icon('layers')+title+'<small>'+t(source)+'</small></div><span class="hint">'+(multi?report.groups.length+' '+t('totalGroups'):t('focusNote'))+'</span></div><div class="numbers">'+count+'<i></i>'+stats+'</div>'
  if(multi) $('groups').onchange=e=>{gi=Number(e.target.value);filter=false;selectFirst();render();$('groups').focus()}
  const current=all.find(r=>r.id===selected)
  const saved=$('slots').scrollTop
  $('slots').innerHTML=all.filter((r,i)=>r.index!==null&&r.index!==all[i-1]?.index).map(r=>
    '<button class="slot '+tone(r)+'" id="slot-'+r.index+'" data-row="'+r.id+'" aria-label="'+t('slot')+' '+r.index+' · '+t(label(r))+'" aria-pressed="'+(r.index===current?.index)+'">'+pad(r.index)+icon(mark(r))+'</button>').join('')
  $('slots').scrollTop=saved
  const flags=[...report.flags,...g.flags]
  $('mixed').hidden=!flags.length
  $('mixed').textContent=flags.map(t).join(' ')
}

function showDetail(r,g) {
  const panel=$('detail')
  if(!r){panel.textContent=t('pickRow');return}
  const intro=r.missing?t('expected'):r.index===null?t('noNumber'):t('selected')+' '+pad(r.index)
  let tips=[]
  if(r.missing) tips.push(t('missingHint'))
  else if(source==='list') tips.push(t('namesOnly'))
  else if(!r.flags.length) tips.push(t('good'))
  for(const f of r.flags){
    if((r.read!==undefined&&!r.meta['gguf.version'] || source==='list')&&['noIdentity','noSplit'].includes(f))continue
    tips.push(t(['duplicate','conflict','outlier','common'].includes(f)?f+'Hint':f))
  }
  const field=(k,v)=>'<div class="'+(g.conflicts.includes(k)?'conflict':'')+'"><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>'
  let html='<div class="descHead"><strong>'+intro+'</strong>'+badge(tone(r),label(r),mark(r))+'</div><bdi class="filename">'+esc(r.name)+'</bdi>'+
    '<div class="advice '+tone(r)+'">'+tips.map(v=>'<p>'+esc(v)+'</p>').join('')+'</div>'
  if(r.missing) html+='<button class="outline" id="copy">'+icon('duplicate')+t('copy')+'</button>'
  if(g.conflicts.length && !r.missing){
    html+='<h3>'+t('metaConflict')+'</h3><dl>'+g.conflicts.map(k=>field(k,[...new Set(g.rows.map(v=>v.meta[k]).filter(v=>v!==undefined))].map(x=>x+' × '+g.rows.filter(v=>v.meta[k]===x).length).join('   /   '))).join('')+'</dl>'
  }
  if(Object.keys(r.meta).length) html+='<h3>'+t('fields')+'</h3><dl>'+Object.entries(r.meta).map(([k,v])=>field(k,v)).join('')+'</dl>'
  if(source==='demo')html+='<p class="demoHint">'+t('sourceHint')+'</p>'
  panel.innerHTML=html
  if(r.missing) $('copy').onclick=async e=>{
    const button=e.currentTarget
    try {await navigator.clipboard.writeText(r.name);button.textContent=t('copied')}
    catch {button.textContent=t('manual')}
  }
}
function render(){
  document.documentElement.lang=lang
  document.title='LXShardMoraine · '+t('title')
  for(const el of document.querySelectorAll('[data-i]')){
    el.innerHTML=(el.dataset.icon?icon(el.dataset.icon):'')+t(el.dataset.i)
  }
  $('en').setAttribute('aria-pressed',lang==='en')
  $('zh').setAttribute('aria-pressed',lang==='zh-CN')
  $('filter').setAttribute('aria-pressed',filter)
  $('filter').innerHTML=icon('filter')+t(filter?'all':'filter')
  $('notice').hidden=!problem
  $('notice').textContent=problem?t(problem):''
  $('empty').hidden=!!report
  $('emptyIcon').innerHTML=icon('layers')
  $('map').hidden=!report
  $('mixed').hidden=true
  for(const id of ['export','filter','clear']) $(id).disabled=!report||busy
  for(const id of ['sample','pick','paste']) $(id).disabled=busy
  $('progress').hidden=!busy
  if(busy){
    $('progress').innerHTML='<span id="progressText"></span><progress aria-label="'+t('busy')+'" max="'+amount+'"></progress><button id="stop">'+t('stop')+'</button>'
    $('stop').onclick=()=>{stop=true}
    updateProgress()
  }
  const g=group(), all=items()
  $('filter').disabled=!report||busy||(!filter&&!all.some(needsAttention))
  if(g) showMap(g,all)
  $('quantity').textContent=g?.rows.length||0
  const visible=filter?all.filter(needsAttention):all
  $('rows').innerHTML=visible.map(r=>'<tr class="'+(selected===r.id?'selected':'')+'" data-row="'+r.id+'"><td>'+pad(r.index)+'</td><td><button id="'+r.id+'" aria-pressed="'+(selected===r.id)+'" class="'+(r.missing?'guess':'')+'">'+icon(r.missing?'gap':'doc')+'<span dir="auto">'+esc(r.name)+'</span></button></td><td>'+ (r.meta['split.no']??'—')+'</td><td>'+badge(tone(r),label(r),mark(r))+'</td></tr>').join('')
  $('blank').hidden=!!visible.length
  $('blank').textContent=t(g?'nothing':'empty')
  showDetail(all.find(r=>r.id===selected),g)
}
function updateProgress(){
  $('progressText').textContent=t('busy')+' '+progress+' / '+amount
  $('progress').querySelector('progress').value=progress
}
function choose(e){
  const target=e.target.closest('[data-row]')
  if(!target) return
  selected=target.dataset.row
  const fromMap=target.classList.contains('slot')
  const focus=fromMap?target.id:selected
  if(fromMap)filter=false
  render()
  $(focus)?.focus({preventScroll:true})
  const detail=$('detail').getBoundingClientRect()
  if(detail.top<0 || detail.top>innerHeight-80) $('detail').scrollIntoView({block:'center'})
}
$('rows').onclick=choose
$('slots').onclick=choose
$('filter').onclick=()=>{
  filter=!filter
  if(filter) selected=items().find(needsAttention)?.id
  else selectFirst()
  render()
}
function language(to){
  lang=to
  try{localStorage.setItem(key,lang)}catch{}
  render()
}
$('en').onclick=()=>language('en')
$('zh').onclick=()=>language('zh-CN')
$('help').onclick=()=>$('guide').showModal()
for(const b of document.querySelectorAll('[data-close]')) b.onclick=()=>b.closest('dialog').close()
function protect(fn){
  if(!dirty){fn();return}
  pending=fn
  $('guard').showModal()
}
$('guard').onclose=()=>{pending=undefined}
$('replace').onclick=()=>{const go=pending;$('guard').close();go()}
$('sample').onclick=()=>protect(()=>change(inspect(sample(++sampleIndex%2===1)),'demo'))
$('clear').onclick=()=>protect(()=>{change(null);$('names').value='';$('pick').focus()})
$('paste').onclick=()=>{$('invalid').hidden=true;$('input').showModal()}
function fromText(text){
  if(text.length>262144 || new TextEncoder().encode(text).length>262144) throw new Error('input')
  return validate(text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).filter(s=>s.trim().length))
}
$('analyze').onclick=()=>{
  let values
  try{values=fromText($('names').value)}catch{$('invalid').hidden=false;$('names').focus();return}
  $('input').close()
  protect(()=>change(inspect(values),'list'))
}
$('pick').onclick=()=>$('files').click()
$('files').onchange=async()=>{
  const files=Array.from($('files').files)
  $('files').value=''
  if(!files.length || busy) return
  problem=''
  try{
    if(files.length===1 && /\.txt$/i.test(files[0].name)){
      if(files[0].size>262144) throw new Error()
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await files[0].arrayBuffer())
      const values=fromText(text)
      protect(()=>change(inspect(values),'list'))
      return
    }
    validate(files.map(f=>f.name))
  }catch{problem='listError';render();return}
  protect(async()=>{
    busy=true
    stop=false
    progress=0
    amount=files.length
    render()
    let remaining=MAX_BATCH
    const entries=[]
    try{
      for(const file of files){
        if(stop) break
        const result=await readHeader(file,remaining)
        remaining-=result.read
        entries.push({name:file.name,...result})
        progress++
        updateProgress()
        if(progress%4===0)await new Promise(resolve=>setTimeout(resolve,0))
      }
      if(!stop) change(inspect(entries),'files')
    }catch{problem='unreadable'}
    finally{busy=false;render()}
  })
}
$('export').onclick=()=>{
  const data={app:'LXShardMoraine',version:'0.1.1',source,language:lang,note:t('limitNote'),...report}
  const codes=new Set([report.status,...report.flags,'missingHint','duplicateHint','conflictHint','commonHint','outlierHint'])
  for(const g of report.groups){
    for(const k of [g.status,...g.flags]) codes.add(k)
    for(const r of g.rows) for(const k of r.flags) codes.add(k)
  }
  data.legend=Object.fromEntries([...codes].map(k=>[k,t(k)]))
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}))
  const link=document.createElement('a')
  link.href=url
  link.download='LXShardMoraine-'+source+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  dirty=false
}
change(inspect(sample(false)),'demo')
