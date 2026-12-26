'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const icons={
    open:'M3 17V5h7l2 3h9v3M3 20l2-9h17l-2 9H3Z',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14M12 17h.01',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    note:'M13 4H4v16h16v-9M9 15l1-4 9-9 3 3-9 9-4 1Z',
    swap:'M3 8h17l-4-4m5 12H4l4 4',
    file:'M5 2h9l5 5v15H5zM14 2v6h5M10 12l-2 2 2 2m4-4 2 2-2 2',
    browse:'M5 4h14v16H5zM9 4V2h6v2M9 11h6M12 8v6',
    clear:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
    fold:'M4 12h16M8 4l4 4 4-4M8 20l4-4 4 4',
    unfold:'M4 12h16M8 8l4-4 4 4m-8 8 4 4 4-4',
    up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',
    close:'M6 6l12 12M6 18 18 6',go:'M20 5v10H4m5-5-5 5 5 5',
    restart:'M3 5v6h6M3.5 11a8.5 8.5 0 1 1 2.1 7',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10h.01'
  };
  function icon(id){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d',icons[id]);
    for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
      'stroke-width':id==='file'?1.4:1.75,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})){
      svg.setAttribute(key,value);
    }
    svg.append(path);
    return svg;
  }
  document.querySelectorAll('[data-icon]').forEach(e=>e.prepend(icon(e.dataset.icon)));
  function node(tag,cls='',text=''){
    const e=document.createElement(tag);
    e.className=cls;
    e.textContent=text;
    return e;
  }
  const sample=v=>[
    '// ==UserScript==',
    '// @name        Reading Lens',
    '// @namespace   lens.example',
    '// @version     '+(v?'1.5.0':'1.4.0'),
    '// @description A quiet view for long articles',
    '// @match       https://journal.example/*',
    ...(v?['// @match       https://notes.example/*']:[]),
    '// @include     https://books.example/read/*',
    ...(!v?['// @exclude     https://journal.example/drafts/*']:[]),
    '// @grant       GM_getValue',
    ...(v?['// @grant       GM_setValue']:[]),
    '// @require     https://cdn.example/lens-'+(v?'2':'1')+'.js',
    ...(v?['// @connect     archive.example']:[]),
    '// @run-at      '+(v?'document-end':'document-idle'),
    '// ==/UserScript==',
    '',
    'const settings = {',
    '  fontSize: '+(v?'18':'16')+',',
    '  lineHeight: 1.6,',
    '  theme: "'+(v?'paper':'light')+'",',
    ...(v?['  remember: true,']:[]),
    '};',
    '',
    'function readingTime(words) {',
    '  const pace = 220;',
    '  const minutes = Math.ceil(words / pace);',
    '  return Math.max(1, minutes);',
    '}',
    '',
    'function articleLabel(title, words) {',
    '  const time = readingTime(words);',
    '  return title + " · " + time + " min";',
    '}',
    '',
    'function layout(width) {',
    '  const margin = '+(v?'32':'24')+';',
    '  return Math.min(width - margin, '+(v?'760':'680')+');',
    '}',
    '',
    ...(v?['const theme = "paper";','const mode = "focus";']:['const mode = "default";'])
  ].join('\n');

  const storageKey='LXGrantGleam.language';
  let lang='en';
  try{if(localStorage.getItem(storageKey)==='zh-CN')lang='zh-CN'}catch{}
  let t=messages[lang],a,b,model,demo=false,onlyBody=false,folded=true;
  let opened=new Set(),rows=[],changes=[],ranges=[],selected=null,target=-1;
  let busy=false,issue='',message='',timer,side=null;
  const tr=(key,args={})=>t[key].replace(/\{(\w+)\}/g,(_,k)=>args[k]);
  const pressed=(e,value)=>e.setAttribute('aria-pressed',String(value));
  function label(el,s){
    el.title=s;
    el.setAttribute('aria-label',s);
  }
  function localize(){
    t=messages[lang];
    document.documentElement.lang=lang;
    document.title='LXGrantGleam · '+t.title;
    document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t[e.dataset.t]);
    document.querySelectorAll('[data-label]').forEach(e=>label(e,t[e.dataset.label]));
    pressed($('en'),lang==='en');
    pressed($('zh'),lang==='zh-CN');
    $('memo').placeholder=t.placeholder;
    $('line').placeholder=t.line;
  }
  function notify(){
    $('notice').hidden=!busy&&!message;
    $('notice').textContent=busy?t.wait:t[message]||'';
    $('error').hidden=!issue;
    $('error').textContent=t[issue]||'';
    $('open').disabled=busy;
    $('left').disabled=busy;
    $('right').disabled=busy;
    $('clear').disabled=busy;
    $('sample').disabled=busy;
    $('swap').disabled=busy||!a||!b;
    $('export').disabled=$('notes').disabled=busy||!model;
    $('viewer').setAttribute('aria-busy',String(busy));
  }
  function status(key='',error=false){
    clearTimeout(timer);
    issue=error?key:'';
    message=error?'':key;
    notify();
    if(message)timer=setTimeout(()=>status(),3500);
  }
  function files(){
    const warnings=[];
    for(const [doc,id,title] of [[a,'left',t.before],[b,'right',t.after]]){
      const version=doc?.tags.find(tag=>tag.key==='version')?.value;
      $(id+'Version').textContent=version||'';
      $(id+'Name').textContent=doc?.name||t.replace;
      label($(id),[title,doc?.name,version,doc&&tr('lineCount',{n:doc.lines.length}),t.replace].filter(Boolean).join(' · '));
      if(doc&&doc.status!=='ok')warnings.push(title+' — '+t[doc.status]);
    }
    if(model?.coarse)warnings.push(t.coarse);
    $('warning').textContent=warnings.join('  ');
    $('warning').hidden=!warnings.length;
    $('demo').hidden=!demo;
    $('filter').disabled=!model;
    $('bar').hidden=!model;
    $('empty').hidden=!!model;
    $('viewer').hidden=!model;
    $('prompt').textContent=a?t.needRight:b?t.needLeft:t.emptyHint;
    notify();
  }

  function renderIndex(){
    const list=$('fields'),offset=list.scrollTop,items=document.createDocumentFragment();
    const fields=model?.fields||[];
    $('fieldCount').textContent=fields.length;
    for(const f of fields){
      if($('filter').checked&&f.kind==='same')continue;
      const btn=node('button'),name='@'+f.key;
      btn.dataset.key=f.key;
      btn.title=name+' · '+t[f.kind];
      btn.append(node('span','fieldName',name),node('span','reason '+f.kind,t[f.kind]));
      pressed(btn,selected===f);
      btn.onclick=()=>{
        if(selected===f){closeDetail();return}
        selected=f;
        if(onlyBody){setRows(false);renderRows()}
        for(const other of list.querySelectorAll('button'))pressed(other,btn===other);
        detail();
        const line=f.added[0]||f.removed[0]||f.next[0]||f.old[0];
        jumpTo(f.next.includes(line)?'b':'a',line.line);
      };
      items.append(btn);
    }
    if(!items.childNodes.length)items.append(node('p','',fields.length?t.noChanges:t.noTags));
    list.replaceChildren(items);
    list.scrollTop=offset;
  }
  function closeDetail(){
    selected=null;
    $('detail').hidden=true;
    $('values').replaceChildren();
    const btn=$('fields').querySelector('[aria-pressed="true"]');
    if(btn){pressed(btn,false);btn.focus({preventScroll:true})}
  }
  function detail(){
    $('detail').hidden=!selected;
    $('values').replaceChildren();
    if(!selected)return;
    $('detailKey').textContent='@'+selected.key;
    $('kind').className='reason '+selected.kind;
    $('kind').textContent=t[selected.kind];
    for(const [items,key,diffs] of [[selected.old,'a',selected.removed],[selected.next,'b',selected.added]]){
      const group=node('div');
      const changed=new Set(diffs);
      if(!items.length)group.append(node('span','comment',t.unlisted));
      for(const item of items){
        const btn=node('button',changed.has(item)?key==='a'?'minus':'plus':'');
        btn.title=tr('showLine',{n:item.line});
        const sign=changed.has(item)?key==='a'?'−':'+':'';
        btn.append(node('span','num',item.line+' '+sign),node('span','',item.value||t.none));
        btn.onclick=()=>jumpTo(key,item.line);
        group.append(btn);
      }
      $('values').append(group);
    }
  }
  function setRows(body){
    onlyBody=body;
    rows=(body?model?.body:model?.rows)||[];
    changes=[];
    for(let i=0;i<rows.length;i++)if(rows[i].changed&&!rows[i-1]?.changed)changes.push(i);
    ranges=Review.folds(rows);
    opened.clear();
    target=changes.length&&changes[0]<9?changes[0]:-1;
    $('viewer').scrollTop=0;
  }
  function toolbar(){
    pressed($('full'),!onlyBody);
    pressed($('bodyOnly'),onlyBody);
    const plus=rows.filter(r=>r.changed&&r.b).length,minus=rows.filter(r=>r.changed&&r.a).length;
    $('plus').textContent='+'+plus;
    $('minus').textContent='−'+minus;
    label($('plus'),tr('addedLines',{n:plus}));
    label($('minus'),tr('removedLines',{n:minus}));
    $('fold').disabled=!ranges.length;
    const collapsed=folded&&ranges.some(([l])=>!opened.has(l));
    $('foldText').textContent=collapsed?t.expand:t.fold;
    $('fold').firstElementChild.replaceWith(icon(collapsed?'unfold':'fold'));
    $('prev').disabled=$('next').disabled=!changes.length;
    const i=changes.findLastIndex(n=>n<=target);
    $('counter').textContent=changes.length?(i+1)+' / '+changes.length:t.identical;
    $('counter').title=changes.length?tr('of',{i:i+1,n:changes.length}):t.identical;
  }
  function tint(code,text){
    // Small visual hints only. Nothing in the input is interpreted as markup.
    if(text.length>800){code.textContent=text;return}
    if(/^\s*\/\//.test(text)){
      const m=/^(\s*\/\/\s*)(@[\w:-]+)(.*)$/.exec(text);
      if(!m)code.append(node('span','comment',text));
      else code.append(node('span','comment',m[1]),node('span','key',m[2]),m[3]);
      return;
    }
    let pos=0;
    for(const m of text.matchAll(/("[^"]*"|'[^']*')|(\b(?:const|function|return|let|var|if|else|true|false)\b)|(\b\d+(?:\.\d+)?\b)/g)){
      code.append(text.slice(pos,m.index),node('span',m[1]?'literal':m[2]?'control':'digit',m[0]));
      pos=m.index+m[0].length;
    }
    code.append(text.slice(pos));
  }
  function highlight(code,text,other){
    let n=0,m=0;
    const len=Math.min(text.length,other.length);
    while(n<len&&text[n]===other[n])n++;
    while(m<len-n&&text.at(-1-m)===other.at(-1-m))m++;
    if(n&&/[\uD800-\uDBFF]/.test(text[n-1]))n--;
    if(m&&/[\uDC00-\uDFFF]/.test(text[text.length-m]))m--;
    const end=text.length-m;
    tint(code,text.slice(0,n));
    if(n<end)code.append(node('mark','',text.slice(n,end)));
    code.append(text.slice(end));
  }
  function cell(r,side){
    const left=side==='a',line=r[side],other=left?r.b:r.a;
    const el=node('div','cell'+(!line?' blank':r.changed?left?' del':' ins':''));
    if(!line)return el;
    const gutter=node('span','gutter',String(line));
    gutter.append(node('span','sign',r.changed?left?'−':'+':''));
    const code=node('code'),text=model[side].lines[line-1];
    if(r.changed&&other)highlight(code,text,(left?b:a).lines[other-1]);
    else tint(code,text);
    el.append(gutter,code);
    return el;
  }
  function renderRows(){
    toolbar();
    const viewer=$('viewer'),out=document.createDocumentFragment(),map=document.createDocumentFragment();
    const offset=viewer.scrollTop;
    const hidden=new Map(folded?ranges.filter(([l])=>!opened.has(l)):[]);
    for(let i=0;i<rows.length;i++){
      if(hidden.has(i)){
        const from=i,to=hidden.get(i);
        const button=node('button','fold',tr('show',{n:to-from}));
        button.prepend(icon('unfold'));
        button.onclick=()=>{
          const y=button.getBoundingClientRect().top;
          opened.add(from);
          renderRows();
          viewer.scrollTop+=$('row'+from).getBoundingClientRect().top-y;
          viewer.focus({preventScroll:true});
        };
        out.append(button);
        i=to-1;
        continue;
      }
      const pair=node('div','pair'+(target===i?' target':''));
      pair.id='row'+i;
      pair.append(cell(rows[i],'a'),cell(rows[i],'b'));
      out.append(pair);
    }
    if(model&&!rows.length)out.append(node('div','fold',t.noBody));
    for(const n of changes){
      const tick=node('i');
      tick.style.top=(100*n/rows.length)+'%';
      map.append(tick);
    }
    $('map').replaceChildren(map);
    viewer.replaceChildren(out);
    viewer.scrollTop=offset;
  }
  function reveal(i){
    if(i<0)return status('invalidLine',true);
    status();
    const old=$('row'+target);
    if(old)old.classList.remove('target');
    target=i;
    if(!$('row'+i)){
      for(const [l,r] of ranges)if(i>=l&&i<r)opened.add(l);
      renderRows();
    }
    const e=$('row'+i),viewer=$('viewer');
    e.classList.add('target');
    viewer.scrollTop+=(e.getBoundingClientRect().top-viewer.getBoundingClientRect().top)/(viewer.currentCSSZoom||1)-viewer.clientHeight*.3;
    toolbar();
  }
  function jumpTo(side,line){
    const i=rows.findIndex(r=>r[side]===line);
    if(i<0&&onlyBody&&Number.isInteger(line)&&line>0&&line<=model[side].end){
      setRows(false);
      renderRows();
      jumpTo(side,line);
    }else reveal(i);
  }
  function render(){
    files();
    renderIndex();
    detail();
    renderRows();
  }
  function reset(left,right,example=false,keepNote=false){
    a=left;
    b=right;
    model=a&&b?Review.compare(a,b):null;
    demo=example;
    selected=null;
    folded=true;
    $('filter').checked=false;
    $('fields').scrollTop=0;
    $('line').value='';
    if(!keepNote){
      $('memo').value='';
      $('hasNote').hidden=true;
    }
    setRows(false);
    status();
    render();
  }
  function canReplace(){return !$('memo').value||window.confirm(t.confirm)}
  function example(){
    if(canReplace())reset(Review.parse(sample(false),'reading-lens-1.4.user.js'),Review.parse(sample(true),'reading-lens-1.5.user.js'),true);
  }
  async function load(files,where){
    if(busy)return;
    if(!files.length||files.length>2)return status('count',true);
    busy=true;
    status();
    try{
      const docs=await Promise.all([...files].map(async f=>{
        if(f.size>Review.limits.bytes)throw Error('large');
        return Review.parse(Review.decode(await f.arrayBuffer()),f.name);
      }));
      if($('helpDialog').open||$('noteDialog').open)return;
      if(!canReplace())return;
      const left=demo?null:a,right=demo?null:b;
      if(docs.length===2){
        reset(...docs);
        status('pairNotice');
      }else if(where==='b'||(!where&&left&&!right))reset(left,docs[0]);
      else reset(docs[0],right);
    }catch(err){
      const known=['empty','large','wide','lines','binary','encoding'];
      status(known.includes(err.message)?err.message:'error',true);
    }finally{
      busy=false;
      notify();
    }
  }
  for(const id of ['open','left','right'])$(id).onclick=()=>{
    side=$(id).dataset.side;
    $('picker').click();
  };
  $('picker').onchange=()=>{
    load(Array.from($('picker').files),side);
    $('picker').value='';
    side=null;
  };
  function endDrag(){
    document.body.classList.remove('dragging');
    document.querySelectorAll('.over').forEach(e=>e.classList.remove('over'));
  }
  window.addEventListener('dragover',e=>{
    e.preventDefault();
    endDrag();
    if(!e.dataTransfer.types.includes('Files'))return;
    document.body.classList.add('dragging');
    e.target.closest('[data-side]')?.classList.add('over');
  });
  window.addEventListener('dragleave',e=>{if(!e.relatedTarget)endDrag()});
  window.addEventListener('drop',e=>{
    e.preventDefault();
    endDrag();
    if(!$('helpDialog').open&&!$('noteDialog').open)load(e.dataTransfer.files,e.target.closest('[data-side]')?.dataset.side);
  });
  $('clear').onclick=()=>{if(canReplace())reset(null,null)};
  $('swap').onclick=()=>reset(b,a,demo,true);
  $('sample').onclick=example;
  $('closeDetail').onclick=closeDetail;
  $('filter').onchange=()=>{
    if($('filter').checked&&selected?.kind==='same')closeDetail();
    renderIndex();
  };
  for(const id of ['full','bodyOnly'])$(id).onclick=()=>{
    selected=null;
    setRows(id==='bodyOnly');
    render();
  };
  $('fold').onclick=()=>{
    const collapsed=folded&&ranges.some(([l])=>!opened.has(l));
    folded=!collapsed;
    opened.clear();
    if(folded)target=-1;
    renderRows();
  };
  $('jump').onsubmit=e=>{
    e.preventDefault();
    const v=$('line').value.trim();
    if(!/^\d+$/.test(v))return status('invalidLine',true);
    jumpTo($('side').value,Number(v));
  };
  $('next').onclick=()=>reveal(changes.find(i=>i>target)??changes[0]);
  $('prev').onclick=()=>reveal(changes.findLast(i=>i<target)??changes.at(-1));
  $('help').onclick=()=>$('helpDialog').showModal();
  $('notes').onclick=()=>$('noteDialog').showModal();
  $('memo').oninput=()=>$('hasNote').hidden=!$('memo').value;
  document.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
  $('export').onclick=()=>{
    try{
      const blob=new Blob([Review.report(model,t,$('memo').value)],{type:'text/plain;charset=utf-8'});
      const url=URL.createObjectURL(blob);
      const link=node('a');
      link.href=url;
      link.download='LXGrantGleam-review.txt';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      status('finished');
    }catch{status('exportError',true)}
  };
  function choose(value){
    const y=$('viewer').scrollTop,detailY=$('values').scrollTop;
    lang=value;
    try{localStorage.setItem(storageKey,lang)}catch{}
    localize();
    render();
    $('viewer').scrollTop=y;
    $('values').scrollTop=detailY;
  }
  $('en').onclick=()=>choose('en');
  $('zh').onclick=()=>choose('zh-CN');
  localize();
  example();
})();
