/* The shared classifier never guesses a language from a string. */
(() => {
  'use strict';
  const legacy = new Set(('en-gb-oed i-ami i-bnn i-default i-enochian i-hak i-klingon i-lux i-mingo i-navajo i-pwn i-tao i-tay i-tsu sgn-be-fr sgn-be-nl sgn-ch-de art-lojban cel-gaulish no-bok no-nyn zh-guoyu zh-hakka zh-min zh-min-nan zh-xiang').split(' '));
  // RFC 5646 syntax only. No registry lookup or replacement of deprecated subtags.
  function tag(raw) {
    if (typeof raw !== 'string' || !/^[A-Za-z0-9-]+$/.test(raw)) return '';
    const str = raw.toLowerCase(), a = str.split('-');
    if (legacy.has(str)) return str;
    if (a.some(s => !s || s.length > 8)) return '';
    if (a[0] === 'x') return a.length > 1 ? str : '';
    if (!/^[a-z]{2,8}$/.test(a[0])) return '';
    let i = 1;
    if (a[0].length <= 3) while (i <= 3 && /^[a-z]{3}$/.test(a[i] || '')) i++;
    if (/^[a-z]{4}$/.test(a[i] || '')) {
      a[i] = a[i][0].toUpperCase() + a[i].slice(1);
      i++;
    }
    if (/^([a-z]{2}|[0-9]{3})$/.test(a[i] || '')) {
      a[i] = a[i].toUpperCase();
      i++;
    }
    const seen = new Set();
    while (i < a.length && (a[i].length >= 5 || /^[0-9]...$/.test(a[i]))) {
      if (seen.has(a[i])) return '';
      seen.add(a[i++]);
    }
    while (i < a.length) {
      if (a[i] === 'x') return i + 1 < a.length ? a.join('-') : '';
      if (a[i].length !== 1 || seen.has(a[i])) return '';
      seen.add(a[i++]);
      const start = i;
      while (i < a.length && a[i].length > 1) i++;
      if (start === i) return '';
    }
    return a.join('-');
  }
  function classify(values) {
    const raw = [...new Set(values)];
    const tags = [...new Set(raw.map(tag).map(t=>/^(und|zxx)(-|$)/.test(t) ? '' : t))];
    const mixed = tags.length > 1 || /^mul(-|$)/.test(tags[0]);
    return {raw, tags:tags.filter(Boolean), kind:mixed?'mixed':tags[0]?'single':'unknown'};
  }
  function nearest(start,root) {
    for(let node=start;node;node=node.parentElement) {
      if(node.hasAttribute('lang')) return {lang:node.getAttribute('lang'),owner:node};
      if(node===root) break;
    }
    return {lang:null,owner:null};
  }
  const postSelector = 'article,[role="article"],[data-post],.status,[data-testid="tweet"]';
  const ignore = 'script,style,template,noscript,textarea,form,select,button,input,nav,header,footer,svg,iframe,object,[contenteditable],[hidden],[aria-hidden="true"],time,[role="button"],.status__info,.status__action-bar';
  const bodySelector = '[data-post-body],.status__content__text,.status__content,.e-content,[data-testid="tweetText"]';
  function roots(scope) {
    return Array.from(scope.querySelectorAll(postSelector)).filter(el =>
      !el.parentElement?.closest(postSelector) && !el.closest('form,[contenteditable],template,nav,aside[hidden]'));
  }
  function inspect(root,extract=false) {
    const parts = [], declarations = new Set(), sources = new Set();
    const marked = root.querySelectorAll(bodySelector);
    const bodies = marked.length ? Array.from(marked).filter(el=> !el.parentElement?.closest(bodySelector)) : [root];
    for(const body of bodies) {
      const walker = root.ownerDocument.createTreeWalker(body,extract?5:4);
      let node, block;
      while ((node=walker.nextNode())) {
        const parent = node.nodeType===1?node:node.parentElement;
        const excluded = parent.closest(ignore);
        if (excluded && root.contains(excluded)) continue;
        if (node.nodeType===1) {
          if(node.nodeName==='BR') parts.push('\n');
          continue;
        }
        if(!node.data.trim()) {
          if(extract && parts.length) parts.push(node.data);
          continue;
        }
        const {lang,owner} = nearest(parent,root);
        declarations.add(lang);
        sources.add(owner === null ? 'none' : lang === '' ? 'empty' : owner === root ? 'direct' : 'nested');
        if (extract) {
          const container = parent.closest('p,div,li,blockquote,section,h1,h2,h3,pre') || body;
          if(parts.length && container !== block && !parts.at(-1).endsWith('\n')) parts.push('\n');
          parts.push(node.data);
          block=container;
        }
      }
    }
    const post = classify(declarations.size ? declarations : [root.getAttribute('lang')]);
    post.source = sources.size > 1 ? 'several' : [...sources][0] || 'none';
    if (extract) post.text=parts.join('').trim();
    return post;
  }
  const defaults = ()=>({mode:'base',value:'',unknown:true,mixed:true});
  function key(p,mode) {
    const t=p.tags[0];
    return mode === 'exact' || /^(x|i)-/.test(t) ? t : t.split('-')[0];
  }
  function keep(p,f) {
    return p.kind === 'single' ? !f.value || key(p,f.mode) === f.value : f[p.kind];
  }
  function count(items,mode) {
    const map=new Map(), stats={mixed:0,unknown:0,single:0};
    for(const p of items) {
      stats[p.kind]++;
      if(p.kind==='single'){
        const k=key(p,mode);
        map.set(k,(map.get(k)||0)+1);
      }
    }
    stats.rows=[...map].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0],'en'));
    return stats;
  }
  function bad(){throw Error('format')}
  function csv(text) {
    const sep = text.split(/\r?\n/,1)[0].includes('\t') ? '\t' : ',';
    let cell='', quoted=false,closed=false, row=[];
    const rows=[];
    for(let i=0;i<=text.length;i++){
      const c=text[i];
      if (quoted) {
        if(c==='"' && text[i+1]==='"'){cell+='"';i++}
        else if(c==='"'){quoted=false;closed=true}
        else if(c===undefined) bad();
        else cell+=c;
      } else if(c===sep || c==='\n'|| c==='\r'|| c===undefined) {
        row.push(cell);cell='';closed=false;
        if(c!==sep){
          if(row.length>1 || row[0]!=='') rows.push(row);
          row=[];
          if(c==='\r' && text[i+1]==='\n') i++;
        }
      } else if (closed) bad();
      else if (c==='"') {if(cell) bad();quoted=true}
      else cell+=c;
    }
    const head=rows.shift()?.map(x=>x.trim().toLowerCase())||[];
    const t=head.indexOf('text'), l=head.indexOf('lang');
    if(t<0 || l<0 || new Set(head).size!==head.length) bad();
    return rows.map(r=>r.length===head.length ? {text:r[t],lang:r[l]} : bad());
  }
  function table(input) {
    const s=input.replace(/^\uFEFF/,'');
    const rows=s.trimStart().startsWith('[')? JSON.parse(s):csv(s);
    if(!Array.isArray(rows) || !rows.length) bad();
    if(rows.length>2000) throw Error('limit');
    return rows.map(row=>{
      if(!row || typeof row.text!=='string' || !row.text.trim()) bad();
      const raw=Array.isArray(row.lang)?row.lang:[row.lang??null];
      if(!raw.length || raw.some(v=>v!==null && typeof v!=='string')) bad();
      return {...classify(raw),source:'table',text:row.text};
    });
  }
  function draft(items) {
    return JSON.stringify(items.map(({raw,text})=>({lang:raw.length===1?raw[0]:raw,text})),null,2);
  }
  const api={tag,classify,nearest,roots,inspect,defaults,keep,count,table,draft};
  if(typeof module==='object' && module.exports) module.exports=api;
  else globalThis.OrielCore=api;
})();
