'use strict'

const Pebble = (() => {
  function fail(code = 'syntax') { throw new Error(code) }
  const fold = s => s.replace(/[A-Z]/g, c => c.toLowerCase())

  // Resolve wrappers locally. Only bare resolver paths represent DOI names.
  function key(input) {
    const tagged = /^doi\s*[:：]/i.test(input.trim())
    let address
    let s = input.trim().replace(/^doi\s*[:：]\s*/i, '')
    if (/[\s\x00-\x1f\x7f\\]/.test(s)) return null
    if (/^(?:dx\.)?doi\.org\//i.test(s)) s = 'https://' + s
    if (/^https?:\/\//i.test(s)) {
      if (!/^https?:\/\/[^/?#]+/i.test(s) || /%(?![a-f\d]{2})|[<>"]/i.test(s)) return null
      let url
      try { url = new URL(s) } catch { return null }
      if (url.username || url.password || /^https?:\/\/[^/?#]*@/i.test(s)) return null
      if (!/^(?:dx\.)?doi\.org$/i.test(url.host)) return tagged ? null : url.href
      if (/[?#]/.test(s)) address = url.href
      try { s = decodeURIComponent(url.pathname.slice(1)) } catch { return null }
    }
    if (!/^10\.\d{4,9}(?:\.\d+)*\/[^\s\x00-\x1f\x7f\\]+$/.test(s)) return null
    if (/[,;](?:doi:)?10\.\d{4,9}\//i.test(s)) return null
    return address || fold(s)
  }

  const maxRecords = 20000
  function addRecord(records, record) {
    if (records.length >= maxRecords) fail('size')
    records.push(record)
  }

  function csvRecords(text) {
    const first = text.trimStart().split('\n',1)[0].replace(/"(?:[^"]|"")*"/g,'')
    const sep = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ','
    let field = '', quoted = false, closed = false, row = []
    const records = []
    let fields
    function emit() {
      if (!row.some(value => value.trim())) return
      if (!fields) {
        fields = row.map(s => {
          const h = s.trim().toLowerCase()
          if (['title','article title','document title','标题','题名','文献题名','篇名'].includes(h)) return 'title'
          if (['doi','digital object identifier','url','link','网址','链接','网页地址','电子资源地址'].includes(h)) return 'id'
          return ''
        })
        if (!fields.some(Boolean)) fail('columns')
      } else {
        if (row.length !== fields.length) fail()
        const ids = row.filter((_,i) => fields[i] === 'id')
        addRecord(records,{title:row[fields.indexOf('title')] || '', ids})
      }
    }
    for (let i=0; i<=text.length; i++) {
      const c = text[i] ?? '\n'
      if (quoted) {
        if (c !== '"') field += c
        else if (text[i+1] === '"') { field += c; i++ }
        else { quoted = false; closed = true }
      } else if (c === sep || c === '\n') {
        row.push(field)
        field = ''
        closed = false
        if (c === '\n') { emit(); row = [] }
      } else if (closed) {
        if (c !== ' ') fail()
      } else if (c === '"') {
        if (field) fail()
        quoted = true
      } else field += c
    }
    if (quoted) fail()
    return records
  }

  function risRecords(text) {
    const records = []
    let current, tag
    for (const line of text.split('\n')) {
      if (!line.trim()) continue
      const pair = /^([A-Z][A-Z0-9])\s*-\s*(.*)$/i.exec(line)
      if (!pair) {
        if (!current || !/^\s/.test(line)) fail()
        if (tag === 'TI' || tag === 'T1') current.title += ' ' + line.trim()
        if (tag === 'DO' || tag === 'UR') current.ids[current.ids.length-1] += '\n' + line.trim()
        continue
      }
      tag = pair[1].toUpperCase()
      if (tag === 'TY') {
        if (current) fail()
        current = {title:'', ids:[]}
      } else if (!current) fail()
      else if (tag === 'ER') { addRecord(records,current); current = null }
      else if (tag === 'TI' || (tag === 'T1' && !current.title)) current.title = pair[2]
      else if (tag === 'DO' || tag === 'UR') current.ids.push(pair[2])
    }
    if (current) fail()
    return records
  }

  function bibRecords(text) {
    const records = []
    let i = 0
    function space() {
      while (i < text.length) {
        if (/\s/.test(text[i])) i++
        else if (text[i] === '%') while (i < text.length && text[i] !== '\n') i++
        else break
      }
    }
    function until(delims) {
      const start = i
      while (i < text.length && !delims.includes(text[i])) i++
      if (i === text.length) fail()
      return text.slice(start,i).trim()
    }
    function balanced() {
      const open = text[i++], start = i
      const close = open === '"' ? '"' : open === '(' ? ')' : '}'
      let depth = 0
      while (i < text.length) {
        const c = text[i++]
        if (c === '\\') { i++; continue }
        if (c === close && !depth) return text.slice(start,i-1)
        if (c === '{') depth++
        if (c === '}' && --depth < 0) fail()
      }
      fail()
    }
    space()
    while (i < text.length) {
      if (text[i++] !== '@') fail()
      const type = until('{(').toLowerCase()
      if (!/^[a-z][\w-]*$/.test(type)) fail()
      if (['comment','preamble','string'].includes(type)) { balanced(); space(); continue }
      const close = text[i++] === '(' ? ')' : '}'
      const record = {title:'',ids:[]}
      if (!until(','+close)) fail()
      while (text[i] === ',') {
        i++
        space()
        if (text[i] === close) break
        const field = until('=,'+close).toLowerCase()
        if (!/^[\w.-]+$/.test(field) || text[i++] !== '=') fail()
        space()
        let value
        if (text[i] === '"' || text[i] === '{') value = balanced()
        else {
          value = until(','+close)
          if (!value || value.includes('#') || field === 'doi' || field === 'url') fail()
        }
        if (field === 'title') record.title = value
        if (field === 'doi' || field === 'url') record.ids.push(value)
        space()
      }
      if (text[i++] !== close) fail()
      addRecord(records,record)
      space()
    }
    return records
  }

  function parse(file, text, order=1) {
    const clean = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
    if (clean.includes('\0')) fail('encoding')
    const ext = file.split('.').pop().toLowerCase()
    const reader = new Map([['csv',csvRecords],['ris',risRecords],['bib',bibRecords],['bibtex',bibRecords]]).get(ext)
    if (!reader) fail('format')
    const records = reader(clean)
    if (!records.length) fail('empty')
    return records.map(({title,ids},i) => ({file,order,number:i+1,title,ids:ids.filter(v=>v.trim())}))
  }

  // Index each source record once per key. Multiple records remain independent.
  function compare(library, text) {
    const index = new Map(), missing = [], rows = []
    for (const record of library) {
      const keys = new Set(record.ids.map(key).filter(Boolean))
      if (!keys.size) missing.push(record)
      for (const k of keys) {
        if (!index.has(k)) index.set(k,[])
        index.get(k).push(record)
      }
    }
    text.split(/\r\n?|\n/).forEach((raw,i) => {
      if (!raw.trim()) return
      const k = key(raw), hits = index.get(k) || []
      const status = !k || !index.size ? 'unknown' : hits.length ? 'found' : 'miss'
      rows.push({raw,line:i+1,key:k,status,hits})
    })
    return {rows,missing,files:library.filter(r=>r.number===1)}
  }

  function csv(fields) {
    return fields.map(field => {
      let s = String(field ?? '')
      if (/^\s*[=+\-@＝＋－＠]|^[\t\n\r]/.test(s)) s = "'" + s
      return '"' + s.replace(/"/g,'""') + '"'
    }).join(',')
  }

  // Evidence is a second set of rows linked by key. Repeated queries share it.
  function report(result, labels) {
    const lines = [csv(labels.headers.split('|'))]
    const seen = new Set()
    for (const row of result.rows)
      lines.push(csv([labels.input,labels[row.status],row.line,row.raw,row.key,'','','','','',labels.snapshot]))
    for (const source of result.files)
      lines.push(csv([labels.source,'','','','',source.file,source.order,'','','',labels.snapshot]))
    const add = (record, k, kind) => lines.push(csv([kind,'','','',k,record.file,record.order,record.number,
      record.title,record.ids.join('\n'),labels.snapshot]))
    for (const row of result.rows) {
      if (seen.has(row.key)) continue
      seen.add(row.key)
      for (const record of row.hits) add(record,row.key,labels.evidence)
    }
    for (const record of result.missing) add(record,'',labels.missing)
    return '\uFEFF' + lines.join('\r\n') + '\r\n'
  }
  return {key,parse,compare,csv,report,maxRecords}
})()

if (typeof module !== 'undefined') module.exports = Pebble
