'use strict';
const messages = /*LANGUAGES*/{};
const $ = id=>document.getElementById(id);
const box = $('box');
const pref = 'LXKeyDamson.lang';
let lang = 'en', temporary = false, enabled = true, outcome = 'ready', simulated = false;
let blocked = 0, passed = 0, pending, release;
const t = key => messages[lang][key];
const mode = ()=>$('all').checked ? 'all' : 'ime';
const policy = makeKeyDamsonGuard(mode);
function render() {
  document.documentElement.lang = lang;
  document.title = 'LXKeyDamson · ' + t('title');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  $('en').setAttribute('aria-pressed',String(lang==='en'));
  $('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
  $('storage').textContent = temporary ? t('short') : '';
  box.placeholder = t('placeholder');
  $('toggle').setAttribute('aria-checked', String(enabled));
  $('state').textContent = t(enabled?'on':'off');
  document.body.classList.toggle('off',!enabled);
  document.body.classList.toggle('warn',outcome==='pass'||outcome==='shift');
  $('result').textContent = t(outcome==='ready'?'ready':outcome+'Result');
  $('why').textContent = t(outcome+'Info');
  $('blocked').textContent = blocked;
  $('passed').textContent = passed;
  const protection = enabled ? (mode()==='all'?'readyAll':'readyIme') : 'pausedStep';
  const steps = {
    ready:['readyInput',protection,'readySite'],
    paused:['readyInput',protection,'notYet'],
    composing:['typing',protection,'notYet'],
    plain:['press',protection,'block'],
    near:['press','nearStep','block'],
    candidate:['typing','native','block'],
    pass:['press',enabled?'out':'pausedStep','site'],
    shift:['shiftPress','ignore','site']
  }[outcome];
  if (simulated) steps.splice(0,2,'simStart','simEnd');
  steps.forEach((key,i)=>$('step'+(i+1)).textContent=t(key));
  updateClear();
}
function updateClear() { $('clear').disabled=box.matches(':placeholder-shown'); }
function language(value,save) {
  lang = value==='zh-CN' ? value : 'en';
  if (save) {
    try { localStorage.setItem(pref,lang); temporary=false; } catch { temporary=true; }
  }
  render();
}
try { language(localStorage.getItem(pref)); } catch { temporary=true; render(); }
window.addEventListener('storage',e=>{ if(e.key===pref) language(e.newValue); });
$('en').onclick=()=>language('en',true);
$('zh').onclick=()=>language('zh-CN',true);
$('guide').onclick=()=>$('manual').showModal();
$('done').onclick=()=>$('manual').close();
box.addEventListener('input',updateClear);
function reset() {
  outcome = enabled ? 'ready' : 'paused';
  simulated=false;
  render();
}
function toggle() {
  enabled=!enabled;
  policy({type:'blur'});
  reset();
}
$('toggle').onclick=toggle;
for (const radio of document.querySelectorAll('input')) radio.onchange=reset;
function show(result,key,mock=false) {
  simulated=mock;
  outcome=result;
  const caps = document.querySelector('.keys');
  clearTimeout(release);
  caps.dataset.key=key;
  release=setTimeout(()=>delete caps.dataset.key,220);
  render();
}
function guarded(event) {
  if (event.type==='keydown' && event.key==='Escape' && !event.isComposing &&
      event.keyCode!==229 && !policy.composing() && enabled) { toggle(); return; }
  if (event.type==='compositionstart') show('composing','ime');
  if (event.type==='compositionend') reset();
  if (!enabled) {
    if (event.type==='compositionstart' || event.type==='compositionend' || event.type==='blur') policy(event);
    return;
  }
  const reason=policy(event);
  if (reason) {
    blocked++;
    show(reason,'enter',!event.isTrusted);
  }
}
for(const type of ['compositionstart','compositionend','keydown','keyup','keypress','blur'])
  box.addEventListener(type,guarded,true);
// This stands in for a site's keyboard shortcut. No submit action or form exists.
box.addEventListener('keydown',event=>{
  if (event.key!=='Enter' && event.code!=='NumpadEnter') return;
  passed++;
  const modified=event.shiftKey || event.ctrlKey || event.altKey || event.metaKey;
  show(modified?'shift':'pass',event.shiftKey?'shift':'enter',!event.isTrusted);
});
$('simulate').onclick=()=>{
  box.focus();
  for(const type of ['compositionstart','compositionend'])
    box.dispatchEvent(new CompositionEvent(type,{bubbles:true}));
  for(const type of ['keydown','keyup'])
    box.dispatchEvent(new KeyboardEvent(type,{key:'Enter',code:'Enter',bubbles:true,cancelable:true}));
};
function applyDraft(action) {
  box.value=action==='sample' ? '请帮我整理一份周末骑行计划，\n先比较两条路线，再列出沿途可以休息的地方。' : '';
  reset();
  box.focus();
}
for(const action of ['sample','clear']) $(action).onclick=()=>{
  if (box.matches(':placeholder-shown')) return applyDraft(action);
  pending=action;
  $('question').textContent=t(action==='clear'?'clearQ':'replace');
  $('accept').textContent=t(action);
  $('confirm').showModal();
};
$('accept').onclick=()=>{ $('confirm').close(); applyDraft(pending); };
$('cancel').onclick=()=>$('confirm').close();
