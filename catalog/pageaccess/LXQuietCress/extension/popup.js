'use strict';
const words={
 en:{
  title:'Page reading',start:'Hide counts on this page',stop:'Restore all & stop',
  idle:'Hide labelled likes and reactions on this tab until you restore them or reload.',
  active:'Masking is on. New counts on this page are included.',
  error:'This page is unavailable. Open a regular http or https page and try again.',
  waiting:'Checking the active tab…',
  use:'Alt-click a masked number or use the page toolbar to reveal one. A normal click still activates the site’s button.',
  why:'What gets hidden?',scope:'Short English or Chinese count labels and recognisable reaction controls. Plain numbers, prose, embedded frames and images are skipped. Some sites may not match.',
  privacy:'Visual only. The original text, accessible labels, public totals and notifications stay unchanged. Nothing is sent or saved except your local language choice.'
 },
 'zh-CN':{
  title:'网页阅读',start:'隐藏本页计数',stop:'全部恢复并停止',
  idle:'仅在此标签页遮盖带标签的点赞和反应计数。恢复或刷新后结束。',
  active:'遮盖已开启，本页新增的计数也会处理。',
  error:'无法操作此页面。请在普通 http 或 https 网页上重试。',
  waiting:'正在检查当前标签页…',
  use:'按住 Alt 单击遮盖处，或用页内工具栏单独揭示。普通单击仍会触发网站按钮。',
  why:'哪些数字会隐藏？',scope:'识别简短的中英文计数标签及明确的反应按钮。略过无标签数字、正文、内嵌框架和图片。部分网站可能无法识别。',
  privacy:'仅改变视觉显示，原始文本、读屏标签、公开计数和通知保持不变。仅在本机记录语言选择，不发送内容。'
 }
};
const by=id=>document.getElementById(id);
let lang='en',tabId,mode='waiting';
try{if(localStorage.getItem('lxqc.lang')==='zh-CN')lang='zh-CN';}catch{}
function display(state){
  mode=state;
  document.documentElement.lang=lang;
  document.body.dataset.mode=mode;
  by('en').setAttribute('aria-pressed',String(lang==='en'));
  by('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=words[lang][e.dataset.t]);
  by('status').textContent=words[lang][mode];
  by('start').hidden=mode==='active';
  by('start').disabled=mode==='waiting';
  by('stop').hidden=mode!=='active';
}
async function notify(op){
  return chrome.tabs.sendMessage(tabId,{op,lang},{frameId:0});
}
for(const [id,v] of [['en','en'],['zh','zh-CN']]){
  by(id).onclick=async()=>{
    lang=v;
    try{localStorage.setItem('lxqc.lang',v);}catch{}
    display(mode);
    if(mode==='active')try{await notify('language');}catch{display('error');}
  };
}
by('start').onclick=async()=>{
  display('waiting');
  try{
    const target={tabId};
    const [loaded]=await chrome.scripting.executeScript({target,files:['rules.js','page.js']});
    const [state]=await chrome.scripting.executeScript({
      target:{tabId,documentIds:[loaded.documentId]},func:l=>globalThis.startQuietCress(l),args:[lang]
    });
    display(state?.result?'active':'error');
    if(mode==='active')by('stop').focus();
  }catch{display('error');}
};
by('stop').onclick=async()=>{
  display('waiting');
  try{await notify('stop');display('idle');by('start').focus();}catch{display('error');}
};
(async()=>{
  display('waiting');
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    tabId=tab.id;
    let active=false;
    try{active=await notify('language');}catch{}
    display(active?'active':'idle');
  }catch{display('error');}
  document.body.dataset.ready='yes';
})();
