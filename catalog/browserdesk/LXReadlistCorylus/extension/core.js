'use strict';
const Reading = (() => {
  const maxBytes = 10 * 1024 * 1024;
  const maxItems = 10000;
  const size = text => new TextEncoder().encode(text).length;
  function fail(code, line) {
    throw Object.assign(new Error(code), {line});
  }
  function validate(items) {
    if (!Array.isArray(items)) fail('format');
    if (items.length > maxItems) fail('limit');
    const seen = new Set();
    return items.map((entry,i) => {
      const {url,title,hasBeenRead} = entry || {};
      if (typeof title !== 'string' || title.length > 4096 || typeof hasBeenRead !== 'boolean')
        fail('fields',i+1);
      if (typeof url !== 'string' || url.length > 8192 || !/^https?:\/\/[^/\\]/i.test(url) ||
          /[\s\\\u0000-\u001f\u007f]/u.test(url)) fail('url',i+1);
      let parsed;
      try { parsed = new URL(url); } catch { fail('url',i+1); }
      if (parsed.username || parsed.password || !parsed.hostname) fail('url',i+1);
      if (seen.has(parsed.href)) fail('duplicate',i+1);
      seen.add(parsed.href);
      const copy = {url,title,hasBeenRead};
      for (const field of ['creationTime','lastUpdateTime']) {
        if (!Object.hasOwn(entry,field)) continue;
        const t = entry[field];
        if (!Number.isFinite(t) || t < 0 || t > 8.64e15) fail('fields',i+1);
        copy[field] = t;
      }
      return copy;
    });
  }
  function parse(text) {
    if (typeof text !== 'string') fail('format');
    if (text.length > maxBytes || size(text) > maxBytes) fail('limit');
    let doc;
    try { doc = JSON.parse(text.replace(/^\ufeff/,'')); } catch { fail('format'); }
    if (Array.isArray(doc)) return validate(doc);
    if (doc?.format !== 'LXReadlistCorylus' || doc.version !== 1) fail('format');
    return validate(doc.entries);
  }
  function encode(items) {
    const entries = validate(items);
    let total = 0;
    for (const entry of entries) {
      total += size(JSON.stringify(entry));
      if (total > maxBytes) fail('limit');
    }
    const text = JSON.stringify({format:'LXReadlistCorylus',version:1,entries}) + '\n';
    if (size(text) > maxBytes) fail('limit');
    return text;
  }

  const equal = (a,b) => !!a && !!b && a.title === b.title && a.hasBeenRead === b.hasBeenRead;
  function compare(base,incoming) {
    const index = new Map();
    for (const before of base) {
      const key = new URL(before.url).href;
      index.set(key,{key,before,kind:'keep'});
    }
    for (const after of incoming) {
      const key = new URL(after.url).href;
      const before = index.get(key)?.before;
      const kind = !before ? 'add' : equal(before,after) ? 'same' : 'conflict';
      index.set(key,{key,before,after,kind});
    }
    return [...index.values()];
  }
  const actionable = row => row.kind === 'add' || row.kind === 'conflict';
  function merge(rows,selected) {
    return rows.map(row => actionable(row) && selected.has(row.key) ? row.after : row.before)
      .filter(Boolean);
  }

  // Keep each URL independent. The platform has no atomic compare-and-set.
  async function apply(api,rows,selected,progress=()=>{}) {
    const done = [], failed = [];
    const queue = rows.filter(row => actionable(row) && selected.has(row.key));
    for (const [i,row] of queue.entries()) {
      const {key,before,after} = row;
      progress(i+1,queue.length);
      const read = async () => (await api.query({url:key})).find(x=>new URL(x.url).href===key);
      try {
        const current = await read();
        if (!equal(current,after)) {
          if (before ? !equal(current,before) : !!current) {
            failed.push({key,reason:'stale'});
            continue;
          }
          const entry = {url:key,title:after.title,hasBeenRead:after.hasBeenRead};
          if (before) await api.updateEntry(entry);
          else await api.addEntry(entry);
          if (!equal(await read(),after)) {
            failed.push({key,reason:'verify'});
            continue;
          }
        }
        done.push(key);
      } catch {
        failed.push({key,reason:'api'});
      }
    }
    return {done,failed};
  }
  return {maxBytes,validate,parse,encode,compare,actionable,merge,apply};
})();
if (typeof module !== 'undefined') module.exports = Reading;
