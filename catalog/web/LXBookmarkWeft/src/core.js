'use strict';
const Weft = (() => {
  const MAX_ROWS = 10000;
  const MAX_TEXT = 4000000;
  const INDEX = '<template id="lx-weft-v1">';
  const fail = (message = 'format') => { throw new Error(message); };
  const bound = (n, max) => { if (n > max) fail('limit'); };
  const check = (value, max) => {
    if (typeof value !== 'string' || !value.trim() || value.includes('\0')) fail();
    bound(value.length, max);
  };

  // Bound expanded data as well as input bytes. A single long folder name can
  // be inherited by thousands of records.
  function validate(rows) {
    if (!Array.isArray(rows) || !rows.length) fail();
    bound(rows.length, MAX_ROWS);
    let size = 0;
    let facets = 0;
    for (const r of rows) {
      if (!r || !Array.isArray(r.tags) || !Array.isArray(r.path)) fail();
      check(r.source, 512);
      check(r.title, 65536);
      check(r.url, 65536);
      bound(r.path.length, 32);
      bound(r.tags.length, 64);
      size += r.title.length + r.url.length + r.source.length;
      facets += r.path.length + r.tags.length;
      bound(facets, 120000);
      for (const part of r.path) { check(part, 512); size += part.length; }
      for (const tag of r.tags) { check(tag, 160); size += tag.length; }
      if (new Set(r.tags).size !== r.tags.length) fail();
      bound(size, MAX_TEXT);
    }
    return rows;
  }

  function labels(text, separator = /[,，]/u) {
    bound(text.length, 16384);
    const tags = [...new Set(text.split(separator).map(t => t.trim()).filter(Boolean))];
    bound(tags.length, 64);
    tags.forEach(t => check(t, 160));
    return tags;
  }

  const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0',ndash:'–',mdash:'—',hellip:'…',copy:'©',reg:'®'};
  function decode(s) {
    return s.replace(/&(#x[\da-f]{1,8}|#\d{1,10}|[a-z]{2,10});/gi, (raw, code) => {
      const key = code.toLowerCase();
      if (key[0] !== '#') return Object.hasOwn(entities,key) ? entities[key] : raw;
      const n = key[1] === 'x' ? parseInt(key.slice(2),16) : Number(key.slice(1));
      return n && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '�';
    });
  }

  function attributes(raw) {
    const values = Object.create(null);
    const matcher = /([^\s"'=<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+)))?/gy;
    let i = 0;
    while (i < raw.length) {
      if (/\s/.test(raw[i])) { i++; continue; }
      matcher.lastIndex = i;
      const a = matcher.exec(raw);
      if (!a) { i++; continue; }
      i = matcher.lastIndex;
      const key = a[1].toLowerCase();
      if (key === 'href' || key === 'tags') values[key] ??= decode(a[2] ?? a[3] ?? a[4] ?? '');
    }
    return values;
  }

  // Tokenize only the required text vocabulary. No DOM, entity nodes,
  // browsing contexts, external resource resolution or script execution.
  function* tokens(s) {
    let i = 0;
    let count = 0;
    const start = /<(\/?)([a-z][\w:-]*)\b/iy;
    while (i < s.length) {
      bound(++count,500000);
      const at = s.indexOf('<', i);
      if (at < 0) break;
      if (at > i) yield {text:s.slice(i, at)};
      if (s.startsWith('<!--',at)) {
        const end = s.indexOf('-->',at+4);
        if (end < 0) fail();
        i = end + 3;
        continue;
      }
      start.lastIndex = at;
      const found = start.exec(s);
      if (!found) { yield {text:'<'}; i = at + 1; continue; }
      let quote = '';
      i = start.lastIndex;
      for (; i < s.length; i++) {
        const c = s[i];
        if (quote) { if (c === quote) quote = ''; }
        else if (c === '"' || c === "'") quote = c;
        else if (c === '>') break;
      }
      if (i === s.length) fail();
      const name = found[2].toLowerCase();
      const close = !!found[1];
      const raw = s.slice(start.lastIndex, i++);
      if (!close && /^(script|style|template|iframe|object|textarea|title|svg|noscript)$/.test(name)) {
        const end = new RegExp('</' + name + '\\s*>','ig');
        end.lastIndex = i;
        if (!end.exec(s)) fail();
        i = end.lastIndex;
      } else yield {name, close, raw};
    }
  }

  const isIndex = text => text.slice(0,1024).includes(INDEX);
  function parse(text, source) {
    if (typeof text !== 'string' || text.includes('\0')) fail();
    if (isIndex(text)) {
      const first = text.indexOf(INDEX) + INDEX.length;
      const last = text.indexOf('</template>',first);
      if (last < 0) fail();
      let data;
      try { data = JSON.parse(text.slice(first,last)); } catch { fail(); }
      return validate(data).map(({title,url,source,path,tags}) => ({title,url,source,path,tags}));
    }

    const records = [];
    const stack = [];
    let path = [];
    let pending = '';
    let active = null;
    let item = false;
    for (const {name,close,raw,text:part} of tokens(text)) {
      if (part !== undefined) {
        if (active) {
          active.length += part.length;
          bound(active.length, 524288);
          active.parts.push(part);
        }
        continue;
      }
      if (active) {
        if (name === active.name && close) {
          const value = decode(active.parts.join('')).trim();
          if (name === 'h3') {
            check(value,512);
            pending = value;
          } else {
            const url = active.attrs.href?.trim();
            check(url,65536);
            records.push({title:value || url, url, source, path, tags:labels(active.attrs.tags || '', ',')});
            bound(records.length,MAX_ROWS);
          }
          active = null;
          item = false;
        } else if (['dt','dl','a','h3'].includes(name)) fail();
        continue;
      }
      if (name === 'dl') {
        if (close) {
          if (!stack.length) fail();
          path = stack.pop();
        } else {
          stack.push(path);
          bound(stack.length,33);
          if (pending) path = [...path,pending];
        }
        item = false;
        pending = '';
      } else if (name === 'dt') {
        item = !close;
        if (item) pending = '';
      } else if (name === 'dd') {
        item = false;
      } else if (item && !close && (name === 'a' || name === 'h3') && stack.length) {
        active = {name,length:0,attrs:name === 'a' ? attributes(raw) : {},parts:[]};
      }
    }
    if (active || stack.length) fail();
    return validate(records);
  }

  function sameTitles(rows) {
    const first = new Map();
    const same = new Set();
    for (const {title,url} of rows) {
      if (!first.has(title)) first.set(title,url);
      else if (first.get(title) !== url) same.add(title);
    }
    return same;
  }

  function select(rows, {mode, path = [], tags = [], text = '', source}, same) {
    if (mode === 'same') same ??= sameTitles(rows);
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter(r => {
      if (mode === 'same' && !same.has(r.title)) return false;
      if (mode === 'untagged' && r.tags.length) return false;
      if (source && source !== r.source) return false;
      if (!path.every((name,i) => r.path[i] === name) || !tags.every(t => r.tags.includes(t))) return false;
      if (!words.length) return true;
      const haystack = [r.title,r.url,r.source,...r.path,...r.tags].join('\n').toLowerCase();
      return words.every(w => haystack.includes(w));
    });
  }

  function report(rows, lang, m) {
    validate(rows);
    const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const data = JSON.stringify(rows).replace(/[<>&]/g,c => '\\u00' + c.charCodeAt(0).toString(16));
    const body = rows.map(r => '<tr>' + [r.title,r.url,r.path.join(' › '),r.tags.join(', '),r.source]
      .map(v => '<td dir="auto">' + esc(v) + '</td>').join('') + '</tr>').join('\n');
    return '<!doctype html><html lang="' + (lang === 'zh-CN' ? 'zh-CN' : 'en') + '"><head>' +
      '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
      '<title>LXBookmarkWeft · ' + esc(m.bookmarks) + '</title></head><body>' + INDEX + data + '</template>' +
      '<style>body{font:15px/1.5 system-ui;color:#102c3c;margin:3%}table{width:100%;table-layout:fixed;border-collapse:collapse}' +
      'td,th{text-align:left;padding:10px;overflow-wrap:anywhere;vertical-align:top;border-bottom:1px solid #cadcde;white-space:pre-wrap}' +
      'th{background:#075562;color:white;position:sticky;top:0}tr:nth-child(even){background:#eef8f8}</style>' +
      '<h1>' + esc(m.bookmarks) + ' · ' + rows.length + '</h1><p>LXBookmarkWeft · ' + esc(m.reload || '') + '</p>' +
      '<table><thead><tr>' + [m.bookmark || m.bookmarks,m.address,m.folder,m.tags,m.source].map(s => '<th>'+esc(s)+'</th>').join('') +
      '</tr></thead><tbody>' + body + '</tbody></table></body></html>';
  }
  return {parse, select, labels, sameTitles, validate, report, isIndex};
})();
if (typeof module !== 'undefined') module.exports = Weft;
