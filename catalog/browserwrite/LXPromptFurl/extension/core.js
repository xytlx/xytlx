'use strict';
const Furl = (() => {
  function sections(text) {
    const parts = [];
    let current, offset = 0;
    text.split('\n').forEach((row, i) => {
      if (row.trim()) {
        if (!current) {
          const title = row.trim().replace(/^#{1,6}\s+/, '');
          current = {line:i+1, offset, title: Array.from(title).slice(0,80).join('')};
          parts.push(current);
        }
        current.end = i+1;
      } else current = null;
      offset += row.length+1;
    });
    return parts;
  }
  function mark(text) {
    return text.replace(/ /g,'·').replace(/\t/g,'→');
  }
  // Keep line coordinates in their respective documents. Bound memory even for
  // unrelated documents by treating large, unmatched interiors as one change.
  function diff(before, after) {
    const a=before.split('\n'), b=after.split('\n'), out=[];
    let i=0, n=a.length, m=b.length;
    while (i<n && i<m && a[i]===b[i]) i++;
    while (i<n && i<m && a[n-1]===b[m-1]) { n--; m--; }
    const w=m-i+1, start=i;
    let j=i, table;
    if ((n-i+1)*w<=1200000 && n>i && m>i) {
      table=new Uint32Array((n-i+1)*w);
      for(let x=n-1;x>=i;x--) {
        for(let y=m-1;y>=i;y--) {
          const pos=(x-i)*w+y-i;
          table[pos]=a[x]===b[y] ? 1+table[pos+w+1] : Math.max(table[pos+w],table[pos+1]);
        }
      }
    }
    while(i<n || j<m) {
      const pos=(i-start)*w+j-start;
      if (i<n && j<m && a[i]===b[j]) { i++; j++; }
      else if (j===m || (i<n && (!table || table[pos+w]>=table[pos+1]))) {
        out.push({sign:'-',text:a[i],line:++i});
      } else out.push({sign:'+',text:b[j],line:++j});
    }
    return out;
  }
  function guard(actual, expected, replacement, limit) {
    if(actual!==expected) return 'stale';
    if(limit>=0 && replacement.length>limit) return 'limit';
    return 'ok';
  }
  return {sections, mark, diff, guard};
})();
if (typeof module !== 'undefined') module.exports=Furl;
