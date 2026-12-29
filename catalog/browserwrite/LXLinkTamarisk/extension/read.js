'use strict';
// Serialized by chrome.scripting. Keep this function self-contained.
// Offline, tree is always an inert template content fragment, never a live document.
function readLinks(tree) {
  const live = !tree;
  if (live && !/^https?:$/.test(location.protocol)) return {error:'restricted'};
  const root = tree || document.body;
  if (!root) return {error:'restricted'};
  const sel = live && window.getSelection();
  const range = sel && !sel.isCollapsed && sel.rangeCount ? sel.getRangeAt(0) : null;
  const regions = [], events = [], scope = [];
  const clean = value => (value || '').replace(/\s+/g,' ').trim();
  let visited = 0, bytes = 0, links = 0;
  function read(node, depth) {
    if (++visited > 120000 || depth > 180) throw Error('limit');
    if (node.nodeType === 3) return node.nodeValue;
    if (node.nodeType !== 1) return '';
    const tag = node.localName;
    if (/^(script|style|template|noscript|title|iframe|object|embed|textarea|select|head|canvas|audio|video|input)$/.test(tag) ||
        node.hasAttribute('hidden') || node.hasAttribute('inert') || node.getAttribute('aria-hidden') === 'true') return '';
    const style = live ? getComputedStyle(node) : node.style;
    if (style && (style.display === 'none' || /^(hidden|collapse)$/.test(style.visibility) ||
        style.contentVisibility === 'hidden' || (style.opacity && Number(style.opacity)===0))) return '';
    if (tag==='img') return node.getAttribute('alt') || '';
    if (tag==='br') return ' ';
    const region = /^(main|article|section|nav|aside|header|footer)$/.test(tag);
    if (region) {
      if (regions.length>=1500) throw Error('limit');
      const id = regions.length+1;
      regions.push({id,tag,name:clean(node.getAttribute('aria-label')||node.id).slice(0,160)});
      scope.push(id);
    }
    const h = /^h[1-6]$/.test(tag);
    const anchor = tag==='a' && node.hasAttribute('href');
    let event;
    if (h || anchor) {
      if (events.length >= 7500 || (anchor && ++links>5000)) throw Error('limit');
      event = h ? {level:Number(tag[1])} : {
        href:node.getAttribute('href'), regions:scope.slice(), selected:!!range && range.intersectsNode(node)
      };
      events.push(event);
    }
    let text = '';
    if (tag==='details' && !node.hasAttribute('open')) {
      const summary=node.querySelector(':scope > summary');
      if (summary) text=read(summary,depth+1);
    } else {
      for (let child=node.firstChild;child;child=child.nextSibling) {
        const part = read(child,depth+1);
        if (text.length<=8192) text+=part.slice(0,8193);
      }
    }
    if (event) {
      event.text=clean(text)||clean(node.getAttribute('aria-label'))||clean(node.getAttribute('title'));
      bytes+=event.text.length+(event.href||'').length;
      if (bytes>3000000 || event.text.length>8192) throw Error('limit');
      if (h) {
        const r=regions[scope.at(-1)-1];
        if (r && !r.name) r.name=event.text.slice(0,160);
      }
    }
    if (region) scope.pop();
    return text;
  }
  try {
    if (live) read(root,0);
    else for (let child=root.firstChild;child;child=child.nextSibling) read(child,0);
    return {events,regions,selection:!!range,
      title:clean(live?document.title:root.querySelector('title')?.textContent).slice(0,512),
      source:live?location.href:'',base:live?document.baseURI:root.querySelector('base[href]')?.getAttribute('href')||''};
  } catch(e) { return {error:e.message==='limit'?'limit':'invalid'}; }
}
