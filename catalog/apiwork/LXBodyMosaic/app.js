(()=>{
'use strict';
const M=Mosaic,$=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const languageKey='LXBodyMosaic.lang';
let lang='en',timer,modal=null,alertInfo=null;
try{if(localStorage.getItem(languageKey)==='zh-CN') lang='zh-CN'}catch{}
function t(key,n=''){return strings[lang][key].replaceAll('{n}',()=>String(n))}
function node(tag,cls='',text){
  const el=document.createElement(tag);
  if(cls) el.className=cls;
  if(text!==undefined) el.textContent=text;
  return el;
}
const icons={
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3v.1',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.2',
  import:'M12 15V3m-5 5 5-5 5 5M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
  export:'M12 3v12m5-5-5 5-5-5M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
  edit:'m4 15 12-12 5 5-12 12-6 1zM13 6l5 5M13 21h8',
  delete:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7',
  branch:'M6 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5m0 8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M6 8v8m12-8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5m0 0c0 7-11 2-11 8',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',
  plus:'M5 12h14M12 5v14',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  compare:'M3 4h18v16H3zM12 4v16',
  diff:'M4 4h9l6 6v10H4zM13 4v6h6M7 10h3m-1.5-1.5v3M10 16h5',
  rules:'M4 4h16v16H4zM8 12l3 3 5-6',
  swap:'M3 8h17l-4-4m5 12H4l4 4',
  file:'M5 3h9l5 5v13H5zM14 3v5h5M9 12h6m-6 4h4',
  check:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6',
  prev:'m6 15 6-6 6 6',next:'m6 9 6 6 6-6',undo:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  warn:'M12 3 2 20h20ZM12 9v4m0 3v.3'
};
function icon(key){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path');path.setAttribute('d',icons[key]);svg.append(path);
  return svg;
}
function hint(el,label){el.title=label;el.setAttribute('aria-label',label)}
function btn(label,art,handler,cls='',only=false){
  const el=node('button',cls);
  if(art) el.append(icon(art));
  if(only) hint(el,t(label));else el.append(t(label));
  el.onclick=handler;
  return el;
}
function select(entries,value,callback){
  const el=node('select');
  for(const [i,s] of entries) el.add(new Option(s,i));
  el.value=String(value);
  el.onchange=()=>callback(el.value);
  return el;
}
function notify(key,n){
  clearTimeout(timer);
  $('#notice').textContent=t(key,n);
  timer=setTimeout(()=>$('#notice').textContent='',3100);
}
function displayError(err){
  alertInfo=err;
  const code=Object.hasOwn(strings.en,err.code)?err.code:'invalid';
  if(modal) $('#error').textContent=t(code,err.detail);
  else notify(code,err.detail);
}
function attempt(fn){try{fn()}catch(e){displayError(e)}}
function demo(){
  const make=(name,quantity,method,window,gift,note,extra={})=>({
    name,body:M.parse(JSON.stringify({
      orderId:'ORD-2048',
      items:[{sku:'TOTE-01',quantity}],
      delivery:{method,window,zone:'North'},
      gift,note,...extra
    }))
  });
  return {name:'POST /v1/orders',items:[
    make('Standard delivery',1,'standard','3–5 days',false,null),
    make('Express delivery',2,'express','Next day',false,'Front desk'),
    make('Store pickup',1,'pickup',null,false,null,{storeId:'S-04'}),
    make('Gift order',1,'standard','3–5 days',true,'Happy birthday!'),
    make('Bulk order',24,'freight','7–10 days',false,null,{pallets:2})
  ],rules:[
    {path:'/items',type:'array',required:true},
    {path:'/delivery/method',type:'string',required:true,enum:['standard','express','pickup','freight']},
    {path:'/gift',type:'boolean',required:true}
  ]};
}
function state(data){return {data,a:0,b:data.items.length>1?1:0,undo:null,filter:''}}
const groups=[state(demo())];
let g=groups[0],tab='compare',cursor=-1;
const active=()=>g.data.items[g.a];
const bytes=v=>t('bytes',new TextEncoder().encode(M.print(v)).length);
function choose(i,side='a'){
  const other=side==='a'?'b':'a';
  if(g[other]===i) g[other]=g[side];
  g[side]=i;
  cursor=-1;
  render();
}
function updateList(){
  const list=$('#list'),focus=list.contains(document.activeElement),oldScroll=list.scrollTop;
  list.replaceChildren();
  g.data.items.forEach(({name,body},i)=>{
    if(!M.id(name).includes(M.id(g.filter))) return;
    const item=node('button','variant');
    item.onclick=()=>choose(i);
    item.setAttribute('aria-pressed',String(g.a===i));
    item.title=name;
    const file=node('span','paper');file.append(icon('file'));
    const text=node('span','itemText');
    text.append(node('strong','',name),node('span','meta',bytes(body)));
    item.append(file,text);
    if(i===g.a||i===g.b){
      const mark=node('span','tag '+(i===g.a?'a':'b'),i===g.a?'A':'B');
      mark.title=t(i===g.a?'left':'right');item.append(mark);
    }
    list.append(item);
  });
  if(!list.childElementCount) list.append(node('p','hint',t(active()?'noMatchList':'emptySet')));
  list.scrollTop=oldScroll;
  const current=$('#list [aria-pressed=true]');
  if(focus) current?.focus({preventScroll:true});
  if(current&&!$('#filter').matches(':focus')){
    if(current.offsetLeft<list.scrollLeft) list.scrollLeft=current.offsetLeft;
    if(current.offsetLeft+current.offsetWidth>list.scrollLeft+list.clientWidth) list.scrollLeft=current.offsetLeft+current.offsetWidth-list.clientWidth;
    if(current.offsetTop<list.scrollTop) list.scrollTop=current.offsetTop;
    if(current.offsetTop+current.offsetHeight>list.scrollTop+list.clientHeight) list.scrollTop=current.offsetTop+current.offsetHeight-list.clientHeight;
  }
}
function refresh(chosen){
  const items=g.data.items;
  g.filter='';
  g.a=Math.min(chosen,Math.max(0,items.length-1));
  if(g.b===g.a||g.b>=items.length) g.b=g.a===0&&items.length>1?1:0;
  tab='compare';cursor=-1;render();
}
function localize(){
  document.documentElement.lang=lang;
  for(const x of all('[data-t]')) x.textContent=t(x.dataset.t);
  for(const x of all('[data-icon]')){
    x.replaceChildren(icon(x.dataset.icon));
    if(x.dataset.label) x.append(t(x.dataset.label));
  }
  for(const x of all('[data-tip]')) hint(x,t(x.dataset.tip));
  $('#filter').placeholder=t('filter');
  for(const x of all('.langs button')) x.setAttribute('aria-pressed',String(x.lang===lang));
  $('#notice').textContent='';
}
function changeLang(code){
  const scroll=($('#code')||$('.scroll')||$('#panel')).scrollTop,dialogScroll=$('dialog').scrollTop;
  lang=code;
  render();
  ($('#code')||$('.scroll')||$('#panel')).scrollTop=scroll;
  if(modal){
    modal.translate();
    if(alertInfo) displayError(alertInfo);
    $('dialog').scrollTop=dialogScroll;
  }
  try{localStorage.setItem(languageKey,lang)}catch{notify('storage')}
}
function render(){
  localize();
  const {items,rules}=g.data,a=active(),b=items[g.b];
  $('#sets').replaceChildren(...groups.map((x,i)=>new Option(x.data.name,i,false,x===g)));
  $('#sets').title=g.data.name;
  $('#filter').value=g.filter;$('#total').textContent=items.length;
  updateList();
  $('h1').textContent=a?a.name:t('noVariant');
  $('#actions').hidden=!a;$('#export').disabled=!a;
  $('#undoBar').hidden=!g.undo;
  if(g.undo) $('#deleteMessage').textContent=t('deleted',g.undo.item.name);
  const rows=a?M.align(a.body,b.body):[],diffs=rows.filter(r=>r.status);
  $('#changes').append(node('span','count amber',diffs.length));
  $('#rules').append(node('span','count',rules.length));
  for(const x of all('#tabs button')) x.setAttribute('aria-pressed',String(x.id===tab));
  const panel=$('#panel');panel.replaceChildren();panel.scrollTop=0;
  if(cursor>=diffs.length) cursor=-1;
  if(tab==='rules') return showRules(panel);
  if(!a){
    const empty=node('div','empty');
    empty.append(node('p','hint',t('emptySet')),btn('create','plus',()=>editItem('create'),'primary'));
    panel.append(empty);return;
  }
  const pickers=node('div','pickers');
  for(const side of ['a','b']){
    const block=node('div','pick');
    const sel=select(items.map((x,i)=>[i,x.name]),g[side],v=>choose(Number(v),side));
    hint(sel,t(side==='a'?'left':'right'));
    sel.id='pick'+side;sel.disabled=items.length<2;
    block.append(node('span','tag '+side,side.toUpperCase()),sel);
    pickers.append(block);
    if(side==='a'){
      const swap=btn('swap','swap',()=>choose(g.b),'swap',true);
      swap.disabled=items.length<2;swap.id='swap';pickers.append(swap);
    }
  }
  panel.append(pickers);
  if(tab==='compare') showCode(panel,rows,diffs);
  else showChanges(panel,diffs);
}
function token(v){
  const text=M.print(v);
  return node('span','value '+M.kind(v),text);
}
function codeCell(r,side,num){
  const cell=node('div','cell');
  const lineno=node('span','lineno',num);
  lineno.setAttribute('aria-hidden','true');
  const code=node('code');
  code.style.setProperty('--depth',r.depth);
  cell.append(lineno,code);
  if(r[side]===undefined){cell.classList.add('absent');return cell}
  if(r.key!==undefined) code.append(node('span','key',JSON.stringify(r.key)),': ');
  code.append(r.mark||token(r[side]));
  if(r['c'+side]) code.append(',');
  if(r.status) cell.title=(r.path||t('root'))+' · '+t(r.status);
  return cell;
}
function showCode(panel,rows,diffs){
  const wrap=node('div','viewport'),code=node('div','code'),rail=node('div','rail');
  code.id='code';code.tabIndex=0;code.setAttribute('role','region');code.setAttribute('aria-label',t('compare'));
  rail.setAttribute('aria-hidden','true');
  let l=0,r=0;
  const changed=[];
  rows.forEach((row,index)=>{
    const line=node('div','row '+(row.status||''));
    line.append(codeCell(row,'a',row.a===undefined?'':++l),codeCell(row,'b',row.b===undefined?'':++r));
    code.append(line);
    if(row.status){
      const tick=node('span','tick');
      tick.style.top=(100*(index+.5)/rows.length)+'%';rail.append(tick);
      changed.push(line);
    }
  });
  wrap.append(code,rail);
  const bottom=node('div','compareFoot line'),counts=node('div','legend line');
  const label=g.data.items.length===1?t('one'):!diffs.length?t('same'):t(diffs.length===1?'oneChange':'changesCount',diffs.length);
  counts.append(node('strong','',label));
  for(const status of ['changed','added','removed']){
    const n=diffs.filter(x=>x.status===status).length;
    if(n) counts.append(node('span','legendKey '+status,t(status)+' '+n));
  }
  const walk=step=>{
    if(!changed.length) return;
    if(changed[cursor]) changed[cursor].classList.remove('target');
    cursor=cursor<0?(step===1?0:changed.length-1):(cursor+step+changed.length)%changed.length;
    changed[cursor].classList.add('target');
    changed[cursor].scrollIntoView({block:'center'});
    position.textContent=(cursor+1)+' / '+changed.length;
  };
  bottom.append(counts,node('span','spacer'));
  const position=node('span','position');
  if(changed[cursor]){changed[cursor].classList.add('target');position.textContent=(cursor+1)+' / '+changed.length}
  if(diffs.length) bottom.append(position,btn('prev','prev',()=>walk(-1),'mini',true),btn('next','next',()=>walk(1),'mini',true));
  panel.append(wrap,bottom);
}
function table(headings){
  const result=node('table'),tr=result.createTHead().insertRow();
  headings.forEach(k=>tr.append(node('th','',t(k))));
  result.createTBody();return result;
}
function showChanges(panel,diffs){
  const area=node('div','scroll'),grid=table(['path','left','right','status']);
  for(const d of diffs){
    const row=grid.tBodies[0].insertRow();
    row.insertCell().append(node('code','',d.path||t('root')));
    for(const v of [d.a,d.b]) row.insertCell().append(v===undefined?node('em','',t('absent')):token(v));
    row.insertCell().append(node('span','legendKey '+d.status,t(d.status)));
  }
  area.append(diffs.length?grid:node('p','empty',t(g.data.items.length<2?'one':'same')));
  panel.append(area);
}
function showRules(panel){
  const area=node('div','scroll rulesArea'),intro=node('div','line');
  const add=btn('addRule','plus',()=>editRule(-1));add.id='addRule';
  intro.append(node('span','hint',t('ruleIntro')),node('span','spacer'),add);area.append(intro);
  if(!g.data.rules.length) area.append(node('p','hint',t('noRules')));
  g.data.rules.forEach((r,i)=>{
    const line=node('div','rule line');
    line.append(node('code','',r.path||t('root')),node('span','',t(r.type)),node('span','hint',t(r.required?'required':'optional')));
    if(r.enum) line.append(node('code','enum',M.print(r.enum)));
    line.append(node('span','spacer'),btn('editRule','edit',()=>editRule(i),'plain mini',true),
      btn('deleteRule','delete',()=>confirmRule(i),'plain mini',true));
    area.append(line);
  });
  area.append(node('h2','',t('ruleResults')));
  g.data.items.forEach((x,i)=>{
    const checks=M.check(x.body,g.data.rules);
    const row=node('div','check line'),jump=node('button','plain',x.name);
    jump.onclick=()=>{tab='compare';choose(i)};
    row.append(jump,node('span','spacer'));
    if(checks.length){
      const list=node('div','issue');
      for(const item of checks){
        const msg=node('div','', (item.path||t('root'))+' · '+t(item.reason));
        if(item.actual!==undefined) msg.append(' · ',token(item.actual));
        list.append(msg);
      }
      row.append(list);
    }else row.append(node('span','pass',g.data.rules.length?t('valid'):'—'));
    area.append(row);
  });
  panel.append(area);
}

const dialog=$('dialog');
function clearError(){alertInfo=null;$('#error').textContent=''}
function hide(){dialog.close();modal=null;$('#fields').replaceChildren();clearError()}
function openEditor(titleKey,saveKey,commit){
  clearError();
  $('#save').disabled=false;
  const fields=$('#fields');
  fields.replaceChildren();
  $('#save').hidden=!commit;
  modal={commit,parts:[],translate(){
    $('#dialogTitle').textContent=t(titleKey);
    $('#cancel').textContent=t(commit?'cancel':'close');
    $('#save').textContent=commit?t(saveKey):'';
    this.parts.forEach(fn=>fn());
  }};
  function part(fn){modal.parts.push(fn)}
  function field(id,key,initial='',tag='input',choices=[]){
    const label=node('label','field'),caption=node('span'),el=node(tag);
    label.htmlFor=id;
    el.id=id;el.spellcheck=false;el.autocomplete='off';
    if(tag==='select') for(const value of choices) el.add(new Option('',value));
    if(tag==='check'){
      const box=node('input');box.type='checkbox';box.id=id;box.checked=initial;
      label.classList.add('flag');label.append(box,caption);fields.append(label);
      part(()=>caption.textContent=t(key));return box;
    }
    el.value=initial;
    label.append(caption,el);fields.append(label);
    part(()=>{
      caption.textContent=t(key);
      if(tag==='select') for(const opt of el.options) opt.textContent=t(opt.value);
    });
    return el;
  }
  function note(key,tag='p'){
    const el=node(tag,'hint');fields.append(el);
    part(()=>el.textContent=t(key));return el;
  }
  function show(focus){
    modal.translate();
    dialog.showModal();dialog.scrollTop=0;focus?.focus();
  }
  return {fields,part,field,note,show};
}
function submit(){
  if(!modal?.commit||$('#save').disabled) return;
  clearError();
  attempt(()=>{
    const message=modal.commit();
    hide();render();
    if(message) notify(...message);
  });
}
$('#save').onclick=submit;$('#cancel').onclick=hide;
dialog.oncancel=e=>{e.preventDefault();hide()};
function editSet(create){
  const ui=openEditor(create?'addSet':'renameSet','save',()=>{
    const name=input.value.trim();
    M.validName(name);
    if(groups.some(x=>(create||x!==g)&&M.id(x.data.name)===M.id(name))) M.fail('duplicate',name);
    if(create){
      g=state({name,items:[],rules:[]});groups.push(g);tab='compare';
    }else g.data=M.verify({...g.data,name});
    return ['saved'];
  });
  const input=ui.field('name','groupName',create?'':g.data.name);
  if(create) ui.note('newGroupHint');
  ui.show(input);
}
function editItem(mode){
  const index=mode==='edit'?g.a:-1,base=mode==='create'?null:active();
  const ui=openEditor(mode==='duplicate'?'duplicateBtn':mode,'saveEdit',()=>{
    const name=input.value.trim();
    const updated=M.merge(g.data,[{name,body:M.parse(body.value)}],index);
    if(mode==='duplicate') g.b=g.a;
    g.data=updated;refresh(index<0?updated.items.length-1:index);
    return ['saved'];
  });
  let label=base?.name||'';
  if(mode==='duplicate'){
    let n=1;
    do{label=base.name.slice(0,66)+' '+t('copySuffix')+' '+n++}while(g.data.items.some(x=>M.id(x.name)===M.id(label)));
  }
  const input=ui.field('name','name',label),body=ui.field('body','body',base?M.print(base.body,true):'{}','textarea');
  const format=btn('formatBody',null,()=>attempt(()=>{
    clearError();body.value=M.print(M.parse(body.value),true);
  }),'plain');
  ui.part(()=>format.textContent=t('formatBody'));
  ui.fields.append(format);ui.show(mode==='edit'?body:input);
  if(mode!=='edit') input.select();
}
function editRule(index){
  const current=g.data.rules[index]||{path:'',required:true,type:'any'};
  const ui=openEditor(index<0?'addRule':'editRule','save',()=>{
    const item={path:path.value,type:type.value,required:required.checked};
    if(allowed.value.trim()) item.enum=M.parse(allowed.value);
    const rules=g.data.rules.slice();
    rules[index<0?rules.length:index]=item;
    g.data=M.verify({...g.data,rules});
    return ['saved'];
  });
  const path=ui.field('pointer','path',current.path);
  ui.note('pointerHint');
  const type=ui.field('type','valueType',current.type,'select',M.types);
  const required=ui.field('required','required',current.required,'check');
  const allowed=ui.field('enum','enumLabel',current.enum?M.print(current.enum):'');
  ui.show(path);
}
function confirmRule(i){
  const ui=openEditor('confirmRule','deleteRule',()=>{
    g.data={...g.data,rules:g.data.rules.filter((_,j)=>j!==i)};
    return ['saved'];
  });
  ui.fields.append(node('code','',g.data.rules[i].path||t('root')));ui.show($('#cancel'));
}
function importItems(){
  const ui=openEditor('import','import',()=>{
    const data=M.read(body.value,fmt.value,fmt.value==='openapi'?g.data.name:input.value.trim());
    if(fmt.value==='fixture'&&restore.checked){
      if(groups.some(x=>M.id(x.data.name)===M.id(data.name))) M.fail('duplicate',data.name);
      g=state(data);groups.push(g);tab='compare';cursor=-1;
      return ['imported',data.items.length];
    }
    if(data.rules.length&&g.data.rules.length) M.fail('rulesExist');
    const start=g.data.items.length;
    g.data=M.merge({...g.data,rules:data.rules.length?data.rules:g.data.rules},data.items);
    refresh(start);
    return ['imported',data.items.length];
  });
  const fmt=ui.field('format','format','json','select',['json','jsonl','fixture','openapi']);
  const help=ui.note('jsonHint'),input=ui.field('name','name');
  const restore=ui.field('restoreGroup','restoreGroup',false,'check');
  const file=node('input');file.type='file';file.id='file';file.accept='.json,.jsonl,.ndjson,.txt';file.hidden=true;
  const browse=btn('choose',null,()=>file.click()),status=node('span','hint');
  const line=node('div','line');line.append(file,browse,status);ui.fields.append(line);
  const body=ui.field('body','paste','','textarea');
  let reading=false;
  function labels(){
    restore.parentElement.hidden=fmt.value!=='fixture';
    input.parentElement.hidden=!['json','jsonl'].includes(fmt.value);
    input.previousElementSibling.textContent=t(fmt.value==='jsonl'?'base':'name');
    help.textContent=t(fmt.value+'Hint');
    browse.textContent=t('choose');
    if(reading) status.textContent=t('reading');
  }
  ui.part(labels);fmt.onchange=()=>{clearError();labels()};
  file.onchange=async()=>{
    const picked=file.files[0],session=modal;
    if(!picked) return;
    clearError();reading=true;labels();
    $('#save').disabled=browse.disabled=body.disabled=true;
    try{
      if(picked.size>4194304) throw Error();
      const contents=new TextDecoder('utf-8',{fatal:true}).decode(await picked.arrayBuffer());
      if(modal!==session) return;
      body.value=contents;status.textContent=picked.name;
      if(!input.value) input.value=picked.name.replace(/\.[^.]+$/,'');
      body.dispatchEvent(new Event('input'));
    }catch{
      if(modal===session){status.textContent='';displayError({code:'readError'})}
    }finally{
      reading=false;
      if(modal===session) $('#save').disabled=browse.disabled=body.disabled=false;
      file.value='';
    }
  };
  ui.show(fmt);
}
function exportItems(){
  function data(){
    const names=mask.checked?keys.value.split(/\r?\n/).map(k=>k.trim()).filter(Boolean):[];
    if(mask.checked&&!names.length) M.fail('maskEmpty');
    return M.encode(g.data,fmt.value,names);
  }
  const ui=openEditor('export','download',()=>{
    const link=node('a');
    const url=URL.createObjectURL(new Blob([data()],{type:'application/json'}));
    link.href=url;link.download='LXBodyMosaic-'+fmt.value+'.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    return ['downloaded'];
  });
  const fmt=ui.field('format','format','fixture','select',['fixture','openapi']);
  const help=ui.note('fixtureOut'),mask=ui.field('mask','mask',false,'check');
  const keys=ui.field('keys','keys','','textarea');
  const explain=ui.note('maskHint'),preview=ui.field('preview','preview','','textarea');
  preview.readOnly=true;
  function sync(){
    clearError();preview.value='';
    keys.parentElement.hidden=explain.hidden=!mask.checked;
    help.textContent=t(fmt.value+'Out');
    attempt(()=>preview.value=data());
  }
  ui.part(sync);fmt.onchange=mask.onchange=keys.oninput=sync;
  ui.show(fmt);
}
async function copy(){
  const text=M.print(active().body,true);
  try{await navigator.clipboard.writeText(text);notify('copyDone')}
  catch{
    if(modal) return;
    const ui=openEditor('copy','',null);ui.note('manual');
    const body=ui.field('body','body',text,'textarea');body.readOnly=true;ui.show(body);body.select();
  }
}
function help(){
  const ui=openEditor('help','',null);
  ui.note('start','h3');ui.note('guide1');ui.note('guide2');
  ui.note('privacy','h3');ui.note('guide3');ui.note('guide4');ui.show($('#cancel'));
}
$('#sets').onchange=e=>{g=groups[Number(e.target.value)];tab='compare';cursor=-1;render()};
$('#filter').oninput=e=>{g.filter=e.target.value;updateList()};
$('#addSet').onclick=()=>editSet(true);$('#renameSet').onclick=()=>editSet(false);
$('#create').onclick=()=>editItem('create');$('#edit').onclick=()=>editItem('edit');
$('#duplicate').onclick=()=>editItem('duplicate');
$('#delete').onclick=()=>{
  const {next,undo}=M.remove(g.data,g.a);
  if(g.b>g.a) g.b--;
  g.data=next;g.undo=undo;refresh(g.a);$('#undo').focus();
};
$('#undo').onclick=()=>attempt(()=>{
  const {index}=g.undo;
  g.data=M.restore(g.data,g.undo);
  if(g.b>=index) g.b++;
  g.undo=null;refresh(index);notify('undone');
});
$('#import').onclick=importItems;$('#export').onclick=exportItems;
$('#copy').onclick=copy;$('#help').onclick=help;
for(const el of all('.langs button')) el.onclick=()=>changeLang(el.lang);
for(const el of all('#tabs button')) el.onclick=()=>{tab=el.id;cursor=-1;render()};
document.addEventListener('keydown',e=>{
  if(modal){
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();submit()}
    return;
  }
  if(e.altKey&&['ArrowDown','ArrowUp'].includes(e.key)&&!e.target.matches('select,input,textarea')){
    const n=g.data.items.length;
    if(n){e.preventDefault();choose((g.a+n+(e.key==='ArrowDown'?1:-1))%n)}
  }
});
dialog.addEventListener('close',()=>{if(!dialog.open) $('#save').disabled=false});
render();
})();
