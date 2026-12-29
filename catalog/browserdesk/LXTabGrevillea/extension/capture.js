'use strict';
// Runs only on Add or Locate, in the browser's isolated world in the top document.
function readPage(limit, check) {
  if (!/^https?:$/.test(location.protocol) || !document.body ||
      !['text/html','application/xhtml+xml'].includes(document.contentType) ||
      document.designMode === 'on') return {error:'blocked'};
  const omit = 'script,style,template,noscript,form,button,label,fieldset,output,input,textarea,select,option,datalist,iframe,object,embed,canvas,video,audio,svg,[hidden],[inert],[aria-hidden="true"],[role~="form" i],[role~="textbox" i],[role="searchbox"],[role="combobox"],[role="spinbutton"],[role="listbox"]';
  let text = '', boundary = false, visited = 0, tooLarge = false;
  const spans = [];
  function walk(node, depth) {
    if (++visited > 60000 || depth > 150) { tooLarge = true; return; }
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.length) return;
      if (node.length > limit) { tooLarge = true; return; }
      const range = document.createRange();
      range.selectNodeContents(node);
      if (!range.getClientRects().length) return;
      const raw = node.data;
      if (boundary && !raw.trim()) return;
      if (boundary && text.length) text += '\n';
      boundary = false;
      // Keep original offsets. Collapsible whitespace maps to its full source span.
      const normal = !/pre|break-spaces/.test(getComputedStyle(node.parentElement).whiteSpace);
      const str = normal ? raw.replace(/[\t\n\r\f ]+/g,' ') : raw;
      if (check) spans.push({node, from:text.length, to:text.length+str.length, normal});
      text += str;
      if (text.length > limit) tooLarge = true;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches(omit) || node.isContentEditable || node.tagName === 'BR') {
      boundary = true;
      return;
    }
    const css = getComputedStyle(node);
    if (css.display === 'none' || css.visibility !== 'visible' || css.opacity === '0' ||
        css.contentVisibility === 'hidden' || css.fontSize === '0px' ||
        css.color === 'rgba(0, 0, 0, 0)' ||
        (css.overflow === 'hidden' && (!node.clientWidth || !node.clientHeight) && css.display !== 'inline')) {
      boundary = true;
      return;
    }
    const block = !['inline','contents','inline-block'].includes(css.display);
    if (block) boundary = true;
    for (const child of node.childNodes) {
      walk(child,depth+1);
      if (tooLarge) break;
    }
    if (block) boundary = true;
  }
  walk(document.body,0);
  if (tooLarge) return {error:'large'};
  if (!text.trim()) return {error:'emptyPage'};
  if (!check) return {text,title:document.title.slice(0,180) || location.hostname};
  if (text !== check.text) return {error:'stale'};
  const first = spans.find(x=>x.from<=check.start && check.start<x.to);
  const last = spans.find(x=>x.from<check.end && check.end<=x.to);
  if (!first || !last) return {error:'stale'};
  function offset(span, position) {
    const local=position-span.from;
    if (!span.normal || local===0) return local;
    let i=0;
    for (const m of span.node.data.matchAll(/[\t\n\r\f ]+|[^\t\n\r\f ]/g)) {
      if (++i===local) return m.index+m[0].length;
    }
    return span.node.length;
  }
  const range=document.createRange();
  range.setStart(first.node,offset(first,check.start));
  range.setEnd(last.node,offset(last,check.end));
  const selection=window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  first.node.parentElement.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  const box=range.getBoundingClientRect();
  window.scrollBy({top:box.top+box.height/2-innerHeight/2,behavior:'instant'});
  return {located:true};
}
