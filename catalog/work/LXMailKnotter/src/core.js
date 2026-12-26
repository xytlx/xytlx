'use strict'

const Mail = (() => {
  const limit = 256 * 1024
  const singleLine = str => str.replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g,' ').trim()

  // Retain the original word if its encoding is unsupported or malformed.
  function decode(text, issues) {
    const words = /=\?([^\s?]{1,64})\?([bq])\?([^?\s]+)\?=/ig
    let out = '', end = 0, lastSuccess = false
    for (const match of text.matchAll(words)) {
      const [source, charset, kind, value] = match
      const gap = text.slice(end, match.index)
      try {
        let binary
        if (kind.toLowerCase() === 'b') binary = atob(value)
        else {
          if (/=(?![\da-f]{2})|[^\x21-\x7e]/i.test(value)) throw Error('malformed')
          binary = value.replace(/_/g,' ').replace(/=([\da-f]{2})/ig, (_, hex) => String.fromCharCode(parseInt(hex,16)))
        }
        const bytes = Uint8Array.from(binary, c => c.charCodeAt(0))
        const decoded = new TextDecoder(charset,{fatal:true}).decode(bytes)
        if (!lastSuccess || gap.trim()) out += gap
        out += decoded
        lastSuccess = true
      } catch {
        issues.add('encoding')
        out += gap + source
        lastSuccess = false
      }
      end = match.index + source.length
    }
    const result = singleLine(out + text.slice(end))
    if (result.includes('\ufffd') || /=\?[^?\s]+\?/.test(result)) issues.add('encoding')
    return result
  }

  function stamp(raw) {
    const m = /^(?:[a-z]{3},\s*)?(\d{1,2})\s+([a-z]{3})\s+(\d{4})\s+(\d\d):(\d\d)(:\d\d)?\s+([+-]\d\d:?\d\d|UTC?|GMT|[ECMP][SD]T)(?:\s+\([^()]*\))?$/i.exec(raw)
    if (!m) return ''
    const [,day,month,year,h,min,sec='',zone] = m
    const mm = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(month.toLowerCase()) + 1
    if (!mm || +year<1900 || +day<1 || +day>new Date(Date.UTC(+year,mm,0)).getUTCDate() ||
        +h>23 || +min>59 || +(sec.slice(1))>59) return ''
    const zones = {UT:'+0000',UTC:'+0000',GMT:'+0000',EST:'-0500',EDT:'-0400',CST:'-0600',
      CDT:'-0500',MST:'-0700',MDT:'-0600',PST:'-0800',PDT:'-0700'}
    const z = zones[zone.toUpperCase()] || zone.replace(':','')
    if (+z.slice(1,3)>23 || +z.slice(3)>59) return ''
    return year + '-' + String(mm).padStart(2,'0') + '-' + day.padStart(2,'0') + ' ' +
      h + ':' + min + sec + ' ' + z.slice(0,3) + ':' + z.slice(3)
  }

  function ids(raw) {
    const result = []
    for (const m of raw.matchAll(/<([^<>\s@]+)@([^<>\s@]+)>/g)) result.push(m[1]+'@'+m[2].toLowerCase())
    return result
  }

  function parse(raw, name) {
    const fields = new Map(), issues = new Set()
    const head = raw.split(/\r\n\r\n|\n\n|\r\r/,1)[0].replace(/[\r\n]+$/,'')
    if (head.includes('\0')) throw Error('invalid')
    let field
    for (const line of head.replace(/^\ufeff/,'').split(/\r\n|\r|\n/)) {
      if (/^[ \t]/.test(line)) {
        if (field) fields.get(field).push(line.trim())
        continue
      }
      const match = /^([!-9;-~]+):(.*)$/su.exec(line)
      if (!match) throw Error('invalid')
      field = match[1].toLowerCase()
      if (!['subject','from','date','message-id','in-reply-to','references'].includes(field)) field = null
      if (!field) continue
      if (fields.has(field)) {
        issues.add('repeated')
        field = null
      } else fields.set(field,[match[2].trim()])
    }
    if (!fields.size) throw Error('invalid')
    const get = key => (fields.get(key) || []).join(' ').trim()
    const subject = decode(get('subject'), issues)
    const from = decode(get('from'), issues)
    const date = get('date'), sent = stamp(date)
    const id = ids(get('message-id'))[0] || ''
    const refs = [...new Set(ids(get('references')+' '+get('in-reply-to')))]
    if (!subject) issues.add('noSubject')
    if (!from) issues.add('noSender')
    if (!sent) issues.add(date ? 'badDate' : 'noDate')
    if (!id) issues.add('noId')
    return {name, subject, from, sent, date, id, refs, issues:[...issues],
      title:subject, due:'', checked:!!subject, duplicate:0, thread:0}
  }

  async function read(file) {
    if (!/\.eml$/i.test(file.name)) throw Error('wrong')
    const bytes = new Uint8Array(Math.min(limit, file.size))
    const finish = n => parse(new TextDecoder().decode(bytes.subarray(0,n)), file.name)
    for (let start=0; start<bytes.length; start+=4096) {
      const stop = Math.min(bytes.length,start+4096)
      const block = new Uint8Array(await file.slice(start,stop).arrayBuffer())
      if (block.length !== stop-start) throw Error('unreadable')
      bytes.set(block,start)
      // Only decode bytes before the first empty line. Ignore the rest of the block.
      for (let i=start; i<stop; i++) {
        if ((bytes[i]===10 || bytes[i]===13) && bytes[i]===bytes[i-1]) return finish(i-1)
        if (bytes[i]===10 && bytes[i-1]===13 && bytes[i-2]===10 && bytes[i-3]===13) return finish(i-3)
      }
    }
    if (file.size>limit) throw Error('large')
    return finish(bytes.length)
  }

  // Group by connected IDs, including ancestors outside this batch. Never merge tasks.
  function index(rows) {
    const first = new Map(), owners = new Map(), roots = rows.map((_,i)=>i)
    function root(i) {
      while (i!==roots[i]) {
        roots[i] = roots[roots[i]]
        i = roots[i]
      }
      return i
    }
    rows.forEach((row,i) => {
      if (row.id && first.has(row.id)) {
        if (!row.duplicate) row.checked = false
        row.duplicate = first.get(row.id)+1
      } else if (row.id) first.set(row.id,i)
      for (const key of [row.id,...row.refs]) {
        if (!key) continue
        if (owners.has(key)) roots[root(i)] = root(owners.get(key))
        else owners.set(key,i)
      }
    })
    const groups = new Map()
    rows.forEach((r,i) => {
      if (r.refs.length && !groups.has(root(i))) groups.set(root(i),groups.size+1)
    })
    rows.forEach((r,i) => { r.thread = groups.get(root(i)) || 0 })
  }

  function cell(value) {
    let text = singleLine(value)
    if (/^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(text)) text = "'" + text
    return '"' + text.replace(/"/g,'""') + '"'
  }

  function literal(value) {
    const text = singleLine(value)
    if (!text) return ''
    let length = 1
    for (const match of text.matchAll(/\x60+/g)) length = Math.max(length, match[0].length+1)
    const fence = '\x60'.repeat(length)
    return fence + ' ' + text + ' ' + fence
  }

  function output(rows, format, language) {
    const labels = language==='zh-CN'
      ? ['任务','截止日期','发件人','发送时间','原始主题','源文件','会话','重复行对应的原序号']
      : ['Task','Due date','From','Sent','Original subject','Source file','Thread','Duplicate of source row']
    const data = rows.filter(r => r.checked).map(r =>
      [r.title,r.due,r.from,r.sent,r.subject,r.name,String(r.thread || ''),String(r.duplicate || '')])
    if (format==='csv') return '\ufeff'+[labels,...data].map(row => row.map(cell).join(',')).join('\r\n')+'\r\n'
    return data.map(row => {
      const meta = row.slice(1).map((value,i) => value ? '  - '+labels[i+1]+'  '+literal(value) : '').filter(Boolean)
      return ['- [ ] '+literal(row[0]), ...meta].join('\n')
    }).join('\n\n')+'\n'
  }
  return {parse,read,index,output}
})()

if (typeof module !== 'undefined') module.exports = Mail
