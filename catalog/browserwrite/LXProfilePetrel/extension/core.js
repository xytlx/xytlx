'use strict'
const Petrel = (() => {
  const limit = 2 * 1024 * 1024
  function check(ok, code = 'invalid') {
    if (!ok) throw Error(code)
  }

  // Preserve query order, path case and hash routers. Never resolve a URL over the network.
  function key(input) {
    check(typeof input === 'string', 'url')
    const text = input.trim()
    check(/^https?:\/\/[^/\\?#\s]/i.test(text) && text.length <= 2048 &&
      !/[\s\\\u0000-\u001f\u007f]/.test(text) && !/^https?:\/\/[^/?#]*@/i.test(text), 'url')
    let u
    try { u = new URL(text) } catch { throw Error('url') }
    check(!u.username && !u.password, 'url')
    const query = u.search.slice(1).split('&').filter(pair => {
      const [field = ''] = new URLSearchParams(pair).keys()
      check(!/^(?:token|access_token|id_token|auth|password|session|sessionid|api_key|signature|code)$/i.test(field),'url')
      return pair && !/^(?:utm_.*|fbclid|gclid|msclkid)$/i.test(field)
    }).join('&')
    const hash = /^#!?\//.test(u.hash) ? u.hash : ''
    check(!/[?&](?:token|password|access_token|code)=/i.test(hash),'url')
    const result = u.origin + (u.pathname.replace(/\/+$/, '') || '/') + (query ? '?' + query : '') + hash
    check(result.length <= 2048,'url')
    return result
  }
  function clean(r) {
    check(r && typeof r === 'object' && Object.keys(r).length === 5)
    for (const [field,size] of [['name',80],['note',4000],['next',400]]) {
      check(typeof r[field] === 'string' && r[field].length <= size)
      check(!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(r[field]))
      if (field !== 'note') check(!r[field].includes('\n'))
    }
    check(typeof r.done === 'boolean' && (!r.done || r.next.trim()))
    check(r.name.trim() || r.note.trim() || r.next.trim(), 'empty')
    return {url:key(r.url),name:r.name,note:r.note,next:r.next,done:r.done}
  }
  function parse(text) {
    check(typeof text === 'string' && new TextEncoder().encode(text).length <= limit,'limit')
    let data
    try { data = JSON.parse(text) } catch { throw Error('invalid') }
    check(data?.version === 1 && Array.isArray(data.records))
    check(data.records.length <= 500,'limit')
    const rows = data.records.map(clean)
    check(new Set(rows.map(r=>r.url)).size === rows.length,'duplicate')
    return rows
  }
  function backup(records) { return JSON.stringify({version:1,records},null,2) + '\n' }
  function find(rows,term,pending) {
    const needle = term.trim().toLowerCase()
    return rows.filter(r=>(!pending || (r.next.trim() && !r.done)) &&
      [r.url,r.name,r.note,r.next].some(v=>v.toLowerCase().includes(needle)))
  }
  function review(rows,incomingRows) {
    const index = new Map(rows.map(r=>[r.url,r]))
    const result = {add:[], conflicts:[],same:0}
    for (const incoming of incomingRows) {
      const local = index.get(incoming.url)
      if (!local) result.add.push(incoming)
      else if (['name','note','next','done'].every(k=>local[k]===incoming[k])) result.same++
      else result.conflicts.push({local,incoming})
    }
    return result
  }
  function apply(rows,plan,replace) {
    const changes = new Map(plan.conflicts.filter(c=>replace.has(c.local.url)).map(c=>[c.local.url,c.incoming]))
    return parse(backup([...rows.map(r=>changes.get(r.url)||r), ...plan.add]))
  }
  return {key,clean,parse,backup,review,apply,find,limit}
})()
if (typeof module !== 'undefined') module.exports = Petrel
