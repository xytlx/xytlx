'use strict';

// Columns are UTF-16 offsets, the unit used by TextDocument and JS strings.
const MAX_WIDTH = 16384;
const MAX_STEPS = 64;
function fail(code, at = 1) {
  throw Object.assign(new Error(code), { at });
}
function wholeLines({start, end}, length) {
  const last = end.character === 0 ? end.line - 1 : end.line;
  if (start.character || last < start.line ||
      (end.character && end.character !== length(last))) fail('whole');
  return [start.line, last];
}

function columns(line) {
  const indent = line.match(/^[ \t]*/)[0];
  const body = line.slice(indent.length);
  const fields = body.split(/[|,;\t]/);
  const sep = body.match(/[|,;\t]/g) || [];
  const starts = [0];
  for (const f of fields) starts.push(starts.at(-1) + f.length + 1);
  return { indent, body, fields, sep, starts };
}

function splice(s, a, b, text) {
  return s.slice(0, a) + text + s.slice(b);
}

function splitPair(s, i) {
  return /[\uD800-\uDBFF]/.test(s.charAt(i - 1)) && /[\uDC00-\uDFFF]/.test(s.charAt(i));
}

// Keep a cut + paste as a single value transfer. Sample values are never
// substituted for target values. The delimiter travels with the cut.
function transfer(c, e, next, a, b) {
  if (!e.old || e.text || !next || next.old || next.text !== e.old) return;
  const rest = columns(next.before);
  const dest = next.start - rest.indent.length;
  for (const side of [0, 1]) {
    const from = c.starts.indexOf(a + side);
    const to = rest.starts.indexOf(dest + side);
    if (from < side || to < side || from >= c.fields.length || to >= rest.fields.length) continue;
    if (c.starts[from + 1] - side !== b) continue;
    return { kind: 'move', from, to, side };
  }
}

function infer(e, next, n) {
  const c = columns(e.before);
  const a = e.start - c.indent.length;
  const b = a + e.old.length;
  const base = { sep: c.sep, old: e.old, text: e.text };
  if (a < 0 || !c.body.trim()) fail('unsafe', n);
  const move = transfer(c, e, next, a, b);
  if (move) return { ...move, sep:c.sep };
  if (b === a + 1 && c.starts.includes(b) && b < c.body.length)
    return { ...base, kind:'delimiter', field:c.starts.indexOf(b) - 1 };
  const field = c.starts.findLastIndex(x => x <= a);
  const value = c.fields[field];
  const pos = a - c.starts[field];
  let anchor;
  if (a === 0 && b > value.length) anchor = 'prefix';
  else if (b > c.starts[field] + value.length) fail('unsafe', n);
  else if (!pos && e.old === value) anchor = 'whole';
  else if (!pos) anchor = 'start';
  else if (pos + e.old.length === value.length) anchor = 'end';
  else if (e.old && value.indexOf(e.old) === value.lastIndexOf(e.old)) anchor = 'unique';
  else fail('unsafe', n);
  return { ...base, kind: e.old ? (e.text ? 'replace' : 'remove') : 'insert', anchor, field };
}

function run(line, s) {
  const {indent, body, fields, sep, starts} = columns(line);
  if (!body.trim()) return {reason:'empty'};
  if (s.sep.length !== sep.length) return {reason:'fields'};
  if (s.sep.some((d, i) => sep[i] !== d)) return {reason:'separator'};
  if (fields.some(x => !x.trim())) return {reason:'missing'};
  let result;
  if (s.kind === 'move') {
    const a = starts[s.from] - s.side;
    const b = starts[s.from + 1] - s.side;
    const rest = splice(body, a, b, '');
    const dest = columns(rest).starts[s.to] - s.side;
    result = splice(rest, dest, dest, body.slice(a, b));
  } else {
    const value = fields[s.field];
    let pos = starts[s.field];
    if (s.kind === 'delimiter') pos += value.length;
    if (s.anchor === 'whole' && value !== s.old) return {reason:'mismatch'};
    if (s.anchor === 'unique') {
      const idx = value.indexOf(s.old);
      if (idx < 0 || value.lastIndexOf(s.old) !== idx) return {reason:'mismatch'};
      pos += idx;
    }
    if (s.anchor === 'end') {
      if (!value.endsWith(s.old)) return {reason:'mismatch'};
      pos += value.length - s.old.length;
    }
    if (!body.startsWith(s.old, pos)) return {reason:'mismatch'};
    result = splice(body, pos, pos + s.old.length, s.text);
  }
  return indent.length + result.length > MAX_WIDTH ? {reason:'width'} : {after:indent + result};
}

function preview(steps, original, count = steps.length) {
  let after = original;
  for (let i = 0; i < count; i++) {
    const result = run(after, steps[i]);
    if (result.reason) return {after:original, reason:result.reason, at:i + 1};
    after = result.after;
  }
  return {after};
}

class Recorder {
  constructor(line) {
    if (line.length > MAX_WIDTH) fail('width');
    this.line = line;
    this.changes = [];
  }

  edit(start, end, text) {
    const before = this.line;
    const n = this.changes.length + 1;
    if (start < 0 || start > end || end > before.length || /[\r\n]/.test(text) ||
        splitPair(before, start) || splitPair(before, end)) fail('unsafe', n);
    if (before.length - end + start + text.length > MAX_WIDTH) fail('width', n);
    const old = before.slice(start, end);
    if (old === text) return;
    this.line = splice(before, start, end, text);
    const last = this.changes.at(-1);
    // Merge IME rewrites/typing within a fresh span. Preserve unrelated edits.
    if (last && start >= last.start && end <= last.start + last.text.length) {
      last.text = splice(last.text, start - last.start, end - last.start, text);
    } else if (last && !last.text && !text && (end === last.start || start === last.start)) {
      last.old = end === last.start ? old + last.old : last.old + old;
      last.start = Math.min(start, last.start);
    } else {
      if (n > MAX_STEPS * 2) fail('limit', n);
      this.changes.push({before, start, old, text});
    }
    if (last && last.old === last.text) this.changes.pop();
  }

  finish() {
    const steps = [];
    for (let i = 0; i < this.changes.length; i++) {
      const e = this.changes[i];
      const n = steps.length + 1;
      if (n > MAX_STEPS) fail('limit', n);
      const step = infer(e, this.changes[i + 1], n);
      if (step.kind === 'move') i++;
      // Compile only when the inferred rule exactly reproduces the source edit.
      const expected = this.changes[i + 1]?.before ?? this.line;
      if (run(e.before, step).after !== expected) fail('unsafe', n);
      steps.push(step);
    }
    if (!steps.length) fail('noSteps');
    return steps;
  }
}

function language(store) {
  try { return store.get('language') === 'zh-CN' ? 'zh-CN' : 'en'; }
  catch { return 'en'; }
}
async function choose(store, value) {
  const lang = value === 'zh-CN' ? value : 'en';
  try { await store.update('language', lang); return {lang, saved:true}; }
  catch { return {lang, saved:false}; }
}

module.exports = {Recorder, preview, language, choose, wholeLines, MAX_WIDTH};
