// This function is also serialized into an isolated world by chrome.scripting.
function quoteEngine(operation, target) {
  'use strict';
  function fail(code) { throw new Error(code); }
  function base(value) {
    if (typeof value !== 'string') fail('badUrl');
    const address = value.split(/[?#]/,1)[0].trim();
    if (!/^https?:\/\/[^/]/i.test(address) || /[\\\u0000-\u001f]/.test(address)) fail('badUrl');
    let url;
    try { url = new URL(address); } catch { fail('badUrl'); }
    if (url.username || url.password || url.href.length > 2048) fail('badUrl');
    return url.origin + url.pathname;
  }
  const flat = s => s.trim().replace(/\s+/gu,' ');
  const encode = s => encodeURIComponent(flat(s)).replace(/[-!'()*]/g,
    ch => '%' + ch.charCodeAt(0).toString(16).toUpperCase());
  function fragment(item) {
    const parts = item.quote.split('\n').filter(s=>s.trim());
    const start = encode(parts[0]);
    const end = parts.length > 1 ? ',' + encode(parts.at(-1)) : '';
    const prefix = item.context && item.before ? encode(item.before)+'-,' : '';
    const suffix = item.context && item.after ? ',-'+encode(item.after) : '';
    return base(item.url) + '#:~:text=' + prefix + start + end + suffix;
  }
  // Prefer whole words; keep a small window for scripts without spaces.
  function nearby(raw, left) {
    const line = left ? raw.split('\n').at(-1) : raw.split('\n')[0];
    const words = flat(line).split(' ');
    const chosen = left ? words.slice(-3) : words.slice(0,3);
    while (chosen.length>1 && chosen.join(' ').length>40) left ? chosen.shift() : chosen.pop();
    if (chosen[0].length>40) return '';
    const chars = Array.from(chosen.join(' '));
    if (/\p{Script=Han}/u.test(line)) return (left?chars.slice(-10):chars.slice(0,10)).join('');
    return chars.join('');
  }
  function extract(text,a,b) {
    const raw = text.slice(a,b);
    const quote = raw.trim().split(/\n+/).map(flat).filter(Boolean).join('\n');
    if (!quote || /[\ud800-\udfff]/u.test(raw)) fail('empty');
    if (quote.length>1200) fail('long');
    return {quote, before:nearby(text.slice(Math.max(0,a-200),a),true),
      after:nearby(text.slice(b,b+200),false)};
  }
  function matches(text,item) {
    const escaped = flat(item.quote).replace(/[.*+?^$(){}|[\]\\]/g,'\\$&').replaceAll(' ','\\s+');
    if (!escaped) return [];
    const re = new RegExp(escaped,'giu'), hits = [];
    let hit;
    while ((hit=re.exec(text))) {
      const start=hit.index, end=start+hit[0].length;
      const left=flat(text.slice(Math.max(0,start-200),start)).toLowerCase();
      const right=flat(text.slice(end,end+200)).toLowerCase();
      const exact=(!item.before || left.endsWith(item.before.toLowerCase())) &&
                  (!item.after || right.startsWith(item.after.toLowerCase()));
      hits.push({start,end,exact});
      if (hits.length>5000) fail('limit');
      re.lastIndex = start + (text.codePointAt(start)>65535 ? 2 : 1);
    }
    return hits;
  }
  function pack(items) {
    return JSON.stringify({format:'LXQuoteSextant/1',items},null,2);
  }
  function merge(existing,raw) {
    if (raw.length>2000000) fail('limit');
    const data=JSON.parse(raw);
    if (data?.format!=='LXQuoteSextant/1' || !Array.isArray(data.items) || data.items.length>500) fail('badFile');
    const result=existing.slice(), keys=new Set(existing.map(key));
    function key(i) { return JSON.stringify([i.url,i.quote,i.before,i.after,i.note,i.context]); }
    function field(value,max) {
      if (typeof value!=='string' || value.length>max || /[\u0000\ud800-\udfff]/u.test(value)) fail('badFile');
      return value;
    }
    for (const row of data.items) {
      const {url,quote,before,after,note,context}=row;
      if (base(url)!==url || !field(quote,1200).trim() || typeof context!=='boolean') fail('badFile');
      field(before,40); field(after,40); field(note,2000);
      const item={url,quote,before,after,note,context};
      if (!keys.has(key(item))) { keys.add(key(item)); result.push(item); }
    }
    if (result.length>500 || new TextEncoder().encode(pack(result)).length>2000000) fail('limit');
    return result;
  }
  if (!operation) return {base,fragment,extract,matches,merge,pack};

  // Only the invoked main frame reaches this code. Never inspect tab.url, form
  // values, attributes containing URLs, location.search or the clipboard.
  try {
    if (!/^https?:$/.test(location.protocol) || document.contentType!=='text/html') fail('restricted');
    const marker='lx-quote-sextant';
    function clear() {
      const old=globalThis.__lxqsMarker;
      if (!old) return;
      if (CSS.highlights.get(marker)===old.mark) CSS.highlights.delete(marker);
      document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==old.sheet);
      delete globalThis.__lxqsMarker;
    }
    if (operation==='clear') { clear(); return {code:'cleared'}; }
    const capture=operation==='capture';
    const selection=getSelection();
    const range=capture && selection?.rangeCount===1 ? selection.getRangeAt(0) : null;
    const skip='form,input,option,textarea,select,datalist,button,label,fieldset,script,noscript,style,template,iframe,object,embed,canvas,svg,[hidden],[inert],[aria-hidden="true"],[contenteditable],[role="textbox"],[role="searchbox"],[role="combobox"],[role="form"]';
    if (capture) {
      if (document.activeElement?.closest(skip) || document.designMode==='on') fail('excluded');
      if (!range || range.collapsed) fail('empty');
      if (!document.body.contains(range.commonAncestorContainer)) fail('excluded');
    }
    const url=base(location.origin+location.pathname);
    if (!capture && target.url!==url) fail('different');
    const groups=[];
    let group, a, b, chosen, breakLine=false, length=0, nodes=0;
    // Barriers separate disjoint visible runs. Never read a skipped subtree.
    function visit(node,depth) {
      if (++nodes>50000 || depth>180 || length>500000) fail('limit');
      if (node.nodeType===1) {
        const css=getComputedStyle(node);
        if (node.matches(skip) || node.isContentEditable || css.display==='none' ||
            css.visibility!=='visible' || css.contentVisibility==='hidden' ||
            css.opacity==='0' || css.fontSize==='0px' && !node.children.length ||
            css.webkitTextSecurity!=='none' && css.webkitTextSecurity ||
            (css.overflow==='hidden' && (!node.offsetWidth || !node.offsetHeight))) {
          if (range?.intersectsNode(node)) fail('excluded');
          group=null;
          return;
        }
        const block=node.tagName==='BR'||!['inline','contents'].includes(css.display);
        if(block) breakLine=true;
        for(let child=node.firstChild;child;child=child.nextSibling) visit(child,depth+1);
        if(block) breakLine=true;
        return;
      }
      if(node.nodeType!==3) return;
      if(!group) {
        group={text:'',pieces:[]};
        groups.push(group);
      }
      const raw=node.data;
      if(breakLine && group.text.length && raw.trim()) group.text+='\n';
      if(raw.trim()) breakLine=false;
      const pos=group.text.length;
      if (range?.intersectsNode(node)) {
        chosen=group;
        if (a===undefined) a=pos+(range.startContainer===node?range.startOffset:0);
        b=pos+(range.endContainer===node?range.endOffset:raw.length);
      }
      group.pieces.push({node,pos});
      length+=raw.length;
      if(length>500000) fail('limit');
      group.text+=raw;
    }
    visit(document.body,0);
    if(capture&&!chosen) fail('empty');
    const item=capture ? {...extract(chosen.text,a,b),url,note:'',context:true} : target;
    const hits=groups.flatMap(g=>matches(g.text,item).map(hit=>({...hit,g})));
    const exact=hits.filter(h=>h.exact);
    if (capture) return {item,count:hits.length,unique:exact.length===1,code:'ready'};
    if (!hits.length) fail('missing');
    if (hits.length!==1 && exact.length!==1) fail('ambiguous');
    const hit=hits.length===1?hits[0]:exact[0];
    const point=pos=>hit.g.pieces.findLast(p=>p.pos<=pos);
    const start=point(hit.start), end=point(hit.end-1);
    const focus=new Range();
    focus.setStart(start.node,hit.start-start.pos);
    focus.setEnd(end.node,hit.end-end.pos);
    const rect=focus.getBoundingClientRect();
    if (!rect.height) fail('missing');
    clear();
    if (CSS.highlights.has(marker)) fail('restricted');
    const sheet=new CSSStyleSheet();
    sheet.replaceSync('::highlight(lx-quote-sextant){background-color:#ffd481;color:#142f45;text-decoration:underline #935415;}');
    document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
    const mark=new Highlight(focus);
    CSS.highlights.set(marker,mark);
    globalThis.__lxqsMarker={mark,sheet};
    if (rect.top<0 || rect.bottom>innerHeight) {
      start.node.parentElement.scrollIntoView({block:'center',behavior:'instant'});
      const top=focus.getBoundingClientRect().top;
      if(top<0 || top>innerHeight) window.scrollBy({top:top-innerHeight/3,behavior:'instant'});
    }
    return {code:'located',count:hits.length,unique:exact.length===1};
  } catch(error) {return {code:error.message};}
}
if (typeof module!=='undefined') module.exports=quoteEngine;
