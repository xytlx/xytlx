'use strict';
(() => {
  const host = acquireVsCodeApi();
  const app = document.getElementById('app');
  let data, query = '', selected, lastGeneration, root, collapsed = new Set();
  const limits = new Map();
  const post = (type, extra) => host.postMessage({ type, ...extra });
  const el = (tag, cls, ...children) => {
    const node = document.createElement(tag);
    node.className = cls;
    node.append(...children);
    return node;
  };
  const span = (cls, text) => el('span', cls, text);
  function button(id, cls, title, click, disabled = false) {
    const node = el('button', cls, title);
    node.id = id;
    node.type = 'button';
    node.disabled = disabled;
    node.onclick = click;
    return node;
  }

  const symbols = { added: '+', existing: '=', resolved: '✓', current: '!' };
  function location(d) { return d.file ? d.file + ':' + (d.line + 1) + ':' + (d.column + 1) : d.project; }

  function render(reset = false) {
    const t = data.text;
    const focus = document.activeElement.id;
    const cursor = document.activeElement.selectionStart;
    const scroll = document.querySelector('.list')?.scrollTop || 0;
    const detailScroll = document.querySelector('.detail')?.scrollTop || 0;
    const pageScroll = document.scrollingElement.scrollTop;
    document.documentElement.lang = data.language;
    const logo = el('img','logo');
    logo.src = app.dataset.icon;
    logo.alt = '';
    const language = el('div','language');
    language.setAttribute('role','group');
    language.setAttribute('aria-label', t.lang);
    for (const [id, label] of [['en','English'],['zh-CN','简体中文']]) {
      const option = button(id,'',label,()=>post('language',{value:id}));
      option.lang = id;
      option.setAttribute('aria-pressed', String(id === data.language));
      language.append(option);
    }
    const top = el('header','top',logo, el('h1','', 'LXTypeHeron'), language);
    const action = el('div','actions');
    if (data.hasFolder) {
      const config = button('choose','choose',data.config ? data.root + ' / ' + data.config : t.choose,
        () => post('choose'),data.saving);
      config.title = t.choose + (data.config ? ' · ' + config.textContent : '');
      action.append(config);
    }
    if (data.config) action.append(button('check','primary',data.busy ? t.cancel : t.check,
      ()=>post(data.busy ? 'cancel' : 'check'),data.saving));
    const heading = el('div','heading',el('h2','', t.subtitle), action);
    const info = el('div','info');
    const s = data.stats;
    if (s) {
      for (const [name,value] of [[t.files,s.files],[t.projects,s.projects],[t.edits,s.edits],
        [t.duration,(s.elapsed / 1000).toFixed(2) + ' s']]) {
        info.append(el('span','stat',name,el('b','',String(value))));
      }
    }
    const alert = el('div','alerts');
    alert.setAttribute('role','status');
    for (const msg of [data.temporary && t.storage, data.badBase && t.badBase, data.busy ? t.checking :
      data.error ? t[data.error] : data.notice && t[data.notice], !data.busy && s?.reason && t[s.reason]]) {
      if (msg) alert.append(el('div','alert', msg));
    }
    app.replaceChildren(top,heading);
    if (s) app.append(info);
    app.append(alert);
    if (!s && !data.baseline) {
      if (!data.busy && !data.error) app.append(el('p','blank',data.config ? t.refresh : data.hasFolder ? t.pick : t.none));
      restore(); return;
    }
    const date = data.baseline && new Date(data.baseline).toLocaleString(data.language,
      { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });
    const bar = el('div','bar',span('baseline', date ? t.baseline + ' · ' + date : t.noBase));
    bar.append(button('save','secondary',date ? t.replace : t.save,()=>post('save'),!data.canSave || data.saving));
    if (date || data.badBase) bar.append(button('clear','quiet',t.clear,()=>post('clear'),data.busy || data.saving));
    app.append(bar);
    if (!s) { restore(); return; }
    const search = el('input','search');
    search.id = 'search';
    search.type = 'search';
    search.placeholder = t.search;
    search.setAttribute('aria-label',t.search);
    search.value = query;
    search.oninput = () => { query = search.value; render(true); };
    const list = el('div','list');
    const groups = [];
    const filter = query.trim().toLowerCase();
    for (const [kind, items] of Object.entries(data.groups)) {
      const matches = items.filter(d =>
        !filter || [d.file, 'TS'+d.code, d.message].join(' ').toLowerCase().includes(filter));
      groups.push({kind, items, matches});
    }
    const visible = groups.filter(g=>!collapsed.has(g.kind)).flatMap(g=>g.matches.slice(0,limits.get(g.kind)||80));
    const token = d => d.id ? d.id + '/' + d.line + '/' + d.column : String(d.index);
    const active = visible.find(d => token(d) === selected) || visible[0];
    if (active) selected = token(active);
    const detail = el('section','detail');
    detail.setAttribute('aria-label',t.detail);
    for (const {kind,items,matches} of groups) {
      const expanded = !collapsed.has(kind);
      const title = kind === 'current' && (data.stale || s.reason) ? (data.stale ? t.previous : t.partial) : t[kind];
      const header = button(kind, 'group ' + kind, span('symbol', symbols[kind]), ()=>{
        if (expanded) collapsed.add(kind);
        else collapsed.delete(kind);
        render();
      });
      header.setAttribute('aria-expanded',String(expanded));
      header.append(span('name',title),span('count',filter ? matches.length + ' / ' + items.length : String(items.length)));
      list.append(header);
      if (!expanded) continue;
      const limit = limits.get(kind)||80;
      for (const [i,d] of matches.slice(0,limit).entries()) {
        const loc = span('location', location(d));
        loc.title = loc.textContent;
        const row = button(kind + i,'row',el('span','rowtop',span('code','TS'+d.code),loc),()=>{
          selected = token(d);
          render();
          document.querySelector('.detail').scrollTop = 0;
        });
        row.append(span('message', d.message || t.old));
        row.setAttribute('aria-pressed', String(active === d));
        row.ondblclick = () => open(d);
        list.append(row);
      }
      if (matches.length > limit) list.append(button('more'+kind,'quiet',t.more,()=>{
        limits.set(kind,limit+80); render();
      }));
    }
    function open(d) {
      if (d.file && !d.id && !data.stale && !data.busy) post('open',{ index:d.index, generation:data.generation });
    }
    if (active) {
      const d = active;
      const target = d.id ? t.old : d.warning ? t.warning : t.error;
      const meta = el('div','meta',span('issueCode','TS' + d.code),span('severity',target));
      if (d.file && !d.id) meta.append(button('open','secondary', t.open + ' ↗',()=>open(d),data.stale || data.busy));
      detail.append(meta, el('h3','', d.message || t.gone),el('div','path', location(d)));
      if (d.context?.lines.length) {
        const code = el('pre','context');
        code.setAttribute('aria-label', t.source);
        for (const [i,line] of d.context.lines.entries()) {
          const n = d.context.first + i;
          const text = el('code','');
          if (n === d.line && d.length) text.append(line.slice(0,d.column),
            el('mark','',line.slice(d.column,d.column + d.length)),line.slice(d.column + d.length));
          else text.textContent = line;
          code.append(el('div', n === d.line ? 'hit' : '', span('number',String(n+1)),text));
        }
        detail.append(code);
      }
      if (d.project) detail.append(el('div','project',t.project,span('',d.project)));
    } else if (filter && !groups.some(g=>g.matches.length)) {
      detail.append(el('p','',t.empty),button('reset','secondary',t.clearFilter,()=>{ query=''; render(true); }));
    } else if (!groups.some(g=>g.items.length)) {
      detail.append(el('p','',s.reason ? t.partial : data.stale ? t.previous : t.zero));
    }
    const pane = el('section','pane',search,list);
    app.append(el('div','work',pane,detail));
    restore();
    function restore() {
      const node = focus && document.getElementById(focus);
      if (node) {
        node.focus({preventScroll:true});
        if (focus === 'search') node.setSelectionRange(cursor,cursor);
      }
      if (!reset) {
        const target = document.querySelector('.list');
        if (target) target.scrollTop = scroll;
        const other = document.querySelector('.detail');
        if (other) other.scrollTop = detailScroll;
      }
      document.scrollingElement.scrollTop = pageScroll;
    }
  }

  document.addEventListener('keydown',e=>{
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      const search = document.getElementById('search');
      if (search) { e.preventDefault(); search.select(); }
    }
    if (e.key === 'Enter' && e.target.classList.contains('row') && e.ctrlKey) {
      e.preventDefault(); document.getElementById('open')?.click();
    }
    if (e.key === 'Escape' && data?.busy) post('cancel');
  });
  window.addEventListener('message',event=>{
    data = event.data;
    const next = data.root + '/' + data.config;
    if (next !== root) { query=''; collapsed.clear(); limits.clear(); root=next; }
    const reset = lastGeneration !== data.generation;
    if (reset) { selected = null; lastGeneration = data.generation; }
    render(reset);
  });
  post('ready');
})();
