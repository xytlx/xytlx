function goPage(target) {
  if (!between(target, 1, pageCount)) {
    $('page').value = page
    status('badPage', { n: fmt(pageCount) })
    return
  }
  page = target
  render()
  $('rows').scrollTop = 0
}

function reveal(pos) {
  let start = 0, end = pieces.length
  while (start + 1 < end) {
    const middle = (start + end) >>> 1
    if (pieces[middle] <= pos) start = middle
    else end = middle
  }
  goPage(1 + Math.floor(start / PAGE))
  const row = $('rows').children[start % PAGE]
  const center = row.offsetTop - ($('rows').clientHeight - row.offsetHeight) / 2
  // If possible align the upper edge to a whole row when jumping to a hit.
  const top = Array.from($('rows').children).find(node => node.offsetTop >= center)
  $('rows').scrollTop = top ? top.offsetTop : center
}
function goLine(line) {
  if (between(line, 1, doc.lines)) reveal(doc.starts[line - 1])
  else status('badLine', { n: fmt(doc.lines) })
}

$('go').onclick = () => goLine(number('jump'))
$('jump').onkeydown = e => { if (e.key === 'Enter') $('go').click() }
$('page').onkeydown = e => { if (e.key === 'Enter') goPage(number('page')) }
$('firstPage').onclick = () => goPage(1)
$('prevPage').onclick = () => goPage(page - 1)
$('nextPage').onclick = () => goPage(page + 1)
$('lastPage').onclick = () => goPage(pageCount)
$('startJump').onclick = () => goLine(1)
$('endJump').onclick = () => reveal(doc.text.length - 1)
$('map').onclick = e => {
  const fraction = (e.offsetY - 8) / ($('map').clientHeight - 16)
  goLine(Math.max(1, Math.min(doc.lines, 1 + Math.floor(fraction * doc.lines))))
}
$('map').onkeydown = e => {
  const target = { ArrowUp: page - 1, ArrowDown: page + 1, Home: 1, End: pageCount }[e.key]
  if (target !== undefined) {
    e.preventDefault()
    goPage(Math.max(1, Math.min(pageCount, target)))
  }
}
$('rows').onkeydown = e => {
  if (!e.target.classList.contains('num') || !['ArrowUp','ArrowDown'].includes(e.key)) return
  e.preventDefault()
  const row = e.target.parentNode
  const next = e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling
  if (next) {
    e.target.tabIndex = -1
    next.firstChild.tabIndex = 0
    next.firstChild.focus()
    if (e.shiftKey) choose(Math.min(anchor, +next.dataset.line), Math.max(anchor, +next.dataset.line), false)
  }
}

