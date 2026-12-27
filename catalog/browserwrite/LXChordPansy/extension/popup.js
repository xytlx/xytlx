'use strict';
const el = id => document.getElementById(id);
const key = 'LXChordPansy.language';
const copy = {
  title:['Edit one text field','编辑当前文本框'],
  intro:['First click in a plain text field on the page. Start here to use command keys. Press Esc to type again.','先点击网页里的普通文本框，再从这里启用命令键。按 Esc 返回打字。'],
  start:['Enable command keys','启用命令键'],
  hint:['Only use this on non-sensitive text. Leaving the field clears cuts and undo history.','仅用于非敏感内容。离开输入框会清除片段和撤销记录。'],
  field:['Choose an ordinary text area or text input. Sensitive, locked and rich fields are excluded.','请先选择普通文本框。敏感、锁定和富文本区域不支持。'],
  blocked:['Open a regular web page, focus a text field and retry. This page cannot be edited.','此页无法编辑。请打开普通网页，点击文本框后重试。'],
  wait:['Checking the selected field…','正在检查所选文本框…']
};
let locale = 'en', state = 'hint', temporary = false;
try {if(localStorage.getItem(key)==='zh-CN') locale='zh-CN'} catch {temporary=true}
function draw(){
  document.documentElement.lang=locale;
  const t=lxWords(locale,copy);
  for(const k of ['title','intro','start']) el(k).textContent=t[k];
  el('en').setAttribute('aria-pressed',String(locale==='en'));
  el('zh').setAttribute('aria-pressed',String(locale==='zh-CN'));
  el('status').textContent=t[state];
  el('status').dataset.state=state;
  el('memory').textContent=temporary?t.unavailable:'';
}
async function target() {
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  return {tabId:tab.id};
}
for(const id of ['en','zh']) el(id).onclick=async()=>{
  locale=id==='zh'?'zh-CN':'en';
  try{localStorage.setItem(key,locale)}catch{temporary=true}
  draw();
  try{
    await chrome.scripting.executeScript({target:await target(),func:lang=>globalThis.lxOpen?.language(lang),args:[locale]});
  } catch { /* Language selection also works on restricted pages. */ }
};
el('start').onclick=async()=>{
  el('start').disabled=true;
  state='wait';draw();
  try{
    const here=await target();
    await chrome.scripting.executeScript({target:here,files:['core.js','words.js','session.js','field.js']});
    const [reply]=await chrome.scripting.executeScript({target:here,func:l=>globalThis.lxStart(l),args:[locale]});
    if(reply.result==='ok'){window.close();return}
    state=reply.result==='field'?'field':'blocked';
  }catch{state='blocked'}
  el('start').disabled=false;draw();
};
draw();
