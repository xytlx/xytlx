'use strict';
// This exact module is also bundled into the offline page.
const limit = 8 * 1024 * 1024;
const scalar = ['NoneType','bool','int','float','complex'];
const kinds = [...scalar,'str','bytes','bytearray','list','tuple','dict','set',
  'frozenset','range','array.array','memoryview'];
const fields = ['type','length','shape','bytes'];
const count = n => Number.isSafeInteger(n) && n >= 0;
const closed = (obj,keys) => obj !== null && typeof obj === 'object' &&
  !Array.isArray(obj) && Object.keys(obj).length === keys.length &&
  keys.every(k => Object.hasOwn(obj,k));

function valid(r) {
  if (!closed(r,['name',...fields]) || typeof r.name !== 'string' ||
    !/^\p{ID_Start}\p{ID_Continue}{0,127}$/u.test(r.name) ||
    !kinds.includes(r.type) || !count(r.bytes)) return false;
  const dims = r.shape;
  if (r.type === 'memoryview' || r.type === 'array.array') {
    if (!Array.isArray(dims) || dims.length > 64 || !dims.every(count)) return false;
    if (r.type === 'array.array' && dims.length !== 1) return false;
    return dims.length === 0 ? r.length === null : dims[0] === r.length;
  }
  return dims === null && (scalar.includes(r.type) ? r.length === null : count(r.length));
}

function parse(text) {
  if (typeof text !== 'string') throw Error('invalid');
  if (text.length > limit || new TextEncoder().encode(text).length > limit) throw Error('limit');
  let input;
  try { input = JSON.parse(text); } catch { throw Error('invalid'); }
  if (!closed(input,['format','skipped','variables']) || input.format !== 'lxvar/1' ||
      !count(input.skipped) || !Array.isArray(input.variables)) throw Error('invalid');
  if (input.variables.length + input.skipped > 10000) throw Error('limit');
  const seen = new Set();
  for (const r of input.variables) {
    if (!valid(r) || seen.has(r.name)) throw Error('invalid');
    seen.add(r.name);
  }
  return input;
}

function rows(a,b) {
  const index = s => new Map((s?.variables || []).map(v=>[v.name,v]));
  const left = index(a), right = index(b);
  const names = new Set([...left.keys(), ...right.keys()]);
  return [...names].sort().map(name=>{
    const before = left.get(name) || null, after = right.get(name) || null;
    const changed = before && after ? fields.filter(k =>
      k === 'shape' ? JSON.stringify(before[k]) !== JSON.stringify(after[k]) :
        before[k] !== after[k]) : [];
    const state = !a || !b ? 'single' : !before ? 'added' : !after ? 'removed' :
      changed.length ? 'changed' : 'same';
    const delta = state === 'single' ? null : (after?.bytes ?? 0) - (before?.bytes ?? 0);
    return {name,state,before,after,fields:changed,delta};
  });
}

function compare(a,b) {
  const list = rows(a,b);
  const counts = {same:0,changed:0,added:0,removed:0};
  for (const r of list) counts[r.state]++;
  return {format:'lxvar-diff/1', counts, skipped:[a.skipped,b.skipped],
    changes:list.filter(r=>r.state!=='same')};
}

function select(list,{query='',type='',state='',sort='name',desc=false}={}) {
  const q = query.toLowerCase();
  const view = list.filter(r => (!state || state===r.state) &&
    (!type || r.before?.type===type || r.after?.type===type) &&
    r.name.toLowerCase().includes(q));
  const val = r => Object.hasOwn(r,sort) ? r[sort] : (r.after || r.before)[sort];
  return view.sort((a,b)=>{
    const x = val(a), y = val(b);
    if (x === null || y === null) return Number(x===null)-Number(y===null);
    return (desc ? -1 : 1) * ((x>y)-(x<y));
  });
}

module.exports = {parse,rows,compare,select,limit};
