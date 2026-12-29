'use strict';

// Trim common lines before spending a bounded amount of work on alignment.
// Oversize middles are explicitly presented as replacement blocks.
function diff(before, after) {
  const d = {add:0, del:0, limited:false, rows:[]};
  if (before === after) return d;
  const a = before.split(/\r?\n/), b = after.split(/\r?\n/);
  let start=0, x=a.length, y=b.length;
  while (start<x && start<y && a[start]===b[start]) start++;
  while (x>start && y>start && a[x-1]===b[y-1]) { x--; y--; }
  const m=x-start, n=y-start;
  const simple = (m+1)*(n+1)>120000 || m+n>1500;
  d.limited = simple;
  const width=n+1;
  const lcs = simple ? null : new Uint16Array((m+1)*width);
  if (!simple) {
    for (let i=m-1;i>=0;i--) {
      for (let j=n-1;j>=0;j--) {
        const k=i*width+j;
        lcs[k]=a[start+i]===b[start+j] ? 1+lcs[k+width+1] : Math.max(lcs[k+1],lcs[k+width]);
      }
    }
  }
  function line(kind, left, right, value, other) {
    if (d.rows.length>=160) { d.limited=true; return; }
    let prefix=0, suffix=0;
    if (other!==undefined) {
      const end = Math.min(value.length,other.length);
      while(prefix<end && value[prefix]===other[prefix]) prefix++;
      if (/[\uD800-\uDBFF]/.test(value[prefix-1])) prefix--;
      while(suffix<end-prefix && value.at(-1-suffix)===other.at(-1-suffix)) suffix++;
      if (/[\uDC00-\uDFFF]/.test(value[value.length-suffix])) suffix--;
    }
    const parts = [value.slice(0,prefix), value.slice(prefix,value.length-suffix), value.slice(value.length-suffix)];
    for(let i=0;i<3;i++) {
      if(parts[i].length<=160) continue;
      d.limited=true;
      const s=parts[i];
      parts[i]=s.slice(0,75).replace(/[\uD800-\uDBFF]$/,'')+'…'+s.slice(-75).replace(/^[\uDC00-\uDFFF]/,'');
    }
    d.rows.push({kind,left,right,parts});
  }
  const context = (i,j) => line(' ',i+1,j+1,a[i]);
  for(let i=Math.max(0,start-2);i<start;i++) context(i,i);
  let i=start, j=start;
  while(i<x || j<y) {
    if(!simple && i<x && j<y && a[i]===b[j]) { context(i++,j++); continue; }
    const il=i, jl=j;
    if(simple) { i=x; j=y; }
    else {
      while(i<x || j<y) {
        if(i<x && j<y && a[i]===b[j]) break;
        const k=(i-start)*width+j-start;
        if(j===y || (i<x && lcs[k+width]>=lcs[k+1])) i++;
        else j++;
      }
    }
    d.del+=i-il; d.add+=j-jl;
    const count=Math.max(i-il,j-jl);
    for(let t=0;t<count;t++) {
      if(d.rows.length>=160){d.limited=true;break;}
      const old=il+t<i ? a[il+t] : undefined;
      const next=jl+t<j ? b[jl+t] : undefined;
      if(old!==undefined) line('-',il+t+1,null,old,next);
      if(next!==undefined) line('+',null,jl+t+1,next,old);
    }
  }
  for(let t=0;t<2 && x+t<a.length;t++) context(x+t,y+t);
  return d;
}
module.exports = {diff};
