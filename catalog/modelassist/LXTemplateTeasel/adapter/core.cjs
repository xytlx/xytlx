'use strict';

// Keep the scanner independent of both transports. Offsets match textarea selections.
const categories = ['filters','tests','macros'];
const namePattern = /^[\p{ID_Start}_][\p{ID_Continue}_]*(?:\.[\p{ID_Start}_][\p{ID_Continue}_]*)*$/u;
const limits = {template:100000, references:2000, names:512, name:128};
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
function fail(code, field='') {
  throw Object.assign(new Error(code), {code, field});
}
function profile(value, field) {
  if (!isObject(value) || Object.keys(value).some(k=>!categories.includes(k))) fail('profile',field);
  const result = {};
  for (const key of categories) {
    if (!Object.hasOwn(value,key)) continue;
    const list = value[key];
    if (!Array.isArray(list) || list.length > limits.names ||
        list.some(s=>typeof s!=='string' || s.length>limits.name || !namePattern.test(s)) ||
        new Set(list).size !== list.length) fail('names',field+'.'+key);
    result[key] = new Set(list);
  }
  return result;
}

function locator(source) {
  const starts = [0];
  for (const match of source.matchAll(/\r\n?|\n/g)) starts.push(match.index + match[0].length);
  return offset => {
    let lo=0, hi=starts.length;
    while (lo+1<hi) {
      const mid=(lo+hi)>>1;
      if (starts[mid]>offset) hi=mid;
      else lo=mid;
    }
    return {line:lo+1,column:offset-starts[lo]+1,offset};
  };
}

// A delimiter inside a string or dictionary never closes the surrounding expression.
function tokenize(source, start, close, warn) {
  const tokens=[], stack=[];
  const word=/[\p{ID_Start}_][\p{ID_Continue}_]*(?:\.[\p{ID_Start}_][\p{ID_Continue}_]*)*/uy;
  const ends = {'(':')','[':']','{':'}'};
  let i=start+2;
  if (source[i]==='-' || source[i]==='+') i++;
  while (i<source.length) {
    const c=source[i], at=i;
    if (!stack.length && source.startsWith(close,i)) {
      if (['-','+'].includes(tokens.at(-1)?.v)) tokens.pop();
      return {tokens,next:i+2};
    }
    if (/\s/.test(c)) { i++; continue; }
    if (c==='"' || c==="'") {
      i++;
      while (i<source.length && source[i]!==c) i+=source[i]==='\\'?2:1;
      if (i>=source.length) { warn('quote',at); return null; }
      tokens.push({v:source.slice(at,i+1),str:true,at});
      i++;
      continue;
    }
    word.lastIndex=i;
    const m=word.exec(source);
    if (m) {
      // Dots may have surrounding whitespace. Keep the source span for navigation.
      if (tokens.at(-1)?.v==='.' && tokens.at(-2)?.word) {
        tokens.pop();
        const left=tokens.at(-1);
        left.v+='.'+m[0];
        left.length=word.lastIndex-left.at;
      } else tokens.push({v:m[0],word:true,at});
      i=word.lastIndex;
      continue;
    }
    const token={v:c,at};
    if (Object.hasOwn(ends,c)) stack.push({end:ends[c],token});
    if (')]}'.includes(c)) {
      const open=stack.pop();
      if (open?.end!==c) warn('brackets',at);
      else open.token.to=tokens.length;
    }
    tokens.push(token);
    i++;
  }
  warn('tag',start);
  return null;
}

const syntax = new Set(['and','or','not','if','elif','else','in','for','is','as','with',
  'macro','call','set','do','block','extends','include','import','from','print']);
