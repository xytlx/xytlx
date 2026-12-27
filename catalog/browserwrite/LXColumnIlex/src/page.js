if(globalThis.__lxColumnExit){globalThis.__lxColumnExit();return true;}
if(!/^https?:$/.test(location.protocol)||!['text/html','text/plain'].includes(document.contentType))throw Error('page');
const forbidden='input,textarea,select,option,button,form,fieldset,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"],[hidden],[inert],[aria-hidden="true"],script,style,noscript,template,iframe,object,embed,canvas,svg,dialog:not([open]),[data-lx-column]';
function hidden(el){
  if(el.matches(forbidden)||el.isContentEditable)return true;
  const style=getComputedStyle(el);
  if(style.display==='none'||style.visibility!=='visible'||+style.opacity===0||style.contentVisibility==='hidden'||
     style.clip!=='auto'||style.clipPath!=='none'||style.webkitTextSecurity!=='none'||parseFloat(style.fontSize)===0||
     style.filter.includes('opacity(0')||style.color==='rgba(0, 0, 0, 0)'||style.webkitTextFillColor==='rgba(0, 0, 0, 0)')return true;
  if(style.display==='contents')return false;
  const box=el.getBoundingClientRect();
  return !el.getClientRects().length || box.right<=0 || box.bottom<=0 ||
    (style.position==='absolute'&&(box.width<2||box.height<2)) ||
    (['hidden','clip'].includes(style.overflow)&&(box.width<2||box.height<2));
}
function allowed(el){
  for(let p=el;p;p=p.parentElement)if(hidden(p))return false;
  return !!el && el.ownerDocument===document;
}
function extract(parent,range){
  if(!allowed(parent)||parent.getRootNode()!==document)return '';
  let raw='',br=false,visited=0;
  function walk(node) {
    if(++visited>25000||raw.length>1048576)throw Error('limit');
    if(range&&!range.intersectsNode(node))return;
    if(node.nodeType===Node.TEXT_NODE){
      const from=range?.startContainer===node?range.startOffset:0;
      const to=range?.endContainer===node?range.endOffset:node.length;
      if(from>=to)return;
      const visible=new Range();visible.setStart(node,from);visible.setEnd(node,to);
      const bounds=visible.getBoundingClientRect();
      if(!bounds.height||bounds.right<=0||bounds.bottom<=0)return;
      const part=node.substringData(from,to-from);
      if(br&&!part.startsWith('\n')&&!raw.endsWith('\n'))raw+='\n';
      raw+=part;br=false;return;
    }
    if(node.nodeType!==Node.ELEMENT_NODE||hidden(node))return;
    if(node.tagName==='BR'){raw+='\n';br=false;return;}
    const block=node!==parent&&/^(block|list-item|flex|grid|table-row)/.test(getComputedStyle(node).display);
    if(block&&raw)br=true;
    const length=raw.length;
    for(const child of node.childNodes)walk(child);
    if(block&&raw.length!==length)br=true;
  }
  walk(parent);
  if(raw.length>1048576)throw Error('limit');
  return raw;
}
const selection=getSelection();
const selected=selection?.rangeCount&&!selection.isCollapsed?selection.getRangeAt(0).cloneRange():null;
let lang='en';
try{if((await chrome.storage.local.get('lang')).lang==='zh-CN')lang='zh-CN';}catch{}
const host=document.createElement('div');
host.setAttribute('data-lx-column','');
const shadow=host.attachShadow({mode:'closed'});
const sheet=new CSSStyleSheet();
sheet.replaceSync(css+
  '#picker{background:#102233;color:#f9ffff;font:16px/1.45 system-ui,sans-serif;padding:12px 18px;border:1px solid #5ce4d2;border-radius:10px;display:flex;align-items:center;gap:12px;box-shadow:0 10px 44px #112c}#picker button{color:white}#picker svg{width:24px;color:#62f0db}');
shadow.adoptedStyleSheets=[sheet];
const oldFocus=document.activeElement;
let ui, picker, closed=false;
function box(style){
  host.style.cssText='all:initial!important;position:fixed!important;display:block!important;z-index:2147483647!important;'+style;
}
function stopPick(){
  document.removeEventListener('click',pick,true);
  document.removeEventListener('pointerdown',guard,true);
  picker=null;
}
function exit(){
  if(closed)return;
  closed=true;stopPick();ui?.close();
  window.removeEventListener('pagehide',exit);
  document.removeEventListener('keydown',keys,true);
  chrome.storage?.onChanged?.removeListener(changed);
  host.remove();delete globalThis.__lxColumnExit;
  if(oldFocus?.isConnected)oldFocus.focus({preventScroll:true});
}
function keys(e){
  if(e.key==='Escape'&&!shadow.querySelector('dialog[open]')){
    e.preventDefault();e.stopImmediatePropagation();exit();
  }
}
function changed(update,area){
  if(area==='local'&&update.lang){
    lang=update.lang.newValue==='zh-CN'?'zh-CN':'en';
    ui?.translate(lang);
    if(picker)choose();
  }
}
async function remember(value){
  lang=value;
  try{await chrome.storage.local.set({lang});}catch{}
}
function openText(raw,key){
  if(!raw.trim()){choose('invalid');return;}
  ColumnEngine.layout(raw);
  stopPick();
  box('inset:clamp(60px,9vh,95px) 3vw 3vh!important;');
  const template=document.createElement('template');
  template.innerHTML=markup;
  shadow.replaceChildren(template.content);
  shadow.getElementById('app').classList.add('embedded');
  ui=workbench(shadow,{raw,key},{web:true,lang,remember,exit,again:()=>choose()});
  shadow.getElementById('grid').focus({preventScroll:true});
}
function guard(e){
  if(e.target!==host){e.stopImmediatePropagation();e.preventDefault();}
}
function pick(e){
  if(e.target===host)return;
  guard(e);
  if(!e.isTrusted||!(e.target instanceof HTMLElement)||!allowed(e.target)){choose('invalid');return;}
  const el=e.target.closest('pre,p,li,blockquote,samp,article,h1,h2,h3,h4,h5,h6,div,section')||e.target;
  if(el===document.body||el===document.documentElement){choose('invalid');return;}
  try{openText(extract(el,null),'page');}catch{choose('limit');}
}
function choose(label='pick'){
  ui?.close();ui=null;stopPick();
  box('left:50%!important;bottom:5vh!important;transform:translateX(-50%)!important;width:max-content!important;max-width:90vw!important;');
  picker=document.createElement('div');picker.id='picker';picker.lang=lang;
  const cancel=document.createElement('button'), text=document.createElement('span');
  text.textContent=messages[lang][label];
  cancel.textContent=messages[lang].stop+' · Esc';cancel.onclick=exit;
  picker.append(symbol('pick'),text,cancel);shadow.replaceChildren(picker);
  document.addEventListener('click',pick,true);document.addEventListener('pointerdown',guard,true);
  cancel.focus({preventScroll:true});
}
globalThis.__lxColumnExit=exit;
document.addEventListener('keydown',keys,true);
window.addEventListener('pagehide',exit);
chrome.storage?.onChanged?.addListener(changed);
document.documentElement.append(host);
if(selected){
  const node=selected.commonAncestorContainer;
  try{openText(extract(node.nodeType===1?node:node.parentElement,selected),'selection');}
  catch{choose('limit');}
}else choose();
return true;
