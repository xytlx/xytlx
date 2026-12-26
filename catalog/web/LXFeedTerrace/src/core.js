'use strict'

const limits = { bytes: 8 * 1024 * 1024, files: 32, nodes: 6000, levels: 32 }
function reject(key) { throw new Error(key) }

function guard(text) {
  if (text.length > limits.bytes || new TextEncoder().encode(text).length > limits.bytes) reject('limit')
  // A restricted XML profile. No DTD, entities, stylesheet, or other processing instructions.
  const body = text.replace(/^\uFEFF?<\?xml\s+[^?<>]*\?>/, '')
  if (/<!\s*(?:doctype|entity)|<\?/i.test(body)) reject('directive')
  if (/<\s*(?:[\w.-]+:)?(?:script|img|image|link|iframe|style|object|embed|include|audio|video)\b/i.test(body)) reject('directive')
  if ((body.match(/</g) || []).length > limits.nodes * 2 + 200) reject('limit')
}

function safeURL(value) {
  const raw = /^https?:\/\/([^/?#]+)/i.exec(value)
  if (!raw || /[\s\\<>"\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]|%0[ad]|%00/iu.test(value) ||
      /[%@]/.test(raw[1])) reject('unsafe')
  let url
  try { url = new URL(value) } catch { reject('unsafe') }
  const host = url.hostname
  if (url.username || url.password || url.port || !host.includes('.') || host.length > 253 ||
      host.split('.').some(part => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part)) ||
      /(?:^|\.)(?:\d+|localhost|local|lan|internal|intranet|home|arpa|onion)$/i.test(host)) reject('unsafe')
  return value
}

function parse(text, name) {
  guard(text)
  const xml = new DOMParser().parseFromString(text, 'application/xml')
  const root = xml.documentElement
  const children = Array.from(root.children)
  if (root.tagName !== 'opml' || root.namespaceURI || xml.querySelector('parsererror') ||
      children.map(e => e.tagName).join(',').match(/^(?:head,)?body$/) === null) reject('invalid')
  const body = children.at(-1)
  let count = 0
  function read(parent, depth) {
    if (parent.namespaceURI || Array.from(parent.childNodes).some(n =>
      n.nodeType !== 1 && n.nodeType !== 8 && n.textContent.trim())) reject('invalid')
    return Array.from(parent.children, element => {
      if (++count > limits.nodes || depth > limits.levels + 1) reject('limit')
      if (element.tagName !== 'outline' || element.namespaceURI) reject('invalid')
      const get = key => element.getAttribute(key)
      // A misspelled feed field must not silently turn a subscription into an empty folder.
      if (element.getAttributeNames().some(k =>
        /^(xmlurl|htmlurl|url)$/i.test(k) && !['xmlUrl','htmlUrl','url'].includes(k))) reject('invalid')
      const type = (get('type') || '').trim().toLowerCase()
      if (get('url') !== null || ['include','link'].includes(type)) reject('directive')
      if (get('htmlUrl')) safeURL(get('htmlUrl'))
      const label = get('text') || get('title')
      const address = get('xmlUrl')
      if (address !== null) {
        if (element.children.length || element.textContent.trim()) reject('invalid')
        return { name: label || address, url: safeURL(address) }
      }
      if (!label?.trim() || ['rss','atom','feed'].includes(type) || get('htmlUrl') !== null) reject('invalid')
      return { name: label, children: read(element, depth + 1) }
    })
  }
  const tree = { name, children: read(body, 1) }
  if (!tree.children.length) reject('empty')
  return tree
}

// Keep node identity separate from names. Two identically named siblings are still two rows.
function project(files, separator = ' / ', style = 'number') {
  const rows = [], urls = new Map(), owners = new Map(), loose = []
  let count = 0, depth = 0, nodes = 0, size = 0, renamed = 0
  if (files.length > limits.files) reject('limit')
  function visit(parent, path, file) {
    if (path.length > limits.levels) reject('limit')
    depth = Math.max(depth, path.length)
    const feeds = parent.children.filter(item => item.url)
    if (!path.length) loose.push(...feeds)
    else if (feeds.length || !parent.children.length) {
      const base = path.join(separator)
      size += base.length
      if (size > limits.bytes) reject('limit')
      rows.push({ path, file, feeds, base, node: parent })
    }
    for (const item of parent.children) {
      if (++nodes > limits.nodes) reject('limit')
      if (item.url) {
        safeURL(item.url)
        owners.set(item, file)
        urls.set(item.url, (urls.get(item.url) || 0) + 1)
        count++
      } else visit(item, [...path, item.name], file)
    }
  }
  files.forEach((file, index) => visit(file, [], index))
  const key = s => s.trim().normalize('NFKC').toLowerCase()
  // Reserve all literal names before suffixing a conflict, even those that occur later.
  const reserved = new Set(rows.map(row => key(row.base)))
  const next = new Map()
  for (const row of rows) {
    const k = key(row.base)
    row.label = row.base
    let number = next.get(k) || 1
    if (number > 1) {
      do {
        row.label = row.base + (style === 'hash' ? ' #' + number : ' (' + number + ')')
        number++
      } while (reserved.has(key(row.label)))
      reserved.add(key(row.label))
      renamed++
    }
    next.set(k, Math.max(2,number))
  }
  if (loose.length) rows.unshift({ path: [], label: '', base: '', feeds: loose })
  return { rows, count, urls, owners, depth, renamed }
}

function escapeXML(value) {
  const entities = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;', '\n':'&#10;', '\r':'&#13;', '\t':'&#9;' }
  return value.replace(/[&<>"'\n\r\t]/g, char => entities[char])
}

function encode(plan) {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<opml version="2.0">',
    '  <head><title>Feed subscriptions</title></head>', '  <body>']
  for (const { label, feeds } of plan.rows) {
    if (label) lines.push('    <outline text="' + escapeXML(label) + '">')
    for (const feed of feeds) {
      const name = escapeXML(feed.name)
      lines.push((label ? '      ' : '    ') + '<outline type="rss" text="' + name +
        '" title="' + name + '" xmlUrl="' + escapeXML(safeURL(feed.url)) + '"/>')
    }
    if (label) lines.push('    </outline>')
  }
  lines.push('  </body>', '</opml>', '')
  const xml = lines.join('\n')
  guard(xml)
  return xml
}

function compare(plan, files) {
  const found = new Map(), missing = [], extra = []
  function tally(item, sign) {
    const key = JSON.stringify(item)
    found.set(key, (found.get(key) || 0) + sign)
  }
  for (const row of plan.rows) {
    const path = row.label ? [row.label] : []
    if (row.label) tally({ path }, 1)
    for (const { name, url } of row.feeds) tally({ path, name, url }, 1)
  }
  function walk(items, path) {
    for (const item of items) {
      if (item.url) tally({ path, name: item.name, url: item.url }, -1)
      else {
        const nested = [...path, item.name]
        tally({ path: nested }, -1)
        walk(item.children, nested)
      }
    }
  }
  for (const file of files) walk(file.children, [])
  for (const [key, delta] of found) {
    for (let i = 0; i < Math.abs(delta); i++) (delta > 0 ? missing : extra).push(JSON.parse(key))
  }
  return { missing, extra }
}

if (typeof module !== 'undefined') module.exports = { guard, safeURL, project, encode, compare }
