
'use strict'

// All offsets and columns use UTF-16 code units, matching String.slice.
// A line owns its separator. starts[lines] is a sentinel, never a new row.
const MAX_BYTES = 4 * 1024 * 1024
const MAX_LINES = 200000
const between = (x, a, b) => Number.isInteger(x) && x >= a && x <= b
function requireValue(ok, reason) {
  if (!ok) throw new RangeError(reason)
}
function safeCut(text, at) {
  const code = text.charCodeAt(at)
  return code >= 0xdc00 && code <= 0xdfff ? at - 1 : at
}
function checkQuery(query) {
  requireValue(typeof query === 'string' && between(query.length, 1, 128) &&
    query.isWellFormed() && !/[\r\n]/.test(query), 'query')
}

class Transcript {
  constructor(text) {
    requireValue(typeof text === 'string' && text.length > 0 && text.isWellFormed(), 'input')
    requireValue(text.length <= MAX_BYTES, 'bytes')
    this.bytes = new TextEncoder().encode(text).length
    requireValue(this.bytes <= MAX_BYTES, 'bytes')
    this.text = text
    const starts = [0]
    let characters = 0
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i)
      characters++
      if (c >= 0xd800 && c <= 0xdbff) i++
      if (c !== 10 && c !== 13) continue
      if (c === 13 && text.charCodeAt(i + 1) === 10) { i++; characters++ }
      if (i + 1 < text.length) starts.push(i + 1)
      requireValue(starts.length <= MAX_LINES, 'lines')
    }
    this.characters = characters
    this.lines = starts.length
    starts.push(text.length)
    this.starts = Uint32Array.from(starts)
  }

  preview() {
    const n = this.text.length
    const a = safeCut(this.text, Math.min(n, 160))
    const b = safeCut(this.text, Math.max(0, n - 160))
    return { previewOnly: true, head: this.text.slice(0, a), tail: this.text.slice(b), omitted: b > a }
  }

  lineAt(pos) {
    let lo = 0, hi = this.lines
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1
      if (this.starts[mid] > pos) hi = mid
      else lo = mid
    }
    return lo + 1
  }

  contentEnd(line) {
    let end = this.starts[line]
    if (this.text[end - 1] === '\n') end--
    if (end > this.starts[line - 1] && this.text[end - 1] === '\r') end--
    return end
  }

  range(start, end) {
    requireValue(between(start, 1, this.lines) && between(end, start, this.lines), 'range')
    return this.text.slice(this.starts[start - 1], this.starts[end])
  }

  read(start, end, offset = 0, limit = 4096) {
    const part = this.range(start, end)
    requireValue(between(offset, 0, part.length - 1) && safeCut(part, offset) === offset, 'offset')
    requireValue(between(limit, 2, 8192), 'limit')
    const stop = safeCut(part, Math.min(part.length, offset + limit))
    const complete = stop === part.length
    return { start, end, offset, text: part.slice(offset, stop), complete, nextOffset: complete ? null : stop }
  }

  search(query, offset = 0, limit = 5, context = 1) {
    checkQuery(query)
    requireValue(between(offset, 0, this.text.length) && safeCut(this.text, offset) === offset, 'offset')
    requireValue(between(limit, 1, 8), 'limit')
    requireValue(between(context, 0, 2), 'context')
    const matches = []
    let hit = this.text.indexOf(query, offset)
    while (hit !== -1 && matches.length < limit) {
      const line = this.lineAt(hit)
      const snippets = []
      for (let j = Math.max(1, line - context); j <= Math.min(this.lines, line + context); j++) {
        const left = this.starts[j - 1], right = this.contentEnd(j)
        const a = safeCut(this.text, Math.max(left, j === line ? hit - 60 : j < line ? right - 240 : left))
        const b = safeCut(this.text, Math.min(right, a + 240))
        snippets.push({ line: j, column: a - left + 1, text: this.text.slice(a, b),
          clippedStart: a > left, clippedEnd: b < right })
      }
      matches.push({ line, column: hit - this.starts[line - 1] + 1, offset: hit, context: snippets })
      hit = this.text.indexOf(query, hit + query.length)
    }
    return { matches, nextOffset: hit < 0 ? null : hit }
  }
}

if (typeof module !== 'undefined') module.exports = { Transcript, MAX_BYTES, MAX_LINES }
