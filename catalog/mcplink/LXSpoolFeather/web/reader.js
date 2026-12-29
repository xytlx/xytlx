const $ = id => document.getElementById(id)
const all = selector => document.querySelectorAll(selector)
const iconPaths = {
  command:'M8 8H5a3 3 0 1 1 3-3v14a3 3 0 1 1-3-3h14a3 3 0 1 1-3 3V5a3 3 0 1 1 3 3Z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.1',
  paste:'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6M9 16h4',
  terminal:'M2 4h20v16H2zM6 9l3 3-3 3M12 15h6',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  sample:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4',
  search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',
  up:'M6 15l6-6 6 6', down:'M6 9l6 6 6-6', enter:'M20 5v10H4m5-5-5 5 5 5',
  left:'M15 6l-6 6 6 6', right:'M9 6l6 6-6 6', first:'M17 6l-6 6 6 6M6 6v12',last:'M7 6l6 6-6 6M18 6v12',
  range:'M8 4H4v16h4M16 4h4v16h-4M9 9h6M9 12h6M9 15h6',
  jump:'M6 18 18 6M7 6h11v11', download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  copy:'M8 8h12v13H8zM15 5V3H4v13h1', edges:'M4 4h16M4 20h16M7 9h10M7 15h10',
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM8 12l3 3 5-6'
}
for (const node of all('[data-icon]')) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', iconPaths[node.dataset.icon])
  svg.append(path)
  node.prepend(svg)
}
const key = 'LXSpoolFeather.language'
const PAGE = 64
let lang = 'en', doc, sample, page, pieces, pageCount, anchor, hits, hitIndex
let selection, statusTimer, pageStart, pageEnd, pasted
try { if (localStorage.getItem(key) === 'zh-CN') lang = 'zh-CN' } catch {}
const fmt = n => n.toLocaleString('en-US')
const unit = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KiB' : (n / 1048576).toFixed(2) + ' MiB'
const t = (name, args = {}) => copy[lang][name].replace(/\{(\w+)\}/g, (_, k) => args[k])
const text = (id, value) => { $(id).textContent = value }
const number = id => /^\d+$/.test($(id).value) ? Number($(id).value) : NaN
function status(name, args) {
  clearTimeout(statusTimer)
  text('status', name ? t(name, args) : '')
  if (name) statusTimer = setTimeout(() => text('status', ''), 4500)
}
function labels() {
  document.documentElement.lang = lang
  document.title = 'LXSpoolFeather · ' + t('title')
  for (const node of all('[data-t]')) {
    if (node.dataset.icon) {
      let label = node.querySelector('span')
      if (!label) { label = document.createElement('span'); node.append(label) }
      label.textContent = t(node.dataset.t)
    } else node.textContent = t(node.dataset.t)
  }
  for (const node of all('[data-label],[data-ph]')) {
    const title = t(node.dataset.label || node.dataset.ph)
    node.setAttribute('aria-label', title)
    node.title = title
    if (node.dataset.ph) node.placeholder = title
  }
  $('query').title = t('case')
  $('en').setAttribute('aria-pressed', lang === 'en')
  $('zh').setAttribute('aria-pressed', lang === 'zh-CN')
}
function switchLanguage(code) {
  lang = code
  status()
  try { localStorage.setItem(key, code) } catch { status('noStore') }
  const scroll = $('rows').scrollTop
  labels()
  metadata()
  render()
  $('rows').scrollTop = scroll
}
$('en').onclick = () => switchLanguage('en')
$('zh').onclick = () => switchLanguage('zh-CN')

