'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const icons={
    help:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M9 9a3 3 0 1 1 5 2.2Q12 12.5 12 14m0 3h.01',
    sample:'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
    clear:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
    file:'M6 3h8l5 5v13H5V3h1m8 0v6h5M8 13h8m-8 4h5',
    folderButton:'M3 6V4h7l2 3h9v13H3V6m0 5h18',
    swap:'M3 8h17l-4-4m5 12H4l4 4',
    all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    commands:'M4 5l7 7-7 7m9-1h7',
    settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    keys:'M2 5h20v14H2zM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
    menus:'M4 5h.5M9 5h11M4 12h.5M9 12h11M4 19h.5M9 19h11',
    activation:'M14 2L4 14h7l-1 8 10-12h-7z',
    engines:'M6 6h12v12H6zM9 3v3m6-3v3m-6 12v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3M10 10h4v4h-4z',
    entries:'M10 4h10v16H10M3 12h12m-4-4 4 4-4 4',
    info:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20m0-10v5m0-10h.01',
    copy:'M8 8h12v13H8zM4 16V3h12',
    export:'M12 15V2m-5 5 5-5 5 5M4 12v9h16v-9',
    download:'M12 15V2m-5 8 5 5 5-5M4 16v5h16v-5',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
    close:'M6 6l12 12M6 18 18 6',
    reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
    arrow:'M4 12h15m-5-5 5 5-5 5', chevron:'M9 6l6 6-6 6',
    added:'M5 12h14M12 5v14',removed:'M5 12h14',changed:'M4 16l12-12 4 4-12 12H4zM13 7l4 4',
    alert:'M12 3L2 21h20zM12 10v4m0 3h.01'
  };
  function el(tag,cls='',text) {
    const n=document.createElement(tag);
    if(cls) n.className=cls;
    if(text!==undefined)n.textContent=text;
    return n;
  }
  function icon(name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',icons[name]);
    svg.append(path);
    return svg;
  }
  function label(n,text){n.setAttribute('aria-label',text);n.title=text;}
  const storageKey='LXSpecCedar.language';
  let lang='en';
  try { if(localStorage.getItem(storageKey)==='zh-CN') lang='zh-CN'; } catch {}
  let t=UI_TEXT[lang];
  let pair, demo, diff, shown, group='all', expanded=null, pageSize=60;
  const faults=['',''], loading=[false,false], revision=[0,0];
  const kinds=['added','changed','removed'];
  function example(newer){
    const command=(name,title)=>({command:'inkpad.'+name,title});
    const shortcut=(key,when)=>({command:'inkpad.preview',key,when});
    return Manifest.parse(JSON.stringify({
      publisher:'papertrail',name:'inkpad',version:newer?'2.0.0':'1.8.2',
      main:newer?'./dist/main.js':'./out/index.js',
      engines:{vscode:newer?'^1.90.0':'^1.82.0'},
      activationEvents:newer?['onLanguage:markdown','onStartupFinished']:['onLanguage:markdown'],
      contributes:{
        commands:[
          command('preview',newer?'Preview document':'Open preview'),
          ...(newer?[command('exportPdf','Export as PDF')]:[command('print','Print document')]),
          command('outline','Toggle outline')
        ],
        configuration:{properties:{
          'inkpad.autoSave':{type:'boolean',default:newer},
          'inkpad.previewMode':{type:'string',default:newer?'side':'inline',enum:['side','inline']},
          'inkpad.tabSize':{type:'number',default:newer?2:4},
          ...(newer?{'inkpad.showToolbar':{type:'boolean',default:true}}:{})
        }},
        keybindings:[shortcut(newer?'ctrl+shift+p':'ctrl+alt+p','editorTextFocus'),shortcut('ctrl+k p','!editorTextFocus')],
        menus:{'editor/title':[{command:'inkpad.preview',group:newer?'navigation@2':'navigation@1'}],
          'editor/context':newer?[]:[{command:'inkpad.print',when:'editorTextFocus'}]}
      }
    }));
  }
  function translate(){
    t=UI_TEXT[lang];
    document.documentElement.lang=lang;
    document.title='LXSpecCedar · '+t.title;
    for (const n of document.querySelectorAll('[data-t],[data-i],[data-label]')) {
      const {i,t:key,label:keyLabel}=n.dataset;
      if(key||i) n.replaceChildren();
      if(i) n.append(icon(i));
      if(key) n.append(document.createTextNode(t[key]));
      if(keyLabel) label(n,t[keyLabel]);
    }
    $('search').placeholder=t.searchHint;
    $('visible').parentNode.title=t.visibleHelp;
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    $('toast').hidden=true;
  }
  function source(i) {
    const m=pair[i], side=i?t.right:t.left;
    const root=$('source'+i), text=el('div','fileinfo'), actions=el('div','pickers');
    const head=el('div','sourceTitle');
    head.append(el('span','side',side));
    if(m) head.append(el('b','version',m.version));
    text.append(head,el('div','identity',loading[i]?t.reading:m?m.id:t.choose));
    if(!m && !loading[i]) text.append(el('small','',t.orFolder));
    for(const folder of [false,true]){
      const id=folder?'folder':'file', btn=el('button'), input=el('input');
      input.type='file';
      input.hidden=true;
      if(folder) input.setAttribute('webkitdirectory','');
      else input.accept='.json,application/json';
      btn.id=id+i;
      btn.append(icon(folder?'folderButton':'file'));
      if(!folder) btn.append(document.createTextNode(t.open));
      const name=(folder?t.folderButton:t.open)+' · '+side;
      label(btn,name);
      label(input,name);
      btn.disabled=loading[i] || (folder && !('webkitdirectory' in input));
      btn.onclick=()=>input.click();
      input.onchange=()=>{if(input.files.length)load(i,Array.from(input.files),folder);};
      actions.append(btn,input);
    }
    const err=el('div','problem',faults[i]?t[faults[i]]:'');
    err.id='error'+i;
    err.setAttribute('role','alert');
    root.setAttribute('aria-busy',loading[i]);
    root.replaceChildren(text,actions,err);
  }
  async function load(i,files,folder) {
    const rev=++revision[i];
    loading[i]=true;faults[i]='';
    source(i);
    refresh();
    try {
      const file=Manifest.selectFile(files,folder);
      let text;
      const bytes=await file.arrayBuffer();
      try {text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);} catch {throw new Error('json');}
      const m=Manifest.parse(text);
      if (rev!==revision[i]) return;
      if(demo){pair=[null,null];demo=false;}
      pair[i]=m;
    } catch(e) {
      if(rev!==revision[i])return;
      if(demo){pair=[null,null];demo=false;}
      pair[i]=null;
      faults[i]=['json','schema','manifest','folder','size'].includes(e.message)?e.message:'read';
    }
    loading[i]=false;
    reset();
    render();
    $((folder?'folder':'file')+i).focus({preventScroll:true});
    if(faults[i]) $('status').textContent=t[faults[i]];
  }
  function start(withSample) {
    demo=withSample;
    pair=demo?[example(false),example(true)]:[null,null];
    for (const i of [0,1]) {revision[i]++;faults[i]='';loading[i]=false;}
    reset();
    render();
  }
  function reset(){
    group='all';$('visible').checked=false;$('kind').value='all';$('search').value='';
    expanded=null;pageSize=60;
  }
  function render(){
    source(0);source(1);
    $('sample').hidden=demo;$('demo').hidden=!demo;
    refresh();
  }
  function refresh(){
    const busy=loading.some(Boolean);
    diff=!busy && pair.every(Boolean)?Manifest.compare(...pair):null;
    $('swap').disabled=!diff;
    $('export').disabled=$('quickCopy').disabled=!diff;
    $('clear').disabled=!busy&&!pair.some(Boolean)&&!faults.some(Boolean);
    $('alerts').replaceChildren();
    $('notes').replaceChildren();
    for (const k of diff?.notes||[]) {
      if(['mismatch','identity','lower','version'].includes(k)){
        const a=el('div','warning');
        a.append(icon('alert'),el('span','',t[k]));
        $('alerts').append(a);
      }
      if(!['mismatch','identity','lower','version'].includes(k)) $('notes').append(el('p','',t[k]));
    }
    $('notes').append(el('p','',t.limit));
    results();
  }
  function badge(kind,value) {
    const block=el('span','badge '+kind);
    block.append(icon(kind),document.createTextNode((value===undefined?'':value+' ')+t[kind]));
    return block;
  }
  function display(value){
    if(value===undefined)return t.unset;
    if(typeof value==='string')return value.trim().length && value.trim()===value?value:JSON.stringify(value);
    return JSON.stringify(value);
  }
  function cell(row,side,field) {
    const value=row[side], n=el('span','value '+side);
    n.dataset.side=t[side];
    if (value===undefined){
      n.textContent='—';
      n.classList.add('missing');n.title=t.unset;
    } else {
      const v=field?(Object.hasOwn(value,field)?value[field]:undefined):value;
      const str=field==='default'&&typeof v==='string'?JSON.stringify(v):display(v);
      n.textContent=str;
      n.title=str;
      if (field==='key') n.classList.add('chord');
    }
    return n;
  }
  function rowElement(r,index) {
    const area=el('div','change '+r.kind), btn=el('button','grid line');
    area.dataset.group=r.group;
    const active=expanded===index;
    btn.setAttribute('aria-expanded',String(active));
    const name=el('span','name');
    const desc=[t[r.group],r.context==='configurationDefaults'?t.override:r.context].filter(Boolean);
    let field='';
    if(r.kind==='changed' && r.fields.length) field=r.fields.includes('default')?'default':r.fields[0];
    else if(r.group==='settings' && Object.hasOwn(r.after||r.before,'default')) field='default';
    else if(r.group==='commands' && Object.hasOwn(r.after||r.before,'title'))field='title';
    else if(r.group==='keys')field='key';
    const fieldLabels={default:t.default,when:t.when,key:t.key,group:t.group,title:t.titleField};
    if(field)desc.push(Object.hasOwn(fieldLabels,field)?fieldLabels[field]:field);
    if(r.fields.length>1)desc.push('+'+(r.fields.length-1));
    name.append(el('b','',r.key),el('small','',desc.join(' · ')));
    const arrow=el('span','arrow');
    if(r.kind==='changed')arrow.append(icon('arrow'));
    const caret=el('span','caret');caret.append(icon('chevron'));
    btn.append(badge(r.kind),name,cell(r,'before',field),arrow,cell(r,'after',field),caret);
    btn.title=active?t.hide:t.show;
    btn.setAttribute('aria-label',[btn.title,t[r.kind],r.key,...desc,
      t.before,btn.children[2].title,t.after,btn.children[4].title].join(' · '));
    btn.onclick=()=>{
      expanded=active?null:index;
      drawRows();
      $('results').children[index].firstChild.focus({preventScroll:true});
    };
    area.append(btn);
    if(active){
      const detail=el('div','detail');
      if(r.fields.length)detail.append(el('div','fieldNames',t.fields+' · '+r.fields.join(', ')));
      for(const side of ['before','after']){
        const box=el('div');
        box.append(el('strong','',t[side]),el('pre','',r[side]===undefined?t.unset:JSON.stringify(r[side],null,2)));
        detail.append(box);
      }
      area.append(detail);
    }
    return area;
  }
  function drawRows(){
    const out=$('results');
    $('labels').hidden=!shown.length;
    $('more').hidden=pageSize>=shown.length;
    if(shown.length){
      out.replaceChildren(...shown.slice(0,pageSize).map(rowElement));
      return;
    }
    const empty=el('div','empty');
    empty.id='empty';
    const has=!!diff?.rows.length;
    empty.append(icon(diff?'search':'file'),el('h3','',loading.some(Boolean)?t.reading:!diff?t.waiting:has?t.empty:t.noChanges),
      el('p','',!diff?t.waitingTip:has?t.emptyHelp:t.limit));
    if(diff && has) {
      const button=el('button','',t.reset);
      button.onclick=()=>{$('reset').click();$('search').focus();};
      empty.append(button);
    }
    out.replaceChildren(empty);
  }
  function results(){
    const visible=$('visible').checked, q=$('search').value, kind=$('kind').value;
    const list=Manifest.filter(diff?.rows||[],{visible,q,kind});
    shown=Manifest.filter(list,{group});
    const nav=$('areas');
    nav.replaceChildren();
    for(const [index,k] of ['all',...Manifest.groups].entries()){
      const btn=el('button','area');
      btn.dataset.area=k;
      btn.disabled=!diff || (visible && index>4);
      btn.setAttribute('aria-pressed',k===group);
      btn.append(icon(k),el('span','',t[k]),el('span','count',String(k==='all'?list.length:list.filter(r=>r.group===k).length)));
      btn.onclick=()=>{
        group=k;expanded=null;pageSize=60;results();
        nav.children[index].focus({preventScroll:true});
      };
      nav.append(btn);
    }
    $('total').textContent=shown.length;
    $('stats').replaceChildren(...kinds.map(k=>badge(k,shown.filter(r=>r.kind===k).length)));
    $('reset').disabled=!(visible||q||kind!=='all'||group!=='all');
    for(const id of ['visible','kind','search']) $(id).disabled=!diff;
    $('status').textContent=diff?t.rows+' '+shown.length+' / '+diff.rows.length:loading.some(Boolean)?t.reading:t.waiting;
    drawRows();
  }
  function summary(){
    const language=$('reportLang').value;
    $('summary').lang=language;
    $('summary').value=Manifest.markdown(diff,shown,language,demo);
    $('copyState').textContent='';
    $('reportCount').textContent=t.scope+'   '+shown.length+' / '+diff.rows.length;
  }
  function openReport(){
    $('reportLang').value=lang;
    summary();$('report').showModal();
  }
  let timer;
  async function copy(quick){
    const text=quick?Manifest.markdown(diff,shown,lang,demo):$('summary').value;
    try {
      await navigator.clipboard.writeText(text);
      if(quick){
        $('toast').textContent=t.copied;$('toast').hidden=false;
        clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2400);
      }else $('copyState').textContent=t.copied;
    } catch {
      if(quick)openReport();
      $('summary').focus();$('summary').select();
      $('copyState').textContent=t.manual;
    }
  }
  $('download').onclick=()=>{
    const a=el('a');
    const url=URL.createObjectURL(new Blob([$('summary').value],{type:'text/markdown;charset=utf-8'}));
    a.href=url;a.download='LXSpecCedar-'+$('reportLang').value+'.md';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  $('copy').onclick=()=>copy(false);
  $('quickCopy').onclick=()=>copy(true);
  $('export').onclick=openReport;
  $('reportLang').onchange=summary;
  $('help').onclick=()=>$('guide').showModal();
  for (const btn of document.querySelectorAll('.close')) btn.onclick=()=>btn.closest('dialog').close();
  for (const id of ['en','zh']) $(id).onclick=()=>{
    lang=id==='en'?'en':'zh-CN';
    try { localStorage.setItem(storageKey,lang); } catch {}
    translate();render();
  };
  $('swap').onclick=()=>{pair.reverse();expanded=null;render();};
  $('clear').onclick=()=>{start(false);$('file0').focus();};
  $('sample').onclick=()=>{start(true);$('file0').focus();};
  $('more').onclick=()=>{
    const first=pageSize;pageSize+=60;drawRows();$('results').children[first].firstChild.focus();
  };
  $('reset').onclick=()=>{reset();results();$('search').focus();};
  for(const id of ['kind','visible','search']) $(id).oninput=()=>{
    if($('visible').checked && Manifest.groups.indexOf(group)>3)group='all';
    expanded=null;pageSize=60;results();
  };
  translate();
  start(true);
})();
