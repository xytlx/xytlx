const $ = selector => document.querySelector(selector)
const key = 'LXFeedTerrace.language'
const separators = { slash: ' / ', arrow: ' › ', dash: ' - ', dot: ' · ', pipe: ' | ' }
let language = 'en'
try { if (localStorage.getItem(key) === 'zh-CN') language = 'zh-CN' } catch {}
function t(id, vars = {}) {
  return messages[language][id].replace(/\{(\w+)\}/g, (_, k) => vars[k])
}
function quantity(count, one, many) { return t(count === 1 ? one : many,{n:count}) }
function node(tag, cls, text) {
  const item = document.createElement(tag)
  if (cls) item.className = cls
  if (text !== undefined) item.textContent = text
  return item
}
function icon(name) {
  const template = document.createElement('template')
  template.innerHTML = icons[name]
  return template.content.firstChild
}

function example() {
  const group = (name, ...children) => ({ name, children })
  const feeds = (name,...names) => group(name,...names.map(label => ({
    name:label, url:'https://example.invalid/' + label.toLowerCase().replaceAll(' ','-') + '.xml'
  })))
  return [group('Coastal Notes.opml',
    group('Science',
      group('Earth',
        feeds('Oceans','Blue Current','Coast Watch','Tidal Log'),
        feeds('Climate','Field Letters','Weather Glass')),
      feeds('Space','Orbit Journal','Night Atlas')),
    group('Design',
      feeds('Studios','Paper Room','Type and Ink','Color Study'),
      feeds('Letters','Field Letters','Open Desk'),
      feeds('Letters','Small Margins')),
    group('Culture',
      feeds('Essays','Long Walks','City Windows'),
      feeds('Radio','Signal Diary')))]
}

let files, plan, output, sample, report, error, status, selected = -1
let folded = new Set(), busy = false
function prepare(input) {
  const next = project(input, separators[$('#sep').value], $('#suffix').value)
  return { next, xml:encode(next) }
}
function load(input, isSample = false) {
  const { next, xml } = prepare(input)
  files = input
  plan = next
  output = xml
  selected = -1
  folded.clear()
  sample = isSample
  error = report = null
  status = sample ? null : input.length === 1 ? 'oneLoaded' : 'loaded'
  paint()
}
let previousOptions = ['slash','number']
function changeOptions() {
  try {
    const { next, xml } = prepare(files)
    plan = next
    output = xml
    previousOptions = [$('#sep').value, $('#suffix').value]
    report = error = status = null
    paint()
  } catch (e) {
    $('#sep').value = previousOptions[0]
    $('#suffix').value = previousOptions[1]
    error = { key:e.message }
    messagesOnly()
  }
}
function messagesOnly() {
  const alert = $('#error')
  alert.hidden = !error
  alert.dataset.error = error?.key || ''
  alert.textContent = error ? (error.name ? error.name + ' — ' : '') + t(error.key) + ' ' +
    (error.key === 'failed' ? '' : t('unchanged')) : ''
  $('#notice').hidden = !status
  $('#notice').textContent = status ? t(status, {n:files.length}) : ''
}