// A local fixture with several retries and an identifiable start and finish.
function fixture() {
  const initial = [
    ['INFO','runner','Starting release build 8421'],
    ['INFO','config','Loaded production profile'],
    ['PASS','config','Validated 18 environment checks'],
    ['INFO','cache','Restoring dependency index'],
    ['PASS','cache','Found 276 packages in local cache'],
    ['INFO','bundle','Compiling 24 entry points'],
    ['INFO','worker-01','Processing ui/navigation.ts'],
    ['INFO','worker-02','Processing data/filters.ts'],
    ['WARN','worker-03','Queue busy, retry scheduled in 80 ms'],
    ['PASS','worker-01','Emitted navigation.js (12.4 KiB)'],
    ['PASS','worker-02','Emitted filters.js (8.1 KiB)'],
    ['INFO','worker-03','Resuming queue after backoff'],
    ['PASS','worker-03','Emitted viewport.js (17.2 KiB)'],
    ['INFO','bundle','Linking shared modules'],
    ['PASS','bundle','Created 24 bundles in 1.38 s'],
    ['INFO','test','Starting integration suite'],
    ['INFO','test','Running 640 cases across 4 workers'],
    ['PASS','test','Reader opens an empty document'],
    ['PASS','test','Search retains the active range'],
    ['PASS','test','Export preserves Unicode text']
  ]
  const out = []
  const groups = ['layout','search','reports','export','imports','workspace','history','routes']
  for (let i = 0; i < 2048; i++) {
    const part = groups[Math.floor(i / 64) % groups.length]
    const id = String(i + 1).padStart(4, '0')
    let entry = initial[i]
    if (!entry) {
      if (i === 2047) entry = ['PASS','runner','Build 8421 complete · 0 failures']
      else if (i === 2046) entry = ['PASS','verify','Verified all output checksums']
      else if (i % 227 === 93) entry = ['WARN','queue','Worker paused, retry in ' + (i % 5 + 1) * 40 + ' ms']
      else if (i % 227 === 94) entry = ['INFO','queue','Worker resumed']
      else if (i % 13 === 0) entry = ['INFO',part,'Checking batch ' + id]
      else if (i % 5 === 0) entry = ['INFO',part,'Reading segment ' + id + ' · ' + (i * 29 % 791) + ' records']
      else entry = ['PASS','worker-0' + (i % 4 + 1), part + '/' + id + ' verified in ' + (i * 31 % 189 + 2) + ' ms']
    }
    const when = new Date(Date.UTC(2026, 0, 1, 9, 41, 6, 104 + i * 113)).toISOString().slice(11, 23)
    out.push(when + '  ' + entry[0] + '  ' + entry[1].padEnd(11) + entry[2])
  }
  return out.join('\n')
}

