'use strict';
// Serialized into the isolated world for one explicit scan or jump. No listeners or cached posts.
function inspectPosts(target) {
  const selector='article,[role="article"],[data-post-id],[data-comment-id],[data-testid^="feedItem-"],.post,.comment,.reply,.topic-post,.status__wrapper,.athing.comtr';
  const omit='[hidden],[aria-hidden="true"],[inert],form,script,style,noscript,template,textarea,input,select,button,nav,[contenteditable]:not([contenteditable="false"]),[data-visibility="private"],.collapsed';
  const authors='[rel~="author"],[itemprop="author"],.author,.username,.user-name,.post-author,.comment-author,[data-testid="User-Name"]';
  const allowed=new WeakMap();
  function visible(el) {
    if(!el) return true;
    if(allowed.has(el)) return allowed.get(el);
    const css=getComputedStyle(el);
    const inFold=el.parentElement?.matches('details:not([open])') && el.tagName!=='SUMMARY';
    const ok=!inFold&&!el.matches(omit)&&css.display!=='none'&&css.visibility==='visible'&&
      css.contentVisibility!=='hidden'&&css.opacity!=='0'&&visible(el.parentElement);
    allowed.set(el,ok);
    return ok;
  }
  const nodes=document.querySelectorAll(selector);
  if(nodes.length>6000) return {issue:'limit'};
  const posts=[];
  let size=0,visited=0;
  for(const [index,el] of nodes.entries()){
    if(target && target.index!==index) continue;
    if(!visible(el)||!el.getClientRects().length) continue;
    let author=el.dataset.author||'',date=el.dataset.date||'',image=false;
    const chunks=[];
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
      acceptNode(n) {
        if(n.nodeType===Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
        if(n.matches(selector)||!visible(n)) return NodeFilter.FILTER_REJECT;
        if(n.parentElement.matches('details:not([open])')&&n.tagName!=='SUMMARY')return NodeFilter.FILTER_REJECT;
        if(n.matches(authors)){
          if(!author) author=n.innerText.trim().split('\n')[0];
          return NodeFilter.FILTER_REJECT;
        }
        if(n.matches('time,[data-date],[itemprop="datePublished"]')){
          if(!date) date=n.getAttribute('datetime')||n.dataset.date||n.innerText.trim();
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while((n=walker.nextNode())){
      if(++visited>120000) return {issue:'limit'};
      if(n.nodeType===Node.TEXT_NODE){
        if(!n.parentElement.matches('details:not([open])')) chunks.push(n.nodeValue);
      }else if(n.tagName==='IMG'){
        if(!n.closest('[class*="avatar" i],[class*="emoji" i],[class*="icon" i],[role="presentation"]')&&
           n.getBoundingClientRect().width>=36&&n.getBoundingClientRect().height>=36) image=true;
      }else if(n.tagName==='BR'||getComputedStyle(n).display==='block') chunks.push(' ');
    }
    const text=chunks.join('').replace(/\s+/gu,' ').trim();
    if(!text&&!image)continue;
    author=author.trim();
    date=(date.match(/^\d{4}-\d\d-\d\d/)||[''])[0];
    if(target){
      if(text!==target.text||author!==target.author||date!==target.date||image!==target.image) return {issue:'stale'};
      el.scrollIntoView({block:'center',behavior:'instant'});
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        el.animate([{outline:'4px solid #235de8',outlineOffset:'4px'},{outline:'4px solid transparent',outlineOffset:'8px'}],{duration:2100});
      return {jumped:true};
    }
    size+=text.length+author.length;
    if(size>1000000||posts.length>=1000) return {issue:'limit'};
    posts.push({index,author,date,text,image});
  }
  return target?{issue:'stale'}:{posts};
}
