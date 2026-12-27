'use strict';
// Shared verbatim by the offline page, CLI and MCP server.
const Ledger = (() => {
  const limit = 1048576;
  const check = (ok, code='invalid') => { if (!ok) throw new Error(code); };
  const object = (properties, optional=[]) => ({
    type:'object', properties, additionalProperties:false,
    required:Object.keys(properties).filter(k=>!optional.includes(k))
  });
  const string = maxLength => ({type:'string',minLength:1,maxLength,pattern:'\\S'});
  const array = (items,maxItems,minItems=0) => ({type:'array',items,minItems,maxItems});
  const id={type:'integer',minimum:1,maximum:128};
  const ref={...id,type:['integer','null']}, bool={type:'boolean'};
  const title=string(120), prompt=string(32768), caseId={...id,maximum:256};
  const version=id, titleVersion=title, reason={type:'string',maxLength:2000};
  const choice={a:id,b:id,winner:{...id,minimum:0},reason};
  const revision=object({id,parent:ref,source:ref,title,prompt,frozen:bool});
  const sample=object({id:caseId,input:prompt,answers:array(object({version,text:prompt}),128),
    votes:array(object(choice),512)});
  const book=object({format:{type:'integer',const:1},title,kept:ref,sample:bool,
    revisions:array(revision,128,1),cases:array(sample,256)},['sample']);
  const schemas={
    create:object({title,titleVersion,prompt}),
    revise:object({book,parent:id,titleVersion,prompt}),
    freeze:object({book,version}), publish:object({book,version}),
    restore:object({book,version,titleVersion}), add_case:object({book,input:prompt}),
    answer:object({book,caseId,version,text:prompt,replace:bool},['replace']),
    vote:object({book,caseId,...choice,replace:bool},['replace']),
    compare:object({book,a:id,b:id}), validate:object({book})
  };

  function validateShape(s,v) {
    if (Array.isArray(s.type) && v===null) return;
    switch (s.type) {
      case 'object':
        check(v && typeof v==='object' && !Array.isArray(v));
        check(s.required.every(k=>Object.hasOwn(v,k)));
        for (const k of Object.keys(v)) {
          check(Object.hasOwn(s.properties,k));
          validateShape(s.properties[k],v[k]);
        }
        break;
      case 'array':
        check(Array.isArray(v) && v.length>=s.minItems);
        check(v.length<=s.maxItems,'limit');
        for (const item of v) validateShape(s.items,item);
        break;
      case 'string':
        check(typeof v==='string' && !/[\u0000\uD800-\uDFFF]/u.test(v),'text');
        check(!s.pattern || v.trim(),'empty');
        check(v.length<=s.maxLength*2 && [...v].length<=s.maxLength,'limit');
        break;
      case 'boolean': check(typeof v==='boolean'); break;
      default:
        check(Number.isSafeInteger(v) && (s.const!==undefined ? v===s.const : v>=s.minimum && v<=s.maximum));
    }
  }

  const matches = (v,a,b) => (v.a===a && v.b===b) || (v.a===b && v.b===a);
  const pairKey = v => Math.min(v.a,v.b)+'/'+Math.max(v.a,v.b);
  function validate(data) {
    validateShape(book,data);
    check(new TextEncoder().encode(JSON.stringify(data)).length<=limit,'limit');
    const versions=data.revisions;
    for (const [i,r] of versions.entries()) {
      // Monotone IDs and backward-only links exclude cycles and orphans.
      check(r.id===i+1 && (i===0 ? r.parent===null : r.parent!==null && r.parent<r.id),'history');
      if (r.source!==null)
        check(r.source<r.id && r.parent===i && r.prompt===versions[r.source-1].prompt,'history');
    }
    if (data.kept!==null) check(versions[data.kept-1]?.frozen,'history');
    for (const [i,c] of data.cases.entries()) {
      check(c.id===i+1,'history');
      const answers=new Set(), pairs=new Set();
      for (const ans of c.answers) {
        check(versions[ans.version-1] && !answers.has(ans.version),'reference');
        answers.add(ans.version);
      }
      for (const v of c.votes) {
        check(v.a!==v.b && answers.has(v.a) && answers.has(v.b) &&
          [0,v.a,v.b].includes(v.winner) && !pairs.has(pairKey(v)),'reference');
        pairs.add(pairKey(v));
      }
    }
    return data;
  }

  // Exact word-level LCS for small passages, bounded block diff for long ones.
  const tokens = s => s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{Script=Latin}\p{N}_]+|\s+|./gu) || [];
  function diff(before,after) {
    if (before===after) return [['=',before]];
    const left=tokens(before), right=tokens(after);
    let start=0, endL=left.length, endR=right.length;
    while (start<endL && left[start]===right[start]) start++;
    while (endL>start && endR>start && left[endL-1]===right[endR-1]) {endL--;endR--;}
    const x=left.slice(start,endL), y=right.slice(start,endR), parts=[];
    function push(kind,value) {
      if (!value) return;
      if (parts.at(-1)?.[0]===kind) parts.at(-1)[1]+=value;
      else parts.push([kind,value]);
    }
    push('=',left.slice(0,start).join(''));
    const n=x.length,m=y.length;
    if (!n || !m || n*m>160000) {
      push('-',x.join('')); push('+',y.join(''));
    } else {
      const lcs=Array.from({length:n+1},()=>new Uint16Array(m+1));
      for(let i=n-1;i>=0;i--) for(let j=m-1;j>=0;j--)
        lcs[i][j]=x[i]===y[j]?1+lcs[i+1][j+1]:Math.max(lcs[i+1][j],lcs[i][j+1]);
      let i=0,j=0;
      while(i<n || j<m) {
        if (i<n && x[i]===y[j]) {push('=',x[i++]);j++;}
        else if (i<n && (j===m || lcs[i+1][j]>=lcs[i][j+1])) push('-',x[i++]);
        else push('+',y[j++]);
      }
    }
    push('=',left.slice(endL).join(''));
    return parts;
  }

  function compare(data,a,b) {
    const left=data.revisions[a-1],right=data.revisions[b-1];
    check(left && right && a!==b,'reference');
    const summary={total:data.cases.length,paired:0,judged:0,winsA:0,winsB:0,ties:0};
    const cases=data.cases.map(c=>{
      const get=id=>c.answers.find(x=>x.version===id)?.text ?? null;
      const answerA=get(a),answerB=get(b),vote=c.votes.find(x=>matches(x,a,b))??null;
      const paired=answerA!==null && answerB!==null;
      if (paired) summary.paired++;
      if (vote) {
        summary.judged++;
        summary[vote.winner===a?'winsA':vote.winner===b?'winsB':'ties']++;
      }
      return {id:c.id,input:c.input,answerA,answerB,vote,diff:paired?diff(answerA,answerB):null};
    });
    return {a,b,promptDiff:diff(left.prompt,right.prompt),cases,summary};
  }

  function run(op,args) {
    check(Object.hasOwn(schemas,op));
    validateShape(schemas[op],args);
    if (args.book) validate(args.book);
    const data=args.book?structuredClone(args.book):{format:1,title:args.title,kept:null,revisions:[],cases:[]};
    const {version,parent,titleVersion,text,a,b,winner,reason}=args;
    const rows=data.revisions, r=rows[version-1], c=data.cases[args.caseId-1];
    if (version!==undefined) check(r,'reference');
    if (args.caseId!==undefined) check(c,'reference');
    switch (op) {
      case 'compare': return compare(data,a,b);
      case 'revise': check(rows[parent-1],'reference'); // falls through
      case 'restore':
      case 'create':
        check(rows.length<128,'limit');
        rows.push({id:rows.length+1,parent:r?rows.length:parent??null,source:version??null,
          title:titleVersion,prompt:r?r.prompt:args.prompt,frozen:false});
        break;
      case 'freeze': r.frozen=true; break;
      case 'publish': r.frozen=true;data.kept=version;break;
      case 'add_case':
        check(data.cases.length<256,'limit');
        data.cases.push({id:data.cases.length+1,input:args.input,answers:[],votes:[]});
        break;
      case 'answer': {
        const old=c.answers.find(ans=>ans.version===version);
        if (!old) c.answers.push({version,text});
        else if (old.text!==text) {
          check(args.replace,'replace');
          old.text=text;
          c.votes=c.votes.filter(v=>v.a!==version && v.b!==version);
        }
        break;
      }
      case 'vote': {
        check(a!==b && [0,a,b].includes(winner) &&
          [a,b].every(id=>c.answers.some(ans=>ans.version===id)),'reference');
        const i=c.votes.findIndex(v=>matches(v,a,b));
        check(i<0 || args.replace,'replace');
        if (i>=0) c.votes.splice(i,1);
        c.votes.push({a,b,winner,reason});
        break;
      }
    }
    return {book:validate(data)};
  }
  return {run,schemas,limit,diff};
})();
if (typeof module!=='undefined') module.exports=Ledger;
