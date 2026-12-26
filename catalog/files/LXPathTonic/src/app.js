'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const strings = 'LXPathTonic.language';
  const icons = {
    folder:'M3 7V5h7l3 3h8v11H3V7Z M3 11h18',
    upload:'M4 15v5h16v-5 M12 16V3 M7 8l5-5 5 5',
    download:'M4 16v4h16v-4 M12 3v12 M7 10l5 5 5-5',
    paste:'M8 5H5v16h14V5h-3 M9 3h6v4H9Z M9 12h6 M9 16h4',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.2c-1 1-2 1-2 2.5 M12 17v.1',
    shield:'M12 2 4 5v6q0 6 8 11 8-5 8-11V5Z M8.5 11.5l2.5 2.5 5-5',
    list:'M4 6h1m4 0h11 M4 12h1m4 0h11 M4 18h1m4 0h11',
    warn:'M10.5 4Q12 1.5 13.5 4l8 14q1 2-1.5 2H4q-2.5 0-1.5-2Z M12 9v4 M12 16.5v.1',
    conflict:'M7 4H3v16h4 M17 4h4v16h-4 M8 12h8 M6 10l2 2-2 2 M18 10l-2 2 2 2',
    ok:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6',
    refresh:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
    trash:'M3 6h18 M6 6l1 15h10l1-15 M9 6V3h6v3 M10 10v7m4-7v7',
    arrow:'M3 12h17m-6-6 6 6-6 6',
    caret:'m9 6 6 6-6 6',
    code:'M7 7l-5 5 5 5 M17 7l5 5-5 5 M14 4l-4 16',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5 M12 7.5v.1',
    file:'M6 3h8l5 5v13H6Z M14 3v6h5 M9 13h7 M9 17h5'
  };
  function glyph(name) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>';
  }
  document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=glyph(el.dataset.i));
  let lang = 'en', transient = false;
  try { if (localStorage.getItem(strings)==='zh-CN') lang = 'zh-CN'; }
  catch { transient = true; }
  const t = (key,args={}) => messages[lang][key].replace(/\{(\w+)\}/g, (_,k)=>args[k]);
  const sample = ['Audio/CON.wav','Audio/_CON.wav','Design/cover?.png','Docs/Budget.xlsx',
    'Docs/budget.xlsx','Notes/Cafe\u0301.md','Print/Final.','Photos/Harbor.jpg','Readme.txt'];
  const size = 50;
  let paths = [], rows = [], source, filter = 'all', current = 0, open = null;
  let busy = false, success = false;
  const conflicts = r => r.issues.some(c=>['case','alias','duplicate','overlap','suffix'].includes(c)) ||
    r.details.some(d=>d.peer !== null);
  const groups = {all:()=>true,risks:r=>r.issues.length>0,conflicts,clean:r=>!r.issues.length};
  const target = () => $('#target').value;
  const text = (el,value) => { el.textContent = value; };
  const node = (tag, cls, content) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (content !== undefined) text(el,content);
    return el;
  };
  function icon(name) {
    const el = node('i',name);
    el.innerHTML = glyph(name);
    return el;
  }
  function warn(el, key='') {
    el.hidden = !key;
    el.dataset.error = key;
    text(el,key ? t(key) : '');
  }
  function translate() {
    document.documentElement.lang = lang;
    document.title = 'LXPathTonic · '+t('title');
    for (const el of document.querySelectorAll('[data-t]')) text(el,t(el.dataset.t));
    for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label));
    $('#en').setAttribute('aria-pressed',lang === 'en');
    $('#zh').setAttribute('aria-pressed',lang === 'zh-CN');
    $('#search').placeholder = t('search');
    $('#json').title = t('json');
    $('#json').setAttribute('aria-label',t('json'));
    $('#csv').title = t('csvTitle');
    for (const el of document.querySelectorAll('[data-error]')) warn(el,el.dataset.error);
    render();
  }
  function language(next) {
    lang = next;
    try { localStorage.setItem(strings,lang); }
    catch { transient = true; }
    translate();
  }
  function readable(value) {
    return value.replace(/[\u0000-\u001f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,
      s=>'⟨U+'+s.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')+'⟩')
      .replace(/ +(?=[/\\]|$)/g, s=>'␠'.repeat(s.length));
  }
  function originalPath(row) {
    const code = node('code');
    const parts = row.original.split(source==='picked' ? /(\/)/ : /([/\\])/);
    const changes = new Set(row.details.filter(d=>d.code!=='suffix').map(d=>d.level));
    parts.forEach((part,index)=>{
      const shown = readable(part);
      if (index%2 || !changes.has(index/2+1)) code.append(shown);
      else if (/[<>:"\\|?*␠]|\.$/.test(shown)) {
        const pieces = shown.split(/([<>:"\\|?*]+|[.␠]+$)/);
        pieces.forEach((piece,n)=>code.append(n%2 ? node('mark','',piece) : piece));
      } else code.append(node('mark','',shown));
    });
    return code;
  }
  function points(value) {
    return Array.from(value,c=>'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')).join(' ');
  }
  function detailText(d) {
    return [d.level && t('level',{n:d.level}), d.peer && t('peer',{n:d.peer}), t(d.code+'Why')].filter(Boolean).join(' · ');
  }
  function explain(row) {
    const notes = row.details.map(detailText);
    if (!notes.length) notes.push(t('okWhy'));
    if (target()==='unknown') notes.push(t('notSure'));
    return notes;
  }
  function state(row) { return row.pending ? 'wait' : row.issues.length ? 'risks' : 'ok'; }
  function finding(row) {
    const first = row.issues[0];
    const key = first || (row.pending ? 'wait' : 'ok');
    const el = node('span','finding '+(first?'risk':row.pending?'pending':'good'));
    el.append(icon(first?'warn':row.pending?'info':'ok'),node('span','',t(key)));
    if (row.issues.length > 1) el.append(node('small','', '+'+(row.issues.length-1)));
    if (first && row.pending) el.append(node('small','verify',t('wait')));
    return el;
  }
  function entry(row) {
    const expanded = open===row.id;
    const card = node('div','entry');
    card.setAttribute('role','listitem');
    const button = node('button','grid line');
    button.setAttribute('aria-expanded',expanded);
    const prefix = node('span','number',String(row.id).padStart(2,'0'));
    prefix.append(node('span','sr', t(expanded?'hide':'expand',{n:row.id})));
    const from = node('span','from');
    const raw = source==='picked' ? row.original : row.original.replaceAll('\\','/');
    from.append(icon(row.folder?'folder':'file'),originalPath(row));
    const changed = row.suggestion !== raw;
    const to = node('code',!row.suggestion?'manual':changed?'changed':'same',
      row.suggestion || t('manual'));
    button.append(prefix,from,icon('arrow'),to,finding(row),icon('caret'));
    button.onclick = () => {
      open = expanded ? null : row.id;
      renderRows();
      const active = $('#row'+row.id);
      active.focus({preventScroll:true});
      active.scrollIntoView({block:'nearest'});
    };
    button.id = 'row'+row.id;
    card.append(button);
    if (expanded) {
      const detail = node('div','detail');
      const original = node('p','raw');
      original.append(node('strong','',t('original')), node('code','',readable(row.original)));
      detail.append(original);
      for(const s of explain(row)) detail.append(node('p','',s));
      if(row.issues.includes('unicode') && row.original!==row.original.normalize('NFC')) {
        const info = node('p','points');
        info.append(node('code','',points(row.original)+' → '+points(row.original.normalize('NFC'))));
        detail.append(info);
      }
      card.append(detail);
    }
    return card;
  }
  function renderRows() {
    const query = $('#search').value.normalize('NFC').toUpperCase();
    const filtered = rows.filter(r=>groups[filter](r) && (!query ||
      (r.original+'\n'+r.suggestion).normalize('NFC').toUpperCase().includes(query)));
    current = Math.max(0,Math.min(current, Math.ceil(filtered.length/size)-1));
    const a = current*size, b = Math.min(filtered.length,a+size);
    $('#results').replaceChildren(...filtered.slice(a,b).map(entry));
    $('#empty').hidden = !!filtered.length;
    $('#restore').hidden = !rows.length;
    text($('#empty p'),t(rows.length ? 'noMatch':'noInput'));
    $('.page').hidden = filtered.length<=size;
    $('#prev').disabled = !current;
    $('#next').disabled = b===filtered.length;
    text($('#range'),filtered.length ? t('range',{a:a+1,b,n:filtered.length}):'');
    $('.bottom').hidden = !filtered.length;
  }
  function note() {
    const normal = target()==='unknown'?'notSure':'more';
    text($('#note'), [t(success?'ready':normal), transient?t('unremembered'):''].filter(Boolean).join(' '));
  }
  function render() {
    text($('#source'),t(source));
    const total = rows.length, count = rows.filter(groups.risks).length;
    const stats = target()==='unknown' ? (total===1?'uncheckedOne':'unchecked') :
      count ? (total===1?'one':count===1?'single':'stats') : (total===1?'fineOne':'fine');
    $('.ledger').classList.toggle('large',total>=1000);
    const display = $('#stats');
    display.replaceChildren(icon(busy || !total || target()==='unknown'?'info':count?'warn':'ok'),
      node('span','',busy?t('busy'):!total?t('blank'):t(stats,{count,total})));
    $('#meter').style.setProperty('--portion',(total ? count/total*100 : 0)+'%');
    $('#meter').classList.toggle('none', !total);
    for (const id of Object.keys(groups)) {
      const btn = $('#'+id);
      text(btn.querySelector('b'),rows.filter(groups[id]).length);
      btn.setAttribute('aria-pressed',filter===id);
    }
    for(const btn of document.querySelectorAll('#csv,#json,#clear')) btn.disabled = busy || !total;
    for(const btn of document.querySelectorAll('#pick,#import,#paste,#sample,#check,#target')) btn.disabled = busy;
    renderRows();
    note();
  }

  function editor(show) {
    $('#editor').hidden = !show;
    $('#paste').setAttribute('aria-expanded',show);
    warn($('#inputError'));
    if(show) $('#paths').focus();
  }
  function reset() {
    $('#search').value = '';
    filter = 'all';
    current = 0;
    open = null;
  }
  function load(batch, origin) {
    paths = batch;
    source = origin;
    rows = PathReview.scan(paths, target(), source==='picked');
    success = false;
    $('#paths').value = source==='pasted' ? paths.join('\n') : '';
    editor(false);
    warn($('#error'));
    reset();
    render();
  }

  const maxBytes = 4*1024*1024;
  async function ingest(origin, files) {
    if (busy) return;
    const pasted = origin==='pasted', folder = origin==='picked';
    const error = pasted ? $('#inputError') : $('#error');
    warn(error);
    busy = true;
    render();
    try {
      await new Promise(resolve=>setTimeout(resolve,16));
      let batch;
      if (pasted) batch = PathReview.lines($('#paths').value);
      else if (folder) {
        if (files.length>20000) return warn(error,'tooBig');
        batch = files.map(f=>f.webkitRelativePath);
        if (batch.some(path=>!path)) return warn(error,'unavailable');
      } else {
        if (files.reduce((n,f)=>n+f.size,0)>maxBytes || files.length>20000) return warn(error,'tooBig');
        const decoder = new TextDecoder('utf-8',{fatal:true});
        batch = [];
        for(const file of files) {
          const chunk = decoder.decode(await file.arrayBuffer());
          if (chunk.includes('\0')) return warn(error,'bad');
          for(const line of PathReview.lines(chunk)) {
            batch.push(line);
            if(batch.length>20000) return warn(error,'tooBig');
          }
        }
      }
      if (!batch.length) return warn(error,'missing');
      if (batch.length>20000 || batch.some(p=>p.length>4096) ||
          batch.reduce((n,p)=>n+p.split(/[\\/]/).length,0)>120000 ||
          new TextEncoder().encode(batch.join('\n')).length>maxBytes) return warn(error,'tooBig');
      load(batch,origin);
    } catch { warn(error,'bad'); }
    finally {
      busy = false;
      render();
      if (!error.hidden) error.scrollIntoView({block:'nearest'});
      else { $('#heading').focus({preventScroll:true}); $('.review').scrollIntoView({block:'nearest'}); }
    }
  }

  function exportAll(format) {
    const headers = ['number','kind','original','suggestion','finding','state','details','destination'].map(k=>t(k));
    const matrix = rows.map(r=>[r.id,t(r.folder?'dir':'file'),r.original,r.suggestion,
      r.issues.map(k=>t(k)).join(' / ') || t('clean'),t(state(r)),explain(r).join(' '),
      target()==='unknown'?t('unknown'):'Windows']);
    const csv = format==='csv';
    const output = csv ? PathReview.csv([headers,...matrix]) :
      JSON.stringify(matrix.map(row=>Object.fromEntries(headers.map((h,i)=>[h,row[i]]))),null,2);
    const blob = new Blob([output],{type:csv?'text/csv;charset=utf-8':'application/json'});
    const link = node('a');
    link.download='LXPathTonic.'+format;
    link.href=URL.createObjectURL(blob);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    success = true;
    note();
  }

  $('#heading').tabIndex = -1;
  $('#en').onclick = ()=>language('en');
  $('#zh').onclick = ()=>language('zh-CN');
  $('#guide').onclick = ()=>{
    const help = $('#help');
    help.hidden = !help.hidden;
    $('#guide').setAttribute('aria-expanded',!help.hidden);
    if (!help.hidden) help.scrollIntoView({block:'start'});
  };
  $('#closeHelp').onclick = ()=>{ $('#guide').click(); $('#guide').focus(); };
  $('#sample').onclick = ()=>load(sample,'example');
  $('#clear').onclick = ()=>load([],'blank');
  $('#paste').onclick = ()=>editor($('#editor').hidden);
  $('#cancel').onclick = ()=>{ editor(false); $('#paste').focus(); };
  $('#paths').onpaste = event=>{
    const value = event.clipboardData?.getData('text/plain');
    if (!value || value.length < 8192) return;
    // Avoid a separate editing operation for every line in a large list.
    event.preventDefault();
    const box = event.currentTarget;
    box.setRangeText(value,box.selectionStart,box.selectionEnd,'end');
  };
  $('#paths').onkeydown = e=>{
    if(e.key==='Escape') $('#cancel').click();
    if(e.key==='Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('#check').click(); }
  };
  $('#check').onclick = ()=>ingest('pasted');
  $('#pick').onclick = ()=>{
    if ('webkitdirectory' in $('#folder')) $('#folder').click();
    else warn($('#error'),'unavailable');
  };
  $('#import').onclick = ()=>$('#files').click();
  for(const id of ['files','folder']) $('#'+id).onchange = e=>{
    const files = Array.from(e.target.files);
    e.target.value='';
    if(files.length) ingest(id==='files'?'imported':'picked',files);
  };
  $('#target').onchange = ()=>{
    success = false;
    rows = PathReview.scan(paths,target(),source==='picked');
    render();
  };
  for(const id of Object.keys(groups)) $('#'+id).onclick = ()=>{
    filter = id; current = 0; open = null;
    render();
  };
  $('#search').oninput = ()=>{ current = 0; open = null; renderRows(); };
  $('#restore').onclick = ()=>{ reset(); render(); $('#search').focus(); };
  function move(delta) {
    current += delta;
    open = null;
    renderRows();
    $('.entry button').focus();
  }
  $('#prev').onclick = ()=>move(-1);
  $('#next').onclick = ()=>move(1);
  $('#csv').onclick = ()=>exportAll('csv');
  $('#json').onclick = ()=>exportAll('json');
  load(sample,'example');
  translate();
})();
