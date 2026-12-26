'use strict';
(() => {
const $=s=>document.querySelector(s);
const svgPaths={
  upload:'M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
  download:'M12 3v13m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  plus:'M12 5v14M5 12h14',close:'m6 6 12 12M6 18 18 6',
  search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM16 16l5 5',
  save:'M4 4h13l4 4v12H4zM8 4v6h8V4M8 20v-6h9v6',
  more:'M5 12h.1m6.9 0h.1m6.9 0h.1',
  library:'M3 5v14h4V5zm7 0v14h4V5zm7 1 4 13',
  right:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 9a3 3 0 1 1 5 2.3Q12 12 12 14m0 3h.1',
  copy:'M9 9h11v12H9zM15 6V3H4v12h2',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  code:'m7 6-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',
  format:'m4 20 12-12-3-3L1 17zm5-11 3 3M19 2v5m-2.5-2.5h5M18 13v7m-3.5-3.5h7M5 2v5M2.5 4.5h5',
  fold:'M5 3l7 6 7-6M5 21l7-6 7 6',
  expand:'m5 9 7-6 7 6M5 15l7 6 7-6',
  edit:'M4 20l4-1L21 6l-3-3L5 16zM14 7l3 3',
  trash:'M3 6h18m-15 0 1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
  tree:'M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4m-6 4v-4h12v4',
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h5',
  diamond:'m12 3 9 9-9 9-9-9z',arrow:'M6 18 18 6M7 6h11v11',
  check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l3 3 5-6',
  warn:'M12 3 1.5 21h21zM12 9v5m0 3h.1',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9h.1',
  dot:'M5 12h.1m6.9 0h.1m6.9 0h.1'
};
const icon=key=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${key==='more'?3.3:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${svgPaths[key]}"/></svg>`;
const sample=()=>[
  {name:'catalog.graphql',text:`query ProductDetails($id: ID!, $limit: Int = 3) {
  product(id: $id) {
    ...ProductCard
    description
    reviews(first: $limit) {
      ...ReviewFields
    }
  }
}

query BrowseCatalog($category: String!) {
  products(category: $category) {
    ...ProductCard
    stock {
      ...StockLevel
    }
  }
}

mutation AdjustStock($id: ID!, $delta: Int!) {
  adjustStock(id: $id, delta: $delta) {
    ...StockLevel
  }
}`},
  {name:'product.graphql',text:`fragment ProductCard on Product {
  id
  name
  price {
    ...MoneyFields
  }
  image {
    ...ImageFields
  }
}

fragment StockLevel on Inventory {
  available
  reserved
}`},
  {name:'shared.graphql',text:`fragment MoneyFields on Money {
  amount
  currency
}

fragment ImageFields on Image {
  url
  altText
}

fragment AuthorInfo on User {
  id
  displayName
}

fragment ShippingInfo on Delivery {
  region
  estimatedDays
}`},
  {name:'reviews.graphql',text:`fragment ReviewFields on Review {
  rating
  body
  author {
    ...AuthorInfo
  }
}`}
];
const pref='LXFragmentRill.lang';
let zh=false;
try{zh=localStorage.getItem(pref)==='zh-CN'}catch{}
const t=(key,n)=>labels[key][zh?1:0].replace('{n}',n);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const name=d=>d.name||t('anonymous');
const shown=s=>esc(s.length>160?s.slice(0,157)+'…':s);
const ell=s=>`<span class="ell" title="${esc(s)}">${esc(s)}</span>`;
const glyph=d=>d.kind==='fragment'?icon('diamond'):`<span class="op ${d.kind}" title="${t(d.kind)}">${d.kind[0].toUpperCase()}</span>`;
let files=sample(), demo=true, result=Rill.analyze(files);
let source=false, file=0, line=0, formatted=false, folded=new Set(), collapsed=new Set();
let noticeTimer, reading=false, confirmAction, editor, rowLimit=600, itemLimit=120;
const dialog=$('dialog');
function notice(key,sticky=false){
  clearTimeout(noticeTimer);
  $('#notice').hidden=!key;
  if(!key)return;
  $('#notice').dataset.key=key;
  $('#notice').textContent=t(key);
  if(!sticky)noticeTimer=setTimeout(()=>$('#notice').hidden=true,4000);
}
function translate(){
  document.documentElement.lang=zh?'zh-CN':'en';
  document.title='LXFragmentRill · '+t('title');
  $('#zh').setAttribute('aria-pressed',zh);
  $('#en').setAttribute('aria-pressed',!zh);
  for(const e of document.querySelectorAll('[data-i], [data-t], [data-label]')){
    const d=e.dataset;
    if(d.i||d.t)e.innerHTML=(d.i?icon(d.i):'')+(d.t?t(d.t):'');
    if(d.label){e.title=t(d.label);e.setAttribute('aria-label',e.title);}
  }
  $('#search').placeholder=t('search');
  $('#search').setAttribute('aria-label',t('search'));
  $('#library').setAttribute('aria-label',t('library'));
  $('#items').setAttribute('aria-label',t('library'));
  $('#rail').setAttribute('aria-label',t('dependencies'));
  if(!$('#notice').hidden)$('#notice').textContent=t($('#notice').dataset.key);
}
function language(value){
  zh=value;
  try{localStorage.setItem(pref,zh?'zh-CN':'en')}catch{}
  translate(); render();
}
function nav(){
  const filter=$('#search').value.trim().toLowerCase();
  const group=(label,data,attr)=>{
    const items=data.map((d,i)=>({d,i})).filter(({d})=>name(d).toLowerCase().includes(filter));
    if(filter&&!items.length)return '';
    const rows=items.slice(0,itemLimit).map(({d,i})=>{
      const selected=attr==='op'?d===result.selected:source&&d.file===file&&(attr==='file'||line===d.line);
      return `<button data-${attr}="${i}" aria-pressed="${selected}" title="${esc(name(d))}${attr==='file'?'':' · '+esc(files[d.file].name)+' · '+t('line',d.line)}">
        ${attr==='file'?icon('file'):glyph(d)}${ell(name(d))}${selected?icon('right'):''}</button>`;
    }).join('');
    return `<h2>${t(label)}<span>${items.length}</span></h2>${rows}${items.length>itemLimit?`<button data-more="list">${t('range')}</button>`:''}`;
  };
  $('#items').innerHTML=group('operations',result.ops,'op')+group('fragments',result.fragments,'frag')+
    group('files',files.map((f,file)=>({name:f.name,file})),'file')||`<p>${t('none')}</p>`;
}
function rail(){
  $('#total').textContent=Math.max(0,result.order.length-1);
  const depths=new Map();
  const tree=result.order.slice(0,itemLimit).map((d,i)=>{
    const parent=result.parents.get(d);
    const depth=parent?depths.get(parent)+1:0;
    depths.set(d,depth);
    return {d,i,depth:Math.min(depth,4)};
  });
  // The vertical segments stop exactly at each subtree's last sibling.
  const tails=new Set();
  const rows=[];
  for(let k=tree.length-1;k>=0;k--){
    const {d,i,depth}=tree[k];
    for(const n of tails)if(n>depth)tails.delete(n);
    let lines='';
    for(let j=1;j<=depth;j++){
      lines+=`<span aria-hidden="true" class="stem ${j===depth?'elbow':''} ${tails.has(j)?'through':''}"></span>`;
    }
    tails.add(depth);
    const f=files[d.file].name;
    rows.push(`<button class="branch" data-dep="${i}" title="${t('jump')} · ${esc(f)} · ${t('line',d.line)}">
      ${lines}<span class="node">${glyph(d)}</span><span class="details">${ell(name(d))}<small>${ell(f)}<span>${zh?t('line',d.line):'L'+d.line}</span></small></span>${icon('arrow')}</button>`);
  }
  $('#tree').innerHTML=rows.reverse().join('')+(tree.length<result.order.length?`<button data-more="tree">${t('range')}</button>`:'')||
    `<p>${t('empty')}</p>`;
  const issues=[...result.issues].sort((a,b)=>Number(a.code==='unused')-Number(b.code==='unused'));
  $('#diagnostics').innerHTML=`<div class="railhead">${icon('shield')}<h2>${t('checks')}</h2><span class="counter">${issues.length}</span></div>`+
    (issues.slice(0,itemLimit).map(e=>`<button class="issue ${e.code==='unused'?'unused':''}" data-issue="${e.code}" data-at="${e.file}" data-line="${e.line}">
      ${icon(e.code==='unused'?'info':'warn')}<span>${t(e.code)}<b>${shown(e.name)}</b><small>${esc(files[e.file].name)} · ${zh?t('line',e.line):'L'+e.line}</small></span>${icon('arrow')}</button>`).join('')||
      `<p class="ok">${icon('check')}${t('clean')}</p>`)+
      (issues.length>itemLimit?`<button data-more="issues">${t('range')}</button>`:'');
}
function paint(text,section,startNo){
  const rows=[''], boundaries=new Map(), stack=[];
  let offset=0, previous='';
  const append=(s,cls)=>{
    const parts=s.split(/\r\n?|\n/);
    parts.forEach((part,i)=>{
      if(i)rows.push('');
      if(part)rows[rows.length-1]+=cls?`<span class="${cls}">${esc(part)}</span>`:esc(part);
    });
  };
  try{
    for(const tok of Rill.lex(text)){
      append(text.slice(offset,tok.start));
      const v=tok.value;
      if(v==='{')stack.push(rows.length-1);
      if(v==='}'){
        const from=stack.pop();
        if(from!==undefined&&rows.length-1>from)boundaries.set(from,rows.length-1);
      }
      let cls=tok.type;
      if(tok.type==='name'){
        if(['query','mutation','subscription','fragment','on'].includes(v))cls='keyword';
        else if(previous==='...'||previous==='fragment')cls='spread';
        else if(previous==='$')cls='variable';
        else if(['query','mutation','subscription','on'].includes(previous)||/^[A-Z]/.test(v))cls='type';
      }
      if(v==='$')cls='variable';
      if(v==='...')cls='spread';
      append(v,cls);
      if(tok.type!=='comment')previous=v;
      offset=tok.end;
    }
    append(text.slice(offset));
  }catch{
    rows.splice(0,rows.length,'');append(text);
  }
  let html='',count=0;
  const first=source?Math.max(0,Math.min(line-Math.floor(rowLimit/2),rows.length-rowLimit)):0;
  if(first)html+=`<button data-more="rows">${t('range')} ↑</button>`;
  for(let i=first;i<rows.length;i++){
    if(count++>=rowLimit){
      html+=`<button data-more="rows">${t('range')}</button>`;
      break;
    }
    const id=section+'-'+i, shut=collapsed.has(id), num=i+startNo;
    const button=boundaries.has(i)?`<button data-fold="${id}" aria-expanded="${!shut}" aria-label="${t(shut?'unfold':'collapse')} · ${t('line',num)}">${icon(shut?'right':'down')}</button>`:'';
    html+=`<div class="row${source&&num===line?' highlight':''}"><span class="number">${num}</span><span class="gutter">${button}</span><code>${rows[i]}${shut?' … }':''}</code></div>`;
    if(shut)i=boundaries.get(i);
  }
  return html;
}
function viewer(){
  const d=result.selected, ok=result.ok;
  const total=source?Number(!!files[file]):result.order.length;
  const all=!!total&&folded.size===total;
  $('#fold').dataset.t=all?'expand':'fold';
  $('#fold').dataset.i=all?'expand':'fold';
  $('#fold').innerHTML=icon($('#fold').dataset.i)+t($('#fold').dataset.t);
  $('#assembled').setAttribute('aria-pressed',!source);
  $('#source').setAttribute('aria-pressed',source);
  $('#format').setAttribute('aria-pressed',formatted);
  $('#code').setAttribute('aria-label',t(source?'source':'assembled'));
  $('#source').disabled=!files.length;
  $('#format').hidden=source;
  $('#format').disabled=!total;
  $('#fold').disabled=!total;
  $('#remove').hidden=$('#edit').hidden=!source||!total;
  $('#save').disabled=!files.length;
  $('#copy').disabled=$('#export').disabled=!ok;
  $('#copy').title=$('#export').title=ok?t('assembled'):t('blocked');
  let no=1,bytes=0;
  const sections=source&&files[file]?[{file,line:1,raw:files[file].text}]:result.order;
  const html=sections.slice(0,itemLimit).map((part,i)=>{
    const text=formatted&&!source?Rill.pretty(part.raw):part.raw;
    const shut=folded.has(i), info=files[part.file].name;
    const num=no;
    no+=text.split(/\r\n?|\n/).length+1;
    bytes+=new TextEncoder().encode(text).length;
    const heading=`<div class="section">
      <button data-section="${i}" aria-expanded="${!shut}" aria-label="${t(shut?'unfold':'collapse')} · ${esc(info)}">${icon(shut?'right':'down')}</button>
      ${source?icon('file')+ell(info):`<button class="jump" title="${t('jump')}" data-dep="${i}">${icon('file')}${ell(info)}<span>${zh?t('line',part.line):'L'+part.line}</span>${icon('arrow')}</button>`}
      ${!source&&i?`<span class="partname">${icon('diamond')}${ell(name(part))}</span>`:''}</div>`;
    return heading+(shut?'':`<div class="codeblock">${paint(text,i,num)}</div>`);
  }).join('');
  const more=sections.length>itemLimit;
  $('#code').innerHTML=html?html+(more?`<button data-more="section">${t('range')}</button>`:''):
    `<div class="empty">${icon('layers')}<h2>${t(files.length?'empty':'noFiles')}</h2><p>${t(files.length?'need':'start')}</p><button class="primary" data-add>${t('new')}</button></div>`;
  const lines=no-2;
  $('#stats').innerHTML=`<span class="${ok?'ok':'error'}">${icon(ok?'check':'warn')}${t(ok?'ready':d||result.issues.some(e=>e.code!=='unused')?'blocked':'empty')}</span>`+
    (total&&!more?`<span>${t(lines===1?'single':'lines',lines)} &nbsp;·&nbsp; ${bytes+(source?0:2*total-1)} B</span>`:'');
}
function render(){
  const d=result.selected;
  $('#label').textContent=t(demo?'sample':'local');
  $('#count').textContent=t(files.length===1?'one':'many',files.length);
  $('h1').textContent=d?name(d):t('empty');
  $('h1').title=$('h1').textContent;
  $('#kind').textContent=d?t(d.kind):'';
  $('#kind').hidden=!d;
  nav();rail();viewer();
}
function resetView(){
  folded.clear();collapsed.clear();line=0;rowLimit=600;
  $('#code').scrollTop=$('#code').scrollLeft=0;
}
function jump(at,n=1){
  if(!files[at])return;
  resetView();source=true;file=at;line=n;render();
  $('#code').focus({preventScroll:true});
  $('.highlight')?.scrollIntoView({block:'center',inline:'nearest'});
}
function choose(index){
  result=Rill.analyze(files,index);
  source=false;file=result.selected?.file||0;
  resetView();render();
}
function update(data,index=0,isDemo=false){
  files=data;demo=isDemo;
  $('#search').value='';itemLimit=120;
  formatted=false;choose(index);
  if(!result.selected&&files.length)jump(result.issues[0]?.file??0,result.issues[0]?.line??1);
  $('#items').scrollTop=$('#rail').scrollTop=0;
  notice('applied');
}
function show(title,html){
  notice();
  $('#dialogTitle').textContent=title;
  $('#content').innerHTML=html;
  if(!dialog.open)dialog.showModal();
}
function confirmChange(key,action,detail=''){
  confirmAction=action;
  show(t(key),`<p>${esc(detail)}</p><p>${t('warn')}</p><div class="end"><button data-cancel>${t('cancel')}</button><button id="confirm" class="primary">${t(key)}</button></div>`);
  $('[data-cancel]').focus();
}
function replace(key,action){
  if(demo||!files.length){dialog.close();action();}
  else confirmChange(key,action);
}
async function importFiles(list){
  if(!list.length||reading)return;
  reading=true;$('#import').disabled=true;
  notice('busy',true);
  $('#work').inert=$('#items').inert=$('#more').disabled=$('#new').disabled=true;
  try{
    if(list.length>100||list.reduce((s,f)=>s+f.size,0)>4000000)throw Error();
    const docs=await Promise.all(list.map(async f=>({
      name:f.name,text:new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
    })));
    if(docs.some(f=>/\.json$/i.test(f.name))){
      if(docs.length!==1)throw Error();
      const restored=Rill.open(docs[0].text);
      replace('replace',()=>update(restored.files,restored.index));
    }else{
      const next=Rill.validate([...(demo?[]:files),...docs]);
      update(next,demo?0:Math.max(0,result.ops.indexOf(result.selected)));
    }
  }catch{notice('bad');}
  finally{
    reading=false;$('#import').disabled=false;
    $('#work').inert=$('#items').inert=$('#more').disabled=$('#new').disabled=false;
  }
}
function edit(at){
  editor=at;
  const f=files[at]||{name:'document.graphql',text:''};
  show(t(at==null?'new':'edit'),`<label>${t('name')}<input id="filename" maxlength="255" spellcheck="false"></label>
    <label>${t('text')}<textarea id="text" spellcheck="false"></textarea></label>
    <p id="feedback" role="status">${t('editorHint')}</p><div class="end"><button data-cancel>${t('cancel')}</button><button class="primary" id="apply">${t('apply')}</button></div>`);
  $('#filename').value=f.name;
  const area=$('#text');
  area.value=f.text;area.focus();
  if(line&&at!=null){
    const start=area.value.split('\n').slice(0,line-1).join('\n').length+(line>1?1:0);
    area.setSelectionRange(start,start);
    area.scrollTop=Math.max(0,(line-4)*22);
  }
}
function apply(){
  const next=editor==null&&demo?[]:files.slice();
  const at=editor??next.length;
  const old=next[at]?.text;
  const value=$('#text').value;
  const text=old?.replace(/\r\n?/g,'\n')===value?old:value;
  next[at]={name:$('#filename').value,text};
  try{Rill.validate(next);}catch{
    $('#feedback').textContent=t('invalid');$('#feedback').className='error';return;
  }
  const index=result.ops.indexOf(result.selected);
  dialog.close();
  update(next,editor==null&&demo?0:index);
  if(editor!=null)jump(at);
}
function download(value,filename){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));
  a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  notice('done');
}
async function copy(){
  const value=Rill.output(result,formatted);
  try{
    await navigator.clipboard.writeText(value);
    notice('copied');
  }catch{
    show(t('copy'),`<label>${t('manual')}<textarea id="manual" readonly></textarea></label>`);
    $('#manual').value=value;$('#manual').select();
  }
}
$('#search').oninput=nav;
$('#picker').onchange=e=>{const list=[...e.target.files];e.target.value='';importFiles(list);};
dialog.addEventListener('close',()=>{$('#content').replaceChildren();confirmAction=null;});
document.addEventListener('click',event=>{
  const b=event.target.closest('button');
  if(!b||b.disabled)return;
  const a=b.dataset;
  const keep=()=>{
    const target=document.querySelector(b.id?'#'+b.id:a.section!=null?'[data-section="'+a.section+'"]':a.fold?'[data-fold="'+a.fold+'"]':a.op!=null?'[data-op="'+a.op+'"]':'#code');
    target?.focus({preventScroll:true});
  };
  if(a.op!=null){choose(+a.op);keep();}
  else if(a.frag!=null){const d=result.fragments[a.frag];jump(d.file,d.line);}
  else if(a.file!=null)jump(+a.file);
  else if(a.dep!=null){const d=result.order[a.dep];jump(d.file,d.line);}
  else if(a.issue)jump(+a.at,+a.line);
  else if(a.section!=null||a.fold){
    const set=a.fold?collapsed:folded, key=a.fold||+a.section;
    if(set.has(key))set.delete(key);else set.add(key);
    viewer();keep();
  }else if(a.cancel!=null)dialog.close();
  else if(a.add!=null)edit(null);
  else if(a.more){
    if(a.more==='rows')rowLimit+=600;
    else itemLimit+=120;
    render();
    if(a.more==='rows'&&source)$('.highlight')?.scrollIntoView({block:'center'});
  }else switch(b.id){
    case 'en':language(false);break;
    case 'zh':language(true);break;
    case 'import':$('#picker').click();break;
    case 'new':edit(null);break;
    case 'edit':edit(file);break;
    case 'apply':apply();break;
    case 'guide':show(t('guide'),[1,2,3,4,5].map(i=>'<p>'+t('help'+i)+'</p>').join(''));break;
    case 'source':if(files.length)jump(file,line||1);break;
    case 'assembled':if(source){resetView();source=false;render();}break;
    case 'format':formatted=!formatted;resetView();viewer();break;
    case 'fold':{
      const size=source?1:result.order.length;
      folded=folded.size===size?new Set():new Set(Array.from({length:size},(_,i)=>i));
      collapsed.clear();viewer();break;
    }
    case 'save':download(Rill.save(files,Math.max(0,result.ops.indexOf(result.selected))),'LXFragmentRill.json');break;
    case 'export':download(Rill.output(result,formatted),(result.selected.name.slice(0,100)||'operation')+'.graphql');break;
    case 'copy':copy();break;
    case 'more':show(t('more'),`<p>${t('hint')}</p><div class="end"><button id="sample">${t('load')}</button><button id="clear">${t('clear')}</button></div>`);break;
    case 'clear':replace('clear',()=>update([]));break;
    case 'sample':replace('load',()=>update(sample(),0,true));break;
    case 'remove':confirmChange('remove',()=>update(files.filter((_,i)=>i!==file)),files[file].name);break;
    case 'confirm':dialog.close();confirmAction();break;
    case 'close':dialog.close();break;
  }
});
translate();render();
})();
