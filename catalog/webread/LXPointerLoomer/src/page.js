// Bundled inside installLoom. State exists only in the enabled top document.
if(!/^https?:$/.test(location.protocol) || document.contentType!=='text/html' ||
   document.designMode==='on' || document.documentElement.isContentEditable) return false;
const core=loomCore();
let config=core.check(initial), lang=language, timer;
const host=document.createElement('div');
host.dataset.lxPointerLoom='';
host.style.cssText='all:initial!important;display:block!important;position:fixed!important;bottom:24px!important;right:24px!important;z-index:2147483647!important;pointer-events:none!important';
const root=host.attachShadow({mode:'closed'});
const css=document.createElement('style');
css.textContent='section{display:flex;align-items:center;gap:14px;pointer-events:auto;background:#201833;color:#fff;border:1px solid #9076cf;box-shadow:0 8px 36px #0b052941;border-radius:16px;padding:11px 14px;font:15px/1.45 system-ui;max-width:calc(100vw - 85px)} b{display:block;font-weight:600;color:#bdaaff;font-size:13px}button{cursor:pointer;color:#fff;font:21px system-ui;background:#413454;border:0;border-radius:10px;width:36px;height:36px}button:focus-visible{outline:3px solid #72ebff}svg{flex:none}';
const box=document.createElement('section');
const mark=document.createElementNS('http://www.w3.org/2000/svg','svg');
mark.setAttribute('width','36');mark.setAttribute('height','36');mark.setAttribute('viewBox','0 0 36 36');
const shape=document.createElementNS(mark.namespaceURI,'path');
shape.setAttribute('d','M3 27V12Q3 5 11 5H26 M12 12L32 19L23 22L20 31Z');
shape.setAttribute('stroke','#70e6ff');shape.setAttribute('fill','none');shape.setAttribute('stroke-width','3');
mark.append(shape);
const content=document.createElement('div'), brand=document.createElement('b'), state=document.createElement('span');
brand.textContent='LXPointerLoomer';
state.setAttribute('role','status');
content.append(brand,state);
const close=document.createElement('button');
close.type='button';close.textContent='×';
box.append(mark,content,close);root.append(css,box);
document.documentElement.append(host);
const text=k=>messages[lang][k];
function standBy(){
  box.lang=lang;
  close.title=text('disable');
  close.setAttribute('aria-label',close.title);
  state.textContent=config.modifier+text('hold');
}
const run=core.navigator(()=>window.scrollY,()=>document.scrollingElement.scrollHeight-innerHeight,
  ()=>innerHeight,y=>window.scrollTo({top:y,behavior:'instant'}));
function display(key,seq=''){
  const outcome=core.actions.includes(key)?run(key):key;
  state.textContent=(seq?core.arrows(seq)+'   ·   ':'')+text(outcome);
  clearTimeout(timer);
  timer=setTimeout(standBy,2200);
  return outcome;
}
function progress(seq){
  clearTimeout(timer);
  const key=core.match(config,seq);
  state.textContent=(seq?core.arrows(seq)+'   ·   ':'')+text(key||'drawing');
}
const unbind=bindMotion(core,window,root,()=>config,progress,display,host);
function remove(){
  unbind();
  clearTimeout(timer);
  chrome.runtime.onMessage.removeListener(receive);
  window.removeEventListener('pagehide',remove);
  close.removeEventListener('click',off);
  host.remove();
}
function off(event){if(event.isTrusted) remove()}
function receive(msg,sender,reply) {
  if(sender.id!==chrome.runtime.id || !msg || sender.tab) return;
  if(!host.isConnected) {remove();reply({active:false});return}
  if(msg.kind==='off') {remove();reply({active:false});return}
  if(msg.kind==='update'){
    config=core.check(msg.config);
    lang=msg.lang==='zh-CN'?'zh-CN':'en';
    clearTimeout(timer);standBy();
  }
  const outcome=msg.kind==='run' && core.actions.includes(msg.key)?display(msg.key):null;
  reply({active:true,config,lang,outcome});
}
standBy();
close.addEventListener('click',off);
window.addEventListener('pagehide',remove);
chrome.runtime.onMessage.addListener(receive);
return true;
