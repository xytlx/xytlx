'use strict'
const Shelf = (() => {
  const colors = ['green','blue','orange','purple','pink','cyan','red','yellow','grey']
  function check(ok, code = 'invalid') {
    if (!ok) throw new Error(code)
  }
  function address(value) {
    check(typeof value === 'string' && value.length <= 2048 &&
      /^https?:\/\/[^/\s\\]/i.test(value) && !/[\x00-\x20\\\x7f]/.test(value), 'badURL')
    let url
    try { url = new URL(value) } catch { throw new Error('badURL') }
    const host = url.hostname.replace(/\.+$/, '')
    const path = url.pathname.toLowerCase()
    check(host && !url.username && !url.password && url.href.length <= 2048 &&
      host !== 'chromewebstore.google.com' &&
      !(host === 'chrome.google.com' && path.startsWith('/webstore')) &&
      !(host === 'microsoftedge.microsoft.com' && path.startsWith('/addons')), 'badURL')
    return url.href
  }
  function allowed(tab) {
    if (!tab || tab.incognito || tab.pendingUrl) return false
    try { address(tab.url); return true } catch { return false }
  }
  function label(name, size) {
    check(typeof name === 'string' && name.trim() && name.length <= size &&
      !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name), 'badName')
    return name.trim()
  }
  function validate(raw) {
    check(raw?.version === 1 && Array.isArray(raw.groups))
    check(raw.groups.length <= 100, 'limit')
    const keys = new Set(['shared','__proto__','constructor','prototype'])
    function row(items) {
      check(Array.isArray(items))
      check(items.length <= 100, 'limit')
      const seen = new Set()
      return items.map(item => {
        const url = address(item?.url)
        check(!seen.has(url), 'duplicate')
        seen.add(url)
        return {name:label(item.name,120),url}
      })
    }
    const shared = row(raw.shared)
    const groups = raw.groups.map(g => {
      check(typeof g?.id === 'string' && /^[\w-]{1,64}$/.test(g.id) && !keys.has(g.id))
      check(colors.includes(g.color))
      keys.add(g.id)
      return {id:g.id,name:label(g.name,80),color:g.color,links:row(g.links)}
    })
    const result = {version:1,shared,groups}
    check(new TextEncoder().encode(JSON.stringify(result)).length <= 1000000,'limit')
    return result
  }
  function list(data,id) {
    return id === 'shared' ? data.shared : data.groups.find(g=>g.id === id)?.links
  }
  function change(data,from,index,to,position) {
    const copy = validate(data)
    const source = list(copy,from), target = list(copy,to)
    check(source?.[index] && target)
    const [link] = source.splice(index,1)
    const i = position ?? target.length
    check(Number.isInteger(i) && i >= 0 && i <= target.length)
    target.splice(i,0,link)
    return validate(copy)
  }
  function match(data,active,groups,links) {
    if (!active) return null
    if (Object.hasOwn(links,active.id)) {
      return data.groups.find(g=>g.id === links[active.id])?.id ?? null
    }
    const title = active.title?.trim()
    if (!title || groups.filter(g=>g.title?.trim() === title).length !== 1) return null
    const found = data.groups.filter(g=>g.name === title)
    if (found.length !== 1 || groups.some(g=>links[g.id] === found[0].id)) return null
    return found[0].id
  }
  function existing(tabs,url,windowId,groupId) {
    return tabs.find(t=>t.windowId === windowId && t.groupId === groupId &&
      allowed(t) && address(t.url) === address(url))?.id
  }
  return {colors,check,address,allowed,validate,list,change,match,existing}
})()
if (typeof module !== 'undefined') module.exports = Shelf
