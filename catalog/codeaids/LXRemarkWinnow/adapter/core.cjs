'use strict'

// The same pure functions run in the browser and the stdio process.
const Winnow = (() => {
  const fail = key => { throw new Error(key) }
  const end = /\r\n|[\r\n\u2028\u2029]/g
  function split(source) {
    if (typeof source !== 'string' || /[\u0000\uD800-\uDFFF]/u.test(source)) fail('invalid')
    if (source.length > 200000) fail('limit')
    const bom = source.startsWith('\uFEFF') ? '\uFEFF' : ''
    const rows = []
    let start = bom.length
    function add(stop, eol) {
      if (rows.length >= 5000 || stop - start > 4096) fail('limit')
      rows.push({ text:source.slice(start,stop), eol })
      start = stop + eol.length
    }
    for (const hit of source.matchAll(end)) add(hit.index,hit[0])
    if (start < source.length) add(source.length,'')
    return { rows, bom }
  }

  // Scan physical lines. Only a line starting in ordinary code is eligible.
  // Nested template expressions use their own brace depth, never the call stack.
  function scan(rows) {
    let mode = 'code'
    const frames = []
    const comments = new Map(), code = new Map(), barriers = new Set()
    for (const [index, row] of rows.entries()) {
      const n = index + 1, s = row.text
      if (n === 1 && s.startsWith('#!')) continue
      if (mode === 'code' && !frames.length && /^[ \t]*\/\//.test(s)) {
        comments.set(n,s.trimStart().slice(2).trim())
        continue
      }
      let visible = '', continued = false
      for (let i = 0; i < s.length; i++) {
        const c = s[i], pair = s.slice(i,i+2)
        if (mode === 'block') {
          if (pair === '*/') { mode = 'code'; barriers.add(n); i++ }
        } else if (mode !== 'code') {
          if (c === '\\') { continued = ++i === s.length && !!row.eol; continue }
          if (c === mode) { mode = 'code'; continue }
          if (mode === '\x60' && pair === '$'+'{') { frames.push(0); mode = 'code'; i++ }
        } else if (pair === '//') {
          if (protect(s.slice(i+2).trim())) barriers.add(n)
          break
        } else if (pair === '/*') {
          mode = 'block'
          visible += ' '
          i++
        } else if (s.startsWith('<!--',i) || s.startsWith('-->',i)) {
          return null
        } else if (c === '"' || c === "'" || c === '\x60') {
          mode = c
          visible += ' # '
        } else if (c === '/') {
          // A small unambiguous regex subset. Do not guess the lexical goal
          // after a control statement, or inspect a possible regex as code.
          if (/(?:[=(:,!?\[]|\breturn)\s*$/.test(visible)) {
            let bracket = false, closed = false
            while (++i < s.length) {
              if (s[i] === '\\') i++
              else if (s[i] === '[') bracket = true
              else if (s[i] === ']') bracket = false
              else if (s[i] === '/' && !bracket) { closed = true; break }
            }
            if (!closed) return null
            visible += ' # '
          } else if (/^[\w$.\s()+*-]+;?\s*$/.test(s.slice(i+1))) visible += '/'
          else return null
        } else if (frames.length && c === '{') {
          frames[frames.length-1]++
        } else if (frames.length && c === '}') {
          if (frames.at(-1) === 0) { frames.pop(); mode = '\x60' }
          else frames[frames.length-1]--
        } else if (!frames.length) visible += c
      }
      if ((mode === "'" || mode === '"') && !continued) return null
      code.set(n,visible)
    }
    return mode === 'code' && !frames.length ? { comments, code, barriers } : null
  }

  function protect(body) {
    if (/©|copyright|licen[cs]|spdx|all rights|permission is hereby|warranty|redistribut|apache|mozilla|\b(?:[al]?gpl|mit|bsd)\b|版权|许可|授权|著作权/i.test(body)) return 'license'
    if (/^(?:[/*!=~-]|@)|\B@\w|https?:|文档|示例|说明[:：]/i.test(body)) return 'docs'
    if (/\b(?:todo|fixme|xxx|hack|bug|note|warning|caution|important|optimize|review|tbd)\b|待办|待修|注意|提醒|警告/i.test(body)) return 'task'
    if (/[@#]|lint|ignore|disable|enable|suppress|prettier|biome|istanbul|coverage|noinspection|nosonar|sonar|sourcemap|sourceurl|pragma|region|generated|do not edit|ts-check|flow|vite|webpack|rollup|deno-|format|c8\b|v8\b|pure\b|忽略|禁用|指令|勿改/i.test(body)) return 'directive'
    if (!body || /[^\p{L}\p{M}\p{N} ,._'’。。，、\t-]/u.test(body) || !/\p{L}/u.test(body) ||
      /\b(?:because|why|must|never|avoid|workaround|otherwise|unless|cannot|prevent|reason|requires?|don't|not)\b|因为|必须|避免|原因|禁止|防止|不能/i.test(body)) return 'context'
    return null
  }
  function words(s) {
    return s.replace(/([a-z\d])([A-Z])/g,'$1 $2').replace(/([A-Z])([A-Z][a-z])/g,'$1 $2')
      .toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w && !['a','the','an'].includes(w))
  }
  function echo(body, next) {
    const parts = words(body)
    if (parts.length < 2 && !/[\p{Script=Han}]{2}/u.test(body)) return
    const phrase = parts.join(' ')
    for (const id of next.match(/[$_\p{L}][$_\p{L}\p{N}]*/gu) || []) {
      if (words(id).join(' ') === phrase) return id
    }
    // A label such as "return result" needs both the action and its operand.
    const patterns = new Map([
      ['initialize',/^\s*(?:let|const|var)\s+([\w$]+)\s*=(?!=)/],
      ['return',/^\s*return\s+([\w$]+)\s*;?\s*$/],
      ['call',/^\s*([\w$]+)\s*\(/],
      ['increment',/^\s*([\w$]+)\s*\+\+\s*;?\s*$/],
      ['decrement',/^\s*([\w$]+)\s*--\s*;?\s*$/]
    ])
    const id = patterns.get(parts[0])?.exec(next)?.[1]
    if (id && words(id).join(' ') === parts.slice(1).join(' ')) return id
  }
  function review(source, language) {
    const {rows} = split(source)
    const result = { lineCount:rows.length, readOnly:null, commentLines:[], protectedLines:[], suggestions:[] }
    const data = language === 'javascript' && scan(rows)
    if (!data) return { ...result, readOnly:language === 'javascript' ? 'context' : 'language' }
    const {comments, code, barriers} = data
    result.commentLines = [...comments.keys()]
    const guards = new Map(), eligible = new Map(), groups = new Map()
    // Treat a continuous run containing a protected line as one paragraph.
    for (const n of comments.keys()) {
      if (comments.has(n-1)) continue
      let last = n, guarded = barriers.has(n-1)
      while (comments.has(last)) {
        const reason = protect(comments.get(last))
        if (reason) { guards.set(last,reason); guarded = true }
        last++
      }
      if (guarded) for (let k=n; k<last; k++) if (!guards.has(k)) guards.set(k,'context')
    }
    for (const [line,body] of comments) {
      if (guards.has(line)) { result.protectedLines.push({ line, reason:guards.get(line) }); continue }
      const key = body.toLowerCase().replace(/\s+/g,' ').replace(/[.。]$/,'')
      if (!groups.has(key)) groups.set(key,[])
      groups.get(key).push(line)
      eligible.set(line,key)
    }
    for (const [line,key] of eligible) {
      const item = { line, original:rows[line-1].text, signals:[] }
      const peers = groups.get(key)
      if (peers.length > 1) {
        item.signals.push('repeat')
        item.repeatCount = peers.length
        item.peer = peers[0] === line ? peers[1] : peers[0]
      }
      const id = echo(comments.get(line),code.get(line+1) || '')
      if (id) { item.signals.push('echo'); item.identifier = id }
      const first = Math.max(1,line-3), last = Math.min(line+3,rows.length)
      let count = 0
      for (let k=first; k<=last; k++) if (eligible.has(k)) count++
      if (count >= 3) { item.signals.push('dense'); item.density = {first,last,count} }
      if (item.signals.length) result.suggestions.push(item)
    }
    return result
  }
  function trim(source, language, selections) {
    const r = review(source,language)
    if (r.readOnly) fail(r.readOnly)
    if (!Array.isArray(selections) || selections.length > r.suggestions.length) fail('selection')
    const candidates = new Map(r.suggestions.map(x=>[x.line,x.original]))
    const removed = new Set()
    for (const x of selections) {
      if (!x || typeof x !== 'object' || Object.keys(x).length !== 2 || !Number.isInteger(x.line) ||
          typeof x.original !== 'string' || candidates.get(x.line) !== x.original || removed.has(x.line)) fail('selection')
      removed.add(x.line)
    }
    const {rows,bom} = split(source)
    return { source:bom + rows.map((r,i)=>removed.has(i+1) ? '' : r.text+r.eol).join(''), removed:[...removed].sort((a,b)=>a-b) }
  }
  return { review, trim, split }
})()
if (typeof module !== 'undefined') module.exports = Winnow
