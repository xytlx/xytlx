(() => {
  'use strict';
  if (!/^https?:$/.test(location.protocol) || document.contentType!=='text/html') return {error:'restricted'};
  let url;
  try { url=Thyme.address(location.href); } catch { return {error:'unsafe'}; }
  const skip='nav,footer,aside,form,button,input,textarea,select,dialog,script,noscript,style,template,iframe,svg,canvas,audio,video,object,embed,[hidden],[inert],[aria-hidden="true"],[contenteditable],[role="textbox"],[role="navigation"],[role="complementary"],[role="button"]';
  function visible(e) {
    if (e.matches(skip)) return false;
    const s=getComputedStyle(e);
    return s.display!=='none' && s.visibility==='visible' && Number(s.opacity)>0 && s.contentVisibility!=='hidden' &&
      !(s.overflow==='hidden' && (!e.offsetWidth || !e.offsetHeight));
  }
  function eligible(e) {
    for (let el=e; el; el=el.parentElement) if (!visible(el)) return false;
    return true;
  }
  // Preserve inline words. Separate block elements before counting.
  let visited=0, size=0;
  function collect(e,paragraphsOnly=false) {
    const parts=[];
    function walk(el,inText) {
      if (++visited>80000) throw Error();
      if (!visible(el)) return;
      const block=!['inline','contents'].includes(getComputedStyle(el).display) || el.tagName==='BR';
      if (block) parts.push(' ');
      const allowed=inText || el.matches('p,blockquote');
      for (let child=el.firstChild; child; child=child.nextSibling) {
        if (child.nodeType===1) walk(child,allowed);
        else if (child.nodeType===3 && allowed) {
          size+=child.length;
          if(size>1000000) throw Error();
          parts.push(child.data);
        }
      }
      if (block) parts.push(' ');
    }
    walk(e,!paragraphsOnly);
    return Thyme.count(parts.join(''));
  }
  try {
    let roots=[...document.querySelectorAll('article,[role="article"]')].slice(0,80)
      .filter(e=>!e.parentElement?.closest('article,[role="article"]') && eligible(e));
    if (!roots.length) roots=[...document.querySelectorAll('main,[role="main"]')].slice(0,10).filter(eligible);
    let best;
    const fallback=!roots.length;
    if (fallback && document.body && eligible(document.body)) roots=[document.body];
    for(const root of roots) {
      const stats=collect(root,fallback);
      const score=stats.han+stats.words*2;
      if(score>0 && (!best || best.score<score)) best={score,stats};
    }
    if (!best) return {error:'emptyPage',url};
    const title=(document.title.replace(/\s+/g,' ').replace(/[\u202a-\u202e\u2066-\u2069]/g,'').trim() || location.hostname).slice(0,240);
    return {title,url,...best.stats};
  } catch { return {error:'large',url}; }
})();
