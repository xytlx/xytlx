'use strict';
const TC = (() => {
  function column(i) {
    let s = '';
    for (++i; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s;
    return s;
  }
  function limit(condition) { if (condition) throw Error('large'); }

  // Preserve the originating coordinate. Merged header cells are one path segment,
  // even when they occupy more than one header row.
  function expand({rows, groups, depth}) {
    limit(rows.length > 5000);
    const grid = rows.map(() => []);
    const ends = [];
    for (let i = rows.length - 1; i >= 0; i--) {
      ends[i] = i + 1 < rows.length && groups?.[i] === groups?.[i+1] ? ends[i+1] : i+1;
    }
    let width = 0, chars = 0;
    rows.forEach((row,r) => {
      let c = 0;
      for (const {text,rs = 1,cs = 1} of row) {
        while (grid[r][c]) c++;
        const end = Math.min(ends[r],rs === 0 ? ends[r] : r + rs);
        width = Math.max(width,c+cs);
        chars += text.length * (end-r) * cs;
        limit(width > 200 || width*rows.length > 20000 || chars > 2000000);
        const ref = {text,r,c};
        for (let y = r; y < end; y++) {
          for (let x = c; x < c+cs; x++) {
            if (grid[y][x]) throw Error('overlap');
            grid[y][x] = ref;
          }
        }
        c += cs;
      }
    });
    if (!width) throw Error('empty');
    const table = {grid,width};
    headers(table,depth);
    return table;
  }
  function headers(g,n) {
    g.depth = Math.max(0, Math.min(n,g.grid.length-1));
    g.labels = Array.from({length:g.width},(_,i) => {
      const path = new Set();
      for (let r=0;r<g.depth;r++) if (g.grid[r][i]?.text) path.add(g.grid[r][i]);
      return [...path].map(cell=>cell.text).join(' / ');
    });
  }
  function cell(g,r,c,repeat) {
    const entry = g.grid[r+g.depth][c];
    return entry && (repeat || (entry.r === r+g.depth && entry.c === c)) ? entry.text : '';
  }
  function pick(g,lo,hi,cols,include,repeat) {
    const output = [];
    if (include && g.depth) output.push(cols.map(c=>g.labels[c]));
    for(let r=lo; r<=hi;r++) output.push(cols.map(c=>cell(g,r,c,repeat)));
    return output;
  }
  function sensitive(s) {
    return /^[\s\p{Cf}\p{Cc}]*[=+\-@＝＋－＠]/u.test(s) || /^[\t\r\n]/.test(s) || /^\s*0[0-9]/.test(s);
  }
  function encode(data,sep,protect) {
    return data.map(row=>row.map(value=>{
      const s = protect && sensitive(value) ? "'"+value : value;
      return s.includes(sep) || /["\r\n]/.test(s) ? '"'+s.replaceAll('"','""')+'"' : s;
    }).join(sep)).join('\r\n');
  }
  function parse(text,sep) {
    limit(text.length>2000000);
    text=text.replace(/^\uFEFF/,'');
    if (!text.trim()) throw Error('empty');
    const rows=[];
    let field='',row=[],quoted=false,closed=false;
    function finish(last) {
      row.push(field);
      field=''; closed=false;
      limit(row.length>200);
      if(last) {rows.push(row);row=[];limit(rows.length>5000)}
    }
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if(quoted){
        if(ch!=='"') field+=ch;
        else if(text[i+1]==='"'){field+='"';i++}
        else {quoted=false;closed=true}
      }else if(ch===sep) finish(false);
      else if(ch==='\n'||ch==='\r'){
        finish(true);
        if(ch==='\r'&&text[i+1]==='\n')i++;
      }else if(closed) throw Error('quotes');
      else if(!field&&ch==='"') quoted=true;
      else field+=ch;
    }
    if(quoted) throw Error('quotes');
    if(field||row.length||closed) finish(true);
    return rows;
  }
  return {expand,column,headers,cell,pick,sensitive,encode,parse};
})();
if (typeof module !== 'undefined') module.exports=TC;
