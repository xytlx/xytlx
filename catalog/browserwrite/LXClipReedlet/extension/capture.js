'use strict';
// Self-contained so the browser can execute it in the isolated world of one tab.
function readArticle(fragment) {
  const live=!fragment;
  if(live && (!/^https?:$/.test(location.protocol) || location.username || location.password ||
    /^(chromewebstore\.google\.com|microsoftedge\.microsoft\.com)$/.test(location.hostname)))return {error:'restricted'};
  const skip='nav,aside,footer,form,input,textarea,button,select,option,label,fieldset,output,script,style,template,noscript,iframe,frame,object,embed,canvas,video,audio,link,base,meta,svg,math,dialog,menu,head,title,details:not([open]),[hidden],[inert],[aria-hidden="true" i],[aria-modal="true"],[role="navigation"],[role="banner"],[role="complementary"],[role="dialog"],[role="form"],[role="textbox"],[role="button"],[contenteditable]:not([contenteditable="false"]),[data-private],[data-restricted],[data-nosnippet],[data-paywall],[data-sensitive],[itemprop="isAccessibleForFree"][content="false"]';
  const blocked=/(?:^|[\s_-])(paywall|restricted|password|credentials?|login|private|hidden|sr-only|visually-hidden|secret|subscriber-only|premium-only|members-only|cookie|breadcrumb|sidebar|advert(?:isement)?|ads?|navbar|navigation|share-buttons|social-links)(?:$|[\s_-])/i;
  const optional=/(?:^|[\s_-])(related|recommendations?|comments?|byline|author-bio|newsletter|promotions?|tags|also-read|read-more)(?:$|[\s_-])/i;
  // Offline CSS is data, never a stylesheet in the editor. Recognize simple
  // local hiding selectors without processing imports or fetching any resources.
  const concealed=new Set();
  if(!live){
    for(const style of fragment.querySelectorAll('style')){
      const parts=style.textContent.replace(/\/\*[\s\S]*?\*\//g,'').split('}');
      for(const part of parts){
        const pos=part.lastIndexOf('{');
        if(pos<0 || !/(?:^|;)\s*(?:display\s*:\s*none|(?:content-)?visibility\s*:\s*(?:hidden|collapse)|opacity\s*:\s*0)\s*(?:!important)?\s*(?:;|$)/i.test(part.slice(pos+1)))continue;
        for(const value of part.slice(0,pos).split(',')){
          const name=value.trim();
          if(/^(?:[a-z][\w-]*|[.#][a-z_-][\w-]*)$/i.test(name))concealed.add(name);
        }
      }
    }
  }
  let removed=0,count=0,length=0,extras=0;
  function label(el){return (el.getAttribute('id')||'')+' '+(el.getAttribute('class')||'');}
  function excluded(el) {
    if(concealed.size && (concealed.has(el.localName)||concealed.has('#'+el.id)||
      Array.from(el.classList).some(name=>concealed.has('.'+name))))return true;
    if(el.matches(skip)||blocked.test(label(el)))return true;
    const css=live?getComputedStyle(el):el.style;
    if(!css)return true;
    return css.display==='none'||['hidden','collapse'].includes(css.visibility)||
      css.contentVisibility==='hidden'||css.opacity==='0'||css.fontSize==='0px'||
      css.webkitTextSecurity && css.webkitTextSecurity!=='none'||
      (live && (css.clipPath==='inset(100%)'||css.clip==='rect(0px, 0px, 0px, 0px)'));
  }
  function permitted(el){
    for(let x=el;x;x=x.parentElement)if(excluded(x))return false;
    return true;
  }
  const doc=fragment||document;
  const selection=live?window.getSelection():null;
  const range=selection && selection.rangeCount && !selection.isCollapsed?selection.getRangeAt(0):null;
  if(range && document.activeElement?.matches('input,textarea,[contenteditable]'))return {error:'empty'};
  const start=range?.commonAncestorContainer;
  let root=start && (start.nodeType===1?start:start.parentElement);
  if(range && (!root || !permitted(root)))return {error:'empty'};
  if(!range) {
    for(const selector of ['article,[role="article"]','main,[role="main"]']){
      const candidates=doc.querySelectorAll(selector);
      if(candidates.length>1000)return {error:'large'};
      root=Array.from(candidates).find(permitted);
      if(root)break;
    }
    if(!root && live)return {error:'empty'};
    root ||= fragment;
  }
  function walk(el,depth){
    if(++count>30000||depth>90)throw Error('large');
    if(range&&!range.intersectsNode(el))return null;
    if(el.nodeType===3){
      const a=range?.startContainer===el?range.startOffset:0;
      const b=range?.endContainer===el?range.endOffset:el.length;
      if((length+=b-a)>600000)throw Error('large');
      return el.data.slice(a,b);
    }
    if(el.nodeType!==1 && el!==fragment)return null;
    const wrap=el===fragment;
    if(!wrap && excluded(el)){removed++;return null;}
    const tag=wrap?'div':el.localName;
    const node={tag,kids:[]};
    if(!wrap && optional.test(label(el))){node.extra=true;extras++;}
    if(tag==='a'){
      const href=(el.getAttribute('href')||'').trim();
      if(href.length<=4096 && !/^(?:[a-z]+:)?\/\/[^/]*@/i.test(href))node.href=href.split(/[?#]/)[0];
    }
    if(tag==='ol'&&Number.isInteger(el.start))node.start=el.start;
    if(tag==='img')node.alt=(el.getAttribute('alt')||'').trim().slice(0,600);
    if(tag==='pre')node.lang=(label(el.querySelector('code')||el).match(/\blang(?:uage)?-([\w+-]{1,25})/)||[])[1]||'';
    for(let child=el.firstChild;child;child=child.nextSibling){
      const part=walk(child,depth+1);
      if(part!==null && part!=='')node.kids.push(part);
    }
    return node;
  }
  try {
    const tree=walk(root,0);
    if(!tree)return {error:'empty'};
    return {tree,extras,removed,kind:range?'selection':live?'web':'local',
      title:live?document.title.slice(0,200):'',
      base:live?location.origin+location.pathname:''};
  }catch{return {error:'large'};}
}

function sanitizeArticle(data) {
  if(data.error)return data;
  data.base=Reedlet.url(data.base);
  data.title=Reedlet.clean(data.title);
  function scrub(node){
    if(typeof node==='string')return Reedlet.clean(node);
    if(node.href && !Reedlet.url(node.href,'https://relative.invalid/'))node.href='';
    if(node.alt)node.alt=Reedlet.clean(node.alt);
    node.kids=node.kids.map(scrub);
    return node;
  }
  data.tree=scrub(data.tree);
  return data;
}