function paintTree() {
  const source = $('#source')
  source.replaceChildren(icon('file'),node('strong','',
    files.length > 1 ? t('files',{n:files.length}) : files[0].name))
  if (sample) source.append(node('span','badge sample',t('sample')))
  const list = $('#branches')
  list.replaceChildren()
  const mapping = new Map(plan.rows.map((row,i) => [row.node,i]))
  const parents = []
  let serial = 0
  function branch(parent, place, level) {
    const children = parent.children.filter(n => !n.url)
    const index = mapping.get(parent)
    const hasChildren = children.length > 0
    const wrap = node('div','branch')
    const line = node('div','branchLine')
    const id = 'b' + serial++
    if (hasChildren) parents.push(parent)
    const expanded = !folded.has(parent)
    function fold() {
      if (expanded) folded.add(parent)
      else folded.delete(parent)
      paintTree()
      $('#' + id)?.focus({preventScroll:true})
    }
    if (hasChildren && index !== undefined) {
      const arrow = node('button','twist')
      arrow.id = id
      arrow.append(icon('chevron'))
      arrow.setAttribute('aria-label', t(expanded?'collapse':'expand') + ' ' + parent.name)
      arrow.setAttribute('aria-expanded',expanded)
      arrow.onclick = fold
      line.append(arrow)
    }
    const button = node('button','folderButton')
    if (index === undefined) {
      button.id = id
      button.setAttribute('aria-expanded',expanded)
      button.append(icon('chevron'))
      button.onclick = fold
    } else {
      button.dataset.index = index
      button.setAttribute('aria-expanded',index === selected)
      button.onclick = () => select(index,true)
      if (!hasChildren) button.classList.add('leaf')
    }
    if (level > 5) button.append(node('span','depth',level))
    button.append(icon('folder'),node('span','name',parent.name))
    if (index !== undefined) button.append(node('span','treeCount',plan.rows[index].feeds.length))
    line.append(button)
    wrap.append(line)
    place.append(wrap)
    if (hasChildren) {
      const sub = node('div','sub')
      sub.hidden = !expanded
      if (level >= 5) sub.classList.add('deep')
      wrap.append(sub)
      for (const child of children) branch(child,sub,level+1)
    }
  }
  files.forEach((file,i) => {
    if (files.length > 1) list.append(node('div','fileName', t('from',{n:i+1}) + ' · ' + file.name))
    for (const item of file.children) if (!item.url) branch(item,list,1)
  })
  if (plan.rows[0]?.label === '') {
    const root = node('button','folderButton leaf')
    root.append(icon('rss'),node('span','name',t('root')),node('span','treeCount',plan.rows[0].feeds.length))
    root.dataset.index = 0
    root.setAttribute('aria-expanded',selected===0)
    root.onclick = () => select(0,true)
    list.append(root)
  }
  const toggle = $('#toggle')
  toggle.hidden = parents.length === 0
  toggle.querySelector('span').textContent = t(folded.size ? 'expand':'collapse')
  toggle.onclick = () => { folded = new Set(folded.size ? [] : parents); paintTree() }
  list.append(node('div','levels',quantity(plan.depth,'oneLevel','levels')))
}

function details(group) {
  const detail = node('div','detail')
  if (group.node) {
    const origin = t('source') + ' · ' + files[group.file].name + '  →  ' + group.path.join('  →  ')
    detail.append(node('div','origin',origin))
  }
  if (!group.feeds.length) detail.append(node('div','',t('noFeeds')))
  for (const feed of group.feeds) {
    const entry = node('div','feed')
    const data = node('div')
    data.append(node('strong','',feed.name))
    if (plan.urls.get(feed.url)>1) data.append(node('span','badge repeated',t('same')))
    data.append(node('div','address',feed.url))
    if (!group.node) data.append(node('div','origin',files[plan.owners.get(feed)].name))
    entry.append(icon('rss'),data)
    detail.append(entry)
  }
  return detail
}
function select(index, fromTree) {
  const old = selected
  selected = selected === index ? -1 : index
  $('.detail')?.remove()
  const buttons = $('#rows').children
  if (old !== -1) buttons[old].setAttribute('aria-expanded',false)
  const button = buttons[index]
  if (selected !== -1) {
    button.setAttribute('aria-expanded',true)
    button.after(details(plan.rows[index]))
  }
  for (const b of document.querySelectorAll('[data-index]')) {
    b.setAttribute('aria-expanded',Number(b.dataset.index) === selected)
  }
  if (fromTree && selected !== -1) {
    button.focus({preventScroll:true})
    button.scrollIntoView({block:'center'})
  }
}

function paintRows() {
  const total = plan.rows.filter(g=>g.label).length
  $('#summary').replaceChildren(...[quantity(total,'oneFolder','forms'),quantity(plan.count,'oneEntry','total'),
    quantity(plan.urls.size,'oneURL','unique')].map(s=>node('span','',s)))
  const rows = $('#rows')
  rows.replaceChildren()
  plan.rows.forEach((group,index)=>{
    const row = node('button','row')
    row.setAttribute('aria-expanded',selected === index)
    const title = node('span','path')
    if (!group.label) title.textContent = t('root')
    group.path.forEach((part,i)=>{
      if (i) title.append(node('span','separator',separators[$('#sep').value]))
      title.append(document.createTextNode(part))
    })
    title.append(document.createTextNode(group.label.slice(group.base.length)))
    if (group.base !== group.label) title.append(node('span','badge renamed',t('renamed')))
    if (group.feeds.some(f => plan.urls.get(f.url)>1)) title.append(node('span','badge repeated',t('same')))
    row.append(icon(group.label?'folder':'rss'),title,node('span','count',group.feeds.length),icon('chevron'))
    row.onclick = () => select(index,false)
    rows.append(row)
    if (selected === index) rows.append(details(group))
  })
}

