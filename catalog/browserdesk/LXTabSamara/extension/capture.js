'use strict';
// Executed once, in the isolated world of the granted top-level document.
function readAnchors(doc = document) {
  if (doc === document && !['http:', 'https:'].includes(location.protocol)) return null;
  const selection = doc.getSelection();
  const selected = !!selection && !selection.isCollapsed;
  const rows = [];
  for (const a of doc.links) {
    if (a.localName !== 'a' || (selected && !selection.containsNode(a, true))) continue;
    if (rows.length >= 2000) return {overflow:true};
    const href = a.getAttribute('href');
    const url = href && href.length <= 2048 ? href : '';
    const title = (a.getAttribute('aria-label') || a.textContent || '').trim().replace(/\s+/g,' ').slice(0,160);
    rows.push({url,title});
  }
  return {selected,rows,base:doc.baseURI};
}
