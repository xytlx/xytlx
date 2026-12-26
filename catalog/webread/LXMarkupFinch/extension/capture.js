'use strict';
// Self-contained for scripting.executeScript in the top frame's isolated world.
function captureFinch(jump = null, root = document) {
  const explicit = 'pre,code,[role="code"],.code-block,.codeblock,[data-code-block],div.hljs';
  const selectors = explicit+',div[class*="language-"],div[data-lang],div[data-language],div.code,div.highlight,div.sourceCode';
  const excluded = 'form,input,textarea,select,option,button,script,style,noscript,template,iframe,object,embed,svg,canvas,'+
    '[hidden],[inert],[aria-hidden="true" i],[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"],'+
    '[contenteditable]:not([contenteditable="false" i]),.CodeMirror,.cm-editor,.monaco-editor,.ace_editor,.sr-only,.visually-hidden';
  const gutters = '.lineno,.linenos,.line-number,.line-numbers-rows,.hljs-ln-numbers,.gutter,[data-line-number-label]';
  const blocks = [], processed = new Set();
  let budget=1000000, nodes=60000;
  const styles=new WeakMap();
  function style(el) {
    if (!styles.has(el)) styles.set(el,getComputedStyle(el));
    return styles.get(el);
  }
  function eligible(el) {
    if (el.matches(excluded) || el.isContentEditable) return false;
    const s=style(el);
    if (s.display==='none' || s.visibility!=='visible' || +s.opacity===0 || s.contentVisibility==='hidden' ||
        s.clipPath!=='none' || s.clip!=='auto' || /opacity\(0(?:%|\.0*)?\)/.test(s.filter) ||
        /^-\d{3,}/.test(s.textIndent) || s.transform==='matrix(0, 0, 0, 0, 0, 0)') return false;
    if (s.display!=='contents' && s.display!=='inline') {
      const rect=el.getBoundingClientRect();
      if ((s.overflowX!=='visible' && rect.width<1) || (s.overflowY!=='visible' && rect.height<1)) return false;
      if ((s.position==='fixed'||s.position==='absolute') && (rect.right+scrollX<=0 || rect.bottom+scrollY<=0 ||
          (s.position==='fixed' && (rect.left>=innerWidth||rect.top>=innerHeight)))) return false;
    }
    return true;
  }
  function visibleText(node) {
    const parent=node.parentElement;
    const s=style(parent);
    if (parseFloat(s.fontSize)===0 || /^rgba\(.*,\s*0\)$/.test(s.webkitTextFillColor || s.color) ||
        s.webkitTextSecurity && s.webkitTextSecurity!=='none') return false;
    const r=document.createRange();
    r.selectNodeContents(node);
    const box=r.getBoundingClientRect();
    if (!box.height || box.right+scrollX<=0 || box.bottom+scrollY<=0) return false;
    for (let p=parent;p;p=p.parentElement) {
      const cs=style(p);
      if (/^(hidden|clip)$/.test(cs.overflowY) || /^(hidden|clip)$/.test(cs.overflowX)) {
        const bounds=p.getBoundingClientRect();
        if ((/^(hidden|clip)$/.test(cs.overflowY) && (box.top>=bounds.bottom || box.bottom<=bounds.top)) ||
            (/^(hidden|clip)$/.test(cs.overflowX) && (box.left>=bounds.right || box.right<bounds.left))) return false;
      }
    }
    return true;
  }
  function label(el) {
    const tag=el.getAttribute('data-language') || el.getAttribute('data-lang') ||
      el.className.match?.(/(?:^|\s)(?:language-|lang-|highlight-source-)([\w+#.-]+)/i)?.[1] ||
      el.className.match?.(/(?:^|\s)(javascript|typescript|python|java|html|css|bash|sql|ruby|rust|json|yaml|shell|cpp|csharp|go|js|ts)(?=\s|$)/i)?.[1];
    return /^[\w+#.-]{1,48}$/.test(tag||'') ? tag : '';
  }
  if (document.designMode==='on') return {blocks};
  const candidates=root.querySelectorAll(selectors);
  if (candidates.length>8000) return {error:'limit'};
  try {
    for (const el of candidates) {
      let skip=false;
      for(let p=el;p;p=p.parentElement) {
        if (processed.has(p) || !eligible(p) || (p.tagName==='DETAILS' && !p.open && !p.querySelector(':scope > summary')?.contains(el))) {
          skip=true; break;
        }
      }
      if (skip) continue;
      // Language switchers also use language-* classes. Require preformatted layout
      // before accepting a generic container without explicit code semantics.
      if (!el.matches(explicit) && !/^(pre|pre-wrap|break-spaces)$/.test(style(el).whiteSpace)) continue;
      if (!el.matches('pre,code') && el.querySelector('pre')) continue;
      processed.add(el);
      let language=label(el), marked=false;
      const raw=[], clean=[];
      function walk(node, gutter, depth) {
        if (--nodes<0 || depth>100) throw Error('limit');
        if (node.nodeType===Node.TEXT_NODE) {
          if (!visibleText(node)) return;
          if ((budget-=node.length)<0) throw Error('limit');
          raw.push(node.data);
          if (!gutter) clean.push(node.data);
          return;
        }
        if (node.nodeType!==Node.ELEMENT_NODE || !eligible(node)) return;
        if (node.tagName==='DETAILS' && !node.open) return;
        if (node.tagName==='BR') {raw.push('\n'); if (!gutter) clean.push('\n');return;}
        if (node.matches('code') && label(node)) language=label(node);
        const number=node.matches(gutters);
        marked ||= number;
        const row=node!==el && !gutter && !number && /^(block|table-row|list-item|flex|grid)$/.test(style(node).display);
        if (row && raw.length && !raw.at(-1).endsWith('\n')) {raw.push('\n');clean.push('\n');}
        for(const child of node.childNodes) walk(child,gutter||number,depth+1);
        if (row) {raw.push('\n');clean.push('\n');}
      }
      walk(el,false,0);
      if (raw.at(-1)==='\n' && el.lastElementChild && style(el.lastElementChild).display==='block' && el.lastChild===el.lastElementChild) {
        raw.pop();clean.pop();
      }
      const text=raw.join('').replace(/\r\n?/g,'\n');
      if (!text.trim()) continue;
      if (!language && el.parentElement && el.parentElement!==document.body) language=label(el.parentElement);
      const block={language,raw:text};
      if (marked) block.clean=clean.join('').replace(/\r\n?/g,'\n');
      if (jump && blocks.length===jump.index) {
        if (jump.raw!==text || jump.language!==language) return false;
        el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
          el.animate([{outline:'3px solid #079b83'},{outline:'3px solid transparent'}],{duration:1700});
        return true;
      }
      blocks.push(block);
      if (blocks.length>300) throw Error('limit');
    }
  } catch { return jump ? false : {error:'limit'}; }
  return jump ? false : {blocks};
}
