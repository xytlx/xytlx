// The same pure operations power the desk and the isolated field toolbar.
(() => {
  'use strict';
  const words = new Intl.Segmenter('zh', {granularity:'word'});
  const units = new Intl.Segmenter('zh', {granularity:'grapheme'});
  function step(text, p, sign) {
    const parts = words.segment(text);
    while (true) {
      const part = parts.containing(sign < 0 ? p-1 : p);
      if (!part) return p;
      p = sign < 0 ? part.index : part.index + part.segment.length;
      if (!/^[^\S\n]+$/u.test(part.segment)) return p;
    }
  }
  function edit(state, key) {
    let {text, start, end, clip} = state;
    const eol = p => {
      const next = text.indexOf('\n',p);
      return next < 0 ? text.length : next;
    };
    const pos = state.backward ? start : end;
    if ('abef'.includes(key)) {
      const p = key === 'a' ? text.slice(0,pos).lastIndexOf('\n')+1 :
        key === 'e' ? eol(pos) : key === 'b' ? step(text,start,-1) : step(text,end,1);
      return {...state,start:p,end:p};
    }
    if (key === 'y' && !clip) return state;
    // A range supplied by a site can even start in the middle of a surrogate pair.
    const chars = units.segment(text);
    const left = chars.containing(start);
    const right = chars.containing(end-1);
    if (start !== end) {
      start = left.index;
      end = right.index + right.segment.length;
    } else {
      if (left && left.index < start) {
        start = left.index;
        end = key === 'y' ? start : start + left.segment.length;
      }
      if (key === 'k') end = text[start] === '\n' ? start+1 : eol(start);
      if (key === 'w' && start === end) start = step(text,start,-1);
    }
    if (start === end && key !== 'y') return state;
    const insertion = key === 'y' ? clip : '';
    const p = start + insertion.length;
    return {text:text.slice(0,start)+insertion+text.slice(end),start:p,end:p,
      clip:key === 'y' ? clip : text.slice(start,end)};
  }
  const api = {edit, count:text=>Array.from(units.segment(text), () => 1).length};
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.lxChord = api;
})();
