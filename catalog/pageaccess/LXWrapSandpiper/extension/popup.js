'use strict';
const el=id=>document.getElementById(id);
let labels,language,tabId,last;
function button(text,fn) {
  const b=document.createElement('button');
  b.textContent=text;
  b.onclick=fn;
  return b;
}
function render() {
  const {state,items=[]}=last;
  document.body.dataset.state=state;
  el('summary').textContent=labels.found+' · '+items.length;
  el('notice').textContent=state==='ready'? (last.paused ? labels.resume+' · '+labels.hint : labels.hint):labels[state];
  el('controls').hidden=state!=='ready';
  if(state!=='ready') return;
  el('tabs').value=last.tab;
  el('leading').value=last.leading;
  const focused=document.activeElement?.dataset.focus;
  const rows=items.map((r,i)=>{
    const section=document.createElement('div');
    section.className='block';
    const top=document.createElement('div');
    top.className='row';
    const name=labels.block+' '+String(i+1).padStart(2,'0');
    const jump=button(name+' ↗',()=>run('jump',{id:r.id}));
    jump.title=labels.jump;
    jump.dataset.focus='jump'+r.id;
    const metric=document.createElement('span');
    metric.textContent=r.before+' → '+r.after+' px';
    metric.title=labels.overflow;
    top.append(jump,metric);
    const options=document.createElement('div');
    options.className='options';
    options.setAttribute('role','group');
    options.setAttribute('aria-label',name);
    for(const mode of ['original','word','anywhere']) {
      const b=button(labels[mode],()=>run('set',{mode,id:r.id}));
      b.dataset.mode=mode;
      b.dataset.focus=mode+r.id;
      b.setAttribute('aria-pressed',String(mode===r.mode));
      options.append(b);
    }
    section.append(top,options);
    return section;
  });
  el('blocks').replaceChildren(...rows);
  if(focused) document.querySelector('[data-focus="'+focused+'"]')?.focus({preventScroll:true});
}
async function run(action,values={}) {
  if(document.body.dataset.busy==='yes' && last) return;
  document.body.dataset.busy='yes';
  el('notice').textContent=labels.checking;
  try {
    if(tabId===undefined) {
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      tabId=tab.id;
    }
    const {pause,resume,active,overflow,original,originalAll,hide}=labels;
    const text={pause,resume,active,overflow,original,originalAll,hide};
    const [frame]=await chrome.scripting.executeScript({
      target:{tabId},func:wrapPage,args:[{action,...values,text,lang:language}]
    });
    last=frame.result || {state:'failed'};
  } catch {
    last={state:'restricted'};
  }
  render();
  document.body.dataset.busy='no';
}
for(const [id,mode] of [['allWord','word'],['allAnywhere','anywhere'],['reset','original']])
  el(id).onclick=()=>run('set',{mode});
el('scan').onclick=()=>run('scan');
el('tabs').onchange=el('leading').onchange=()=>run('settings',{tab:+el('tabs').value,leading:+el('leading').value});
Wrap.locale((t,lang)=>{
  labels=t;
  language=lang;
  if(last?.state==='restricted') render();
  else run(last?'translate':'scan');
});
