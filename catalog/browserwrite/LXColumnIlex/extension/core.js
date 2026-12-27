'use strict';

// One array entry per display cell. An empty entry continues the preceding glyph.
var ColumnEngine = (() => {
  const segmenter = new Intl.Segmenter('en', {granularity:'grapheme'});
  function wide(glyph) {
    const cp = glyph.codePointAt(0);
    return /\p{Emoji_Presentation}|\uFE0F|\u20E3/u.test(glyph) ||
      (cp >= 0x1100 && cp <= 0x115f) || cp === 0x2329 || cp === 0x232a ||
      (cp >= 0x2e80 && cp <= 0xa4cf && cp !== 0x303f) ||
      (cp >= 0xac00 && cp <= 0xd7a3) || (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe10 && cp <= 0xfe19) || (cp >= 0xfe30 && cp <= 0xfe6f) ||
      (cp >= 0xff01 && cp <= 0xff60) || (cp >= 0xffe0 && cp <= 0xffe6) ||
      (cp >= 0x1b000 && cp <= 0x1b2ff) || (cp >= 0x20000 && cp <= 0x3fffd);
  }

  function layout(raw, tab=4) {
    if (![2,4,8].includes(tab)) throw Error('tab');
    if (raw.length > 1048576) throw Error('limit');
    if (raw.includes('\0')) throw Error('binary');
    const lines = raw.split(/\r\n?|\n/,10001);
    if (lines.length > 10000) throw Error('limit');
    let width = 1, total = 0;
    const rows = lines.map(line => {
      let cells = [];
      if (/^[ -~]*$/.test(line)) {
        if (line.length > 4096) throw Error('limit');
        cells = line.split('');
      } else {
        for (const {segment} of segmenter.segment(line)) {
          if (segment === '\t') {
            do cells.push(' '); while (cells.length % tab);
          } else {
            cells.push(segment);
            if (wide(segment)) cells.push('');
          }
          if (cells.length > 4096) throw Error('limit');
        }
      }
      width = Math.max(width,cells.length);
      total += cells.length;
      if (total > 2000000) throw Error('limit');
      return cells;
    });
    return {raw,rows,width};
  }

  function bounds({x,y,u,v}) {
    return {left:Math.min(x,u), right:Math.max(x,u), top:Math.min(y,v), bottom:Math.max(y,v)};
  }

  function slice(model, selection) {
    const {left,right,top,bottom} = bounds(selection);
    if ((right-left+1)*(bottom-top+1) > 2000000) throw Error('limit');
    const lines = [];
    let expanded = false;
    for (let i=top-1; i<bottom; i++) {
      const row = model.rows[i];
      const start = left-1;
      const includeHead = row[start] === '';
      if (includeHead || row[right] === '') expanded = true;
      const data = row.slice(start-Number(includeHead),right).join('');
      lines.push(data + ' '.repeat(Math.max(0,right-Math.max(start,row.length))));
    }
    return {text: lines.join('\n'), expanded};
  }
  return {layout,bounds,slice};
})();
if (typeof module !== 'undefined') module.exports = ColumnEngine;
