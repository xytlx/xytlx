'use strict';
(() => {
  const ext=location.protocol==='chrome-extension:';
  const $=id=>document.getElementById(id);
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls) node.className=cls;
    if(text!==undefined) node.textContent=text;
    return node;
  };
  const paths={
    add:'M12 5v14M5 12h14', load:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
    download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
    clear:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6',
    undo:'M3 10h12a6 6 0 0 1 0 12h-4M8 5l-5 5 5 5',
    edit:'m5 15 11-11a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L9 19l-6 2 2-6Zm9-9 4 4',
    up:'M6 15l6-6 6 6', down:'M6 9l6 6 6-6',
    link:'M10 13a4 4 0 0 0 6 0l4-4a4.2 4.2 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4.2 4.2 0 0 0 6 6l2-2',
    copy:'M9 9h12v12H9zM5 15H3V3h12v2',
    next:'M5 6v5a4 4 0 0 0 4 4h10m-4-4 4 4-4 4',
    check:'M4 12l5 5L20 6',
    sample:'M4 5a12 12 0 0 1 8 1 12 12 0 0 1 8-1v14a12 12 0 0 0-8 1 12 12 0 0 0-8-1zM12 6v14',
    guide:'M4 4h5a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v5h-6a3 3 0 1 0-6 0H4v-5a3 3 0 1 0 0-6z',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',
    quote:'M4 5h6v8l-5 6m9-14h6v8l-5 6M4 5v7h6m4-7v7h6',
    flag:'M5 21V4c6-5 8 5 15 0v11c-7 5-9-5-15 0'
  };
  function icon(key) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',paths[key]);svg.append(path);return svg;
  }
  function label(node,symbol,text) {
    node.replaceChildren(icon(symbol),document.createTextNode(text));
  }
  let rows=[], deleted=[], lang='en', format='read', cursor=-1, editing=null;
  let transient=false, timer, pending=Promise.resolve();
  const t=(key,params={})=>Words[key][Number(lang==='zh-CN')].replace(/\{(\w+)\}/g,(_,k)=>params[k]);
  const names=()=>Draft.labels(lang);
  function toast(key) {
    clearTimeout(timer);
    $('notice').textContent=key?t(key):'';
    $('notice').dataset.key=key||'';
    if(key) timer=setTimeout(()=>$('notice').textContent='',5400);
  }
  function save() {
    if (!ext) return;
    $('status').textContent=t('saving');
    const snapshot=structuredClone(rows);
    const writing=(async()=>{
      await pending;
      try {
        if(snapshot.length) await chrome.storage.session.set({draft:{version:1,items:snapshot}});
        else await chrome.storage.session.remove('draft');
        transient=false;
      } catch { transient=true; }
      if(writing===pending) $('status').textContent=transient?t('private'):snapshot.length?t('saved'):'';
    })();
    pending=writing;
  }
  function sample() {
    return Examples[Number(lang==='zh-CN')].map(([q,a],i)=>({
      ...Draft.item(q,'https://garden.example/swap#comment-'+(i+1),'sample'),reply:a
    }));
  }
  function exampleMode() {return rows.some(r=>r.kind==='sample');}
  function source(row) {
    const text = !row.source?t('noSource'):names()[row.kind]+' · '+new URL(row.source).host+new URL(row.source).hash;
    const link=el(row.source&&row.kind!=='sample'?'a':'span','source');
    if(link.tagName==='A') {link.href=row.source;link.target='_blank';link.rel='noopener noreferrer';}
    link.title=row.source||text;
    label(link,'link',text);
    if(row.quote!==row.original)link.append(' · '+names().edited);
    return link;
  }
  function action(css,symbol,key,fn,n) {
    const b=el('button','tool '+css);
    b.title=t(key); b.setAttribute('aria-label',b.title+' '+(n+1));b.append(icon(symbol));
    b.onclick=fn;return b;
  }
  function focusReply(i) {
    const field=$('items').querySelectorAll('.reply')[i];
    if(field){field.focus({preventScroll:true});field.scrollIntoView({block:'nearest'});}
  }
  function pair(row,i) {
    const box=el('article','pair');
    const index=el('span','index',String(i+1).padStart(2,'0'));
    const body=el('div','body'), head=el('div','row'), q=el('blockquote','passage',row.quote);
    const control=el('div','controls');
    function shift(step) {
      Draft.move(rows,i,step);refresh();focusReply(i+step);
    }
    const up=action('up','up','up',()=>shift(-1),i);up.disabled=i===0;
    const down=action('down','down','down',()=>shift(1),i);down.disabled=i===rows.length-1;
    const drop=action('remove','clear','remove',()=>{
      deleted.push([i,rows.splice(i,1)[0]]);
      if(deleted.length>50) deleted.shift();
      refresh();$('undo').focus();toast('removed');
    },i);
    control.append(action('edit','edit','edit',()=>entry(row),i),up,down,drop);
    head.append(source(row),control);
    const a=el('textarea','reply');a.rows=2;a.value=row.reply;a.maxLength=8000;
    a.setAttribute('aria-label',t('reply',{n:i+1}));a.placeholder=t('placeholder');
    const flag=el('button','flag');
    function state() {
      const unanswered=Draft.open(row);
      flag.classList.toggle('unanswered',unanswered);
      flag.title=row.flag?t('unflag'):!row.reply.trim()?t('blank'):t('flag');
      flag.setAttribute('aria-label',flag.title+' '+(i+1));
      label(flag,row.flag?'flag':unanswered?'next':'check',unanswered?t('pending'):t('completed'));
    }
    flag.onclick=()=>{
      if(!row.reply.trim()&&!row.flag){a.focus();toast('blank');return;}
      row.flag=!row.flag;state();update();save();
    };
    a.oninput=()=>{row.reply=a.value;state();update();save();};
    const answer=el('div','answer');answer.append(a,flag);state();
    body.append(head,q,answer);box.append(index,body);
    return box;
  }
  function render() {
    const list=$('items');
    const y=list.scrollTop;
    list.replaceChildren(...rows.map(pair));
    if (!rows.length) {
      const empty=el('div','empty');
      empty.append(icon('quote'),el('h3','',t('empty')),el('p','',t(ext?'extHint':'emptyHint')));
      list.append(empty);
    }
    list.scrollTop=y;
    $('count').textContent=rows.length;
    $('sample').className=exampleMode()?'example':'';
    label($('sample'),'sample',t(exampleMode()?'example':'sample'));
    $('sample').title=t('sampleAction');
    $('undo').disabled=!deleted.length;
    $('clear').disabled=!rows.length&&!deleted.length;
    update();
  }
  function refresh() {cursor=-1;render();save();}
  function output() {return Draft.output(rows,format==='read'?'md':format,lang);}
  function update() {
    const n=rows.filter(Draft.open).length;
    const count=rows.length-n;
    $('summary').textContent=t('answered',{count,total:rows.length});
    $('meter').style.setProperty('--amount',(100*count/(rows.length||1))+'%');
    $('next').disabled=!n;
    label($('next'),n?'next':'check',n||!rows.length?t('next',{n}):t('done'));
    $('next').title=n?t('jump'):$('next').textContent;
    for (const k of ['read','md','txt','json']) $(k).setAttribute('aria-pressed',k===format);
    const view=$('preview'), pos=view.scrollTop;
    view.className=format;
    view.replaceChildren();
    if (!rows.length) view.append(el('p','quiet',t('noPreview')));
    else if(format==='read') {
      for(const row of rows) {
        const block=el('div','excerpt');
        block.append(el('blockquote','',row.quote),source(row));
        if(row.reply) block.append(el('p','',row.reply));
        if(Draft.open(row)) block.append(el('span','missing',t('pending')));
        view.append(block);
      }
    } else view.textContent=output();
    view.scrollTop=pos;
    $('copy').disabled=$('download').disabled=!rows.length;
    label($('copy'),'copy',t(format==='txt'?'copyTxt':format==='json'?'copyJson':'copy'));
    label($('download'),'download',t('download')+' .'+(format==='json'?'json':format==='txt'?'txt':'md'));
    $('download').title=t('saveHint');
  }
  function translate() {
    document.documentElement.lang=lang;
    document.title='LXQuoteMalkoha · '+t('title');
    for(const e of document.querySelectorAll('[data-t]'))e.textContent=t(e.dataset.t);
    for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',(lang==='en')===(id==='en'));
    $('mode').textContent=t(ext?'extension':'offline');
    label($('guide'),'guide',t(ext?'guideExt':'guide'));
    for(const id of ['load','add','clear','undo']) label($(id),id,t(id));
    label($('policy'),'lock',t(ext?'session':'policy'));
    $('status').textContent=transient?t('private'):ext&&rows.length?t('saved'):'';
    toast();render();
  }
  function change(code) {
    lang=code;translate();
    try {localStorage.setItem('malkoha.lang',code);} catch {toast('langMemory');}
  }
  $('zh').onclick=()=>change('zh-CN');$('en').onclick=()=>change('en');
  window.addEventListener('storage',e=>{
    if(e.key==='malkoha.lang'){lang=Draft.language(e.newValue);translate();}
  });
  $('guide').onclick=()=>{
    $('helpTitle').textContent=t(ext?'how':'guide');
    const steps=ext?['extHint','compose','export']:['unzip','enable','install','extHint','export'];
    $('steps').replaceChildren(...steps.map((key,i)=>{
      const div=el('div','step');
      div.append(icon((ext?['quote','edit','copy']:['download','guide','add','quote','copy'])[i]),el('strong','',String(i+1)),el('span','',t(key)));
      return div;
    }));
    $('helpNote').textContent=t('caution');$('help').showModal();
  };
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  function confirmChange(type,extra='') {
    return new Promise(resolve=>{
      const box=$('confirm');box.returnValue='';
      $('confirmTitle').textContent=t(type+'Title');
      $('consequence').textContent=t(type==='combine'?'combineNote':'consequence')+extra;
      function finish(accept) {
        box.close();
        resolve(accept);
      }
      $('accept').textContent=t(type);$('accept').onclick=()=>finish(true);
      $('cancelConfirm').onclick=()=>finish(false);
      box.oncancel=event=>{event.preventDefault();finish(false);};
      box.showModal();
    });
  }
  async function replace(data,key) {
    if((rows.length||deleted.length)&&!await confirmChange(data.length?'replace':'clear'))return;
    rows=data;deleted=[];format='read';refresh();
    $('items').scrollTop=$('preview').scrollTop=0;
    toast(key);
  }
  $('sample').onclick=()=>replace(sample(),'sampleNote');
  $('clear').onclick=()=>replace([]);
  $('undo').onclick=()=>{
    if(rows.length>=50)return toast('limit');
    const [i,row]=deleted.pop();rows.splice(i,0,row);refresh();focusReply(Math.min(i,rows.length-1));toast('restored');
  };
  let practice=null;
  $('pick').onmousedown=event=>event.preventDefault();
  $('pick').onclick=()=>{
    const selection=getSelection();
    const paragraphs=[...$('examples').children];
    const index=paragraphs.findIndex(p=>p.contains(selection.anchorNode)&&p.contains(selection.focusNode));
    if(index<0||!selection.toString().trim())return problem('selectFirst');
    practice=sample()[index];
    $('quote').value=selection.toString();
    $('url').value=practice.source;
    $('lab').open=false;$('problem').hidden=true;$('quote').focus();
  };
  function entry(row) {
    if(!row && rows.length>=50)return toast('limit');
    editing=row;practice=null;
    $('lab').hidden=!!row||ext;$('lab').open=false;
    $('examples').replaceChildren(...sample().map(r=>el('p','',r.quote)));
    $('entryTitle').textContent=t(row?'edit':'add');
    $('quote').value=row?.quote||'';$('url').value=row?.source||'';
    $('problem').hidden=true;
    $('trim').textContent=t('trim');$('restore').textContent=t('restore');$('restore').hidden=!row;
    $('entry').showModal();
  }
  $('add').onclick=()=>entry(null);
  function problem(key) {$('problem').textContent=t(key);$('problem').hidden=false;}
  $('trim').onclick=()=>{
    const field=$('quote');
    if(field.selectionStart===field.selectionEnd)return problem('selectFirst');
    field.value=field.value.slice(field.selectionStart,field.selectionEnd);field.focus();$('problem').hidden=true;
  };
  $('restore').onclick=()=>{$('quote').value=editing.original;$('quote').focus();};
  $('apply').onclick=async()=>{
    const url=$('url').value;
    let row;
    try {row=Draft.item($('quote').value,url);} catch {return problem('invalid');}
    if(editing) {
      if(editing.source!==url) {editing.kind='manual';editing.source=url;}
      editing.quote=row.quote;
    } else {
      if(practice?.source===url) row.kind='sample';
      if(rows.length && exampleMode()!==(row.kind==='sample')) {
        if(!await confirmChange('replace'))return;
        rows=[];deleted=[];
      }
      rows.push(row);
    }
    $('entry').close();refresh();focusReply(editing?rows.indexOf(editing):rows.length-1);
  };
  $('next').onclick=()=>{
    for(let i=0;i<rows.length;i++){
      cursor=(cursor+1)%rows.length;
      if(Draft.open(rows[cursor])){focusReply(cursor);break;}
    }
  };
  for(const key of ['read','md','txt','json']) $(key).onclick=()=>{
    toast();format=key;update();$('preview').scrollTop=0;
  };
  $('copy').onclick=async()=>{
    try {await navigator.clipboard.writeText(output());toast('copied');}
    catch {
      if(format==='read'){format='md';update();}
      const r=document.createRange();r.selectNodeContents($('preview'));$('preview').focus();
      const selection=getSelection();selection.removeAllRanges();selection.addRange(r);toast('manualCopy');
    }
  };
  $('download').onclick=()=>{
    const url=URL.createObjectURL(new Blob([output()],{type:format==='json'?'application/json':'text/plain;charset=utf-8'}));
    const link=el('a');link.href=url;link.download='reply-draft.'+(format==='json'?'json':format==='txt'?'txt':'md');
    link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);toast('saveStarted');
  };
  $('load').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];$('file').value='';if(!file)return;
    $('load').disabled=true;toast('reading');
    try {
      if(file.size>6291456)throw Error();
      const data=Draft.read(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
      await replace(data,'imported');
    } catch {toast('badFile');}
    finally {$('load').disabled=false;}
  };

  // A single editor owns the session. A sleeping worker never owns unsaved replies.
  async function consume(pick) {
    if(pick.error) return toast(pick.error);
    if(rows.length>=50) return toast('limit');
    let row;
    try {row=Draft.item(pick.quote,pick.source,pick.kind);}
    catch {return toast('unsafe');}
    if(rows.length && (pick.partial || rows.some(r=>r.source && !Draft.same(r.source,row.source)))) {
      if(!await confirmChange('combine','\n'+row.source)) return toast('cancelled');
    }
    rows.push(row);refresh();focusReply(rows.length-1);
    toast(pick.partial?'partial':row.kind==='page'?'fallback':'captured');
    await pending;
  }
  async function boot() {
    try {lang=Draft.language(localStorage.getItem('malkoha.lang'));} catch {}
    if(!ext) rows=sample();
    if(ext) {
      try {
        const {draft}=await chrome.storage.session.get('draft');
        if(draft) rows=Draft.read(JSON.stringify(draft));
      } catch {transient=true;}
    }
    translate();
    document.documentElement.dataset.ready='true';
    if(!ext)return;
    if(location.hash==='#storage'){transient=true;$('status').textContent=t('private');return;}
    let inbox=Promise.resolve();
    async function drain() {
      const all=await chrome.storage.session.get(null);
      for(const key of Object.keys(all).filter(k=>k.startsWith('pick-'))) {
        while(document.querySelector('dialog[open]')) {
          await new Promise(done=>document.querySelector('dialog[open]').addEventListener('close',done,{once:true}));
        }
        await consume(all[key]);
        await chrome.storage.session.remove(key);
      }
    }
    function enqueue() {
      const previous=inbox;
      inbox=(async()=>{
        try {await previous;await drain();}
        catch {transient=true;$('status').textContent=t('private');}
      })();
    }
    chrome.storage.onChanged.addListener((delta,area)=>{
      if(area==='session'&&Object.keys(delta).some(k=>k.startsWith('pick-') && delta[k].newValue))enqueue();
    });
    enqueue();
  }
  if(ext) {
    void navigator.locks.request('malkoha-editor',{ifAvailable:true},async lock=>{
      if(!lock) {
        try {lang=Draft.language(localStorage.getItem('malkoha.lang'));} catch {}
        document.documentElement.lang=lang;
        document.body.replaceChildren(el('p','blocked',t('blocked')));return;
      }
      await boot();
      await new Promise(done=>window.addEventListener('pagehide',done,{once:true}));
    });
  } else void boot();
})();
