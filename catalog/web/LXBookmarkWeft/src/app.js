(() => {
  const $ = id => document.getElementById(id);
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const shapes = {
    upload:'M4 15v5h16v-5M12 16V3M7 8l5-5 5 5',
    save:'M4 15v5h16v-5M12 3v12M7 10l5 5 5-5',
    refresh:'M4 11a8 8 0 1 1 2 7M4 4v7h7',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17h.01',
    search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',
    x:'M6 6l12 12M18 6 6 18', left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
    file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h5',
    folder:'M2.5 6q0-2 2-2h5l2.5 3h7.5q2 0 2 2v9q0 2-2 2h-15q-2 0-2-2zM3 10h18',
    copy:'M8 8h12v13H8zM4 16V3h12',
    shield:'M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5zM8 12l3 3 5-6',
    all:'M6 3h12q1 0 1 1v17l-7-4.5L5 21V4q0-1 1-1z',
    mark:'M6 2h12q2 0 2 2v16q0 2-1.8 1L12 17l-6.2 4Q4 22 4 20V4q0-2 2-2z',
    same:'M3 4h11v13H3zM17 8h4v13H10v-1',
    untagged:'M9 3h3l9 9-9 9-9-9V8M3 3l18 18', check:'M4 12l5 5L20 6'
  };
  function glyph(key) {
    const i = node('i');
    i.setAttribute('aria-hidden','true');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    for (const [name,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.75,'stroke-linecap':'round','stroke-linejoin':'round'})) svg.setAttribute(name,value);
    const path = document.createElementNS(ns,'path');
    path.setAttribute('d',shapes[key]);
    svg.append(path);
    i.append(svg);
    return i;
  }
  document.querySelectorAll('[data-icon]').forEach(i => i.replaceWith(glyph(i.dataset.icon)));

  function sampleRows() {
    const groups = [['Field notes','Shoreline'],['Field notes','Forests'],['Reading list'],['Travel plans']];
    return [
      ['Northern tide pools','atlas','tide-pools',0,'coast, research'],
      ['A field guide to wildflowers','notebook','wildflowers',1,'botany, guide'],
      ['Island walks','trails','island-walks',3,'travel, coast'],
      ['Light and shadow in print','shelf','printmaking',2,'design'],
      ['Identifying coastal birds','atlas','shorebirds',0,'guide, coast'],
      ['Rainforest canopy notes','notebook','canopy',1,'research, botany'],
      ['Island walks','journal','walks',2,'travel'],
      ['Mapping the shoreline','survey','shore',0,'coast, design'],
      ['Packing for the trail','trails','packing',3,''],
      ['Making a leaf collection','atlas','leaves',1,'botany'],
      ['A history of lighthouses','shelf','lighthouses',2,'coast'],
      ['Ferry timetable','journal','ferries',3,'']
    ].map(([title,host,slug,group,tags],i) => ({
      title,url:'https://' + host + '.example/' + slug,path:groups[group],
      tags:Weft.labels(tags),source:i%3 === 2 ? 'Weekend.html' : 'Notebook.html'
    }));
  }

  const key = 'LXBookmarkWeft.language';
  let lang = 'en';
  try { if (localStorage.getItem(key) === 'zh-CN') lang = 'zh-CN'; } catch {}
  const t = (name, vars = {}) => {
    if (vars.n === 1 && messages[lang][name+'One']) name += 'One';
    return messages[lang][name].replace(/\{(\w+)\}/g, (_,k) => String(vars[k]));
  };
  const size = 50;
  const emptyFilters = () => ({mode:'all',path:[],tags:[],source:'',text:''});
  let rows = sampleRows(), sample = true, filters = emptyFilters(), page = 0;
  let current, hits, same, undo, notice, feedback, busy = false;
  let folders, tagCounts, untagged, twins;
  const colors = new Map();
  let folderLimit = 80, tagLimit = 80;
  const drafts = new Map();
  function words() {
    document.documentElement.lang = lang;
    document.title = 'LXBookmarkWeft · ' + t('bookmarks');
    for (const el of document.querySelectorAll('[data-i]')) el.textContent = t(el.dataset.i);
    for (const el of document.querySelectorAll('[data-p]')) {
      el.placeholder = t(el.dataset.p);
      el.setAttribute('aria-label',el.placeholder);
    }
    for (const el of document.querySelectorAll('[data-tip]')) {
      el.title = t(el.dataset.tip);
      if (el.tagName === 'BUTTON' && !el.textContent.trim()) el.setAttribute('aria-label',el.title);
    }
    for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label',t(el.dataset.label));
    $('en').setAttribute('aria-pressed',lang === 'en');
    $('zh').setAttribute('aria-pressed',lang === 'zh-CN');
    $('lead').textContent = t(sample ? 'sampleLead' : 'liveLead');
    $('sample').hidden = !sample;
    $('new').hidden = sample;
    const sources = [...new Set(rows.map(r => r.source))];
    $('sources').replaceChildren(new Option(t('sources'),''), ...sources.map(s => new Option(s,s)));
    $('sources').value = filters.source;
    $('sources').hidden = sources.length < 2;
    $('sources').title = filters.source || t('sources');
  }

  function collect() {
    same = Weft.sameTitles(rows);
    folders = [];
    tagCounts = new Map();
    untagged = 0;
    twins = 0;
    const tree = new Map();
    for (const r of rows) {
      if (!r.tags.length) untagged++;
      if (same.has(r.title)) twins++;
      for (const tag of r.tags) {
        if (!colors.has(tag)) colors.set(tag, 'c'+colors.size%6);
        tagCounts.set(tag, (tagCounts.get(tag)||0)+1);
      }
      let level = tree;
      for (let i = 0; i < r.path.length; i++) {
        const name = r.path[i];
        if (!level.has(name)) level.set(name, {name,path:r.path.slice(0,i+1),children:new Map(),count:0});
        const f = level.get(name);
        f.count++;
        level = f.children;
      }
    }
    function walk(level) {
      for (const f of level.values()) {
        folders.push(f);
        walk(f.children);
      }
    }
    walk(tree);
  }
  function facet(label,count,icon,selected,action,tip = label) {
    const b = node('button');
    b.append(icon, node('span','clip',label),node('span','number',count));
    b.setAttribute('aria-pressed', selected);
    b.title = tip;
    b.onclick = action;
    return b;
  }
  function facets() {
    const modes = $('modes');
    modes.replaceChildren();
    for (const [id,n] of [['all',rows.length],['untagged',untagged],['same',twins]]) {
      const b = facet(t(id),n,glyph(id),filters.mode === id,() => {
        if (id === 'all') reset();
        else {
          filters.mode = filters.mode === id ? 'all' : id;
          filter();
        }
      },id === 'same' ? t('sameHint') : t(id));
      b.id = id;
      modes.append(b);
    }
    const search = $('filterSearch');
    search.hidden = folders.length + tagCounts.size < 18 && !search.value;
    const query = search.value.toLowerCase();
    const directory = $('folders'), list = $('tagList');
    const chosen = JSON.stringify(filters.path);
    directory.replaceChildren();
    list.replaceChildren();
    directory.previousElementSibling.hidden = !folders.length;
    list.previousElementSibling.hidden = !tagCounts.size;
    function more(parent,action) {
      const button = node('button','',t('more'));
      button.onclick = action;
      parent.append(button);
    }
    let n = 0;
    for (const f of folders) {
      if (query && !f.name.toLowerCase().includes(query)) continue;
      if (++n > folderLimit) { more(directory,() => { folderLimit += 80; facets(); }); break; }
      const selected = JSON.stringify(f.path) === chosen;
      const label = f.path.length > 2 || query ? f.path.join(' › ') : f.name;
      const b = facet(label,f.count,glyph('folder'),selected,() => {
        filters.path = selected ? [] : f.path;
        filter();
      }, f.path.join(' › '));
      if (f.path.length > 1 && !query) b.className = 'child';
      directory.append(b);
    }
    n = 0;
    for (const [tag,count] of tagCounts) {
      if (query && !tag.toLowerCase().includes(query)) continue;
      if (++n > tagLimit) { more(list,() => { tagLimit += 80; facets(); }); break; }
      const selected = filters.tags.includes(tag);
      const icon = selected ? glyph('check') : node('span','dot '+colors.get(tag));
      list.append(facet(tag,count,icon,selected,() => {
        filters.tags = selected ? filters.tags.filter(x => x !== tag) : [...filters.tags,tag];
        filter();
      }));
    }
  }

  function drawRows() {
    const active = $('active');
    active.replaceChildren();
    function showFilter(name,clear) {
      const b = node('button');
      b.append(node('span','clip',name),glyph('x'));
      b.title = t('removeFilter',{name});
      b.setAttribute('aria-label',b.title);
      b.onclick = () => {
        clear();
        filter();
        (active.firstElementChild || $('search')).focus();
      };
      active.append(b);
    }
    if (filters.path.length) showFilter(filters.path.join(' › '), () => { filters.path = []; });
    for (const tag of filters.tags) showFilter(tag, () => {
      filters.tags = filters.tags.filter(x => x !== tag);
    });
    const results = $('results');
    results.replaceChildren();
    const first = page * size, last = Math.min(hits.length,first+size);
    for (const row of hits.slice(first,last)) {
      const b = node('button','row');
      b.setAttribute('aria-current',row === current);
      b.title = [row.title,row.url,row.path.join(' › '),row.source,row.tags.join(', ')].join('\n');
      const mark = node('span','mark '+(colors.get(row.tags[0]) || 'c6'));
      mark.append(glyph('mark'));
      const title = node('span','title');
      title.append(node('strong','clip',row.title),node('small','clip',row.url));
      const tags = node('span','rowtags');
      for (const tag of row.tags.slice(0,2)) tags.append(node('span','chip clip '+colors.get(tag),tag));
      if (row.tags.length > 2) tags.append(node('span','extra','+'+(row.tags.length-2)));
      if (!row.tags.length) tags.append(node('span','extra',t('untagged')));
      b.append(mark,title,tags);
      b.onclick = () => {
        current = row;
        feedback = null;
        results.querySelector('[aria-current=true]')?.setAttribute('aria-current','false');
        b.setAttribute('aria-current','true');
        detail();
        $('info').scrollTop = 0;
      };
      results.append(b);
    }
    if (!hits.length) {
      const box = node('div','empty');
      const clear = node('button','',t('reset'));
      clear.onclick = reset;
      box.append(node('h3','',t('noResults')),node('p','',t('emptyHint')),clear);
      results.append(box);
    }
    $('count').textContent = t('match',{n:hits.length,total:rows.length});
    $('count').dataset.count = hits.length;
    $('range').textContent = t('range',{first:first+1,last,n:hits.length});
    $('prev').disabled = !page;
    $('next').disabled = last === hits.length;
    $('range').parentElement.hidden = hits.length <= size;
    $('reset').hidden = !filters.text && !filters.tags.length && !filters.path.length && !filters.source && filters.mode === 'all' && !$('filterSearch').value;
    $('clearText').hidden = !filters.text;
    $('slash').hidden = !!filters.text;
  }

  function status() {
    $('notice').hidden = !notice;
    if (notice) {
      $('notice').className = notice.warn ? 'warn' : '';
      $('notice').firstElementChild.textContent = t(notice.key,notice.vars);
    }
    $('feedback').textContent = feedback ? t(feedback.key,feedback.vars) : '';
    $('undo').hidden = !undo;
  }
  function detail() {
    $('jump').disabled = !current;
    $('nothing').hidden = !!current;
    $('detail').hidden = !current;
    if (current) {
      $('detailTitle').textContent = current.title;
      $('url').textContent = current.url;
      $('folder').textContent = current.path.join(' › ') || t('root');
      $('source').textContent = current.source;
      $('tags').value = drafts.get(current) || '';
      $('assigned').replaceChildren();
      if (!current.tags.length) $('assigned').textContent = t('missingTag');
      for (const name of current.tags) {
        const b = node('button','chip '+colors.get(name));
        b.append(node('span','',name),glyph('x'));
        b.title = t('remove',{name});
        b.setAttribute('aria-label',b.title);
        b.onclick = () => change(current.tags.filter(x => x !== name),{key:'removed',vars:{name}});
        $('assigned').append(b);
      }
    }
    status();
  }

  function refresh(keepScroll = false) {
    const rail = document.querySelector('.facets');
    const top = [$('results').scrollTop, rail.scrollTop, $('info').scrollTop];
    const active = document.activeElement;
    const parent = active.parentElement;
    const focusIndex = rail.contains(active) && active.tagName === 'BUTTON' ? [...parent.children].indexOf(active) : -1;
    hits = Weft.select(rows,filters,same);
    if ($('sort').value === 'alpha') hits.sort((a,b) => a.title.localeCompare(b.title));
    if ($('sort').value === 'source') hits.sort((a,b) => a.source.localeCompare(b.source));
    page = Math.max(0,Math.min(page,Math.ceil(hits.length/size)-1));
    if (!hits.slice(page*size,(page+1)*size).includes(current)) current = hits[page*size];
    facets();
    drawRows();
    detail();
    $('results').scrollTop = keepScroll ? top[0] : 0;
    rail.scrollTop = top[1];
    $('info').scrollTop = keepScroll ? top[2] : 0;
    if (focusIndex >= 0) parent.children[focusIndex]?.focus({preventScroll:true});
  }
  function filter() {
    page = 0;
    current = null;
    feedback = null;
    refresh();
  }
  function reset() {
    filters = emptyFilters();
    folderLimit = tagLimit = 80;
    $('search').value = $('sources').value = $('filterSearch').value = '';
    $('sources').title = t('sources');
    filter();
  }
  function setLanguage(value) {
    lang = value;
    try { localStorage.setItem(key,lang); } catch {}
    words();
    refresh(true);
  }
  $('en').onclick = () => setLanguage('en');
  $('zh').onclick = () => setLanguage('zh-CN');
  $('help').onclick = () => $('guide').showModal();
  $('close').onclick = () => $('guide').close();
  $('reset').onclick = reset;
  $('jump').onclick = () => {
    $('tags').focus({preventScroll:true});
    $('tags').scrollIntoView({block:'center'});
  };
  $('back').onclick = () => {
    const target = $('results').querySelector('[aria-current=true]') || $('search');
    window.scrollTo(0,0);
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'nearest'});
  };
  $('skip').onclick = () => $('search').focus();
  $('dismiss').onclick = () => { notice = null; status(); };
  $('prev').onclick = () => { page--; feedback = null; refresh(); };
  $('next').onclick = () => { page++; feedback = null; refresh(); };
  $('sort').onchange = filter;
  $('sources').onchange = () => {
    filters.source = $('sources').value;
    $('sources').title = filters.source || t('sources');
    filter();
  };
  $('search').oninput = () => { filters.text = $('search').value; filter(); };
  $('clearText').onclick = () => {
    $('search').value = '';
    $('search').oninput();
    $('search').focus();
  };
  $('filterSearch').oninput = () => {
    folderLimit = tagLimit = 80;
    facets();
    $('reset').hidden = false;
  };
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.isComposing &&
        !e.target.matches('input, select, textarea') && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      $('search').focus();
    }
  });
  $('copy').onclick = async () => {
    const row = current;
    try {
      await navigator.clipboard.writeText(row.url);
      if (current === row) feedback = {key:'copied'};
    } catch {
      if (current !== row) return;
      const range = document.createRange();
      range.selectNodeContents($('url'));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      feedback = {key:'copyFailed'};
    }
    status();
  };
  function change(tags, message) {
    const row = current;
    const old = row.tags;
    row.tags = tags;
    try { Weft.validate(rows); } catch (e) {
      row.tags = old;
      feedback = {key:'limit'};
      status();
      return;
    }
    undo = {row,tags:old};
    if (message.key === 'added') drafts.delete(row);
    feedback = message;
    collect();
    refresh(true);
    if (current === row) $('tags').focus();
    else $('undo').focus();
  }
  $('tags').oninput = () => {
    if ($('tags').value) drafts.set(current,$('tags').value);
    else drafts.delete(current);
  };
  $('editor').onsubmit = e => {
    e.preventDefault();
    if (!current) return;
    let extra;
    try { extra = Weft.labels($('tags').value).filter(tag => !current.tags.includes(tag)); }
    catch { feedback = {key:'limit'}; status(); return; }
    if (!extra.length) {
      feedback = {key:'exists'};
      status();
      $('tags').focus();
      return;
    }
    change([...current.tags,...extra], {key:'added',vars:{n:extra.length}});
  };
  $('undo').onclick = () => {
    undo.row.tags = undo.tags;
    current = undo.row;
    undo = null;
    feedback = {key:'undone'};
    collect();
    refresh(true);
  };
  function replace(data, isSample) {
    if (isSample || sample) {
      drafts.clear();
      colors.clear();
      undo = null;
    }
    rows = data;
    sample = isSample;
    $('sort').value = 'input';
    collect();
    words();
    reset();
    document.querySelector('.facets').scrollTop = 0;
  }
  $('new').onclick = () => $('confirm').showModal();
  $('cancel').onclick = () => $('confirm').close();
  $('start').onclick = () => {
    $('confirm').close();
    notice = null;
    replace(sampleRows(),true);
  };
  async function load(files) {
    if (!files.length || busy) return;
    busy = true;
    $('import').disabled = $('export').disabled = $('new').disabled = true;
    notice = {key:'read'};
    status();
    let name = '';
    try {
      const mib = 1024 * 1024;
      let raw = 0;
      let bytes = 0;
      if (files.length > 32) throw Error('limit');
      const incoming = [];
      const utf8 = new TextDecoder('utf-8',{fatal:true});
      for (const file of files) {
        name = file.name;
        bytes += file.size;
        if (bytes > 128*mib) throw Error('limit');
        const prefix = new TextDecoder().decode(await file.slice(0,1024).arrayBuffer());
        if (!Weft.isIndex(prefix)) raw += file.size;
        if (raw > 32*mib) throw Error('limit');
        if (!/\.html?$/i.test(name)) throw Error('format');
        const data = Weft.parse(utf8.decode(await file.arrayBuffer()),name);
        incoming.push(...data);
        Weft.validate(incoming);
      }
      const combined = Weft.validate(sample ? incoming : rows.concat(incoming));
      const missing = incoming.filter(r => !r.tags.length).length;
      notice = missing ? {key:'missing',vars:{n:missing},warn:true} : {key:'loaded',vars:{n:incoming.length}};
      replace(combined,false);
    } catch (e) {
      notice = {key:e.message === 'limit' ? 'limit' : 'format', vars:{name}, warn:true};
    } finally {
      busy = false;
      $('import').disabled = $('export').disabled = $('new').disabled = false;
      $('files').value = '';
      status();
    }
  }
  $('import').onclick = () => $('files').click();
  $('files').onchange = () => load([...$('files').files]);
  document.addEventListener('dragover', e => {
    e.preventDefault();
    if (!busy && e.dataTransfer.types.includes('Files')) $('drop').hidden = false;
  });
  document.addEventListener('dragleave', e => {
    if (!e.relatedTarget) $('drop').hidden = true;
  });
  document.addEventListener('drop', e => {
    e.preventDefault();
    $('drop').hidden = true;
    if (!document.querySelector('dialog[open]')) load([...e.dataTransfer.files]);
  });
  $('export').onclick = () => {
    if (drafts.size) {
      const row = drafts.keys().next().value;
      reset();
      current = row;
      page = Math.floor(hits.indexOf(row)/size);
      refresh();
      feedback = {key:'editPrompt'};
      status();
      $('tags').focus();
      return;
    }
    try {
      const html = Weft.report(rows,lang,messages[lang]);
      const url = URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
      const link = node('a');
      link.href = url;
      link.download = 'LXBookmarkWeft-index.html';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url),60000);
      notice = {key:'saved',vars:{n:rows.length}};
    } catch { notice = {key:'saveError',warn:true}; }
    status();
  };

  collect();
  words();
  refresh();
})();