// Only offsets are kept for display fragments. A single multi-MiB line is pageable too.
function indexRows(record) {
  const offsets = []
  for (let i = 0; i < record.lines; i++) {
    const end = record.contentEnd(i + 1)
    let pos = record.starts[i]
    offsets.push(pos)
    while (pos + 240 < end) {
      pos = safeCut(record.text, pos + 240)
      offsets.push(pos)
    }
  }
  return Uint32Array.from(offsets)
}
function openRecord(record, isSample = false) {
  doc = record
  sample = isSample
  page = 1
  pieces = doc ? indexRows(doc) : null
  pageCount = pieces ? Math.ceil(pieces.length / PAGE) : 0
  hits = null
  hitIndex = -1
  anchor = isSample ? 7 : 1
  for (const id of ['query','jump','draft','actionQuery']) $(id).value = ''
  pasted = null
  $('from').value = doc ? anchor : ''
  $('to').value = isSample ? 12 : doc ? doc.lineAt(pieces[Math.min(PAGE, pieces.length) - 1]) : ''
  metadata()
  render()
  $('rows').scrollTop = 0
}
function edge(line, last) {
  const a = doc.starts[line - 1], b = doc.contentEnd(line)
  if (a === b) return t('blank')
  if (b - a <= 76) return doc.text.slice(a, b)
  return last ? '…' + doc.text.slice(safeCut(doc.text, b - 75), b)
    : doc.text.slice(a, safeCut(doc.text, a + 75)) + '…'
}
function metadata() {
  text('source', sample ? 'relay-build.log' : t(doc ? 'source' : 'empty'))
  $('badge').hidden = !sample
  $('sample').hidden = sample
  $('stats').hidden = !doc
  text('stats', doc ? t('stats', { lines: fmt(doc.lines) }) + '    ·    ' + unit(doc.bytes) + '    ·    UTF-8' : '')
  text('head', doc ? edge(1, false) : '—')
  text('tail', doc ? edge(doc.lines, true) : '—')
  text('final', doc ? fmt(doc.lines) : '')
  for (const id of ['clear','query','jump','go','from','to','usePage','all','startJump','endJump','page']) $(id).disabled = !doc
  $('empty').hidden = !!doc
  $('map').hidden = $('rows').hidden = !doc
}
function add(parent, tag, value, cls) {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  el.textContent = value
  parent.append(el)
  return el
}
function render() {
  const rows = $('rows')
  rows.replaceChildren()
  const first = (page - 1) * PAGE
  const end = doc ? Math.min(first + PAGE, pieces.length) : 0
  const hit = hits?.[hitIndex]
  const stop = hit + $('query').value.length
  for (let i = first; i < end; i++) {
    const at = pieces[i], line = doc.lineAt(at)
    const until = Math.min(doc.contentEnd(line), pieces[i + 1] ?? doc.text.length)
    const continued = doc.starts[line - 1] !== at
    const row = add(rows, 'div', '', 'row')
    row.dataset.line = line
    const num = add(row, 'button', continued ? '↳' : String(line), 'num')
    num.setAttribute('aria-label', t(continued ? 'continuation' : 'line', { line }))
    num.tabIndex = i === first ? 0 : -1
    num.onclick = event => {
      if (!event.shiftKey) anchor = line
      choose(Math.min(anchor, line), Math.max(anchor, line), false)
    }
    const content = add(row, 'span', '', 'content')
    if (hit < until && stop > at) {
      row.classList.add('current')
      const a = Math.max(at, hit), b = Math.min(until, stop)
      content.append(doc.text.slice(at, a))
      add(content, 'mark', doc.text.slice(a, b))
      content.append(doc.text.slice(b, until))
    } else if (sample) {
      const raw = doc.text.slice(at, until)
      add(content, 'time', raw.slice(0,14))
      add(content, 'b', raw.slice(14,20), raw.slice(14,18))
      add(content, 'em', raw.slice(20,31))
      content.append(raw.slice(31))
    } else content.textContent = doc.text.slice(at, until)
  }
  pageStart = doc ? doc.lineAt(pieces[first]) : 0
  pageEnd = doc ? doc.lineAt(pieces[end - 1]) : 0
  text('visible', doc ? t('visible', { first:fmt(pageStart), last:fmt(pageEnd), total:fmt(doc.lines) }) : '—')
  $('page').value = doc ? page : ''
  text('pages','/ ' + fmt(pageCount))
  $('firstPage').disabled = $('prevPage').disabled = page <= 1
  $('lastPage').disabled = $('nextPage').disabled = page >= pageCount
  const n = hits?.length || 0
  $('prevHit').disabled = $('nextHit').disabled = !n
  text('count', n ? fmt(hitIndex + 1) + ' / ' + fmt(n) : $('query').value ? t('noResults') : '')
  $('result').hidden = !n
  if (n) {
    const line = doc.lineAt(hit)
    text('foundAt', t('matchAt', { line:fmt(line), col:fmt(hit - doc.starts[line - 1] + 1) }))
  } else text('foundAt', '')
  updateRange()
}
function choose(a, b, reset = true) {
  if (reset) anchor = a
  $('from').value = a
  $('to').value = b
  updateRange()
}
function updateRange() {
  const a = number('from'), b = number('to')
  const ok = !!doc && between(a, 1, doc.lines) && between(b, a, doc.lines)
  selection = ok ? [a, b] : null
  $('rangeError').hidden = !doc || ok
  for (const id of ['from','to']) $(id).setAttribute('aria-invalid', !!doc && !ok)
  text('rangeError', doc && !ok ? t('invalid', { n:fmt(doc.lines) }) : '')
  $('showRange').hidden = !ok
  $('save').disabled = $('copy').disabled = !ok
  text('selection', ok ? t(b === a ? 'one' : 'selected', { count:fmt(b - a + 1) }) : '')
  text('weight', ok ? unit(new TextEncoder().encode(doc.range(a, b)).length) : '')
  for (const row of all('.row')) {
    const active = ok && between(+row.dataset.line, a, b)
    row.classList.toggle('chosen', active)
    row.firstChild.setAttribute('aria-pressed', active)
  }
  drawMap()
}
function drawMap() {
  const map = $('map'), w = map.clientWidth, h = map.clientHeight
  if (!doc || !w || !h) { map.width = 1; return }
  const ratio = window.devicePixelRatio || 1
  map.width = Math.floor(w * ratio)
  map.height = Math.floor(h * ratio)
  map.setAttribute('aria-valuemax', doc.lines)
  map.setAttribute('aria-valuenow', pageStart)
  const ctx = map.getContext('2d')
  ctx.scale(ratio, ratio)
  const samples = Math.min(doc.lines, Math.floor((h - 16) / 3))
  const step = (h - 16) / samples
  for (let i = 0; i < samples; i++) {
    const line = 1 + Math.floor(i * doc.lines / samples)
    const len = doc.contentEnd(line) - doc.starts[line - 1]
    ctx.fillStyle = '#52749d'
    const length = Math.min(1, len / 80) * (w - 22)
    ctx.fillRect(10, Math.floor(8 + i * step), Math.max(2, length), 1.5)
  }
  function band(a, b, x, size, color) {
    const top = 8 + (h - 16) * (a - 1) / doc.lines
    const height = Math.max(4, (b - a + 1) * (h - 16) / doc.lines)
    ctx.fillStyle = color
    ctx.fillRect(x, top, size, height)
  }
  band(pageStart, pageEnd, 0, w, '#5ca4ff55')
  band(pageStart, pageEnd, 0, 3, '#8fc2ff')
  if (selection) band(...selection, w - 6, 5, '#67e5c3')
}
new ResizeObserver(drawMap).observe($('map'))
