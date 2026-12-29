'use strict';

// Inject only this self-contained reader into the isolated world of the main frame.
// For offline input, root is the contents of an unattached HTML template.
function collectImages(scope, root = document) {
  const live = scope !== 'html';
  const selection = scope === 'selection' ? window.getSelection() : null;
  if (scope === 'selection' && (!selection || selection.isCollapsed)) return {error:'selection'};
  const range = selection?.getRangeAt(0);
  if (live && !/^https?:$/.test(location.protocol)) return {error:'restricted'};
  const images = [];
  const base = live ? document.baseURI : '';
  let budget = 2000000, seen = 0;
  function read(value) {
    budget -= value?.length || 0;
    if (budget < 0) throw Error('limit');
    return value;
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  try {
    for (let img; (img = walker.nextNode());) {
      if (++seen > 100000) return {error:'limit'};
      if (img.localName !== 'img' || img.closest('noscript')) continue;
      // Selection.containsNode(..., true) may count an adjacent sibling at the end boundary.
      if (range && !range.intersectsNode(img)) continue;
      if (scope === 'viewport') {
        const r = img.getBoundingClientRect();
        if (!r.width || !r.height || r.left >= innerWidth || r.top >= innerHeight ||
            r.bottom <= 0 || r.right <= 0 || !img.checkVisibility({visibilityProperty:true,opacityProperty:true})) continue;
      }
      if (images.length >= 500) return {error:'limit'};
      const attr = key => read(img.getAttribute(key));
      const sets = [];
      if (img.parentElement?.localName === 'picture') {
        for (let node = img.parentElement.firstElementChild; node && node !== img; node = node.nextElementSibling) {
          if (++seen > 100000) return {error:'limit'};
          if (node.localName !== 'source' || !node.hasAttribute('srcset')) continue;
          if (sets.length >= 100) return {error:'limit'};
          sets.push({kind:'picture',text:read(node.getAttribute('srcset')),
            media:read(node.getAttribute('media')),type:read(node.getAttribute('type'))});
        }
      }
      if (img.hasAttribute('srcset')) sets.push({kind:'srcset',text:attr('srcset')});
      const dimension = key => {
        const raw = attr(key);
        return /^[0-9]{1,8}$/.test(raw) ? Number(raw) : null;
      };
      // Keep inline payloads out of the popup even for very large data URLs.
      const address = raw => raw && /^\s*(?:data|blob):/i.test(raw) ? '' : read(raw);
      images.push({src:address(img.getAttribute('src')),current:live ? address(img.currentSrc) : '',
        alt:attr('alt'),declared:[dimension('width'),dimension('height')],
        natural:live && img.naturalWidth ? [img.naturalWidth,img.naturalHeight] : null, sets});
    }
    return {base,images};
  } catch { return {error:'limit'}; }
}

function httpUrl(value, base) {
  if (!value?.trim()) return null;
  try {
    const u = new URL(value.trim(),base || undefined);
    if (/^https?:$/.test(u.protocol) && !u.username && !u.password) return u.href;
  } catch { /* Malformed or unresolved. */ }
  return null;
}

// A comma can belong to the URL. Only trailing commas and descriptor delimiters
// separate candidates. Keep descriptors as written, without guessing a pixel size.
function* candidates(text) {
  const space = c => /[\t\n\f\r ]/.test(c);
  let i = 0;
  while (i < text.length) {
    while (i < text.length && (space(text[i]) || text[i] === ',')) i++;
    const start = i;
    while (i < text.length && !space(text[i])) i++;
    let url = text.slice(start,i);
    if (!url) return;
    if (url.endsWith(',')) {
      let end = url.length;
      while (end && url[end-1] === ',') end--;
      yield [url.slice(0,end),''];
      continue;
    }
    const mark = i;
    let depth = 0;
    while (i < text.length && (depth || text[i] !== ',')) {
      if (text[i] === '(') depth++;
      else if (text[i] === ')' && depth) depth--;
      i++;
    }
    const d = text.slice(mark,i++).trim();
    const n = Number(d.slice(0,-1));
    const valid = !d || (Number.isFinite(n) && (
      (/^\d+w$/.test(d) && n > 0) ||
      (/^(?:\d+|\d*\.\d+)(?:[eE][+-]?\d+)?x$/.test(d) && n >= 0)
    ));
    yield [valid ? url : '',d];
  }
}

function resolveImages({base, images}) {
  const rows = [];
  if (base && !httpUrl(base)) throw Error('base');
  let missing = 0, skipped = 0, budget = 4000000;
  images.forEach((img,index) => {
    function add(kind,raw,descriptor='',info={}) {
      const url = httpUrl(raw,base);
      if (!url) {
        if (!base && httpUrl(raw,'https://relative.invalid/')) missing++;
        else skipped++;
        return;
      }
      budget -= url.length + (img.alt?.length || 0) + (info.media?.length || 0) +
        (info.type?.length || 0) + descriptor.length;
      if (rows.length >= 1500 || budget < 0) throw Error('limit');
      rows.push({image:index+1,kind,url,descriptor,alt:img.alt,declared:img.declared,
        natural:kind === 'currentSrc' ? img.natural : null,media:info.media||null,type:info.type||null});
    }
    if (img.current) add('currentSrc',img.current);
    if (img.src != null) add('src',img.src);
    for (const set of img.sets || []) {
      for (const [url,d] of candidates(set.text)) add(set.kind,url,d,set);
    }
  });
  return {rows,missing,skipped};
}

if (typeof module !== 'undefined') module.exports = {resolveImages,httpUrl,candidates};
