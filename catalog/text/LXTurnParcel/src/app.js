'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const locales = JSON.parse($('messages').textContent);
  const preference = 'LXTurnParcel.lang';
  let lang = 'en';
  try { if (localStorage.getItem(preference) === 'zh-CN') lang = 'zh-CN'; } catch {}
  const t = (key, values={}) => locales[lang][key].replace(/\{(\w+)\}/g,(_,k)=>values[k]);
  const art = {
    shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8 12l3 3 5-6',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2q-2 1-2 3 M12 17v.2',
    example:'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6 M9 16h4',
    clear:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
    paste:'M8 5H5v16h14V5h-3 M9 3h6v4H9z M9 12h6 M9 16h4',
    open:'M3 18V5h7l2 3h8v3 M3 19l3-8h16l-3 8z',
    edit:'m16 4 4 4 M4 16 17 3a1.5 1.5 0 0 1 2 0l2 2a1.5 1.5 0 0 1 0 2L8 20l-5 1z',
    eye:'M2 12Q12-3 22 12 12 27 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    code:'m7 7-5 5 5 5 M17 7l5 5-5 5 M14 4l-4 16',
    done:'M21 11v1a9 9 0 1 1-6-8.5 M8 11l4 4 9-10',
    next:'M9 6h12 M9 12h12 M9 18h12 M3 5h2v2H3z M3 11h2v2H3z M3 17h2v2H3z',
    save:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
    copy:'M9 8h11v13H9z M5 16H3V3h12v2',
    human:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21c0-9 16-9 16 0',
    agent:'M10 3q0 9 8 10-8 1-8 9-1-8-8-9 7-1 8-10z M19 2v6 M16 5h6'
  };
  const icon = key => '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+art[key]+'"/></svg>';
  let draft, demo, edited, pending, activeTurn, timer, raw = false;
  const fields = ['docTitle','decisions','tasks'];
  const infoKeys = ['tooLarge','emptyInput','unsupported','encoding'];

  function notice(key,error=false) {
    clearTimeout(timer);
    $('notice').hidden = !key;
    if (!key) return;
    $('notice').className = error ? 'error' : '';
    $('notice').textContent = t(key);
    timer = setTimeout(()=>{ $('notice').hidden = true; },error?8000:4000);
  }
  function sample() {
    return {title:t('demoTitle'), decisions:t('demoDecisions'), tasks:t('demoTasks'),
      hide:false, turns:Parcel.parse(t('demoText'))};
  }
  function sizeNotes() {
    if (raw) return;
    for (const id of fields) {
      const field = $(id);
      field.style.height = 'auto';
      field.style.height = field.scrollHeight+2+'px';
    }
  }
  function showFields() {
    $('docTitle').value = draft.title;
    $('decisions').value = draft.decisions;
    $('tasks').value = draft.tasks;
    $('hide').checked = draft.hide;
    $('sample').hidden = !demo;
    $('example').hidden = demo;
    sizeNotes();
  }
  const md = () => Parcel.markdown(draft,locales[lang]);
  function preview() {
    const turns = Parcel.selected(draft);
    const n = turns.length, total = draft.turns.length;
    $('count').textContent = t('count',{n,total});
    $('summary').textContent = t(n===1?'one':'summary',{n});
    $('copy').disabled = $('save').disabled = !n;
    $('all').disabled = $('hide').disabled = !total;
    $('all').checked = !!total && n === total;
    $('all').indeterminate = n > 0 && n < total;
    if (raw) $('raw').textContent = n ? md() : t('none');
    else {
      const html = Parcel.documentHTML(draft,locales[lang]);
      $('excerpts').innerHTML = n ? html.slice(html.lastIndexOf('</h2>')+5) : '';
      if (!n) $('excerpts').textContent = t('none');
    }
  }
  function view(source) {
    raw = source;
    $('formatted').hidden = raw;
    $('raw').hidden = !raw;
    $('preview').setAttribute('aria-pressed',String(!raw));
    $('markdown').setAttribute('aria-pressed',String(raw));
    $('desk').scrollTop = 0;
    sizeNotes();
    preview();
  }
  function edit(i) {
    activeTurn = draft.turns[i];
    $('speaker').value = activeTurn.role;
    $('bodyText').value = activeTurn.text;
    $('editError').hidden = true;
    $('editor').showModal();
    $('bodyText').focus();
    $('bodyText').setSelectionRange(0,0);
  }
  function renderTurns() {
    const list = $('turns'), scroll = list.scrollTop;
    const fragment = document.createDocumentFragment();
    if (!draft.turns.length) {
      const empty = document.createElement('p');
      empty.textContent = t('empty');
      fragment.append(empty);
    }
    draft.turns.forEach((turn,i)=>{
      const row = document.createElement('div');
      row.className = 'turn';
      const kind = /^(assistant|ai|bot|chatgpt|claude|gemini|copilot|助手|助理|机器人|回答|回复)$/i.test(turn.role) ? 'agent':'human';
      row.innerHTML = '<input type="checkbox"><div class="turnInner"><div class="bar"><span class="role '+kind+'">'+
        icon(kind)+'<b dir="auto"></b></span><span class="number"></span><button class="quiet edit">'+icon('edit')+
        '</button></div><div class="body rich" dir="auto"></div></div>';
      const cb = row.querySelector('input'), btn = row.querySelector('button');
      cb.setAttribute('aria-label',t('keepN',{n:i+1}));
      cb.checked = turn.keep;
      cb.onchange = ()=> { turn.keep = cb.checked; preview(); };
      btn.title = t('editN',{n:i+1});
      btn.setAttribute('aria-label',btn.title);
      btn.onclick = ()=>edit(i);
      row.querySelector('b').textContent = turn.role || t('solo');
      row.querySelector('.number').textContent = String(i+1).padStart(2,'0');
      row.querySelector('.body').innerHTML = Parcel.rich(turn.text);
      fragment.append(row);
    });
    list.replaceChildren(fragment);
    list.scrollTop = scroll;
    preview();
  }
  function load(value,isDemo=false) {
    draft = value;
    demo = isDemo;
    edited = false;
    showFields();
    renderTurns();
    $('turns').scrollTop = 0;
    view(false);
  }
  function language(code) {
    notice();
    lang = code;
    document.documentElement.lang = lang;
    document.title = 'LXTurnParcel · '+t('subtitle');
    $('en').setAttribute('aria-pressed',String(lang==='en'));
    $('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
    document.querySelectorAll('[data-t]').forEach(node=>{
      node.textContent = t(node.dataset.t);
      if (node.dataset.i) node.insertAdjacentHTML('afterbegin',icon(node.dataset.i));
    });
    document.querySelectorAll('[data-label]').forEach(node=>node.setAttribute('aria-label',t(node.dataset.label)));
    document.querySelectorAll('[data-hint]').forEach(node=>{node.placeholder = t(node.dataset.hint);});
    $('source').placeholder = t('exampleHint');
    if (demo && !edited) {
      const localized = sample();
      localized.hide = draft.hide;
      localized.turns.forEach((turn,i)=>{turn.keep = draft.turns[i].keep;});
      draft = localized;
    }
    if (draft) { showFields(); renderTurns(); }
  }
  function remember(code) {
    language(code);
    try { localStorage.setItem(preference,code); } catch { notice('noPref'); }
  }
  function replace(action,clear=false) {
    if (!clear && ((demo && !edited) || (!draft.turns.length && !edited))) return action();
    pending = action;
    $('prompt').textContent = t(clear?'clearTitle':'replaceTitle');
    $('confirm').textContent = t(clear?'clear':'replace');
    $('question').showModal();
  }
  function accept(value) {
    replace(()=>{ load(value); notice('loaded'); });
  }
  $('confirm').onclick = ()=>{ const action = pending; pending = null; $('question').close(); action(); };
  $('question').onclose = ()=>{ pending = null; };
  document.querySelectorAll('[data-close]').forEach(b=>{ b.onclick = ()=>b.closest('dialog').close(); });
  $('en').onclick = ()=>remember('en');
  $('zh').onclick = ()=>remember('zh-CN');
  $('help').onclick = ()=>$('guide').showModal();
  $('clear').onclick = ()=>replace(()=>load(Parcel.readDraft('',[])),true);
  $('example').onclick = ()=>replace(()=>load(sample(),true));
  $('paste').onclick = ()=>{
    $('pasteError').hidden = true;
    $('paster').showModal();
    $('source').focus();
  };
  $('paster').onclose = ()=>{ $('source').value = ''; };
  $('useText').onclick = ()=>{
    try {
      const value = Parcel.batch([$('source').value],Object.values(locales));
      $('paster').close();
      accept(value);
    } catch(e) {
      $('pasteError').hidden = false;
      $('pasteError').textContent = t(infoKeys.includes(e.message)?e.message:'encoding');
    }
  };
  $('open').onclick = ()=>$('files').click();
  $('files').onchange = async ()=>{
    const files = Array.from($('files').files);
    $('files').value = '';
    if (!files.length) return;
    notice('reading');
    $('open').disabled = true;
    try {
      if (files.length > 32 || files.reduce((n,f)=>n+f.size,0)>Parcel.limit) throw Error('tooLarge');
      if (files.some(f=>!/\.(txt|md|markdown)$/i.test(f.name))) throw Error('unsupported');
      const values = await Promise.all(files.map(async f=>new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())));
      const result = Parcel.batch(values,Object.values(locales));
      notice();
      accept(result);
    } catch(e) { notice(infoKeys.includes(e.message)?e.message:'encoding',true); }
    finally { $('open').disabled = false; }
  };
  $('remove').onclick = ()=>{
    const field = $('bodyText');
    const pos = field.selectionStart;
    field.value = Parcel.removeLines(field.value,pos,field.selectionEnd);
    field.focus();
    field.setSelectionRange(pos,pos);
  };
  $('apply').onclick = ()=>{
    if (!$('bodyText').value.trim()) {
      $('editError').textContent = t('badEdit');
      $('editError').hidden = false;
      return;
    }
    activeTurn.role = $('speaker').value.trim();
    activeTurn.text = $('bodyText').value;
    edited = true;
    const index = draft.turns.indexOf(activeTurn);
    $('editor').close();
    renderTurns();
    $('turns').querySelectorAll('button')[index].focus({preventScroll:true});
  };
  $('editor').onclose = ()=>{ activeTurn = null; $('bodyText').value = $('speaker').value = ''; };
  $('all').onchange = ()=>{
    draft.turns.forEach(turn=>{turn.keep = $('all').checked;});
    renderTurns();
  };
  $('hide').onchange = ()=>{draft.hide = $('hide').checked; preview();};
  for (const id of fields) {
    $(id).oninput = ()=>{
      if (id === 'docTitle') $(id).value = $(id).value.replace(/\n/g,' ');
      draft[id==='docTitle'?'title':id] = $(id).value;
      edited = true;
      sizeNotes();
    };
  }
  $('editNotes').onclick = ()=>{
    view(false);
    $('decisions').focus({preventScroll:true});
    $('decisions').select();
  };
  $('preview').onclick = ()=>view(false);
  $('markdown').onclick = ()=>view(true);
  $('save').onclick = ()=>{
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([md()],{type:'text/markdown;charset=utf-8'}));
    link.download = 'handoff.md';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    notice('saved');
  };
  function selectText() {
    $('selection').focus();
    const range = document.createRange();
    range.selectNodeContents($('selection'));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
  $('reselect').onclick = selectText;
  $('manual').onclose = ()=>{ $('selection').replaceChildren(); };
  $('copy').onclick = async ()=>{
    const html = Parcel.documentHTML(draft,locales[lang]);
    try {
      const plain = md();
      await navigator.clipboard.write([new ClipboardItem({
        'text/html':new Blob([html],{type:'text/html'}),
        'text/plain':new Blob([plain],{type:'text/plain'})
      })]);
      notice('copied');
    } catch {
      $('selection').innerHTML = html;
      $('manual').showModal();
      selectText();
    }
  };
  window.addEventListener('resize',sizeNotes);
  document.addEventListener('click',e=>{
    if (e.target.closest('button,input') && !e.target.closest('dialog')) notice();
  },true);
  language(lang);
  document.body.hidden = false;
  load(sample(),true);
})();
