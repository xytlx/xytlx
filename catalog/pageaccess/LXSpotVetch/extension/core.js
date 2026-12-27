(() => {
  'use strict';
  function adjustment(mode, saved, actual, scroll) {
    const delta = actual - saved;
    return mode === 'held' && Math.abs(delta) >= 0.75 ? Math.max(0, scroll + delta) : null;
  }
  function language(value) {
    return value === 'zh-CN' ? value : 'en';
  }
  function lines(value) {
    if (value.length > 20000) throw new RangeError('large');
    const rows = value.split(/\r\n?|\n/).filter(line => line.trim());
    if (!rows.length) throw new Error('empty');
    if (rows.length > 200) throw new RangeError('large');
    return rows;
  }
  // Only adjust the residual displacement. Chromium may already have compensated.
  function rootFor(node) {
    for (let p=node.parentElement; p && p!==document.body; p=p.parentElement) {
      if (/^(auto|scroll|overlay)$/.test(getComputedStyle(p).overflowY) &&
          p.scrollHeight > p.clientHeight + 1) return p;
    }
    return document.scrollingElement;
  }
  function watch(node, notify, root = rootFor(node)) {
    const main = root === document.scrollingElement;
    const area = main ? window : root;
    const top = el => el.getBoundingClientRect().top - (main ? 0 : root.getBoundingClientRect().top + root.clientTop);
    const saved = top(node);
    let expected = root.scrollTop;
    let mode = 'held', count = 0, frame = 0, refresh = false, first = null;
    const seen = new WeakSet();
    const pending = new Set();
    // Keep a bounded fallback list in case a site replaces the newest entry.
    const available = new Set();
    let atJump = 0;
    function findFirst() {
      first=null;
      for (const item of available) {
        if (!root.contains(item) || !(item.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) {
          available.delete(item);
          continue;
        }
        if (!first || (item.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING)) first=item;
      }
    }
    const abort = new AbortController();
    const listen = (el, type, fn) => el.addEventListener(type, fn, {
      passive:true, capture:true, signal:abort.signal
    });
    const emit = () => notify({mode, count, saved, node, root, first});
    const live = () => root.isConnected && root.contains(node) && node.getClientRects().length > 0;
    const move = y => {
      root.scrollTo({top:y, behavior:'instant'});
      expected = root.scrollTop;
    };
    function cleanup() {
      cancelAnimationFrame(frame);
      abort.abort();
      resize.disconnect();
      changes.disconnect();
      available.clear();
      pending.clear();
    }
    function valid() {
      if (mode === 'off' || mode === 'lost') return false;
      if (live()) return true;
      cleanup();
      mode='lost';
      first=null;
      emit();
      return false;
    }
    // Track earlier siblings on the path to the scroll root, including a
    // picture that changes height without adding a new element.
    function observeSizes() {
      resize.disconnect();
      resize.observe(root);
      let budget=256;
      for (let p=node; p && p!==root; p=p.parentElement) {
        resize.observe(p);
        for (let s=p.previousElementSibling; s && budget>0; s=s.previousElementSibling, budget--)
          resize.observe(s);
      }
    }
    function correct() {
      if (!valid() || mode!=='held') return;
      const y=adjustment(mode,saved,top(node),root.scrollTop);
      if (y!==null) move(y);
      expected=root.scrollTop;
    }
    function flush() {
      frame=0;
      if (!valid()) return;
      if (refresh) { observeSizes(); refresh=false; }
      for (const el of pending) {
        if (!root.contains(el) || seen.has(el) || el.contains(node) ||
            !(el.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        const box=el.getBoundingClientRect();
        if (!box.width || !box.height || box.top>=node.getBoundingClientRect().top ||
            /^(fixed|absolute)$/.test(getComputedStyle(el).position)) continue;
        seen.add(el);
        count++;
        available.add(el);
        if (available.size>512) available.delete(available.values().next().value);
      }
      pending.clear();
      if (mode!=='visiting') findFirst();
      correct();
      emit();
    }
    function queue() {
      if (!frame) frame=requestAnimationFrame(flush);
    }
    const resize=new ResizeObserver(correct);
    const changes=new MutationObserver(records=>{
      if (!node.isConnected || !root.isConnected) return queue();
      let relevant=false;
      for (const rec of records) {
        if (!root.contains(rec.target) || rec.target===node) continue;
        if (!rec.target.contains(node)) {
          if (rec.target.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) relevant=true;
          continue;
        }
        relevant=refresh=true;
        for (const el of rec.addedNodes) {
          if (el.nodeType===1 && !el.matches('img,source,picture,script,style,link,br,lx-spot-vetch'))
            pending.add(el);
        }
      }
      if (relevant) queue();
    });
    function pause() {
      if (mode==='held') { mode='paused'; emit(); }
    }
    function resume() {
      if (!valid()) return;
      mode='held';
      correct();
      emit();
    }
    function jump() {
      if (!valid() || !first || !root.contains(first)) return;
      atJump=count;
      available.clear();
      mode='visiting';
      move(root.scrollTop+top(first));
      emit();
    }
    function back() {
      if (mode==='visiting') { count-=atJump; findFirst(); }
      resume();
    }
    function stop() {
      cleanup();
      mode='off';
      first=null;
    }
    observeSizes();
    changes.observe(document.documentElement,{subtree:true,childList:true});
    listen(area,'load',e=>{if(e.target instanceof HTMLImageElement) queue()});
    listen(area,'wheel',e=>{if (!e.ctrlKey && e.deltaY) pause()});
    listen(area,'touchmove',pause);
    listen(area,'keydown',e=>{
      if (e.target.closest?.('input,textarea,select,button,[contenteditable],lx-spot-vetch')) return;
      if (['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key)) pause();
    });
    listen(area,'scroll',e=>{
      if (mode!=='held' || (main ? e.target!==document : e.target!==root)) return;
      if (Math.abs(root.scrollTop-expected)<0.75) return;
      // Native anchoring changes scrollTop but leaves the selected item still.
      if (Math.abs(top(node)-saved)<0.75) { expected=root.scrollTop; return; }
      pause();
    });
    emit();
    return {stop,pause,resume,jump,back,mode:()=>mode};
  }
  const api={adjustment,language,lines,rootFor,watch};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.SpotVetch = api;
})();
