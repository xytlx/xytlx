const $ = id => document.getElementById(id)
const storageKey = 'LXCitePebble.lang'
const exampleText = [
  'doi:10.5555/shore.1',
  'https://atlas.example/map?v=2',
  '10.5555/shore.3',
  'Coastal field notes',
  'https://atlas.example/map?v=1'
].join('\n')
const exampleData = [
  'Title,DOI,URL',
  'Coastal field notes,10.5555/SHORE.1,',
  'Coastal field notes,10.5555/shore.2,',
  'Tidal atlas,,https://atlas.example/map?v=1',
  'Sand samples,,'
].join('\n')
let language = 'en', records = [], result = null, filter = 'all', page = 0
let demo = false, loading = false, problem = null, promptKey = ''
const groups = ['all','found','miss','unknown']
const perPage = 50
const expanded = new Set()
const shown = new Map()
let reviewOpen = false
try { if (localStorage.getItem(storageKey) === 'zh-CN') language = 'zh-CN' } catch {}

function t(k, values={}) {
  return messages[language][k].replace(/\{(\w+)\}/g, (_,name)=>values[name])
}
function node(type, content, cls) {
  const el = document.createElement(type)
  if (content != null) el.textContent = content
  if (cls) el.className = cls
  return el
}
function text(id, value) { $(id).textContent = value }
function press(el, on) { el.setAttribute('aria-pressed',String(on)) }
function countInput() { return $('paste').value.split('\n').filter(v=>v.trim()).length }
function translate(code) {
  language = code
  document.documentElement.lang = language
  document.title = 'LXCitePebble · ' + t('title')
  press($('en'),language === 'en')
  press($('zh'),language === 'zh-CN')
  document.querySelectorAll('[data-i]').forEach(el=>{el.textContent = t(el.dataset.i)})
  $('paste').placeholder = t('placeholder')
  $('filters').setAttribute('aria-label',t('results'))
  render()
}
function setLanguage(code) {
  try { localStorage.setItem(storageKey,code) } catch {}
  translate(code)
}
function invalidate() {
  filter = 'all'
  page = 0
  expanded.clear()
  shown.clear()
  promptKey = ''
  result = null
}
function recordCard(record) {
  const card = node('div',null,'record')
  card.append(node('strong',record.title || t('untitled')),
    node('p','['+record.order+'] '+record.file+' · #'+record.number),
    node('p',record.ids.join('\n') || t('noID')))
  return card
}
function appendRecords(parent, list, token) {
  const more = node('button',t('more'))
  let start = 0
  function chunk(end) {
    for (; start < Math.min(end,list.length); start++) parent.append(recordCard(list[start]))
    if (start < list.length) parent.append(more)
  }
  more.onclick = () => {
    const first = start
    more.remove()
    shown.set(token, start+20)
    chunk(start+20)
    const item = parent.querySelectorAll('.record')[first]
    item.tabIndex = -1
    item.focus()
  }
  chunk(shown.get(token) || 20)
}
function renderLibrary() {
  const box = $('library')
  box.replaceChildren()
  $('pick').classList.toggle('loaded',!!records.length)
  text('pickText',t(records.length ? 'replace' : 'pick'))
  $('pick').disabled = loading
  if (loading) box.append(node('p',t('reading')))
  if (demo) box.append(node('strong',t($('paste').value === exampleText ? 'demo' : 'demoEdit')))
  let entry
  for (const record of records) {
    if (record.number === 1) {
      const file = node('div',null,'file')
      entry = node('small')
      file.append(node('span','['+record.order+']'),node('span',record.file),entry)
      box.append(file)
    }
    entry.textContent = t(record.number === 1 ? 'record' : 'records',{n:record.number})
  }
  const missing = result ? result.missing : records.filter(r=>!r.ids.some(Pebble.key))
  if (missing.length) {
    const d = node('details')
    d.id = 'sourceReview'
    d.open = reviewOpen
    d.append(node('summary',t(missing.length === 1 ? 'oneMissing' : 'sourceReview',{n:missing.length})))
    appendRecords(d,missing,'missing')
    d.ontoggle = ()=>{ if(d.isConnected) reviewOpen = d.open }
    box.append(d)
  }
  const error = $('error')
  error.replaceChildren()
  if (problem) {
    const {file, code} = problem
    error.append(node('p',(file ? file+' — ' : '')+t(code)+(records.length ? ' '+t('errorRetain') : '')))
  }
}
function resultRow(row) {
  const d = node('details'), summary = node('summary')
  const value = node('span')
  value.append(node('span',row.raw,'raw'))
  if (row.hits.length) {
    const hit = row.hits[0]
    value.append(node('span',row.hits.length > 1 ? t('multiple',{n:row.hits.length})
      : (hit.title || t('untitled'))+' · ['+hit.order+'] '+hit.file+' #'+hit.number,'meta'))
  }
  summary.append(node('span',String(row.line).padStart(2,'0'),'number'),value,node('span',t(row.status),'status '+row.status))
  d.append(summary)
  function details() {
    if (d.children.length>1) return
    const panel = node('div',null,'evidence')
    if (row.key) panel.append(node('p',t('normalized')+' — '+row.key))
    if (row.hits.length) appendRecords(panel,row.hits,row.line)
    else panel.append(node('p',t(!row.key ? 'invalid' : row.status==='miss' ? 'notFound' : 'unusable')))
    d.append(panel)
  }
  if (expanded.has(row.line)) { details(); d.open = true }
  d.ontoggle = () => {
    if (!d.isConnected) return
    if (d.open) { expanded.add(row.line); details() }
    else expanded.delete(row.line)
  }
  return d
}
function renderResults() {
  const n = countInput(), hasFiles = records.length > 0
  const rows = result?.rows || []
  const counts = {all:rows.length,found:0,miss:0,unknown:0}
  for (const row of rows) counts[row.status]++
  const list = filter === 'all' ? rows : rows.filter(row=>row.status === filter)
  for (const k of groups) {
    text('n-'+k,counts[k])
    const button = $('filter-'+k)
    button.disabled = !result
    press(button,k === filter)
  }
  text('announcement',result ? t('summary',{n:rows.length,f:counts.found,m:counts.miss,u:counts.unknown}) : '')
  text('lineCount',n ? t(n===1?'one':'lines',{n}) : '')
  text('prompt',promptKey ? t(promptKey) : '')
  $('reset').disabled = loading || !(hasFiles || $('paste').value || problem)
  $('export').disabled = !result || loading
  $('check').disabled = loading
  $('example').hidden = !!(loading || hasFiles || $('paste').value)
  $('empty').hidden = !!list.length
  if (!list.length) {
    const [heading,msg] = loading ? ['reading','waitingFiles'] : result ? ['noRows','other'] :
      hasFiles && n ? ['both','bothHint'] : hasFiles ? ['waiting','noInput'] : n ? ['waiting','noFiles'] : ['empty','emptyHint']
    text('emptyHeading',t(heading))
    text('emptyMessage',t(msg))
  }
  const slice = list.slice(page*perPage,(page+1)*perPage)
  $('rows').replaceChildren(...slice.map(resultRow))
  $('pager').hidden = list.length <= perPage
  text('page',(page+1)+' / '+Math.ceil(list.length/perPage))
  $('prev').disabled = page === 0
  $('next').disabled = (page+1)*perPage >= list.length
}
function render() { renderLibrary(); renderResults() }
function focusResults() {
  if (matchMedia('(max-width:900px)').matches) {
    $('resultTitle').focus({preventScroll:true})
    $('resultTitle').scrollIntoView({block:'start'})
  }
}
function compare() {
  if (loading) return
  invalidate()
  if (!records.length) promptKey = 'noFiles'
  else if (!$('paste').value.trim()) promptKey = 'noInput'
  else if (countInput()>5000 || $('paste').value.length>500000) promptKey = 'tooMuch'
  if (promptKey) {
    renderResults()
    $(promptKey==='noFiles'?'pick':'paste').focus()
    return
  }
  result = Pebble.compare(records,$('paste').value)
  render()
  focusResults()
}
async function loadFiles(files) {
  if (!files.length || loading) return
  problem = null
  loading = true
  promptKey = ''
  render()
  const next = []
  let name = ''
  try {
    if (files.length > 20 || files.reduce((n,f)=>n+f.size,0)>8*1024*1024) throw new Error('size')
    for (const [i,file] of files.entries()) {
      name = file.name
      const buffer = await file.arrayBuffer()
      const input = new TextDecoder('utf-8',{fatal:true}).decode(buffer)
      const parsed = Pebble.parse(name,input,i+1)
      if (parsed.length + next.length > Pebble.maxRecords) throw new Error('size')
      next.push(...parsed)
    }
    if (demo && $('paste').value === exampleText) $('paste').value = ''
    demo = false
    records = next
    reviewOpen = false
    invalidate()
  } catch (err) {
    const allowed = ['empty','columns','format','size','syntax','encoding']
    const code = err instanceof TypeError ? 'encoding' : allowed.includes(err.message) ? err.message : 'readError'
    problem = {file:name,code:code==='empty'?'emptyFile':code}
  } finally {
    loading = false
    render()
  }
}