// Allocate at most one 32-bit position per non-overlapping hit.
function find() {
  const q = $('query').value
  hitIndex = -1
  hits = null
  if (q) {
    try { checkQuery(q) }
    catch { status('query'); render(); return }
    const positions = new Uint32Array(Math.floor(doc.text.length / q.length))
    let i = 0
    for (let at = doc.text.indexOf(q); at >= 0; at = doc.text.indexOf(q, at + q.length)) positions[i++] = at
    hits = positions.subarray(0, i)
    if (i) {
      hitIndex = 0
      reveal(hits[0])
      return
    }
  }
  render()
}
function step(delta) {
  if (!hits?.length) return
  hitIndex = (hitIndex + delta + hits.length) % hits.length
  reveal(hits[hitIndex])
}
$('query').oninput = find
$('query').onkeydown = e => {
  if (e.key === 'Enter' && !e.isComposing) step(e.shiftKey ? -1 : 1)
  if (e.key === 'Escape') { $('query').value = ''; find() }
}
$('prevHit').onclick = () => step(-1)
$('nextHit').onclick = () => step(1)
$('useHit').onclick = () => {
  const pos = hits[hitIndex]
  const line = doc.lineAt(pos)
  choose(Math.max(1, line - 2), Math.min(doc.lines, line + 2))
  reveal(pos)
}
$('from').oninput = $('to').oninput = updateRange
$('usePage').onclick = () => choose(pageStart, pageEnd)
$('all').onclick = () => choose(1, doc.lines)
$('showRange').onclick = () => goLine(selection[0])
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(doc.range(...selection))
    status('copied')
  } catch { status('copyFailed') }
}
$('save').onclick = () => {
  const [first, last] = selection
  const blob = new Blob([doc.range(first, last)], { type: 'text/plain;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'LXSpoolFeather-' + first + '-' + last + '.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  status('saved', { first, last })
}

// Dialog close events can arrive after the same element has reopened.
// Consume the current decision synchronously, before another one can be made.
let pendingChange = null
function confirmChange(clear, action) {
  if (!clear && (!doc || sample)) return action()
  text('confirmTitle', t(clear ? 'discard' : 'replace'))
  text('confirmText', t(clear ? 'discardBody' : 'replaceBody'))
  text('confirm', t(clear ? 'clear' : 'replaceAction'))
  pendingChange = action
  $('confirmBox').showModal()
}
function finishChange(accepted) {
  const box = $('confirmBox')
  if (!box.open) return
  const action = pendingChange
  pendingChange = null
  box.close()
  if (accepted) action()
}
$('confirm').onclick = () => finishChange(true)
$('cancel').onclick = () => finishChange(false)
$('confirmBox').oncancel = event => {
  event.preventDefault()
  finishChange(false)
}
$('clear').onclick = () => confirmChange(true, () => {
  openRecord(null)
  status('removed')
  $('begin').focus()
})
$('sample').onclick = () => confirmChange(false, () => {
  openRecord(new Transcript(fixture()), true)
  status()
})
$('help').onclick = () => $('helpBox').showModal()
$('close').onclick = () => $('helpBox').close()
let loadFrame = null
$('paste').onclick = $('begin').onclick = () => {
  resetDraft()
  $('inputBox').showModal()
}
function closeInput() {
  resetDraft()
  $('inputBox').close()
}
$('cancelPaste').onclick = closeInput
$('inputBox').oncancel = event => {
  event.preventDefault()
  closeInput()
}
function resetDraft() {
  // Invalidate both stages of a load, including cancellation before the first paint.
  if (loadFrame !== null) cancelAnimationFrame(loadFrame)
  loadFrame = null
  $('load').disabled = false
  pasted = null
  $('draft').readOnly = false
  $('draft').value = ''
  $('previewNote').hidden = true
  text('previewText', '')
  text('inputError', '')
}
$('restart').onclick = () => { resetDraft(); $('draft').focus() }

// Keep the exact string supplied by the paste event. Don't ask the browser
// to lay out hundreds of thousands of rows inside the editing control.
$('draft').onpaste = e => {
  const field = $('draft')
  e.preventDefault()
  if (field.readOnly) return
  const raw = e.clipboardData?.getData('text/plain')
  if (!raw) { text('inputError', t('input')); return }
  const start = field.selectionStart
  const source = field.value.slice(0, start) + raw + field.value.slice(field.selectionEnd)
  try {
    const record = new Transcript(source)
    const preview = source.length > 32768 || record.lines > 1000
    field.value = preview ? record.preview().head + '\n…\n' + record.preview().tail : source
    field.readOnly = preview
    if (!preview) {
      const pos = start + raw.replace(/\r\n/g, '\n').length
      field.setSelectionRange(pos, pos)
    }
    $('previewNote').hidden = !preview
    text('previewText', preview ? t('preview', { n:fmt(record.lines), size:unit(record.bytes) }) : '')
    pasted = source
    text('inputError', '')
  } catch (err) {
    text('inputError', t(['bytes','lines','input'].includes(err.message) ? err.message : 'badInput'))
  }
}
$('draft').oninput = () => {
  pasted = null
  text('inputError', $('draft').value.length > MAX_BYTES ? t('bytes') : '')
}
$('load').onclick = () => {
  if (!(pasted ?? $('draft').value)) { text('inputError', t('input')); return }
  $('load').disabled = $('draft').readOnly = true
  text('inputError', t('busy'))
  // Paint the busy message before indexing. Keep only the pending frame ID.
  loadFrame = requestAnimationFrame(() => { loadFrame = requestAnimationFrame(loadDraft) })
}
function loadDraft() {
  loadFrame = null
  if (!$('inputBox').open) return
  $('load').disabled = false
  $('draft').readOnly = !$('previewNote').hidden
  let next
  try {
    next = new Transcript(pasted ?? $('draft').value)
  } catch (err) {
    text('inputError', t(['bytes','lines','input'].includes(err.message) ? err.message : 'badInput'))
    return
  }
  text('inputError', '')
  confirmChange(false, () => {
    closeInput()
    openRecord(next)
    status('loaded')
    $('query').focus()
  })
}

const actions = { paste:'paste', query:'search', jump:'go', from:'from', to:'to', usePage:'pageRange',
  all:'all', save:'save', copy:'copy', startJump:'head', endJump:'tail', page:'endpage', sample:'sample',
  clear:'clear', help:'help', nextHit:'next', prevHit:'previous', useHit:'useHit' }
let index = 0
function options() {
  const q = $('actionQuery').value.toLowerCase().trim()
  const list = $('options')
  list.replaceChildren()
  index = 0
  for (const [id, label] of Object.entries(actions)) {
    if ($(id).disabled || !$(id).getClientRects().length || !t(label).toLowerCase().includes(q)) continue
    const button = add(list,'button', t(label),'bare')
    button.onclick = () => {
      $('actionBox').close()
      $(id).focus()
    }
  }
  if (list.firstChild) list.firstChild.classList.add('active')
  else add(list,'p',t('noResults'))
}
$('actions').onclick = () => {
  $('actionQuery').value = ''
  $('actionBox').showModal()
  options()
}
$('actionQuery').oninput = options
$('actionQuery').onkeydown = e => {
  if (e.isComposing) return
  const choices = all('#options button')
  if (!choices.length) return
  if (e.key === 'Enter') { e.preventDefault(); choices[index].click() }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    choices[index].classList.remove('active')
    index = (index + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length
    choices[index].classList.add('active')
    choices[index].scrollIntoView({ block:'nearest' })
  }
}
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.isComposing) return
  if (e.altKey && (e.key === '/' || e.code === 'Slash')) {
    e.preventDefault()
    $('actions').click()
  } else if (doc && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    e.preventDefault()
    $('query').focus()
    $('query').select()
  }
})
labels()
openRecord(new Transcript(fixture()), true)
