const $=id=>document.getElementById(id);
const key='LXSchemaBelfry.lang';
let lang='en';
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
const t=id=>labels[lang][id];
const escapeHTML=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const glyphs={
  lock:'M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4 3l-1 1v1 M12 17h.01',
  reset:'M3 4v6h6 M4 9a8.5 8.5 0 1 1 1 8',
  folder:'M3 18V5h7l2 3h9v4M3 19l3-7h16l-3 7z',
  paste:'M9 5H5v16h14V5h-4 M9 3h6v4H9z M9 12h6m-6 4h4',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15 M10 10v7m4-7v7',
  edit:'M4 16 16 4l4 4L8 20H4zM13 7l4 4',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  back:'M20 12H4m7-7-7 7 7 7',right:'M9 6l6 6-6 6',arrow:'M4 12h16m-7-7 7 7-7 7',
  search:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  ok:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M7.5 12l3 3 6-6',
  cycle:'M4 9a8.5 8.5 0 1 1 0 7M4 3v6h6',
  missing:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9l6 6m0-6-6 6',
  limits:'M12 3 2 20h20zM12 9v4m0 3h.01',
  boundaries:'M4 7h16l-4-4m4 14H4l4 4',
  versions:'M4 4h16v16H4z M8 9h8m-8 5h5',
  all:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  copy:'M9 9h11v12H9zM15 6V3H4v12h2',
  close:'M5 5l14 14M19 5 5 19',
  doc:'M5 2h9l5 5v15H5z M14 2v6h5 M11 11l-2 2 2 2m3-4 2 2-2 2',
  trail:'M6 8v6a4 4 0 0 0 4 4h9m-3-3 3 3-3 3M9 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
};
const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+(glyphs[id]||glyphs.limits)+'"/></svg>';
const ref=$ref=>({$ref});
const sample=[
  {name:'atlas.json',content:{openapi:'3.1.0',info:{title:'Field Atlas',version:'1.0'},paths:{},components:{schemas:{
    Destination:ref('place.json#Place'),Region:ref('region.json#Region'),
    Itinerary:{type:'object',properties:{next:ref('#/components/schemas/Itinerary')}},
    TimeZone:ref('region.json#TimeZone'),Coordinates:ref('legacy.json#/$defs/Point'),Weather:ref('https://atlas.invalid/weather.json')
  }}}},
  {name:'place.json',content:{$schema:'https://json-schema.org/draft/2020-12/schema',$defs:{Place:{
    $anchor:'Place',type:'object',properties:{name:{type:'string'},region:ref('region.json#Region'),district:ref('region.json#District'),nearby:ref('#Place')},required:['name','region']
  }}}},
  {name:'region.json',content:{$schema:'https://json-schema.org/draft/2020-12/schema',$defs:{
    Region:{$anchor:'Region',type:'object',properties:{label:{type:'string'},center:ref('legacy.json#/$defs/Point'),area:{$dynamicRef:'#area'}}}
  }}},
  {name:'legacy.json',content:{$schema:'https://json-schema.org/draft/2019-09/schema',$defs:{
    Point:{type:'array',items:{type:'number'},minItems:2,maxItems:2}
  }}}
];
let documents=[],index,report,demo=false,historyStack=[],editing=-1,draft='',showSource=false;
let noticeKey='',currentList=[],previewJSON='',busy=false;
const state=()=>historyStack.at(-1);
const short=d=>d?d.replace(/^https?:\/\/json-schema.org\/draft[/-]([^/]+)\/schema#?$/,lang==='en'?'Draft $1':'草案 $1'):t('unmarked');
const tail=path=>path.endsWith('#')?t('root'):path.split('/').pop().replaceAll('~1','/').replaceAll('~0','~');
const pathLabel=at=>at.endsWith('#')?at.slice(0,-1):at.split('#')[0]+' / '+tail(at);
const atOrBelow=(at,root)=>at===root||at.startsWith(root+'/');
function notice(id='',error=false,detail=''){
  noticeKey=id;
  $('notice').setAttribute('role',error?'alert':'status');
  $('notice').hidden=!id&&!detail;
  $('notice').textContent=[id?t(id):'',detail].filter(Boolean).join(' ');
}
function localize(){
  document.documentElement.lang=lang;
  document.title='LXSchemaBelfry · '+t('title');
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  for(const node of document.querySelectorAll('[data-t],[data-icon],[data-label]')){
    const {t:id,icon:symbol,label}=node.dataset;
    if(id||symbol)node.innerHTML=(symbol?icon(symbol):'')+(id?t(id):'');
    if(label){node.title=t(label);node.setAttribute('aria-label',t(label))}
  }
  $('query').placeholder=t('filter');
  if(noticeKey)$('notice').textContent=t(noticeKey);
  else notice();
}
function switchTo(value){
  lang=value;
  try{localStorage.setItem(key,value)}catch{notice('session')}
  const scroll=['docs','edges','code','crumbs'].map(id=>[id,$(id)?.scrollTop,$(id)?.scrollLeft]);
  localize(); render();
  for(const [id,y,x] of scroll)$(id)?.scrollTo(x||0,y||0);
}
function frame(root,filter=''){
  return {root,filter,selected:0,query:'',limit:100,scroll:0};
}
function install(next,isSample=false,focus=0){
  const fresh=next.length?SchemaIndex.create(next,lang):null;
  documents=next; index=fresh;demo=isSample;
  historyStack=[frame(next[focus]?next[focus].name+'#':'')];
  notice(); render(true);
}
function protect(){
  return !documents.length||demo||confirm(t('confirm'));
}
function go(step){
  if(historyStack.length>=64)historyStack.shift();
  state().scroll=$('edges').scrollTop;
  historyStack.push(step);
  notice();render(true);
}
function back(i){
  historyStack.length=i+1;
  render(true);
  $('edges').scrollTop=state().scroll;
}
function filterSets(){
  const links=report.links;
  return {all:links,broken:links.filter(e=>['missing','invalid','ambiguous'].includes(e.status)),
    cycles:links.filter(e=>e.status==='cycle'),boundaries:links.filter(e=>e.boundary),
    limits:[...links.filter(e=>['blocked','dynamic'].includes(e.status)),
      ...report.notes.map(n=>({from:n.at,ref:n.value,status:n.kind,keyword:n.kind==='custom'?'$schema':t('review'),note:true}))]};
}
function render(reset=false){
  if(reset)showSource=false;
  const s=state();
  report=index?.report(undefined,lang)||{documents:[],links:[],notes:[]};
  $('demo').hidden=!demo;
  $('docsTitle').innerHTML=t('docs')+' <small>'+documents.length+'</small>';
  $('docs').innerHTML=report.documents.map(({name,dialect},i)=>
    '<div class="file '+(s.root.split('#')[0]===name?'selected':'')+'"><button data-doc="'+i+'">'+icon('doc')+
    '<span><strong>'+escapeHTML(name)+'</strong><span class="sub">'+escapeHTML(short(dialect))+'</span></span></button>'+
    '<button class="quiet pen" data-edit="'+i+'" title="'+t('edit')+'" aria-label="'+t('edit')+' '+escapeHTML(name)+'">'+icon('edit')+'</button></div>').join('')||'<p>'+t('empty')+'</p>';
  const groups=filterSets();
  groups.versions=(report.declarations||[]).map(item=>({from:item.at,ref:item.value,status:'versions',keyword:item.keyword,note:true}));
  $('filters').innerHTML=Object.entries(groups).map(([id,list])=>
    '<button data-set="'+id+'" aria-pressed="'+(s.filter===id)+'" '+(!index?'disabled':'')+'>'+
    '<span class="'+id+'">'+icon(({cycles:'cycle',broken:'missing'})[id]||id)+'</span>'+t(id)+'<b>'+list.length+'</b></button>').join('');
  $('back').disabled=historyStack.length===1;
  $('clear').disabled=$('export').disabled=!index;
  $('crumbs').innerHTML=historyStack.map((h,i)=>(i?icon('right'):'')+
    '<button data-step="'+i+'" title="'+escapeHTML(h.root||t(h.filter||'choose'))+'" '+(i===historyStack.length-1?'aria-current="page"':'')+'>'+
    escapeHTML(h.filter?t(h.filter):h.root?pathLabel(h.root):t('choose'))+'</button>').join('');
  $('crumbs').scrollLeft=$('crumbs').scrollWidth;
  $('query').value=s.query;
  const edges=s.filter?groups[s.filter]:report.links.filter(e=>atOrBelow(e.from,s.root));
  currentList=edges.filter(e=>[e.from,e.ref,e.keyword,e.to].join(' ').toLowerCase().includes(s.query.toLowerCase()));
  $('listTitle').innerHTML=t('refs')+' <small>'+currentList.length+'</small>';
  $('edges').innerHTML=currentList.slice(0,s.limit).map((e,i)=>{
    const mark=e.boundary&&e.status==='ok'?'boundary':e.status;
    const label=s.filter?pathLabel(e.from):tail(e.from);
    return '<button class="edge" data-status="'+e.status+'" data-row="'+i+'" aria-pressed="'+(i===s.selected)+'">'+
      '<span class="marker '+mark+'">'+icon(mark==='boundary'?'boundaries':mark)+'</span>'+
      '<span class="summary"><strong>'+escapeHTML(label)+'</strong><code>'+escapeHTML(e.ref??t('invalidType'))+'</code></span>'+
      '<span class="flag '+mark+'">'+t(mark)+'</span>'+icon('right')+'</button>';
  }).join('')||'<p class="blank">'+t(!index?'empty':s.query||s.filter?'noResults':'none')+'</p>';
  if(s.limit<currentList.length)$('edges').innerHTML+='<button id="more" class="box">'+t('more')+'</button>';
  if(reset)$('edges').scrollTop=0;
  inspect();
}
function codeBlock(value){
  previewJSON=JSON.stringify(value,null,2);
  const lines=previewJSON.slice(0,8000).split('\n');
  const html=lines.slice(0,80).map((line,i)=>{
    const code=escapeHTML(line).replace(/(&quot;.*?&quot;)(:)?/g,(_,str,colon)=>
      '<span class="'+(colon?'token':'literal')+'">'+str+'</span>'+(colon||''));
    return '<span class="loc">'+(i+1)+'</span>'+code;
  }).join('\n');
  return '<div class="sourceCode"><button id="copy" title="'+t('copy')+'" aria-label="'+t('copy')+'">'+icon('copy')+
    '</button><pre id="code" tabindex="0" aria-label="JSON"><code>'+html+'</code></pre></div>'+
    (lines.length>80||previewJSON.length>8000?'<p>'+t('preview')+'</p>':'');
}
function inspect(){
  const s=state(),e=currentList[s.selected];
  const heading='<div class="line heading"><h2>'+t('inspect')+'</h2>';
  const entry=(label,value,cls='')=>'<div class="entry"><span>'+label+'</span><code class="'+cls+'">'+escapeHTML(value).replaceAll('/','/<wbr>')+'</code></div>';
  let html='';
  if(!e){
    html=heading+'</div>'+(s.root?entry(t('current'),s.root)+codeBlock(index.value(s.root)):'<p>'+t('select')+'</p>');
  }else{
    html=heading+'<span class="flag '+e.status+'">'+icon(e.status)+t(e.status)+'</span></div>'+
      entry(t('source'),e.from)+entry(e.keyword,e.ref??t('invalidType'),'raw');
    if(e.status==='versions'){
      html+='<button class="quiet link" data-location="true">'+icon('trail')+t('original')+'</button>';
    }else if(e.to){
      html+=entry(t('target'),e.to);
      if(e.boundary)html+='<div class="warning boundary">'+icon('boundaries')+'<div>'+escapeHTML(short(e.sourceDialect))+' → '+escapeHTML(short(e.targetDialect))+'<br>'+t('mismatch')+'</div></div>';
      if(e.status==='cycle')html+='<div class="warning cycle">'+icon('cycle')+t('cycleHint')+'</div>';
      html+='<div class="line rowActions"><button class="quiet" id="toggle">'+t(showSource?'destination':'original')+'</button>'+
        '<button id="follow" class="primary">'+t('follow')+icon('arrow')+'</button></div>';
    }else{
      html+='<div class="warning '+e.status+'">'+icon(e.status)+'<div><strong>'+t(e.missing||'next')+'</strong>'+
        SchemaIndex.message(e.missing||e.status,lang)+'</div></div>';
      if(e.availableAnchors?.length){
        html+='<div class="suggest"><strong>'+t('available')+'</strong>'+e.availableAnchors.map((a,i)=>
          '<button class="quiet link" data-anchor="'+i+'">'+icon('trail')+'#'+escapeHTML(a)+'</button>').join('')+'</div>';
      }
      const candidate=e.resource?.split('#')[0];
      const i=documents.findIndex(d=>d.name===candidate);
      if(e.status==='missing'&&i>=0)html+='<button class="quiet link" data-doc="'+i+'">'+icon('doc')+t('try')+' '+escapeHTML(candidate)+'</button>';
    }
    html+=codeBlock(index.value(!showSource&&e.to?e.to:e.from));
  }
  $('detail').innerHTML=html;
  $('detail').scrollTop=0;
}
function parse(text){
  try{return JSON.parse(text)}catch{throw Error(t('bad'))}
}
function draftText(){return JSON.stringify([$('name').value,$('json').value])}
function editor(i=-1){
  editing=i;
  const doc=documents[i];
  $('dialogTitle').textContent=t(doc?'edit':'paste');
  $('name').value=doc?.name||'';
  $('json').value=doc?JSON.stringify(doc.content,null,2):'';
  $('problem').hidden=true;
  draft=draftText();
  $('editor').showModal();
  $('name').focus();
}
function canClose(){return draft===draftText()||confirm(t('discard'))}
$('editor').oncancel=e=>{if(!canClose())e.preventDefault()};
$('save').onclick=()=>{
  try{
    if($('json').value.length>1048576)throw Error(SchemaIndex.message('limit',lang));
    const doc={name:$('name').value,content:parse($('json').value)};
    const next=demo&&editing<0?[]:documents.slice();
    if(editing>=0&&!demo&&draft!==draftText()&&!confirm(t('changed')))return;
    const i=editing<0?next.length:editing;
    next[i]=doc;
    install(next,false,i);
    $('editor').close();
  }catch(e){$('problem').textContent=e.message;$('problem').hidden=false}
};
$('files').onchange=async()=>{
  const files=Array.from($('files').files);
  $('files').value='';
  if(!files.length||busy)return;
  busy=true;notice('read');
  document.querySelector('.desk').inert=true;
  for(const id of ['paste','add','sample'])$(id).disabled=true;
  let fileName='';
  try{
    if(files.length>64||files.reduce((a,f)=>a+f.size,0)>1048576)throw Error(SchemaIndex.message('limit',lang));
    const next=demo?[]:documents.slice();
    for(const file of files){
      fileName=file.name;
      let text;
      try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}catch{throw Error(t('readError'))}
      next.push({name:file.name,content:parse(text)});
    }
    install(next,false);
    notice('done');
  }catch(e){notice('',true,fileName+' · '+e.message)}
  finally{
    busy=false;document.querySelector('.desk').inert=false;
    for(const id of ['paste','add','sample'])$(id).disabled=false;
  }
};
$('query').oninput=e=>{Object.assign(state(),{selected:0,query:e.target.value,limit:100});render(true)};
$('export').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}));
  a.download='LXSchemaBelfry-report.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  notice('exported');
};
document.addEventListener('click',async event=>{
  const b=event.target.closest('button');
  if(!b)return;
  const d=b.dataset;
  if(b.classList.contains('close')){
    const dialog=b.closest('dialog');
    if(dialog.id!=='editor'||canClose())dialog.close();
  }else if(d.doc!==undefined)go(frame(documents[+d.doc].name+'#'));
  else if(d.location)go(frame(currentList[state().selected].from));
  else if(d.anchor!==undefined){
    const edge=currentList[state().selected];
    const target=index.anchor(edge.resource,edge.availableAnchors[+d.anchor]);
    if(target)go(frame(target));
  }
  else if(d.edit!==undefined)editor(+d.edit);
  else if(d.set)go(frame('',d.set));
  else if(d.step!==undefined)back(+d.step);
  else if(d.row!==undefined){
    state().selected=+d.row;showSource=false;
    for(const row of document.querySelectorAll('.edge'))row.setAttribute('aria-pressed',row===b);
    inspect();
  }else switch(b.id){
    case 'en':switchTo('en');break;
    case 'zh':switchTo('zh-CN');break;
    case 'sample':if(protect())install(sample,true);break;
    case 'clear':if(protect())install([]);break;
    case 'add':$('files').click();break;
    case 'paste':editor();break;
    case 'help':$('guide').showModal();break;
    case 'back':back(historyStack.length-2);break;
    case 'follow':go(frame(currentList[state().selected].to));break;
    case 'toggle':showSource=!showSource;inspect();$('toggle').focus();break;
    case 'more':state().limit+=100;render();break;
    case 'copy':
      try{await navigator.clipboard.writeText(previewJSON);notice('copied')}catch{notice('selectText',true)}
      break;
  }
});
localize();install(sample,true);
