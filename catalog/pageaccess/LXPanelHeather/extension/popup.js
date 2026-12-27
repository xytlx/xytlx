'use strict';
const $=id=>document.getElementById(id);
const pref='lxph.language';
const copy={
  en:{heading:'Scroll one panel',ready:'Find scrollable areas on this page. Only the selected panel moves.',
    active:'Navigation is on. Resume by closing this popup, or scan again.',busy:'Checking the current page…',
    blocked:'This page is restricted. Open a regular HTTP or HTTPS page and try again.',
    empty:'No visible scroll panels. Reveal a sidebar, table or code block, then scan again.',
    edit:'An editor has focus. Click outside the input, then reopen this tool.',
    scan:'Scan this page',again:'Scan again',stop:'Stop navigation',change:'Switch panels',move:'Scroll',page:'Move one page',edge:'Start / end',exit:'Rescan / exit'},
  'zh-CN':{heading:'单独滚动一个区域',ready:'查找当前网页中可滚动的区域。按键只移动选中区域。',
    active:'导航已开启。关闭弹窗继续操作，也可重新扫描。',busy:'正在检查当前网页…',
    blocked:'此页面受限。请打开普通 HTTP 或 HTTPS 网页后重试。',
    empty:'未发现可见滚动区。请先显示侧栏、表格或代码块，再重新扫描。',
    edit:'当前焦点位于编辑区。请点击输入框外的空白处，再打开扩展。',
    scan:'扫描当前网页',again:'重新扫描',stop:'退出导航',change:'切换区域',move:'滚动',page:'向前或向后翻页',edge:'开头 / 末尾',exit:'重扫 / 退出'}
};
let lang='en', state='ready',tabId;
try{lang=LXPanelCore.language(localStorage.getItem(pref));}catch{}
function render(){
  const t=copy[lang];
  document.documentElement.lang=lang;
  for(const id of ['heading','stop','change','move','page','edge','exit'])$(id).textContent=t[id];
  $('status').dataset.state=state;
  $('status').textContent=t[state];
  $('scan').textContent=state==='active'?t.again:t.scan;
  $('stop').hidden=state!=='active';
  $('scan').disabled=state==='busy'||tabId==null;
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
}
async function control(action){
  const [response]=await chrome.scripting.executeScript({
    target:{tabId},func:(verb,locale)=>globalThis.LXPanelSession?.(verb,locale)||'ready',args:[action,lang]
  });
  return response?.result||'blocked';
}
async function change(value,save){
  lang=LXPanelCore.language(value);
  if(save)try{localStorage.setItem(pref,lang);}catch{}
  render();
  if(state==='active')try{await control('language');}catch{state='blocked';render();}
}
$('en').addEventListener('click',()=>change('en',true));
$('zh').addEventListener('click',()=>change('zh-CN',true));
window.addEventListener('storage',e=>{if(e.key===pref)change(e.newValue,false);});
$('scan').addEventListener('click',async()=>{
  state='busy';render();
  try{
    await chrome.scripting.executeScript({target:{tabId},files:['core.js','navigator.js']});
    state=await control('start');
    if(state==='active'){window.close();return;}
  }catch{state='blocked';}
  render();
});
$('stop').addEventListener('click',async()=>{
  try{await control('stop');state='ready';}catch{state='blocked';}
  render();
});
(async()=>{
  render();
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    tabId=tab.id;
    state=await control('status');
  }catch{state='blocked';}
  render();
  $('scan').focus();
})();
