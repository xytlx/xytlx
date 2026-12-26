'use strict';
const Review=(()=>{
  const limits={bytes:1048576,lines:10000,width:16384};
  function decode(bytes){
    if(bytes.byteLength>limits.bytes)throw Error('large');
    try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
    catch{throw Error('encoding')}
  }
  function parse(text,name){
    if(new TextEncoder().encode(text).length>limits.bytes)throw Error('large');
    if(!text.trim())throw Error('empty');
    if(/[\x00-\x08\x0b\x0e-\x1f]/.test(text))throw Error('binary');
    const lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
    if(lines.length>limits.lines)throw Error('lines');
    if(lines.some(l=>l.length>limits.width))throw Error('wide');
    const base={name,lines,tags:[],end:0,start:0,status:'missing'};
    const open=/^[ \t]*\/\/[ \t]*==UserScript==[ \t]*$/;
    const close=/^[ \t]*\/\/[ \t]*==\/UserScript==[ \t]*$/;
    const tag=/^[ \t]*\/\/[ \t]*@([a-zA-Z0-9_:-]+)(?:[ \t]+(.*))?$/;
    let start=0;
    const tags=[];
    // Only scan the leading run of blank and line-comment lines.
    for(let i=0;i<lines.length;i++){
      const line=lines[i];
      if(!/^[ \t]*(?:\/\/|$)/.test(line))break;
      if(open.test(line)){
        if(start)break;
        start=i+1;
      }else if(close.test(line)){
        if(!start)break;
        return {name,lines,tags,start,end:i+1,status:'ok'};
      }else if(start){
        const m=tag.exec(line);
        if(m)tags.push({key:m[1],value:(m[2]||'').trim(),line:i+1});
      }
    }
    return start?{...base,status:'broken'}:base;
  }

  function group(doc){
    const buckets=new Map();
    for(const t of doc.tags){
      if(!buckets.has(t.key))buckets.set(t.key,[]);
      buckets.get(t.key).push(t);
    }
    return buckets;
  }
  // Match by multiplicity. Keep the original order and source lines for inspection.
  function excess(a,b){
    const available=new Map();
    for(const t of b)available.set(t.value,(available.get(t.value)||0)+1);
    return a.filter(t=>{
      const count=available.get(t.value)||0;
      if(count)available.set(t.value,count-1);
      return !count;
    });
  }
  function index(a,b){
    const left=group(a),right=group(b);
    return [...new Set([...left.keys(),...right.keys()])].map(key=>{
      const old=left.get(key)||[], next=right.get(key)||[];
      const added=excess(next,old),removed=excess(old,next);
      const kind=added.length&&removed.length?'edit':added.length?'add':removed.length?'remove':
        old.some((v,i)=>v.value!==next[i].value)?'order':'same';
      return {key,old,next,added,removed,kind};
    });
  }

  // Find a strictly increasing chain of unique line pairs in a large window.
  function anchors(a,b,l,r,x,y){
    function positions(lines,start,end){
      const found=new Map();
      for(let k=start;k<end;k++)found.set(lines[k],found.has(lines[k])?-1:k);
      return found;
    }
    const left=positions(a,l,r),right=positions(b,x,y),tails=[];
    for(const [line,i] of left){
      const j=right.get(line);
      if(i<0||j===undefined||j<0)continue;
      let low=0,high=tails.length;
      while(low<high){
        const mid=(low+high)>>1;
        if(tails[mid].j<j)low=mid+1;else high=mid;
      }
      tails[low]={i,j,prev:tails[low-1]};
    }
    const result=[];
    for(let node=tails.at(-1);node;node=node.prev)result.push(node);
    return result.reverse();
  }
  function align(a,b,l,r,x,y,budget,keys){
    // A complete exact match outweighs all same-key substitutions combined.
    const weight=(i,j)=>a[i]===b[j]?limits.lines+1:
      keys&&keys[0][i]&&keys[0][i]===keys[1][j]?1:0;
    const rows=[];
    const same=(i,j)=>rows.push({a:i+1,b:j+1,changed:false});
    function edits(i,j,endA,endB){
      while(i<endA||j<endB){
        const separate=keys&&i<endA&&j<endB&&keys[0][i]!==keys[1][j];
        const u=i<endA?++i:null,v=!separate&&j<endB?++j:null;
        rows.push({a:u,b:v,changed:!u||!v||a[u-1]!==b[v-1]});
      }
    }
    function window(i,j,endA,endB,canSplit){
      while(i<endA&&j<endB&&a[i]===b[j])same(i++,j++);
      let after=endA;
      while(i<endA&&j<endB&&a[endA-1]===b[endB-1]){endA--;endB--}
      const n=endA-i,m=endB-j,stride=m+1,cost=(n+1)*stride;
      if(n&&m&&cost<=budget.left){
        budget.left-=cost;
        const lengths=new Uint32Array(cost);
        for(let u=n-1;u>=0;u--)for(let v=m-1;v>=0;v--){
          const k=u*stride+v;
          lengths[k]=Math.max(weight(u+i,v+j)+lengths[k+stride+1],lengths[k+1],lengths[k+stride]);
        }
        const baseA=i,baseB=j;
        let p=i,q=j;
        while(p<endA&&q<endB){
          const k=(p-baseA)*stride+q-baseB;
          const score=weight(p,q);
          if(score&&lengths[k]===score+lengths[k+stride+1]){
            edits(i,j,p,q);
            rows.push({a:++p,b:++q,changed:score===1});
            // Indices into the matrix must remain relative to the window.
            i=p;j=q;
          }else if(lengths[k+stride]>=lengths[k+1])p++;
          else q++;
        }
      }else if(n&&m){
        budget.coarse=true;
        if(canSplit)for(const hit of anchors(a,b,i,endA,j,endB)){
          window(i,j,hit.i,hit.j,false);
          same(hit.i,hit.j);
          i=hit.i+1;j=hit.j+1;
        }
      }
      edits(i,j,endA,endB);
      while(endA<after)same(endA++,endB++);
    }
    window(l,x,r,y,true);
    return rows;
  }
  function compare(a,b){
    const budget={left:4000000,coarse:false};
    const diff=(l,r,x,y)=>align(a.lines,b.lines,l,r,x,y,budget);
    const keys=[a,b].map(doc=>{
      const byLine=[];
      for(const tag of doc.tags)byLine[tag.line-1]=tag.key;
      return byLine;
    });
    const header=align(a.lines,b.lines,0,a.end,0,b.end,budget,keys);
    const body=diff(a.end,a.lines.length,b.end,b.lines.length);
    const rows=(Boolean(a.end)!==Boolean(b.end))?diff(0,a.lines.length,0,b.lines.length):header.concat(body);
    return {a,b,fields:index(a,b),rows,body,coarse:budget.coarse};
  }
  function folds(rows){
    const ranges=[];
    for(let i=0;i<rows.length;){
      if(rows[i].changed){i++;continue}
      const start=i;
      while(i<rows.length&&!rows[i].changed)i++;
      const l=start===0?0:start+2,r=i===rows.length?i:i-2;
      if(r-l>=4)ranges.push([l,r]);
    }
    return ranges;
  }
  function report(model,t,note){
    const {a,b,fields,rows,coarse}=model;
    const out=['LXGrantGleam · '+t.title,t.safety,t.normalized,''];
    for(const [doc,label] of [[a,t.before],[b,t.after]]){
      out.push(label+' — '+doc.name);
      if(doc.status!=='ok')out.push(t[doc.status]);
    }
    if(coarse)out.push(t.coarse);
    out.push('',t.declarations);
    for(const f of fields){
      out.push('@'+f.key+' · '+t[f.kind]);
      for(const [items,label] of [[f.old,t.before],[f.next,t.after]])
        for(const v of items)out.push('  '+label+' '+v.line+' | '+v.value);
    }
    out.push('',t.edits,'− '+t.before+' / + '+t.after);
    if(!rows.some(r=>r.changed))out.push(t.identical);
    for(const r of rows)if(r.changed){
      if(r.a)out.push('- '+r.a+' | '+a.lines[r.a-1]);
      if(r.b)out.push('+ '+r.b+' | '+b.lines[r.b-1]);
    }
    out.push('',t.notes,note,'');
    return out.join('\n');
  }
  return {parse,compare,folds,report,limits,decode};
})();
if(typeof module!=='undefined')module.exports=Review;
