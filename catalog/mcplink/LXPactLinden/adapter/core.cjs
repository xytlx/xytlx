'use strict'

// The HTML build embeds this same module. Only the public projection leaves it.
const Linden = (() => {
  const LIMIT = 262144
  const encoder = new TextEncoder()
  const size = s => encoder.encode(s).length
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
  const own = Object.hasOwn
  function fail(code) { throw new Error(code) }

  // Compare decimal values across JSON.parse/stringify, including exponents.
  function decimal(token) {
    let [mantissa, power = '0'] = token.toLowerCase().split('e')
    const [whole, fraction = ''] = mantissa.replace('-', '').split('.')
    const digits = (whole + fraction).replace(/^0+/, '')
    if (!digits) return '0'
    const head = digits.replace(/0+$/, '')
    return (mantissa.startsWith('-') ? '-' : '') + head + 'e' +
      (Number(power) - fraction.length + digits.length - head.length)
  }

  function parse(raw, limit = LIMIT, depth = 48) {
    if (typeof raw !== 'string' || raw.length > limit || size(raw) > limit) fail('size')
    let value
    try { value = JSON.parse(raw) } catch { fail('json') }
    // The grammar is already valid. Scan source tokens to catch data loss
    // that would be invisible after parsing, e.g. escaped duplicate keys.
    const levels = []
    for (const match of raw.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\]]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)) {
      const token = match[0]
      if (token === '{' || token === '[') {
        if (levels.length >= depth) fail('depth')
        levels.push(token === '{' ? new Set() : null)
      } else if (token === '}' || token === ']') levels.pop()
      else if (token[0] === '"') {
        const keys = levels.at(-1)
        if (keys && /^\s*:/.test(raw.slice(match.index + token.length))) {
          const key = JSON.parse(token)
          if (keys.has(key)) fail('duplicate')
          keys.add(key)
        }
      } else {
        const n = Number(token)
        if (!Number.isFinite(n) || (Number.isInteger(n) && !Number.isSafeInteger(n)) ||
            decimal(token) !== decimal(String(n))) fail('number')
      }
    }
    return value
  }

  function privateField(value) {
    return value !== null && typeof value === 'object' &&
      (own(value, '_meta') || Object.values(value).some(privateField))
  }

  function equal(a, b) {
    if (a === b) return true
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' ||
        Array.isArray(a) !== Array.isArray(b)) return false
    const keys = Object.keys(a)
    return keys.length === Object.keys(b).length &&
      keys.every(k => own(b,k) && equal(a[k],b[k]))
  }

  function inspect(raw) {
    const input = parse(raw)
    if (!object(input)) fail('shape')
    if (own(input, 'error')) fail('rpc')
    const envelope = own(input,'jsonrpc') || own(input,'result')
    if (envelope && (input.jsonrpc !== '2.0' || !object(input.result) || own(input,'method') ||
        !(typeof input.id === 'string' || Number.isSafeInteger(input.id)))) fail('rpc')
    const r = envelope ? input.result : input
    const hasObject = own(r,'structuredContent')
    const missingContent = !own(r,'content')
    if (missingContent && !hasObject) fail('shape')
    if ((!missingContent && !Array.isArray(r.content)) ||
        (hasObject && !object(r.structuredContent)) ||
        (own(r,'isError') && typeof r.isError !== 'boolean')) fail('shape')
    const content = r.content || []
    if (content.length > 300) fail('blocks')
    const withheld = hasObject && privateField(r.structuredContent)
    const data = withheld ? undefined : r.structuredContent
    const structuredBytes = data ? size(JSON.stringify(data)) : 0
    const seen = new Map()
    const matches = []
    const texts = []
    let textBytes = 0
    const blocks = content.map((b,index) => {
      if (!object(b) || typeof b.type !== 'string' || !b.type.trim()) fail('block')
      if (b.type !== 'text') {
        const kind = ['image','audio','resource','resource_link'].includes(b.type) ? b.type : 'other'
        return {index,kind,bytes:size(JSON.stringify(b))}
      }
      if (typeof b.text !== 'string') fail('block')
      const text = b.text
      const entry = {index,kind:'text',text,bytes:size(text),empty:!text.trim()}
      if (seen.has(text)) entry.duplicateOf = seen.get(text)
      else seen.set(text,index)
      textBytes += entry.bytes
      texts.push(index)
      if (data && text.trimStart().startsWith('{')) {
        let candidate
        try { candidate = parse(text) } catch { /* literal prose stays literal */ }
        if (candidate && equal(candidate,data)) matches.push(index)
      }
      return entry
    })
    const all = blocks.map(b => b.index)
    if (hasObject) all.push('structuredContent')
    function view(text, structured) {
      const kept = text ? texts.slice() : []
      if (structured && data) kept.push('structuredContent')
      const visible = new Set(kept)
      return {kept,lost:all.filter(i => !visible.has(i)),
        bytes:(text ? textBytes : 0) + (structured ? structuredBytes : 0)}
    }
    return {
      envelope, ...(envelope ? {id:input.id} : {}),
      ...(own(r,'isError') ? {isError:r.isError} : {}),
      sourceBytes:size(raw), textBytes, structuredBytes,
      missingContent, missingText:!blocks.some(b => b.kind === 'text' && !b.empty),
      nonText:blocks.length - texts.length,
      hasMetadata:own(input,'_meta') || own(r,'_meta') || content.some(b => own(b,'_meta')),
      fallback:withheld ? 'withheld' : !data ? 'absent' : matches.length ? 'present' : 'missing',
      matches,blocks, ...(data ? {structuredContent:data} : {}),
      views:{text:view(true,false),structured:view(false,true),both:view(true,true)}
    }
  }

  function draft(raw) {
    const report = inspect(raw)
    if (report.fallback === 'withheld') fail('private')
    const content = report.blocks.filter(b => b.kind === 'text')
      .map(b => ({type:'text',text:b.text}))
    const result = {content}
    if (report.structuredContent) {
      result.structuredContent = report.structuredContent
      if (!report.matches.length) content.push({type:'text',text:JSON.stringify(result.structuredContent)})
    } else if (report.missingText) fail('empty')
    if (own(report,'isError')) result.isError = report.isError
    const out = report.envelope ? {jsonrpc:'2.0',id:report.id,result} : result
    if (content.length > 300 || size(JSON.stringify(out)) > LIMIT) fail('growth')
    return out
  }
  return {inspect,draft,parse,size,object,LIMIT}
})()
if (typeof module !== 'undefined') module.exports = Linden
