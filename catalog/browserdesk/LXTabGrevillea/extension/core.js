'use strict';
const Search = (() => {
  const pages = 12, chars = 200000, perPage = 300;
  function find(sources, query, exact = false) {
    const hits = [];
    hits.limited = false;
    const term = query.trim();
    if (!term || term.length > 256) return hits;
    // Index the original string to preserve offsets with Unicode case folding.
    const pattern = new RegExp(term.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&'), exact ? 'gu' : 'giu');
    for (const page of sources) {
      if (page.excluded) continue;
      let match, count = 0;
      pattern.lastIndex = 0;
      while ((match = pattern.exec(page.text))) {
        if (++count > perPage) { hits.limited = true; break; }
        hits.push({ page, start: match.index, end: pattern.lastIndex });
      }
    }
    return hits;
  }
  function step(index, delta, size) {
    return size ? (index + delta + size) % size : -1;
  }
  function excerpt({page, start, end}, radius = 60) {
    const text = page.text;
    // Keep short paragraphs intact, trimming long lines near word boundaries.
    const before = text.slice(Math.max(0,start-radius-24),start);
    const after = text.slice(end,end+radius+24);
    const low = start - before.length + before.lastIndexOf('\n') + 1;
    const high = end + (after.includes('\n') ? after.indexOf('\n') : after.length);
    let from = start-low < radius+24 ? low : start-radius;
    let to = high-end < radius+24 ? high : end+radius;
    if (from>low) {
      const next = text.slice(from,from+14).search(/\s/);
      if(next>=0) from+=next+1;
    }
    if (to<high) {
      const next = text.slice(to,to+14).search(/\s/);
      if(next>=0) to+=next;
    }
    if (/[\uDC00-\uDFFF]/.test(text.charAt(from))) from--;
    if (/[\uDC00-\uDFFF]/.test(text.charAt(to))) to++;
    return [(from>low ? '…' : '') + text.slice(from,start), text.slice(start,end),
      text.slice(end,to) + (to<high ? '…' : '')];
  }
  return { find, step, excerpt, pages, chars, perPage };
})();
if (typeof module !== 'undefined') module.exports = Search;
