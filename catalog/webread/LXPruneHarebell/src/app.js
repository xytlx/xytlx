const $=id=>document.getElementById(id);
const key='LXPruneHarebell.lang';
let language='en',volatile=false,preview=false,zoom=100,hot=5;
try{language=Harebell.lang(localStorage.getItem(key))}catch{volatile=true}
let doc=null,choice=Harebell.selection(8),draftName='',readToken=0;
let message='safe',number=0;
function t(name,n=number){
  return words[language][name].replace('{n}',n).replace('{total}',items().length);
}
function items(){return doc?.blocks||['mast','title','by','art','intro','promo','subtitle','tail']}
function el(tag,parent,text,cls){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  parent.append(node);return node;
}
const paths={
 import:'M12 15V3m-5 5 5-5 5 5M4 13v7h16v-7',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.1',
 doc:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6',
 pointer:'M4 3l5 17 3-7 7-3zM13 14l6 6',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 off:'M3 3l18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q5 8 13 6M10 10a3 3 0 0 0 4 4',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6',
 undo:'M9 5l-6 6 6 6M3 11h11q7 0 7 8',
 reset:'M3 4v6h6M4 10a8 8 0 1 1 1 7',
 print:'M6 8V3h12v5M6 17H2V9h20v8h-4M6 14h12v7H6zM18 11h.5',
 folder:'M2 5h7l2 2h11v13H2z',
 heading:'M4 5h16M12 5v15M8 20h8',
 lines:'M4 6h16M4 12h16M4 18h10',
 picture:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8h.1',
 mail:'M3 5h18v14H3zM3 6l9 7 9-7'
};
function icon(where,name){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.classList.add('ico');svg.setAttribute('aria-hidden','true');
  line.setAttribute('d',paths[name]);svg.append(line);where.prepend(svg);
}
function label(node,text){node.title=text;node.setAttribute('aria-label',text)}
function pressed(id,value){$(id).setAttribute('aria-pressed',String(value))}
function localize(){
  document.documentElement.lang=language;
  for(const node of document.querySelectorAll('[data-t]'))node.textContent=t(node.dataset.t);
  for(const node of document.querySelectorAll('[data-label]'))label(node,t(node.dataset.label));
  for(const node of document.querySelectorAll('[data-icon]')){
    node.querySelector('.ico')?.remove();icon(node,node.dataset.icon);
  }
  pressed('en',language==='en');pressed('zh',language==='zh-CN');
  const next=language==='en'?'zh-CN':'en';
  $('draftLang').lang=next;$('draftLang').textContent=$(next==='en'?'en':'zh').textContent;
  $('input').placeholder=t('placeholder');
  if($('error').dataset.reason)error($('error').dataset.reason);
  render();
}
function switchLanguage(code){
  language=code;
  try{localStorage.setItem(key,code)}catch{volatile=true}
  localize();
}
$('en').onclick=()=>switchLanguage('en');
$('zh').onclick=()=>switchLanguage('zh-CN');
$('draftLang').onclick=()=>switchLanguage($('draftLang').lang);
window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null){language=Harebell.lang(event.newValue);localize()}
});
function demoContent(block,kind){
  switch(kind){
    case 'mast':el('strong',block,t('mast'));el('span',block,t('edition'));break;
    case 'title':el('h2',block,t(kind));break;
    case 'art':{
      const frame=el('div',block);
      frame.setAttribute('role','img');frame.setAttribute('aria-label',t('art'));
      frame.append($('landscape').content.cloneNode(true));break;
    }
    case 'promo':{
      const wrap=el('div',block);icon(wrap,'mail');
      const box=el('div',wrap);el('b',box,t(kind));el('span',box,t('promoText'));break;
    }
    case 'subtitle':el('h3',block,t(kind));el('p',block,t('body'));break;
    default:el('p',block,t(kind));
  }
}
function highlight(index){
  hot=index;
  for(const node of document.querySelectorAll('.hot'))node.classList.remove('hot');
  if(preview||choice.hidden.has(index))return;
  for(const node of document.querySelectorAll('[data-idx="'+index+'"]'))node.classList.add('hot');
}
function toggle(i,fromList=false){
  choice.toggle(i);number=i+1;message=choice.hidden.has(i)?'hiddenOne':'restoredOne';
  hot=-1;update();
  if(fromList||choice.hidden.has(i)){
    const row=$('list').children[i];
    row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});
  }
}
function update(){
  const blocks=items(),total=blocks.length,kept=total-choice.hidden.size;
  document.body.classList.toggle('preview',preview);
  pressed('preview',preview);pressed('edit',!preview);
  $('instruction').textContent=t(preview?'proof':'hint');
  $('kept').textContent=t('kept',kept);$('excluded').textContent=t('hidden',total-kept);
  $('message').textContent=volatile?t('session')+' '+t(message):t(message);
  $('empty').hidden=!!kept;$('paper').hidden=!kept;
  $('print').disabled=!kept;
  $('undo').disabled=$('reset').disabled=kept===total;
  for(let i=0;i<total;i++){
    const hide=choice.hidden.has(i), block=$('paper').children[i],row=$('list').children[i];
    block.hidden=hide;
    const action=block.querySelector('button');
    action.hidden=preview;
    const name=row.querySelector('span').textContent;
    row.classList.toggle('excluded',hide);
    row.setAttribute('aria-label',t(hide?'restore':'hide')+' · '+(i+1)+' · '+name);
    row.title=t(hide?'restore':'hide')+' · '+name;
    const mark=row.lastElementChild;mark.replaceChildren();icon(mark,hide?'off':'eye');
    $('strip').children[i].classList.toggle('excluded',hide);
  }
  highlight(hot);
}
function render(){
  const list=$('list'),paper=$('paper'),y=list.scrollTop;
  $('docName').textContent=doc?(doc.name||t('pasted')):t('demo');
  $('docName').title=$('docName').textContent;
  list.replaceChildren();paper.replaceChildren();$('strip').replaceChildren();
  items().forEach((item,i)=>{
    const name=doc?item.text.trim().slice(0,90):t('l'+i);
    const symbol=doc?(item.kind.startsWith('h')?'heading':'lines'):['doc','heading','lines','picture','lines','mail','heading','lines'][i];
    const block=el('section',paper,null,'block '+(doc?'personal':item));
    block.dataset.idx=i;
    if(doc)el(item.kind,block,item.text);else demoContent(block,item);
    const action=el('button',block,null,'pick');
    label(action,t('hide')+' · '+(i+1)+' · '+name);icon(action,'off');
    action.onclick=()=>toggle(i);
    const row=el('button',list);row.dataset.idx=i;icon(row,symbol);
    el('span',row,name);el('i',row);
    row.onclick=()=>toggle(i,true);
    for(const node of [action,row]){
      node.onmouseenter=node.onfocus=()=>highlight(i);
    }
    el('i',$('strip'));
  });
  $('strip').style.gap=items().length>40?'0':'4px';
  update();list.scrollTop=y;
}
function mode(value){preview=value;update()}
$('preview').onclick=()=>mode(true);$('edit').onclick=()=>mode(false);
$('undo').onclick=()=>{const i=[...choice.hidden].pop();if(i!=null)toggle(i)};
$('reset').onclick=$('show').onclick=()=>{choice.clear();message='restoredAll';update()};
$('print').onclick=()=>window.print();
function scale(value){
  zoom=value;$('paper').style.zoom=String(zoom/100);
  $('fit').textContent=zoom+'%';$('smaller').disabled=zoom<=60;$('larger').disabled=zoom>=160;
}
$('smaller').onclick=()=>scale(zoom-10);$('larger').onclick=()=>scale(zoom+10);$('fit').onclick=()=>scale(100);
function replaceDoc(value){
  doc=value;choice=Harebell.selection(items().length);
  preview=false;hot=doc?-1:5;number=items().length;message=doc?'loaded':'safe';
  $('canvas').scrollTop=$('list').scrollTop=0;render();
}
// Parse markup into a detached template. Never insert any of its nodes into a live document.
function extract(raw){
  Harebell.check(raw);
  const inert=document.createElement('template');
  inert.innerHTML=raw;
  const skip=new Set('script style link meta title base template noscript iframe object embed audio video svg canvas math form button select input textarea option dialog head'.split(' '));
  const boundary=/^(address|article|aside|blockquote|div|dl|dt|dd|figure|figcaption|footer|header|h[1-6]|li|main|nav|p|pre|section|table|tr|ul|ol|hr)$/;
  let kind='p',parts=[];
  const blocks=[];
  function flush(){
    const text=parts.join('').trim();
    if(text)blocks.push({kind,text});
    if(blocks.length>500)throw Error('many');
    parts=[];kind='p';
  }
  const stack=[inert.content];
  while(stack.length){
    const n=stack.pop();
    if(n===null){flush();continue}
    if(n.nodeType===3){parts.push(n.data);continue}
    const tag=n.localName;
    if(skip.has(tag)||n.hidden||n.getAttribute?.('aria-hidden')==='true')continue;
    if(boundary.test(tag)){
      flush();stack.push(null);
      if(/^h[1-6]$/.test(tag))kind=tag;
    }
    if(tag==='br')parts.push('\n');
    if(tag==='td'||tag==='th')parts.push('\t');
    for(let child=n.lastChild;child;child=child.previousSibling)stack.push(child);
  }
  flush();
  if(!blocks.length)throw Error('empty');
  return blocks;
}
function error(reason=''){
  $('error').dataset.reason=reason;
  $('error').textContent=reason?t(reason):'';
}
function busy(value){
  for(const id of ['apply','browse','input','format'])$(id).disabled=value;
  $('importer').setAttribute('aria-busy',String(value));
}
$('open').onclick=()=>{
  $('input').value=doc?.raw||'';draftName=doc?.name||'';
  $('filename').textContent=draftName;$('format').value=doc?.format||'text';
  error();busy(false);$('importer').showModal();$('input').focus();
};
$('cancel').onclick=()=>$('importer').close();
$('importer').onclose=()=>{readToken++;$('input').value='';$('file').value=''};
$('browse').onclick=()=>$('file').click();
$('input').oninput=()=>{error();draftName='';$('filename').textContent=''};
$('file').onchange=async()=>{
  const file=$('file').files[0];if(!file)return;
  const token=++readToken;
  busy(true);error('reading');
  try{
    if(file.size>1048576)throw Error('large');
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(token!==readToken)return;
    Harebell.check(raw);
    $('input').value=raw;draftName=file.name;$('filename').textContent=file.name;
    $('format').value=/\.html?$/i.test(file.name)?'html':'text';
    error();
  }catch(e){
    if(token===readToken)error(['empty','large'].includes(e.message)?e.message:'binary');
  }finally{
    if(token===readToken){busy(false);$('file').value=''}
  }
};
$('apply').onclick=()=>{
  const raw=$('input').value,format=$('format').value;
  try{
    const blocks=format==='html'?extract(raw):Harebell.parse(raw);
    replaceDoc({name:draftName,blocks,raw,format});$('importer').close();
  }catch(e){error(['large','many','empty','binary'].includes(e.message)?e.message:'check')}
};
$('help').onclick=()=>{$('sample').disabled=!doc;$('guide').showModal()};
$('done').onclick=()=>$('guide').close();
$('sample').onclick=()=>{replaceDoc(null);$('guide').close()};
let cursor=0;
function resultFocus(button){$('finder').close();button.focus()}
function filter(){
  cursor=0;
  const q=$('query').value.toLowerCase().trim();
  const results=$('results');results.replaceChildren();
  for(const id of ['open','preview','edit','print','undo','reset','smaller','larger','fit','help','en','zh']){
    const node=$(id),name=node.title||node.textContent;
    if(!node.disabled&&name.toLowerCase().includes(q)){
      const b=el('button',results,name);b.onclick=()=>resultFocus(node);
    }
  }
  if(!results.childElementCount)el('p',results,t('noResult'));
  else results.firstChild.classList.add('active');
}
function find(){
  if(document.querySelector('dialog[open]'))return;
  $('query').value='';filter();$('finder').showModal();$('query').focus();
}
$('search').onclick=find;$('query').oninput=filter;
$('query').onkeydown=e=>{
  const results=$('results').querySelectorAll('button');
  if(!results.length)return;
  if(e.key==='Enter'){e.preventDefault();results[cursor].click()}
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    e.preventDefault();results[cursor].classList.remove('active');
    cursor=(cursor+results.length+(e.key==='ArrowUp'?-1:1))%results.length;
    results[cursor].classList.add('active');results[cursor].scrollIntoView({block:'nearest'});
  }
};
document.addEventListener('keydown',e=>{
  if(e.altKey&&e.code==='Slash'){e.preventDefault();find()}
});
localize();
