'use strict';
const { createHash } = require('node:crypto');

function identity(d) {
  // Position is deliberately absent. Each occurrence consumes only one old record.
  return createHash('sha256').update(JSON.stringify([
    d.project, d.file, d.code, d.message, d.anchor
  ])).digest('hex');
}

function snapshot(issues) {
  return { version: 1, at: Date.now(), items: issues.map(d => ({
    file: d.file, line: d.line, column: d.column, code: d.code, id: identity(d)
  })) };
}

function compare(now, base) {
  if (!base) return { current: now };
  const buckets = new Map(), matched = new Set(), unmatched = new Set(base.items);
  const place = d => d.line + ':' + d.column;
  for (const d of base.items) {
    if (!buckets.has(d.id)) buckets.set(d.id, { old: [], next: [], positions: new Map() });
    const b = buckets.get(d.id);
    b.old.push(d);
    b.positions.set(place(d), d);
  }
  // Reserve exact survivors first, so an inserted duplicate cannot steal one.
  for (const d of now) {
    const b = buckets.get(identity(d));
    if (!b) continue;
    const exact = b.positions.get(place(d));
    if (exact && unmatched.delete(exact)) matched.add(d);
    else b.next.push(d);
  }
  // Pair the rest in source order, skipping surplus copies when a closer
  // candidate remains. This stays linear after sorting even on generated files.
  const order = (a,b) => a.line - b.line || a.column - b.column;
  const distance = (a,b) => Math.abs(a.line-b.line) + Math.min(0.99,Math.abs(a.column-b.column)/1024);
  for (const bucket of buckets.values()) {
    const old = bucket.old.filter(d => unmatched.has(d)).sort(order);
    const next = bucket.next.sort(order);
    let i = 0, j = 0;
    while (i < old.length && j < next.length) {
      const gap = distance(old[i], next[j]);
      if (old.length-i > next.length-j && distance(old[i+1],next[j]) < gap) { i++; continue; }
      if (next.length-j > old.length-i && distance(old[i],next[j+1]) < gap) { j++; continue; }
      unmatched.delete(old[i++]);
      matched.add(next[j++]);
    }
  }
  return { added: now.filter(d => !matched.has(d)), existing: now.filter(d => matched.has(d)),
    resolved: [...unmatched] };
}

function normalize(lang) { return lang === 'zh-CN' ? lang : 'en'; }

function preference(store) {
  try { return normalize(store.get('language')); } catch { return 'en'; }
}

async function remember(store, lang) {
  try { await store.update('language', normalize(lang)); return true; }
  catch { return false; }
}

function usable(state) {
  return !!state.result?.complete && !state.stale && !state.busy;
}

function isBaseline(value) {
  return value?.version === 1 && Number.isFinite(value.at) && Array.isArray(value.items)
    && value.items.every(item => item && typeof item.file === 'string'
      && Number.isInteger(item.code) && Number.isInteger(item.line) && Number.isInteger(item.column)
      && typeof item.id === 'string' && /^[0-9a-f]{64}$/.test(item.id));
}

module.exports = { usable, isBaseline, compare, snapshot, preference, remember };
