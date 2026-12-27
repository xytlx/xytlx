'use strict';
let target;
function busy(value) {
  document.body.dataset.ready=value?'no':'yes';
  $('apply').disabled=value;
}
async function invoke(action,rules) {
  if(!target) return {error:'restricted'};
  const [result]=await chrome.scripting.executeScript({target,
    func:(op,input,dict)=>globalThis.PloverReader.command(op,input,dict),
    args:[action,rules||null,labels()]});
  return result.result||{error:'failed'};
}
function show(reply,empty) {
  stats=reply.state;
  $('restore').disabled=!stats;
  status(reply.error||(!stats?empty:''));
  if(stats && !reply.error) $('message').textContent=stats.paused?t('paused'):t('count',{h:stats.hidden,n:stats.total});
}
async function act(action) {
  busy(true);
  try {
    const rules=action==='apply'?readRules():null;
    status('busy');
    const result=await invoke(action,rules);
    show(result,action==='apply'?'none':'ready');
    if(rules && !result.error && $('remember').checked &&
        !Plover.write('rules',JSON.stringify(rules))) status('storage');
  } catch(error) {status(error.message==='rules'?'rules':'restricted');}
  finally {busy(false);}
}
$('words').addEventListener('paste',e=>{
  const text=e.clipboardData.getData('text').trim();
  if(!text.startsWith('{') || !text.includes('"keywords"')) return;
  e.preventDefault();
  try {
    if(text.length>32768) throw Error();
    const rules=Plover.rule(JSON.parse(text));
    if($('words').value && !confirm(t('replace'))) return;
    populate(rules);status('changed');
  } catch {status('invalid');}
});
$('remember').onchange=()=>{
  const checked=$('remember').checked;
  try {
    if(Plover.write('rules',checked?JSON.stringify(readRules()):null)) status(checked?'saved':'forgot');
    else { $('remember').checked=!checked; status('storage'); }
  } catch { $('remember').checked=false; status('rules'); }
};
$('apply').onclick=()=>act('apply');
$('restore').onclick=()=>act('restore');
async function init(){
  busy(true);
  messages.en.replace='Replace the current rules?';
  messages['zh-CN'].replace='替换当前规则？';
  bind(()=>act('translate'),()=>status('changed'));
  const saved=Plover.read('rules');
  if(saved) {
    try { populate(Plover.rule(JSON.parse(saved)));$('remember').checked=true; }
    catch {Plover.write('rules',null);}
  }
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    target={tabId:tab.id};
    await chrome.scripting.executeScript({target,files:['core.js','reader.js']});
    const reply=await invoke('status');
    if(reply.rules) populate(reply.rules);
    show(reply,'ready');
  } catch { target=null; show({error:'restricted'}); }
  finally {busy(false);}
}
init();
