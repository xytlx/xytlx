'use strict';
(() => {
  const $ = id=>document.getElementById(id);
  const C = Arbor;
  const icons = {
    folder:'M3 18V5h7l2 3h9v3M3 19h16l3-8H6z',
    paste:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6m-6 4h4',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.3 9a2.8 2.8 0 1 1 4.4 2.3Q12 12.2 12 14M12 17h.01',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
    x:'M6 6l12 12M18 6 6 18',undo:'M4 5v6h6M4 11c5-8 16-6 16 5v2',
    redo:'M20 5v6h-6m6 0C15 3 4 5 4 16v2',
    nib:'m3 21 3-12 10-4 3 3-4 10zM3 21l8-8m-1-1a1.4 1.4 0 1 0 2-2 1.4 1.4 0 1 0-2 2M16 5l2-2 3 3-2 2',
    paper:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
    code:'m7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18',
    link:'M9 8H7a4 4 0 1 0 0 8h2m6-8h2a4 4 0 0 1 0 8h-2M8 12h8',
    alert:'M12 3 2 20h20L12 3Zm0 6v5m0 3h.01',
    up:'m6 15 6-6 6 6',down:'m6 9 6 6 6-6',
    check:'m4 12 5 5L20 6',forward:'M4 12h15m-6-6 6 6-6 6',
    expand:'M14 4h6v6M20 4l-7 7M10 20H4v-6m0 6 7-7',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
    sub:'M3 8h17l-4-4m5 12H4l4 4',
    add:'M5 12h14m-7-7v14',del:'M5 12h14',
    note:'M4 5h16v12H9l-5 4zM8 9h8m-8 4h5',mark:'m4 16 5 4 11-13-5-4zM3 21h11'
  };
  function el(tag,cls,text) {
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(text!==undefined)e.textContent=text;
    return e;
  }
  function icon(name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','glyph');
    path.setAttribute('d',icons[name]);svg.append(path);
    return svg;
  }
  function label(e,text) { e.setAttribute('aria-label',text); e.title=text; }
  function button(id,key,style,action,glyph) {
    const e=el('button',style,t(key));if(id)e.id=id;
    if(glyph)e.prepend(icon(glyph));e.onclick=action;
    return e;
  }
  function disabled(ids,v) { for(const id of ids.split(' '))$(id).disabled=!!v; }
  const key='LXEditArbor.language';
  let language='en',storage=true;
  try { if(localStorage.getItem(key)==='zh-CN') language='zh-CN'; }
  catch { storage=false; }
  function t(key,vars={}) {
    return messages[language][key].replace(/\{(\w+)\}/g,(_,k)=>vars[k]??'');
  }
  const examples={
    en:`The last ferry

By {~~early evening~>dusk~~}, the rain had stopped. From the end of the pier, we could see the {++yellow ++}lights of the ferry across the bay.

The boat was {--almost exactly --}ten minutes late. A man in a red coat stood beside the gate, folding a newspaper into {==four neat squares==}.{>>Keep this detail. It gives the scene a sense of time.<<}

When the ramp came down, the crowd {~~went~>drifted~~} forward. I stayed by the rail and watched the water close over the wake.

On the far shore, {++one by one, ++}the windows of the houses went dark.`,
    'zh-CN':`末班渡轮

{~~傍晚时分~>暮色渐浓时~~}，雨停了。站在码头尽头，我们能看见海湾对岸渡轮上{++昏黄的++}灯光。

船晚了{--差不多整整--}十分钟。一个穿红外套的人站在闸门边，把报纸叠成{==四个齐整的方块==}。{>>保留这个细节。它让人感受到时间在流逝。<<}

跳板放下时，人群向前{~~走去~>缓缓涌去~~}。我留在栏杆旁，看着船后的水面渐渐合拢。

对岸的房子里，窗灯{++一盏接一盏地++}熄灭了。`
  };
  function example() {
    const d=C.parse(examples[language],'Last ferry.txt');d.sample=true;
    return d;
  }
  let docs=[example()], current=0, busy=false, pasteBuffer='', errorInfo;
  const doc=()=>docs[current];
  const active=d=>d.items[d.index];
  const visible=p=>p.raw.slice(3,-3);
  const desc=p=>p.kind==='sub'?p.before+' → '+p.after:visible(p);
  const status=p=>t(p.decision==='accept'?'accepted':p.decision==='reject'?'rejected':'pending');
  function notice(text) { $('notice').textContent=text; }
  function showError(code,vars) {
    errorInfo=code?[code,vars]:null;
    $('error').hidden=!code;
    $('errorMsg').textContent=code?t(code,vars):'';
  }

  function localize() {
    document.documentElement.lang=language;
    document.title='LXEditArbor · '+t('helpTitle');
    document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
    document.querySelectorAll('[data-label]').forEach(e=>label(e,t(e.dataset.label)));
    document.querySelectorAll('[data-icon]').forEach(e=>{
      if(!e.querySelector('svg'))e.prepend(icon(e.dataset.icon));
    });
    $('en').setAttribute('aria-pressed',language==='en');
    $('zh').setAttribute('aria-pressed',language==='zh-CN');
    if(errorInfo)showError(...errorInfo);
  }
  function switchLanguage(lang) {
    language=lang;
    try {localStorage.setItem(key,language);storage=true;}catch{storage=false;}
    if(doc()?.sample) {
      const old=doc(), next=example();
      next.items.forEach((p,i)=>p.decision=old.items[i].decision);
      Object.assign(next,{index:old.index,past:old.past,future:old.future,rawMode:old.rawMode});
      docs[current]=next;
    }
    localize();render('keep');notice(storage?'':t('noStorage'));
  }

  function ink(p,d) {
    const b=el('span','inline '+p.kind+' '+p.decision);
    b.tabIndex=0;b.setAttribute('role','button');
    b.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();b.click();}
    };
    b.dataset.index=p.id;
    label(b,t('action',{n:p.id+1})+' · '+t(p.kind)+' · '+desc(p)+' · '+status(p));
    if(d.rawMode)b.append(p.raw);
    else {
      const trailing=/[ \t]+$/.exec(visible(p))?.[0]||'';
      const show=s=>trailing?s.slice(0,-trailing.length)||'␣':s;
      if(!/[\r\n]/.test(p.raw)&&p.raw.length<32)b.classList.add('short');
      if(p.kind==='sub'||p.kind==='del')b.append(el('s','',p.kind==='sub'?p.before:show(p.before)));
      if(p.kind==='sub')b.append(' ');
      if(p.kind==='sub'||p.kind==='add')b.append(el('ins','',show(p.after)));
      if(p.kind==='mark')b.append(el('mark','',show(p.before)));
      if(p.kind==='note')b.append(icon('note'));
      b.append(el('sup','',p.id+1));
      if(trailing&&p.kind!=='note')b.append(trailing);
    }
    b.onclick=()=>select(p.id,'paper');
    return b;
  }
  function paper(d) {
    const sheet=$('sheet');
    sheet.classList.toggle('raw',!!d.rawMode);
    sheet.replaceChildren();
    const frag=document.createDocumentFragment();
    let row,left,right,number=1;
    function newLine() {
      row=el('div','pair');left=el('div','original');right=el('div','final');
      left.dataset.line=number;
      row.append(left,right);frag.append(row);
    }
    newLine();
    if(!d.raw)left.append(el('span','muted',t('blank')));
    if(d.sample)row.classList.add('headline');
    for(const p of d.parts) {
      if(p.kind || p.issue) {
        if(p.kind) {
          left.append(ink(p,d));
          const span=el('span','result',C.result(p));span.dataset.result=p.id;
          right.append(span);
        } else {
          const warning=el('span','warning',p.raw);warning.id='warn'+p.warning;
          warning.title=t(p.issue);left.append(warning);right.append(p.raw);
        }
        number+=(p.raw.match(/\r\n?|\n/g)||[]).length;
      } else {
        const chunks=p.raw.split(/(\r\n?|\n)/);
        for(let i=0;i<chunks.length;i+=2) {
          if(i) {number++; newLine();}
          if(chunks[i]) {
            for(const col of [left,right])col.append(p.code?el('code','',chunks[i]):chunks[i]);
          }
        }
      }
    }
    sheet.append(frag);
    $('raw').replaceChildren(icon('code'),t(d.rawMode?'styled':'raw'));
    $('raw').setAttribute('aria-pressed',!!d.rawMode);
  }
  function list(d) {
    const container=$('list');container.replaceChildren();
    if(!d.items.length) {
      const e=el('div','noChanges');e.append(icon('paper'),el('h3','',t('none')),el('p','',t('noneHelp')));
      container.append(e);
    }
    const frag=document.createDocumentFragment();
    for(const p of d.items) {
      const b=el('button','change '+p.kind+' '+p.decision);
      b.dataset.index=p.id;
      const title=el('span','kind',t(p.kind));
      title.prepend(icon(p.kind));
      const top=el('span','meta');
      const end=el('span','line',p.decision==='pending'?t('line',{n:p.line}):status(p));
      if(p.decision!=='pending')end.prepend(icon(p.decision==='accept'?'check':'x'));
      top.append(title,end);
      const excerpt=el('span','excerpt');
      if(p.kind==='sub')excerpt.append(el('s','',p.before),el('span','arrow',' → '),el('ins','',p.after));
      else excerpt.textContent=desc(p).trim()||t('space');
      b.append(el('span','num',String(p.id+1).padStart(2,'0')),top,excerpt);
      b.onclick=()=>select(p.id,'list');
      b.title=desc(p); frag.append(b);
    }
    container.append(frag);
  }
  function focusWithin(view,target,center=false) {
    if(!target)return;
    const r=target.getBoundingClientRect(), v=view.getBoundingClientRect();
    if(r.top<v.top+2||r.bottom>v.bottom-2) view.scrollTop+=r.top-v.top-(center?v.height*.27:0);
    if(r.left<v.left||r.right>v.right)view.scrollLeft+=r.left-v.left;
  }
  function select(index,origin='nav') {
    const d=doc(),p=d.items[index];
    if(!p)return;
    d.index=index;
    for(const e of document.querySelectorAll('[aria-current=true]'))e.removeAttribute('aria-current');
    const b=$('list').children[index];
    const mark=$('sheet').querySelector('[data-index="'+index+'"]');
    for(const e of [b,mark]) e.setAttribute('aria-current','true');
    if(origin!=='keep') {
      focusWithin($('list'),b);
      if(origin!=='paper')focusWithin($('sheet'),mark,true);
    }
    $('hint').textContent=t(!C.pending(d)?'done':p.kind==='note'?'noteHint':p.kind==='mark'?'markHint':'hint');
    $('position').textContent=t('select',{n:index+1,total:d.items.length});
    $('accept').setAttribute('aria-pressed',p.decision==='accept');
    $('reject').setAttribute('aria-pressed',p.decision==='reject');
  }
  function render(mode='fresh') {
    const d=doc(),sheet=$('sheet'),rail=$('list');
    const old=[sheet.scrollTop,rail.scrollTop,rail.scrollLeft];
    const empty=!d;
    $('empty').hidden=!empty; $('empty').parentNode.classList.toggle('vacant',empty);
    document.querySelector('.bar').hidden=empty;
    disabled('export remove',empty||busy);disabled('open paste',busy);
    $('jump').hidden=empty;
    if(empty) {sheet.replaceChildren();rail.replaceChildren();$('docs').replaceChildren();return;}
    $('docs').replaceChildren(...docs.map((f,i)=>new Option((docs.length>1?(i+1)+' / '+docs.length+'   ·   ':'')+f.name,String(i))));
    $('docs').value=current;$('docs').title=d.name;
    $('sample').hidden=!d.sample;
    const n=C.pending(d),total=d.items.length;
    $('status').textContent=total?t('progress',{done:total-n,total}):t('noChanges');
    $('progress').hidden=!total;$('progress').max=total||1;$('progress').value=total-n;
    label($('progress'),$('status').textContent);
    $('count').textContent=total;
    disabled('undo',!d.past.length);disabled('redo',!d.future.length);
    disabled('previous next',total<2);
    document.querySelector('.decide').hidden=!total;
    $('warnings').hidden=!d.warnings.length;
    $('warnings').replaceChildren(icon('alert'),t('warnings',{n:d.warnings.length}));
    $('jump').replaceChildren(t(n?'remaining':'ready',{n}),icon(n?'forward':'check'));
    label($('jump'),t(n?'jump':'export'));
    $('hint').textContent=t('noneHelp');
    if(mode==='decision') {
      d.items.forEach((p,i)=>{
        const b=rail.children[i];
        if(b.classList.contains(p.decision))return;
        b.className='change '+p.kind+' '+p.decision;
        const end=b.querySelector('.line');
        end.textContent=p.decision==='pending'?t('line',{n:p.line}):status(p);
        if(p.decision!=='pending')end.prepend(icon(p.decision==='accept'?'check':'x'));
        const original=sheet.querySelector('[data-index="'+i+'"]');
        const next=ink(p,d);
        const focused=document.activeElement===original;
        original.replaceWith(next);
        if(focused)next.focus({preventScroll:true});
        sheet.querySelector('[data-result="'+i+'"]').textContent=C.result(p);
      });
    } else {paper(d);list(d);}
    sheet.scrollTop=mode==='fresh'?0:old[0];
    rail.scrollTop=mode==='fresh'?0:old[1];rail.scrollLeft=mode==='fresh'?0:old[2];
    select(d.index,mode);
  }
  function adjacent(delta) {
    const d=doc();if(d?.items.length)select((d.index+delta+d.items.length)%d.items.length);
  }
  function nextPending(d) {
    for(let j=1;j<=d.items.length;j++) {
      const i=(d.index+j)%d.items.length;
      if(d.items[i].decision==='pending')return i;
    }
    return d.index;
  }
  function decide(value) {
    const d=doc();if(!d||!active(d))return;
    const p=active(d);
    C.decide(d,d.index,value);
    d.index=nextPending(d);
    render('decision');
    notice(t('action',{n:p.id+1})+' · '+status(p));
  }
  function historyMove(which) {
    const d=doc();if(!d||!d[which==='undo'?'past':'future'].length)return;
    C[which](d);render('decision');notice(t(which)+' · '+status(active(d)));
  }

  const modal=$('modal');
  const close=()=>modal.close();
  function dialog(title,...nodes) {
    $('dialogTitle').textContent=t(title);
    $('body').replaceChildren(...nodes);
    modal.showModal();
    modal.scrollTop=0;
  }
  const para=key=>el('p','',t(key));
  function guide() {
    const keys=el('div','keys');
    for(const [k,v] of [['navigate','Alt + ↑ / ↓'],['accept','Alt + A'],['reject','Alt + R'],['undo','Ctrl / ⌘ + Z'],['redo','Ctrl / ⌘ + Shift + Z']]) {
      keys.append(el('span','',t(k)),el('kbd','',v));
    }
    dialog('helpTitle',para('how'),para('how2'),para('how3'),el('h3','',t('keys')),keys,para('private'));
  }
  function detail() {
    const p=active(doc());
    const value=v=>el('pre','',v||t('omitted'));
    dialog('detail',el('p','',t(p.kind)+' · '+t('line',{n:p.line})+' · '+status(p)),
      el('h3','',t('rawLabel')),value(p.raw),el('h3','',t('ifYes')),value(p.after),
      el('h3','',t('ifNo')),value(p.before));
  }
  function warnings() {
    const list=el('div','issues');
    for(const p of doc().warnings) {
      const b=el('button','issue');
      b.append(el('strong','',t('line',{n:p.line})+' · '+t(p.issue)),el('span','',p.raw.slice(0,170)));
      b.onclick=()=>{
        close();
        const e=$('warn'+p.warning);
        focusWithin($('sheet'),e,true);e.tabIndex=-1;e.focus({preventScroll:true});
      };
      list.append(b);
    }
    dialog('warningTitle',para('warningHelp'),list);
  }
  function remove() {
    const actions=el('div','actions');
    actions.append(button(null,'cancel','outline',close),button('confirm','confirm','danger',()=>{
      close();docs.splice(current,1);current=Math.max(0,current-1);
      showError();notice('');render();
    }));
    dialog('remove',el('strong','filename',doc().name),para('removeHelp'),actions);
  }
  const size=d=>new TextEncoder().encode(d.raw).length;
  const live=()=>docs.filter(d=>!d.sample);
  function readDraft(value,name) {
    if(new TextEncoder().encode(value).length>1048576)throw Error('large');
    let n=1;
    for(const _ of value.matchAll(/\r\n?|\n/g))if(++n>10000)throw Error('large');
    return C.parse(value,name);
  }
  function validate(drafts) {
    if(drafts.length>30||drafts.reduce((n,d)=>n+size(d),0)>8388608||
      drafts.some(d=>size(d)>1048576||d.items.length+d.warnings.length>2000)) {
      throw Error('large');
    }
  }
  function add(drafts) {
    const keep=live();
    validate([...keep,...drafts]);
    current=keep.length;docs=keep.concat(drafts);
    showError();notice('');render();
  }
  function paste() {
    const input=el('textarea');input.id='text';input.value=pasteBuffer;input.spellcheck=false;
    const title=el('label','',t('text'));title.htmlFor='text';
    const actions=el('div','actions'),msg=el('p','bad');
    msg.setAttribute('role','alert');
    const start=button('start','start','primary',()=>{
      try {
        add([readDraft(input.value,t('pasteName'))]);pasteBuffer='';close();
      }catch{msg.textContent=t('large');}
    });
    const change=()=>{pasteBuffer=input.value;start.disabled=!pasteBuffer;msg.textContent='';};
    input.oninput=change;change();
    actions.append(button(null,'cancel','outline',close),start);
    dialog('paste',para('pasteHelp'),title,input,msg,actions);input.focus();
  }
  async function openFiles() {
    const files=Array.from($('files').files);$('files').value='';
    if(!files.length||busy)return;
    let file;
    busy=true;showError();notice(t('reading'));disabled('open paste export remove',true);
    try {
      if(live().length+files.length>30||files.some(f=>f.size>1048576)||
        files.reduce((n,f)=>n+f.size,0)+live().reduce((n,d)=>n+size(d),0)>8388608)throw Error('large');
      const drafts=[];
      for(file of files) {
        if(!/\.(txt|md|markdown|mkd|mdown|text)$/i.test(file.name))throw Error('invalid');
        const value=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
        if(value.includes('\0'))throw Error('invalid');
        const d=readDraft(value,file.name);validate([d]);drafts.push(d);
      }
      add(drafts);
    }catch(e){showError(e.message==='large'?'large':'invalid',{name:file?.name||''});}
    finally{busy=false;disabled('open paste',false);disabled('export remove',!doc());notice('');}
  }

  function save(name,data,mime) {
    try {
      const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type:mime}));
      a.download=name;document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      $('downloadMsg').textContent=t('download',{name});
    } catch {$('downloadMsg').textContent=t('failed');}
  }
  function exportReview() {
    if(!doc()||busy)return;
    const d=doc();
    const clean=button('clean','clean','primary',()=>{
      const f=C.entries([d])[0];save(f.name,f.text,'text/plain;charset=utf-8');
    },'download');
    clean.disabled=!!C.pending(d);
    const log=button('log','log','outline',()=>{
      const f=C.entries([d],true)[0];
      save(f.name,f.text,'application/json');
    },'file');
    const actions=el('div','actions exports');actions.append(clean,log);
    const nodes=[el('strong','filename',d.name),actions];
    if(clean.disabled)nodes.push(para('blocked'));
    if(docs.length>1) {
      const batch=button('batch','batch','outline',()=>save('LXEditArbor.zip',C.zip(C.entries(docs)),'application/zip'),'download');
      batch.disabled=docs.some(C.pending);
      nodes.push(el('hr'),batch,para('groupHelp'));
    }
    if(docs.some(f=>f.warnings.length))nodes.push(el('p','caution',t('anyWarning')));
    const msg=el('p');msg.id='downloadMsg';msg.setAttribute('role','status');
    dialog('exportTitle',...nodes,para('logHelp'),para('saveHelp'),msg);
  }

  const commands={
    open:()=>$('files').click(),paste,guide,export:exportReview,close,remove,
    dismiss:()=>showError(),en:()=>switchLanguage('en'),zh:()=>switchLanguage('zh-CN'),
    accept:()=>decide('accept'),reject:()=>decide('reject'),detail,warnings,
    undo:()=>historyMove('undo'),redo:()=>historyMove('redo'),
    previous:()=>adjacent(-1),next:()=>adjacent(1),
    raw:()=>{doc().rawMode=!doc().rawMode;render('update');},
    jump:()=>C.pending(doc())?select(nextPending(doc())):exportReview(),
    example:()=>{docs=[example()];current=0;showError();notice('');render();}
  };
  for(const [id,command] of Object.entries(commands))$(id).onclick=command;
  $('docs').onchange=()=>{current=Number($('docs').value);notice('');render();};
  $('files').onchange=openFiles;
  document.addEventListener('keydown',e=>{
    if(modal.open||!doc()||e.isComposing||busy)return;
    const k=e.key.toLowerCase();
    let action;
    if((e.ctrlKey||e.metaKey)&&k==='z')action=e.shiftKey?'redo':'undo';
    if(e.altKey&&!e.ctrlKey&&!e.metaKey)action=({ArrowUp:'previous',ArrowDown:'next',ArrowLeft:'previous',
      ArrowRight:'next',KeyA:'accept',KeyR:'reject'})[e.code];
    if(action){e.preventDefault();if(!e.repeat)commands[action]();}
  });
  window.addEventListener('resize',()=>{if(doc())select(doc().index);});
  localize();render();if(!storage)notice(t('noStorage'));
})();
