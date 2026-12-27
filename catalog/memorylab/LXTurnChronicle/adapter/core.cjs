'use strict'
// No transport, file, or DOM access. Positions count recognized turns, starting at 1.
const Chronicle = (() => {
  const maxBytes = 8 * 1024 * 1024
  const fail = code => { throw new Error(code) }
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)

  function instant(value) {
    if (value == null || value === '') return { ms:null, reason:'missing' }
    const invalid = { ms:null, reason:'invalid' }
    if (typeof value === 'number' && Number.isSafeInteger(value)) {
      if (value >= 1e9 && value < 1e10) return { ms:value*1000 }
      if (value >= 1e12 && value < 1e13) return { ms:value }
    }
    if (typeof value !== 'string') return invalid
    const m = /^(\d{4}-\d\d-\d\d)[T ]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(\.\d{1,9})?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?$/i.exec(value.trim())
    if (!m || m[1] < '1000' || m[1] >= '9999') return invalid
    const date = new Date(m[1]+'T00:00:00Z')
    if (!Number.isFinite(+date) || date.toISOString().slice(0,10) !== m[1]) return invalid
    if (!m[6]) return { ms:null, reason:'unzoned' }
    const ms = Date.parse(m[1]+'T'+m[2]+':'+m[3]+':'+(m[4] || '00')+(m[5] || '').slice(0,4)+m[6].toUpperCase())
    return Number.isFinite(ms) ? { ms } : invalid
  }

  function bound(value) {
    if (typeof value !== 'string') fail('time')
    return instant(value).ms ?? fail('time')
  }

  function plain(text) {
    const fold = /^(?:diff --git |@@ |--- [^\n]*\n\+\+\+ )/m.test(text) ||
      (/^-[^-]/m.test(text) && /^\+[^+]/m.test(text))
    return { text, fold }
  }

  function splitText(text) {
    const parts = []
    let cursor = 0
    const fences = /^```([^\n]*)$/gm
    let start = -1
    for (const match of text.matchAll(fences)) {
      const tag = match[1].trim()
      if (start < 0 && /^(diff|patch)\b/i.test(tag)) {
        if (match.index > cursor) parts.push(plain(text.slice(cursor,match.index)))
        start = match.index
      } else if (start >= 0 && !tag) {
        cursor = match.index + match[0].length
        parts.push({ text:text.slice(start,cursor), fold:true })
        start = -1
      }
    }
    if (start >= 0) {
      parts.push({text:text.slice(start), fold:true})
      cursor = text.length
    }
    if (cursor < text.length || !parts.length) parts.push(plain(text.slice(cursor)))
    return parts
  }

  function partsFor(block) {
    if (typeof block === 'string') return splitText(block)
    if (!object(block)) return []
    if (typeof block.text === 'string') return splitText(block.text)
    if (block.type === 'tool_result' && typeof block.content === 'string') return splitText(block.content)
    if (block.type === 'tool_use' && object(block.input)) {
      const {old_string, new_string, content} = block.input
      const prefixed = (prefix,s) => prefix+s.replaceAll('\n','\n'+prefix)
      if (block.name === 'Edit' && typeof old_string === 'string' && typeof new_string === 'string')
        return [{text:prefixed('-',old_string)+'\n'+prefixed('+',new_string), fold:true}]
      if (block.name === 'Write' && typeof content === 'string')
        return [{text:content,fold:true}]
    }
    // Structured blocks remain inspectable without ever interpreting commands.
    if (typeof block.type === 'string') return [{ text:JSON.stringify(block,null,2), fold:true }]
    return []
  }

  function records(input) {
    if (typeof input !== 'string' || input.length > maxBytes ||
        new TextEncoder().encode(input).length > maxBytes) fail('size')
    const text = input.replace(/^\uFEFF/,'')
    if (!text.trim()) fail('empty')
    let data
    const validate = (_,value) => {
      if (typeof value === 'number' && (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))) fail('number')
      return value
    }
    // Bound nesting before JSON traversal or serialization.
    let quoted = false, depth = 0
    for (let i=0; i<text.length; i++) {
      if (quoted && text[i] === '\\') i++
      else if (text[i] === '"') quoted = !quoted
      else if (!quoted && (text[i] === '[' || text[i] === '{')) {
        if (++depth > 48) fail('depth')
      } else if (!quoted && (text[i] === ']' || text[i] === '}')) depth--
    }
    try { data = JSON.parse(text,validate) }
    catch (err) {
      if (!(err instanceof SyntaxError)) throw err
      const rows = []
      for (const [i,line] of text.split(/\r?\n/).entries()) {
        if (!line.trim()) continue
        try { rows.push(JSON.parse(line,validate)) }
        catch (error) { if (error.message === 'number') throw error; fail('json:'+(i+1)) }
        if (rows.length > 30000) fail('count')
      }
      return rows
    }
    if (Array.isArray(data)) return data
    if (Array.isArray(data?.messages)) return data.messages
    return [data]
  }

  function parse(input) {
    const list = records(input)
    if (list.length > 30000) fail('count')
    const rows = []
    let blockCount = 0
    for (const raw of list) {
      if (!object(raw)) fail('shape')
      const msg = object(raw.message) ? raw.message : raw
      let role = msg.role ?? raw.role ?? raw.type
      if (typeof role !== 'string' || !role.trim()) continue
      const content = msg.content ?? msg.text ?? (typeof raw.message === 'string' ? raw.message : null)
      if (typeof content !== 'string' && !Array.isArray(content)) continue
      const blocks = Array.isArray(content) ? content : [content]
      if (blocks.length + blockCount > 60000) fail('count')
      if (blocks.length && blocks.every(b => b?.type === 'tool_result')) role = 'tool'
      const parts = blocks.flatMap(partsFor)
      if (!parts.length) continue
      blockCount += parts.length
      if (blockCount > 60000) fail('count')
      const original = raw.timestamp ?? raw.time ?? raw.created_at ?? msg.timestamp
      const {ms,reason} = instant(original)
      const prev = rows.at(-1)?.ms
      rows.push({raw, pos:rows.length+1, role, parts, original, ms, reason,
        gap:ms == null || prev == null ? null : ms-prev})
    }
    if (!rows.length) fail('empty')
    return { rows, skipped:list.length-rows.length }
  }

  function formatter(zone) {
    if (typeof zone !== 'string' || !/^[a-zA-Z0-9_+./-]{1,80}$/.test(zone)) fail('zone')
    let fmt
    try {
      fmt = new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',
        hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZoneName:'longOffset'})
    } catch { fail('zone') }
    return ms => {
      const fields = Object.fromEntries(fmt.formatToParts(ms).map(p=>[p.type,p.value]))
      const fract = ms%1000 ? new Date(ms).toISOString().slice(19,23) : ''
      const offset = fields.timeZoneName.slice(3) || '+00:00'
      return fields.year+'-'+fields.month+'-'+fields.day+'T'+fields.hour+':'+fields.minute+':'+fields.second+fract+offset
    }
  }
  function view(rows, zone='UTC') {
    const format = formatter(zone)
    let previous
    return rows.map(r=>{
      const stamp = r.ms == null ? null : format(r.ms)
      const date = stamp?.slice(0,10)
      const newDay = !!(previous && date && previous !== date)
      previous = date
      return {...r, stamp, date, newDay}
    })
  }
  function range(rows) {
    let min = Infinity, max = -Infinity, timed = 0
    for (const r of rows) if (r.ms != null) {
      min = Math.min(min,r.ms)
      max = Math.max(max,r.ms)
      timed++
    }
    return {count:rows.length,timed,start:timed ? new Date(min).toISOString() : null,
      end:timed ? new Date(max).toISOString() : null}
  }
  function slice(rows,from,to) {
    if (from > to) fail('order')
    return rows.filter(r=>r.ms != null && r.ms >= from && r.ms <= to)
  }
  function jump(rows,from) {
    let idx = -1
    rows.forEach((r,i)=>{
      if (r.ms != null && r.ms >= from && (idx < 0 || r.ms < rows[idx].ms)) idx=i
    })
    return idx
  }
  return {parse,view,range,slice,jump,bound,formatter,maxBytes}
})()
if (typeof module !== 'undefined') module.exports = Chronicle
