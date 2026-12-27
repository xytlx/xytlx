'use strict';
// Also loaded in Chromium's isolated world. No state survives a call.
function topicTools() {
  function requireLimit(ok) {
    if (!ok) throw new RangeError('limit');
  }
  const keyOf = s => s.normalize('NFC').toLowerCase();
  function lines(raw) {
    requireLimit(raw.length <= 500000);
    let fence = '';
    return raw.split(/\r\n?|\n/).map(s => s.trim()).filter(s => {
      const marker = s.match(/^(`{3,}|~{3,})/u)?.[1][0];
      if (marker) {
        if (!fence || marker === fence) fence = fence ? '' : marker;
        return false;
      }
      return s && !fence;
    });
  }
  function extract(line) {
    if (/^\s*#(?:define|undef|ifdef|ifndef|elif|endif|pragma|include|error|warning)\b/u.test(line)) return [];
    const text = line.replace(/`[^`\r\n]*`|(?:https?:\/\/|www\.)[^\s]+|\]\(\s*#[^)\s]*\)|#include\s*[<"][^\n>"]*[>"]/giu, ' ');
    const unique = new Map();
    for (const m of text.matchAll(/(?:(?<=\p{Script=Han})|(?<![\p{L}\p{M}\p{N}_#＃@/\\?=&%]))(?:#|＃)([\p{L}\p{N}_][\p{L}\p{M}\p{N}_]*)/gu)) {
      const label = m[1];
      if (!/\p{L}/u.test(label) || /^(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(label)) continue;
      requireLimit([...label].length <= 64);
      const key = keyOf(label);
      if (!unique.has(key)) unique.set(key, label);
      requireLimit(unique.size <= 32);
    }
    return [...unique.values()];
  }
  const pairKey = (a,b) => a < b ? a + ':' + b : b + ':' + a;
  function index(rows) {
    requireLimit(rows.length <= 1000);
    const names = new Map(), joint = new Map(), posts = [];
    let size = 0;
    rows.forEach((row, i) => {
      const raw = typeof row === 'string';
      if (raw) requireLimit((size += row.length) <= 500000);
      const labels = raw ? extract(row) : row.labels;
      if (!labels.length) return;
      const keys = labels.map(label => {
        const key = keyOf(label);
        if (!names.has(key)) names.set(key, {key,label,n:0});
        names.get(key).n++;
        return key;
      });
      for (let x=0; x<keys.length; x++) {
        for (let y=x+1; y<keys.length; y++) {
          const a=keys[x], b=keys[y], id=pairKey(a,b);
          if (!joint.has(id)) joint.set(id,{a,b,n:0});
          joint.get(id).n++;
          requireLimit(joint.size <= 30000);
        }
      }
      posts.push({id:i+1, keys, excerpt:raw ? row : row.excerpt, ref:raw ? null : row.ref});
    });
    const rank = map => [...map.values()].sort((a,b)=>b.n-a.n);
    return {names,joint,posts,tags:rank(names),pairs:rank(joint),total:rows.length};
  }
  function match(d, chosen, mode) {
    if (!chosen.length) return d.posts;
    return d.posts.filter(p => chosen[mode === 'any' ? 'some' : 'every'](k=>p.keys.includes(k)));
  }
  function count(d,a,b) {
    return (a===b ? d.names.get(a) : d.joint.get(pairKey(a,b)))?.n || 0;
  }
  function stats(d) {
    return {posts:d.total, tagged:d.posts.length,
      tags:d.tags.map(t=>({tag:t.label, posts:t.n})),
      pairs:d.pairs.map(p=>({tags:[d.names.get(p.a).label,d.names.get(p.b).label], posts:p.n}))};
  }
  return {lines, keyOf, extract, index, match, count, stats};
}
if (typeof module !== 'undefined') module.exports = topicTools;
