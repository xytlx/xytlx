'use strict';
(() => {
  const $ = id=>document.getElementById(id);
  const pref = 'lxreadshoal.ui';
  let language = 'en';
  try { if (localStorage.getItem(pref)==='zh-CN') language='zh-CN'; } catch {}
  const t = key=>labels[key][language==='en'?0:1];
  const engine = window.speechSynthesis;
  const player = new Shoal.Player(engine, text=>new SpeechSynthesisUtterance(text), render);
  const extension = location.protocol==='chrome-extension:';
  let doc, pending, voices=[], alertKey='', size=25, last=-1;
  const lines=$('lines');
  const control=$('play');
  const marks=$('marks');
  for (let i=0;i<97;i++) marks.append(document.createElement('b'));

  function refreshVoices() {
    try { voices=Shoal.local(engine?.getVoices() || []); } catch { voices=[]; }
    if (player.active && !Shoal.choose(voices,player.rows[player.index],player.want)) {
      player.cancel();
      player.set('silent');
    }
    drawVoices();
    render();
  }
  function drawVoices() {
    const list=$('voice');
    list.replaceChildren(new Option(t(voices.length?'auto':'none'),''));
    for (const v of voices) list.add(new Option(v.name+' · '+v.lang,Shoal.key(v)));
    list.disabled=!voices.length;
    if (player.want && !voices.some(v=>Shoal.key(v)===player.want)) {
      const missing=new Option(t('none'),player.want);
      missing.disabled=true;
      list.add(missing);
    }
    list.value=player.want;
  }
  function translate() {
    document.documentElement.lang=language;
    document.title='LXReadShoal · '+t('reading');
    for(const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
    for(const el of document.querySelectorAll('[data-label]')) {
      el.title=t(el.dataset.label);
      el.setAttribute('aria-label',el.title);
    }
    for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',String(language.startsWith(id)));
    $('locate').title=t('locate');
    drawVoices();
    render();
    if ($('help').open) tips($('help').dataset.mode);
    if ($('editError').dataset.key) $('editError').textContent=t($('editError').dataset.key);
  }
  for(const id of ['en','zh']) $(id).onclick=()=>{
    language=id==='en'?'en':'zh-CN';
    try { localStorage.setItem(pref,language); } catch {}
    translate();
  };
  window.addEventListener('storage',e=>{
    if(e.key===pref || e.key===null) { language=e.newValue==='zh-CN'?'zh-CN':'en';translate(); }
  });

  function center() {
    const row=lines.children[player.index];
    if (row) {
      const height=lines.clientHeight;
      lines.scrollTop+=row.getBoundingClientRect().top-lines.getBoundingClientRect().top-
        Math.max(12,(height-row.offsetHeight)/2);
    }
  }
  function showAlert(key='') {
    alertKey=key;
    $('error').textContent=key?t(key):'';
  }
  function render() {
    const {index,state,rows}=player;
    const n=rows.length;
    const canSpeak=voices.length && (!player.want || voices.some(v=>Shoal.key(v)===player.want));
    $('origin').textContent=t(doc?.kind || (extension?'web':'user'));
    $('heading').textContent=doc?(doc.title || t(doc.kind==='web'?'webTitle':'userTitle')):t('emptyTitle');
    showAlert(alertKey);
    const msg=!voices.length?'noVoice':!canSpeak?'lost':state==='failed'?'problem':state==='silent'?'lost':'';
    const notice=$('notice');
    if (notice.dataset.key!==msg+language) {
      notice.dataset.key=msg+language;
      notice.textContent=msg?t(msg):'';
      if (msg) {
        const refresh=document.createElement('button');
        refresh.textContent=t('refresh');
        refresh.onclick=refreshVoices;
        notice.append(document.createElement('br'),refresh);
      }
    }
    const visibleState=canSpeak?state:'silent';
    document.body.dataset.state=visibleState;
    $('status').textContent=n?t(visibleState):'';
    $('counter').textContent=t('counter').replace('{i}',n?index+1:0).replace('{n}',n);
    const mode=player.active?'pause':state==='paused'?'resume':state==='done'?'replay':state==='failed'?'retry':'play';
    control.querySelector('span').textContent=t(mode);
    control.querySelector('use').setAttribute('href',player.active?'#i-pause':'#i-play');
    control.disabled=!n||!canSpeak;
    $('stop').disabled=!n || (index===0 && state==='idle');
    $('prev').disabled=!index;
    $('next').disabled=index+1>=n;
    $('jump').max=Math.max(n,1);
    $('jump').value=index+1;
    $('jump').disabled=n<2;
    $('jump').setAttribute('aria-valuetext',$('counter').textContent);
    $('save').disabled=$('locate').disabled=!n;
    $('less').disabled=size<=19;
    $('more').disabled=size>=35;
    const mark=state==='done'?96:Math.round(96*index/Math.max(1,n-1));
    for(let i=0;i<97;i++) marks.children[i].className=!n?'':i===mark?'now':i<mark?'past':'';
    if(last!==index || !n) {
      const old=lines.querySelector('[aria-current]');
      if(old) { old.removeAttribute('aria-current'); old.tabIndex=-1; }
      const row=lines.children[index];
      if(row) {
        row.setAttribute('aria-current','step');row.tabIndex=0;
        if (old===document.activeElement) row.focus({preventScroll:true});
        center();
      }
      last=index;
    }
  }

  function load(next, fromEditor=false) {
    const raw=next.raw;
    let rows;
    try {
      if (!raw.trim()) throw Error('empty');
      if (raw.length>60000) throw Error('large');
      rows=Shoal.sentences($('skip').checked?(next.clean??raw):raw,$('skip').checked);
    } catch(e) {
      const key=['empty','large','many'].includes(e.message)?e.message:'format';
      if(fromEditor) { $('editError').dataset.key=key; $('editError').textContent=t(key); }
      else showAlert(key);
      return false;
    }
    doc=next;
    showAlert(rows.length?'':'skipped');
    const frag=document.createDocumentFragment();
    rows.forEach((text,i)=>{
      const row=document.createElement('button');
      row.tabIndex=-1;
      row.type='button';
      row.className='sentence';
      row.dataset.no=String(i+1).padStart(2,'0');
      row.textContent=text;
      row.onclick=()=>player.seek(i);
      frag.append(row);
    });
    lines.replaceChildren(frag);
    last=-1;
    player.load(rows);
    return true;
  }
  function replace(next) {
    if (!doc || doc.kind==='demo') { load(next); return; }
    pending=next;
    $('confirm').showModal();
  }
  $('accept').onclick=()=>{const next=pending; $('confirm').close(); load(next);};
  $('confirm').onclose=()=>{pending=null;};
  document.querySelectorAll('.dismiss').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  function sample() {
    const [title,...text]=samples[language==='en'?0:1];
    replace({kind:'demo',title,raw:text.join('\n')});
  }
  $('sample').onclick=sample;
  if(!extension) {
    $('practise').hidden=false;
    const example=$('example');
    let excerpt='';
    $('practise').onclick=()=>{
      excerpt='';
      $('take').disabled=true;
      $('practice').showModal();
    };
    function inspectSelection() {
      const selection=getSelection();
      if (!selection || !$('practice').open) return;
      if(example.contains(selection.anchorNode) && example.contains(selection.focusNode)) {
        excerpt=selection.toString().trim();
        $('take').disabled=!excerpt;
      }
    }
    document.addEventListener('selectionchange',inspectSelection);
    $('all').onclick=()=>{getSelection().selectAllChildren(example);inspectSelection();};
    $('take').onmousedown=e=>e.preventDefault();
    $('take').onclick=()=>{
      if(!excerpt) return;
      $('practice').close();
      replace({kind:'demo',title:t('excerpt'),raw:excerpt});
    };
  }
  $('paste').onclick=()=>{
    $('draft').value=doc && doc.kind!=='demo'?doc.raw:'';
    $('editError').textContent=$('editError').dataset.key='';
    $('editor').showModal();
    $('draft').focus();
    $('draft').select();
  };
  $('editor').onclose=()=>{ $('draft').value=''; };
  $('apply').onclick=()=>{
    if(load({kind:'user',raw:$('draft').value},true)) $('editor').close();
  };
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if(!file) return;
    showAlert('loading');
    $('open').disabled=true;
    try {
      if(!/\.(txt|md)$/i.test(file.name)) throw Error();
      if(file.size>240003) { showAlert('large');return; }
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(raw.includes('\0')) throw Error();
      if(!raw.trim()) { showAlert('empty');return; }
      if(raw.length>60000) { showAlert('large');return; }
      showAlert();
      replace({kind:'file',title:file.name,raw});
    } catch { showAlert('format'); }
    finally { $('open').disabled=false; }
  };
  $('save').onclick=()=>{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([player.rows.join('\n')+'\n'],{type:'text/plain;charset=utf-8'}));
    link.download='LXReadShoal.txt';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),2000);
  };
  $('skip').onchange=()=>{
    if(doc && !load(doc)) $('skip').checked=!$('skip').checked;
  };
  $('voice').onchange=() => {
    player.configure($('voice').value,+$('speed').value);
    if (!player.active && player.state==='silent') player.set('idle');
    render();
  };
  function speed() { $('rate').textContent=(+$('speed').value).toFixed(1)+'×'; }
  $('speed').oninput=speed;
  $('speed').onchange=()=>player.configure(player.want,+$('speed').value);
  $('jump').oninput=e=>player.seek(+e.target.value-1);
  $('next').onclick=()=>player.seek(player.index+1);
  $('prev').onclick=()=>player.seek(player.index-1);
  $('locate').onclick=center;
  $('stop').onclick=()=>player.stop();
  control.onclick=()=>player.toggle();
  for(const id of ['more','less']) $(id).onclick=()=>{
    size+=id==='more'?2:-2;
    document.documentElement.style.setProperty('--size',size+'px');
    render(); center();
  };
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')) return;
    if(e.key==='Escape') {player.stop();return;}
    if(e.target!==document.body && !lines.contains(e.target)) return;
    if(e.key==='ArrowRight') player.seek(player.index+1);
    else if(e.key==='ArrowLeft') player.seek(player.index-1);
    else if(e.code==='Space' && !control.disabled) player.toggle();
    else return;
    e.preventDefault();
  });
  function tips(mode) {
    $('help').dataset.mode=mode;
    $('helpTitle').textContent=t(mode);
    const install=mode==='install';
    const icons=install?['file','window','puzzle','play']:['next','play','key','speed'];
    $('tips').replaceChildren();
    icons.forEach((icon,i)=>{
      const p=document.createElement('p');
      const svg=document.querySelector('.i').cloneNode(true);
      svg.querySelector('use').setAttribute('href','#i-'+icon);
      p.append(svg,t((install?'install':'key')+(i+1)));
      $('tips').append(p);
    });
  }
  for(const mode of ['install','keys']) $(mode).onclick=()=>{tips(mode);$('help').showModal();};
  engine?.addEventListener?.('voiceschanged',refreshVoices);
  window.addEventListener('pagehide',()=>{
    player.load([]); doc=pending=null;lines.replaceChildren();$('draft').value='';
    $('heading').textContent='';
  });
  window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
  async function init() {
    speed(); translate(); refreshVoices();
    if(!extension) sample();
    else {
      const ticket=location.hash.slice(1);
      history.replaceState(null,'',location.pathname);
      try {
        const result=ticket && await chrome.runtime.sendMessage({ticket});
        if(result?.raw) load({kind:'web',raw:result.raw,clean:result.clean});
        else showAlert(result?.error||'expired');
      } catch { showAlert('expired'); }
    }
    document.body.dataset.ready='true';
  }
  init();
})();
