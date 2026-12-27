'use strict';

// Both front ends use the same limits and error identifiers.
const bounds = {line:[1,2000], level:[0,32], step:[1,8], sourceStep:[1,8]};
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
function fail(id) { throw new RangeError(id); }

function rows(text) {
  if (typeof text !== 'string') fail('invalid');
  if (text.length > 65536) fail('limit');
  if (/\0|[\uD800-\uDFFF]/u.test(text)) fail('encoding');
  const parts = text.split(/(\r\n?|\n)/);
  if (parts.length > 3999) fail('limit');
  const result = [];
  for (let i=0; i<parts.length; i+=2) {
    const indent = /^[ \t]*/.exec(parts[i])[0];
    if (indent.length > 1024) fail('depth');
    result.push({indent, body:parts[i].slice(indent.length), eol:parts[i+1] || ''});
  }
  return result;
}

// Vote over distinct observed margins. Never infer a one-space step just
// because two incompatible widths have a greatest common divisor of one.
function inspect(lines, source) {
  const active = lines.filter(r => r.body.trim());
  const margins = active.map(r => r.indent);
  const base = Math.min(...margins.map(x => x.length), source && active.length ? Infinity : 0);
  const spaces = margins.some(x => x.includes(' '));
  const tabs = margins.some(x => x.includes('\t'));
  const mixed = spaces && tabs;
  const widths = [...new Set(margins.filter(x=>!x.includes('\t')).map(x=>x.length))];
  if (!source && !widths.includes(0)) widths.push(0);
  widths.sort((a,b)=>a-b);
  const votes = new Map();
  for (let i=1; i<widths.length; i++) {
    const gap = widths[i]-widths[i-1];
    if (gap <= 8) votes.set(gap,(votes.get(gap)||0)+1);
  }
  const rank = n => [2,4,3,8,6,5,7,1].indexOf(n);
  const step = [...votes.keys()].sort((a,b)=>votes.get(b)-votes.get(a)||rank(a)-rank(b))[0];
  return { count:active.length, base, mixed, tabs, spaces, step,
    irregular:widths.some(w=>(w-base)%(step||4)!==0),
    unusual:lines.some(r=>/^\s/u.test(r.body)) };
}

// Track likely open delimiters across complete lines before the insertion
// point. This is deliberately a guard, not a parser for a particular language.
function openLiteral(lines, stopEarly) {
  let close;
  for (const row of lines) {
    for (const [token] of row.body.matchAll(/\\.|"""|'''|\/\*|\*\/|\/\/|#|["'\x60]|\$(?:[A-Za-z_]\w*)?\$/g)) {
      if (token[0]==='\\') continue;
      if (close) {
        if (token===close) close=undefined;
      } else if (token==='#' || token==='//') break;
      else if (token!=='*/') close=token==='/*' ? '*/' : token;
    }
    if (stopEarly && close) return true;
  }
  return Boolean(close);
}

function literalRisk(text, lines) {
  if (lines.length === 1) return false;
  // Closed single-line templates are safe. Treat ambiguous delimiters conservatively.
  return openLiteral(lines,true) || /"""|'''|<<-?\s*['"]?[A-Za-z_]|\\(?:\r\n?|\n)|\[\[|\/\*/.test(text) ||
    lines.some(r => (r.body.split('\x60').length % 2 === 0) ||
      /:\s*[>|][+-]?\d?\s*(?:#.*)?$/.test(r.body) || /^\s*\$\w*\$/.test(r.body));
}

function matchIndent(args) {
  if (!record(args)) fail('invalid');
  const allowed = ['target','snippet','style',...Object.keys(bounds)];
  for (const [k,v] of Object.entries(args)) {
    if (!allowed.includes(k)) fail('invalid');
    if (k === 'style' && !['spaces','tabs'].includes(v)) fail('invalid');
    if (bounds[k] && (!Number.isInteger(v) || v<bounds[k][0] || v>bounds[k][1])) fail('invalid');
  }
  const target = rows(args.target), snippet = rows(args.snippet);
  const line = args.line ?? 1;
  if (line > target.length) fail('line');
  const warnings = [];
  const src = inspect(snippet,true), dst = inspect(target,false);
  const usable = r => r.body.trim() || r.indent;
  const anchor = usable(target[line-1]) ? target[line-1] :
    target.slice(0,line-1).reverse().find(usable) || target.slice(line).find(usable) || target[line-1];
  const prefix = anchor.indent;
  const sourceStyle = src.tabs ? 'tabs' : 'spaces';
  const sourceStep = src.tabs ? 1 : args.sourceStep ?? src.step ?? 4;
  const detected = prefix ? (prefix[0]==='\t' ? 'tabs' : 'spaces') :
    dst.spaces ? 'spaces' : dst.tabs ? 'tabs' : sourceStyle;
  const style = args.style ?? detected;
  const step = style === 'tabs' ? 1 : args.step ?? dst.step ?? (src.tabs ? 4 : sourceStep);
  const unit = style === 'tabs' ? '\t' : ' '.repeat(step);
  const spacesPerLevel = args.style==='tabs' ? dst.step || 4 : step;
  const measured = prefix.startsWith('\t') ? prefix.length : prefix.length/spacesPerLevel;
  const partial = !Number.isInteger(measured) || (prefix.includes(' ') && prefix.includes('\t'));
  const level = args.level ?? (partial ? null : measured);
  const margin = args.level === undefined && (!args.style || partial) ? prefix : unit.repeat(level);
  if (!dst.count || (!dst.spaces && !dst.tabs)) warnings.push('noTarget');
  if (dst.mixed) warnings.push('mixedTarget');
  if (dst.irregular || dst.unusual) warnings.push('irregularTarget');
  if (partial && args.level === undefined) warnings.push('partialAnchor');
  if (!usable(target[line-1]) && anchor!==target[line-1]) warnings.push('nearby');

  let reason;
  if (!src.count) reason='empty';
  else if (literalRisk(args.snippet,snippet)) reason='literal';
  else if (openLiteral(target.slice(0,line-1),false)) reason='literalTarget';
  else if (src.unusual) reason='unusual';
  else if (src.mixed) reason='mixedSource';
  else if (snippet.some(r=>r.body.trim() && (r.indent.length-src.base)%sourceStep)) reason='partialSource';
  if (reason) warnings.push(reason);

  let changed=0, length=0;
  const code = snippet.map(r=>{
    let pre = r.indent;
    if (!reason && r.body.trim()) {
      const delta=(r.indent.length-src.base)/sourceStep;
      if (margin.length+delta*step > 1024) fail('depth');
      pre = margin+unit.repeat(delta);
      if (pre!==r.indent) changed++;
    }
    length += pre.length+r.body.length+r.eol.length;
    if (length>262144) fail('limit');
    return pre+r.body+r.eol;
  }).join('');
  return { code, analysis:{ line, anchorLine:target.indexOf(anchor)+1, level, changed,
    source:{style:src.mixed?'mixed':sourceStyle, step:sourceStep, base:src.base},
    target:{style, step, mixed:dst.mixed, inferredStep:dst.step ?? null} },
    warnings, protected:Boolean(reason) };
}

if (typeof module !== 'undefined') module.exports = {matchIndent, bounds, record};
