'use strict';
const Bluebell = (() => {
  const limit = 240000;
  const maxLines = 1600;
  const modes = ['end','edges','all'];
  function fail(code = 'invalid') { throw new Error(code); }
  function lines(input) {
    if (typeof input !== 'string' || /\0|\r(?!\n)/.test(input)) fail();
    if (input.length > limit) fail('limit');
    const parts = input.replace(/\r\n/g,'\n').split('\n');
    if (parts.at(-1) === '') parts.pop();
    if (parts.length > maxLines || parts.some(x => x.length > 6000)) fail('limit');
    return parts;
  }

  // A horizontal gap between two identifier characters is a token boundary.
  // Keep that boundary even in the most permissive view.
  function key(text) {
    const words = text.match(/[\p{L}\p{M}\p{N}\p{Pc}$]+/gu) || [];
    return JSON.stringify([text.replace(/[ \t]+/g,''), words]);
  }

  // Weighted LCS inside one contiguous change run. No anchor spans context.
  function align(old, next) {
    const a = old.map(x => key(x.text)), b = next.map(x => key(x.text));
    const width = next.length + 1;
    const dp = new Uint16Array((old.length + 1) * width);
    function score(i,j) {
      if (a[i] !== b[j]) return 0;
      return old[i].text === next[j].text ? 2 : 1;
    }
    for (let i=old.length-1; i>=0; i--) {
      for (let j=next.length-1; j>=0; j--) {
        const p=i*width+j;
        dp[p]=Math.max(dp[p+1],dp[p+width],score(i,j)+dp[p+width+1]);
      }
    }
    const result=[];
    let left=0, right=0;
    function gap(endA,endB) {
      while (left<endA || right<endB) {
        result.push({before:left<endA ? old[left++] : null, after:right<endB ? next[right++] : null});
      }
    }
    let i=0,j=0;
    while (i<old.length && j<next.length) {
      const p=i*width+j;
      if (score(i,j) && dp[p]===score(i,j)+dp[p+width+1]) {
        gap(i,j);
        result.push({before:old[i++],after:next[j++]});
        left=i;
        right=j;
      } else if (dp[p+width]>=dp[p+1]) i++;
      else j++;
    }
    gap(old.length,next.length);
    return result;
  }

  function compare(old,next) {
    if (!old && !next) fail('empty');
    function side(s) {
      const list=lines(s);
      return list.map((text,i)=>({text,line:i+1,noLF:i===list.length-1 && !s.endsWith('\n')}));
    }
    return [{file:'', header:'', rows:align(side(old),side(next))}];
  }

  function parse(input) {
    const src=lines(input), groups=[];
    let file='', at=0, pending=false, pendingGit=false;
    while (at<src.length) {
      const header=src[at++];
      if (header.startsWith('--- ') && src[at]?.startsWith('+++ ')) {
        if (pending) fail();
        const name=src[at++].slice(4).split('\t')[0];
        file=(name==='/dev/null'? header.slice(4).split('\t')[0] : name).replace(/^[ab]\//,'');
        pending=true;
        continue;
      }
      if (header.startsWith('diff --git ')) {
        if (pending || pendingGit) fail();
        pendingGit=true;
        file='';
        continue;
      }
      if (/^(index |new file mode |deleted file mode |old mode |new mode |similarity index |rename (from|to) )/.test(header)) continue;
      if (!header) continue;
      const match=/^@@ -(\d{1,9})(?:,(\d{1,6}))? \+(\d{1,9})(?:,(\d{1,6}))? @@(?: .*)?$/.exec(header);
      if (!match) fail();
      pending=pendingGit=false;
      let a=Number(match[1]), b=Number(match[3]);
      let countA=Number(match[2] ?? 1), countB=Number(match[4] ?? 1);
      if ((!countA && !countB) || (countA && !a) || (countB && !b)) fail();
      const rows=[];
      let old=[], next=[];
      function flush() {
        if (old.length || next.length) rows.push(...align(old,next));
        old=[];
        next=[];
      }
      while (countA || countB) {
        const raw=src[at++];
        if (!raw || !' +-'.includes(raw[0])) fail();
        const sign=raw[0], text=raw.slice(1);
        const noLF=src[at]==='\\ No newline at end of file';
        if (noLF) at++;
        if (sign!=='+' && --countA<0 || sign!=='-' && --countB<0) fail();
        if (noLF && ((sign!=='+' && countA) || (sign!=='-' && countB))) fail();
        if (sign===' ') {
          flush();
          rows.push({before:{line:a++,text,noLF},after:{line:b++,text,noLF}});
        } else if (sign==='-') {
          if (next.length) flush();
          old.push({line:a++,text,noLF});
        } else next.push({line:b++,text,noLF});
      }
      flush();
      groups.push({file,header,rows});
    }
    if (!groups.length || pending || pendingGit) fail();
    return groups;
  }

  function classify({before:a,after:b}, mode) {
    if (!a || !b) return a ? 'remove' : 'add';
    if (a.noLF!==b.noLF) return 'change';
    if (a.text===b.text) return 'same';
    function normalize(s) {
      if (mode==='all') return key(s);
      const end=s.replace(/[ \t]+$/,'');
      return mode==='edges' ? end.replace(/^[ \t]+/,'') : end;
    }
    return normalize(a.text)===normalize(b.text) ? 'space' : 'change';
  }
  function review(doc, mode='end') {
    if (!modes.includes(mode)) fail();
    const counts={space:0,change:0,unpaired:0,same:0};
    const groups=doc.map(g=>({...g,rows:g.rows.map(row=>{
      const kind=classify(row,mode);
      counts[kind==='add'||kind==='remove'?'unpaired':kind]++;
      return {...row,kind};
    })}));
    return {mode,counts,groups};
  }
  return {parse,compare,review,limit,maxLines};
})();
if (typeof module!=='undefined') module.exports=Bluebell;