function paintReport() {
  $('#comparison').hidden = !report
  const box = $('#report')
  if (!report) {
    box.replaceChildren()
    delete box.dataset.result
    return
  }
  const { missing, extra, name } = report
  const different = missing.length + extra.length
  box.dataset.result = different ? 'diff':'match'
  box.replaceChildren(node('strong','',name + ' — ' + (different ?
    t('diff',{a:missing.length,b:extra.length}) : t('matching'))))
  for (const [list,key] of [[missing,'missing'],[extra,'extra']]) {
    for (const item of list.slice(0,50)) {
      if (box.children.length > 50) break
      const label = [t(key), item.path.join(' → ') || t('root'), item.name, item.url].filter(Boolean).join(' · ')
      box.append(node('div','difference',label))
    }
  }
  if (different>50) box.append(node('p','',t('more')))
}

function paint() {
  document.documentElement.lang = language
  document.title = 'LXFeedTerrace · ' + t('heading')
  for (const el of document.querySelectorAll('[data-i]')) el.textContent = t(el.dataset.i)
  $('#en').setAttribute('aria-pressed',language==='en')
  $('#zh').setAttribute('aria-pressed',language==='zh-CN')
  messagesOnly()
  paintTree()
  paintRows()
  paintReport()
}

async function readFiles(list, checking) {
  if (busy || !list.length) return
  busy = true
  const lock = ['#open','#compare','#save','#reset','#sep','#suffix']
  for (const s of lock) $(s).disabled = true
  $('main').setAttribute('aria-busy','true')
  status = 'reading'
  error = report = null
  messagesOnly()
  paintReport()
  let name
  try {
    if (list.length>limits.files || list.reduce((n,f)=>n+f.size,0)>limits.bytes) reject('limit')
    const input = []
    for (const f of list) {
      name = f.name
      const bytes = await f.arrayBuffer()
      let text
      try { text = new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
      catch { reject('encoding') }
      input.push(parse(text,name))
    }
    name = ''
    if (checking) {
      project(input)
      report = { name:input[0].name, ...compare(plan,input) }
      status = null
      paintReport()
    } else load(input)
  } catch (e) {
    error = { name, key:Object.hasOwn(messages.en,e.message) ? e.message : 'read' }
    status = null
  } finally {
    busy = false
    $('main').removeAttribute('aria-busy')
    for (const s of lock) $(s).disabled = false
    messagesOnly()
    if (error) $('#error').scrollIntoView({block:'nearest'})
    else if (report) $('#comparison').scrollIntoView({block:'nearest'})
  }
}

function switchLanguage(next) {
  language = next
  try { localStorage.setItem(key,language) } catch { if (!busy) status = 'unavailable' }
  paint()
}

$('#en').onclick = () => switchLanguage('en')
$('#zh').onclick = () => switchLanguage('zh-CN')
$('#sep').onchange = $('#suffix').onchange = changeOptions
$('#help').onclick = () => $('dialog').showModal()
$('#reset').onclick = () => {
  $('#sep').value = 'slash'
  $('#suffix').value = 'number'
  previousOptions = ['slash','number']
  load(example(),true)
  window.scrollTo(0,0)
  $('#open').focus({preventScroll:true})
}
for (const [button,input] of [['#open','#files'],['#compare','#checkFile']]) {
  $(button).onclick = () => $(input).click()
  $(input).onchange = e => {
    const list = Array.from(e.target.files)
    e.target.value = ''
    readFiles(list,input === '#checkFile')
  }
}
document.ondragover = event => event.preventDefault()
document.ondrop = event => {
  event.preventDefault()
  if (!$('dialog').open) readFiles(Array.from(event.dataTransfer.files),false)
}

$('#dismiss').onclick = () => {
  report = null
  paintReport()
  $('#compare').focus()
}
$('#save').onclick = () => {
  try {
    const a = node('a')
    const url = URL.createObjectURL(new Blob([output],{type:'text/xml;charset=utf-8'}))
    a.href = url
    a.download = 'subscriptions-flat.opml'
    a.click()
    setTimeout(()=> URL.revokeObjectURL(url),30000)
    status = 'saved'
    error = null
  } catch {
    error = {key:'failed'}
    status = null
  }
  messagesOnly()
}
load(example(),true)