$('en').onclick = () => setLanguage('en')
$('zh').onclick = () => setLanguage('zh-CN')
$('help').onclick = () => $('guide').showModal()
$('close').onclick = () => $('guide').close()
$('pick').onclick = () => $('files').click()
$('files').onchange = e => { loadFiles([...e.target.files]); e.target.value = '' }
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>e.preventDefault())
$('pick').ondragover = () => $('pick').classList.add('over')
$('pick').ondragleave = () => $('pick').classList.remove('over')
$('pick').ondrop = e => {
  $('pick').classList.remove('over')
  loadFiles([...e.dataTransfer.files])
}
$('paste').oninput = () => {
  invalidate()
  renderResults()
  if (demo) renderLibrary()
}
// Insert large clipboard batches as a single edit, independent of line count.
$('paste').onpaste = e => {
  const value = e.clipboardData?.getData('text/plain')
  if (!value || (value.length < 8192 && value.split(/\r\n?|\n/,201).length <= 200)) return
  e.preventDefault()
  const area = e.currentTarget
  area.setRangeText(value.replace(/\r\n?/g,'\n'),area.selectionStart,area.selectionEnd,'end')
  area.dispatchEvent(new Event('input',{bubbles:true}))
}
$('paste').onkeydown = e => {
  if ((e.ctrlKey || e.metaKey) && e.key==='Enter') { e.preventDefault(); compare() }
}
$('check').onclick = compare
$('example').onclick = () => {
  demo = true
  problem = null
  records = Pebble.parse('Shoreline.csv',exampleData)
  $('paste').value = exampleText
  compare()
}
$('reset').onclick = () => {
  if (!confirm(t('confirm'))) return
  records = []
  problem = null
  demo = reviewOpen = false
  $('paste').value = ''
  invalidate()
  render()
  $('pick').focus()
}
for (const k of groups) $('filter-'+k).onclick = () => {
  page = 0
  filter = k
  renderResults()
}
function changePage(step) {
  page += step
  renderResults()
  $('rows').querySelector('summary').focus()
}
$('prev').onclick = ()=>changePage(-1)
$('next').onclick = ()=>changePage(1)
$('export').onclick = () => {
  const data = Pebble.report(result,{...messages[language],snapshot:t(demo?'sampleScope':'snapshot')})
  const link = node('a')
  link.href = URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}))
  link.download = demo ? 'LXCitePebble-example.csv' : 'LXCitePebble.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
translate(language)
