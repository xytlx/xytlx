// Runs once in the isolated world of the top frame. Never clone or change page DOM.
(() => {
  'use strict';
  if (!['http:','https:'].includes(location.protocol)) return {error:'restricted'};
  if (!document.body) return {error:'empty'};
  const controls='input,textarea,select,option,button,form,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="searchbox"]';
  const skip=controls+',script,style,template,noscript,iframe,object,embed,svg,canvas,video,audio,nav,aside,footer,dialog,menu,[hidden],[inert],[aria-hidden="true"],[role="navigation"],[role="button"],[role="dialog"],[role="menu"],[role="complementary"],[role="banner"],[role="contentinfo"],[role="search"],[role="toolbar"],[role="advertisement"],[data-ad],[data-ad-slot]';
  const noise=/(^|[\s_-])(ad|ads|advert|advertising|advertisement|adslot|banner|sponsored|sponsor|menu|nav|navbar|sidebar|toolbar|share|sharing|social|related|recommended|comments?|cookie|promo|newsletter|subscribe|paywall|login|signup|breadcrumb|widget|pagination|popup|footnotes-nav)([\s_-]|$)/i;
  const selection=getSelection();
  const selected=selection?.rangeCount && !selection.isCollapsed;
  if (document.activeElement?.matches(controls) || document.activeElement?.isContentEditable) return {error:'empty'};
  const range=selected ? selection.getRangeAt(0) : null;
  const candidates = new Map(), blocks=[];
  let visited=0, total=0, error;
  const prohibited=/^(hidden|clip)$/;
  function concealed(el,style) {
    if(style.position==='absolute' || style.position==='fixed' || style.transform!=='none'){
      const rect=el.getBoundingClientRect();
      if(rect.right<=0 || rect.left>=innerWidth || rect.bottom+scrollY<=0 || !rect.width || !rect.height) return true;
    }
    return style.display==='none' || style.visibility!=='visible' || style.contentVisibility==='hidden' ||
      Number(style.opacity)<0.05 || /blur\(|opacity\(0\)/.test(style.filter) || style.clipPath!=='none' ||
      parseFloat(style.textIndent)<-1000 || style.getPropertyValue('-webkit-line-clamp')!=='none' ||
      style.clip!=='auto' || style.webkitTextSecurity && style.webkitTextSecurity!=='none' ||
      (prohibited.test(style.overflowY) && el.scrollHeight>el.clientHeight+2) ||
      (prohibited.test(style.overflowX) && el.clientWidth<=1) ||
      (style.maskImage && style.maskImage!=='none');
  }
  for (const el of document.querySelectorAll('dialog[open],[aria-modal="true"],[data-paywall],.paywall,#paywall,[class*="paywall-overlay" i]')) {
    if (el.getClientRects().length && getComputedStyle(el).visibility==='visible') return {error:'blocked'};
  }
  // A large blocking layer may hide an access prompt. Never remove or inspect behind it.
  for(let el=document.elementFromPoint(innerWidth/2,innerHeight/2);el && el!==document.body;el=el.parentElement){
    const style=getComputedStyle(el);
    if(style.position==='fixed' || (style.position==='absolute' && Number(style.zIndex)>0)){
      const rect=el.getBoundingClientRect();
      if(rect.width>=innerWidth*0.7 && rect.height>=innerHeight*0.65) return {error:'blocked'};
    }
  }
  function emit(state) {
    const raw=state.value;
    const spans=state.spans,linkOnly=state.link && !state.prose;
    state.value='';state.spans=null;state.link=false;state.prose=false;
    if(!selected && linkOnly && ['p','li'].includes(state.kind)) return;
    const text=state.kind==='pre' ? raw.replace(/^\n|\n$/g,'') : spans?raw.trim():raw.replace(/[\t\n\r ]+/g,' ').trim();
    if(!text.trim() || (state.header && !/^h[1-6]$/.test(state.kind))) return;
    const item={kind:state.kind,text};
    if(spans){
      const offset=raw.length-raw.trimStart().length;
      item.code=spans.map(([a,b])=>[Math.max(0,a-offset),Math.min(text.length,b-offset)]).filter(([a,b])=>b>a);
    }
    if(state.kind==='li') Object.assign(item,{list:state.list,depth:state.depth,start:state.start});
    blocks.push({item,owner:state.owner});
    if(blocks.length>8000) error='tooLong';
    if(!selected && ['p','pre','li','blockquote'].includes(state.kind)){
      let node=state.owner;
      while(node && node!==document.documentElement) {
        if(candidates.has(node)) {
          const info=candidates.get(node);
          info.score+=Math.min(text.length,700)+Math.min(text.length,40);
          info.longest=Math.max(info.longest,text.length);
          info.length+=text.length;
        }
        node=node.parentElement;
      }
    }
  }
  function walk(el,parent,depth,lists,header) {
    if(error || (range && !range.intersectsNode(el))) return;
    if(depth>100 || ++visited>45000){error='tooLong';return;}
    if(el.matches(skip) || el.isContentEditable || noise.test(el.id+' '+el.getAttribute('class'))) return;
    const css=getComputedStyle(el);
    if(concealed(el,css)) return;
    const tag=el.localName;
    if(tag==='details' && !el.open) return;
    if(tag==='br'){parent.value+='\n';return;}
    header=header || tag==='header';
    if(tag==='ol'||tag==='ul') lists=lists.concat(el);
    const explicit=el.matches('article,[role="article"],[itemprop="articleBody"]');
    const main=el.matches('main,[role="main"],#content,.post-content,.article-body,.entry-content');
    if(!range && (explicit || main || el===document.body || tag==='section' || tag==='div')){
      candidates.set(el,{score:0,length:0,longest:0,weight:explicit?3:main?2:el===document.body?0.82:1});
    }
    const block=parent.kind!=='pre' && (/^(h[1-6]|p|pre|li|blockquote|article|main|section|div|ul|ol|header|tr|address|figure)$/.test(tag) || el.getAttribute('role')==='heading');
    let state=parent;
    if(block){
      emit(parent);
      let kind=/^(h[1-6]|pre|li|blockquote)$/.test(tag)?tag:'p';
      if(el.getAttribute('role')==='heading') kind='h'+Math.min(6,Math.max(1,parseInt(el.getAttribute('aria-level'),10)||2));
      if(tag==='p' && ['li','blockquote'].includes(parent.kind)) kind=parent.kind;
      const list=lists.at(-1);
      state={value:'',owner:el,kind,header,list:list?.localName||'ul',depth:Math.max(0,lists.length-1),start:list?.start||1};
    }
    for(let child=el.firstChild;child && !error;child=child.nextSibling) {
      if(range && !range.intersectsNode(child)) continue;
      if(child.nodeType===1) walk(child,state,depth+1,lists,header);
      else if(child.nodeType===3) {
        if(css.fontSize==='0px' || css.color==='rgba(0, 0, 0, 0)' || css.webkitTextFillColor==='rgba(0, 0, 0, 0)') continue;
        const slice=child.data.slice(range?.startContainer===child?range.startOffset:0,
          range?.endContainer===child?range.endOffset:undefined);
        if(slice.trim()){
          if(el.closest('a')) state.link=true;
          else state.prose=true;
        }
        if(state.kind!=='pre' && el.closest('code')){
          (state.spans??=[]).push([state.value.length,state.value.length+slice.length]);
        }
        total+=slice.length;
        if(total>1000000){error='tooLong';break;}
        state.value+=slice;
      }
    }
    if(block) emit(state);
  }
  if(concealed(document.documentElement,getComputedStyle(document.documentElement))) return {error:'empty'};
  const start={kind:'p',owner:document.body,value:''};
  walk(document.body,start,0,[],false);
  emit(start);
  if(error) return {error};
  let chosen=blocks;
  if(!selected) {
    let best=0, region;
    for(const [el,info] of candidates) {
      const score=info.score*info.weight;
      if(score>best && info.length>=(info.weight>=2?12:60) && info.longest>=8){
        best=score;region=el;
      }
    }
    if(!region) return {error:'empty'};
    chosen=blocks.filter(b=>region.contains(b.owner));
    if(!chosen.some(b=>b.item.kind==='h1')){
      const title=blocks.find(b=>b.item.kind==='h1' && (b.owner.compareDocumentPosition(region)&Node.DOCUMENT_POSITION_FOLLOWING));
      if(title) chosen.unshift(title);
    }
  }
  return chosen.length ? {mode:selected?'selection':'article',blocks:chosen.map(b=>b.item)} : {error:'empty'};
})()