const indirect = new Set(['map','select','reject','selectattr','rejectattr']);
function scan(source) {
  const place=locator(source), refs=[], diagnostics=[], macros=[];
  function warn(code,at) {
    if (diagnostics.length >= 100) fail('tooMany');
    diagnostics.push({code,...place(at)});
  }
  function record(kind,token) {
    if (!token?.word) return;
    if (token.v.length>limits.name) fail('longName');
    if (refs.length>=limits.references) fail('tooMany');
    const ref={kind,name:token.v,length:token.length??token.v.length,...place(token.at)};
    refs.push(ref);
    return ref;
  }
  function selector(list,index) {
    const name=list[index].v, open=list[index+1];
    if (!indirect.has(name) || open?.v!=='(' || !open.to) return;
    let pos=index+2;
    if (name.endsWith('attr')) {
      while (pos<open.to && list[pos].v!==',') pos=(list[pos].to??pos)+1;
      pos++;
    }
    if (pos>=open.to || list[pos+1]?.v==='=') return;
    const arg=list[pos], literal=arg.v.slice(1,-1);
    const fixed=arg.str && namePattern.test(literal) && [',',')'].includes(list[pos+1].v);
    record(name==='map'?'filter':'test',{word:true,v:fixed?literal:'?',at:arg.at+(fixed?1:0)});
  }
  function analyze(list,statement) {
    const tag=statement ? list[0]?.v : '';
    const marked=new Set();
    function named(i,kind,at) {
      if (!list[i]?.word) return warn('name',at);
      marked.add(i);
      record(kind,list[i]);
      if (kind==='filter') selector(list,i);
    }
    if (tag==='macro') {
      macros.push(list[0].at);
      if (list[2]?.v==='(') named(1,'definition',list[0].at);
      else warn('name',list[0].at);
    }
    if (tag==='endmacro' && macros.pop()===undefined) warn('macro',list[0].at);
    if (tag==='filter') named(1,'filter',list[0].at);
    for (let i=0;i<list.length;i++) {
      if (marked.has(i) || (statement && i===0)) continue;
      const {v,word,at}=list[i];
      if (v==='|') named(i+1,'filter',at);
      else if (v==='is' && list[i-1]?.v!=='.')
        named(i+(list[i+1]?.v==='not'?2:1),'test',at);
      else if (word && list[i+1]?.v==='(' && !syntax.has(v)) {
        if (list[i-1]?.v==='.') record('call',{word:true,v:'?',at});
        else record('call',list[i]);
      } else if ([')',']'].includes(v) && list[i+1]?.v==='(')
        record('call',{word:true,v:'?',at});
    }
  }
  const opening=/{[{%#]/g, endRaw=/{%[-+]?\s*endraw\s*[-+]?%}/g;
  let match;
  while ((match=opening.exec(source))) {
    const start=match.index, marker=match[0][1];
    if (marker==='#') {
      const end=source.indexOf('#}',start+2);
      if (end<0) { warn('comment',start); break; }
      opening.lastIndex=end+2;
      continue;
    }
    const statement=marker==='%';
    const chunk=tokenize(source,start,statement?'%}':'}}',warn);
    if (!chunk) break;
    opening.lastIndex=chunk.next;
    if (statement && chunk.tokens[0]?.v==='raw') {
      endRaw.lastIndex=chunk.next;
      if (!endRaw.exec(source)) { warn('raw',start); break; }
      opening.lastIndex=endRaw.lastIndex;
    } else analyze(chunk.tokens,statement);
  }
  for (const at of macros) warn('macro',at);
  return {references:refs.sort((x,y)=>x.offset-y.offset),diagnostics};
}

function check(input) {
  if (!isObject(input) || Object.keys(input).some(k=>!['template','runtime','compare','language'].includes(k))) fail('input');
  const {template,language}=input;
  if (language!==undefined && !['en','zh-CN'].includes(language)) fail('language');
  if (typeof template!=='string' || template.length>limits.template || !template.trim()) fail('template');
  const profiles={a:profile(input.runtime,'runtime')};
  if (Object.hasOwn(input,'compare')) profiles.b=profile(input.compare,'compare');
  const {references,diagnostics}=scan(template);
  const definitions=new Map();
  for (const r of references) if (r.kind==='definition') definitions.set(r.name,r.line);
  const needed={filters:new Set(), tests:new Set(), macros:new Set()};
  const summary={};
  for (const k of Object.keys(profiles)) summary[k]={local:0,supported:0,missing:0,unknown:0};
  for (const r of references) {
    const cat = r.kind==='filter'?'filters':r.kind==='test'?'tests':'macros';
    const local=cat==='macros' && definitions.has(r.name);
    if (local) r.definitionLine=definitions.get(r.name);
    else if (r.name!=='?') needed[cat].add(r.name);
    for (const [k,p] of Object.entries(profiles)) {
      r[k]=local?'local':r.name==='?' || !p[cat]?'unknown':p[cat].has(r.name)?'supported':'missing';
      summary[k][r[k]]++;
    }
  }
  const requirements={};
  for (const cat of categories) {
    if (needed[cat].size>limits.names) fail('tooMany');
    requirements[cat]=[...needed[cat]].sort();
  }
  return {references,summary,requirements,diagnostics};
}

module.exports={check,limits,namePattern};
