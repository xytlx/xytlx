'use strict';
const $ = id=>document.getElementById(id);
const words = {
  idle:['Read side by side','网页并排对读'], current:['Left window','左窗'], right:['Link for the right window','右窗链接'],
  proportion:['Window widths','窗口宽度'], start:['Open side by side','并排打开'], restore:['Restore original window','复原原窗口'],
  force:['Restore despite changes','仍然复原原窗口'], forget:['Keep layout and end session','保留布局并结束对读'],
  again:['Check again','重新检查'], confirm:['Discard the saved position?','确定放弃保存的位置？'],
  reading:['Windows paired','两窗已并排'], ended:['Reading session ended','对读已结束'],
  restored:['The original window is back in place.','原窗口已复原。'], forgotten:['Saved position discarded. No windows moved.','已放弃保存的位置，窗口保持不动。'],
  ready:['Restore the left window when you finish reading.','完成对读后，可将左窗复原。'],
  changed:['The original window has moved or changed size. Restoring will replace its current layout.','原窗口的位置或大小已变。继续复原将覆盖当前布局。'],
  gone:['The original tab was closed or moved. End this session without moving any windows.','原标签已关闭或移到其他窗口。可结束本次对读，窗口保持不动。'],
  busy:['A pair is already active. Open this tool in one of the paired windows.','已有一组对读。请在其中一个配对窗口打开本工具。'],
  restricted:['Open this tool on a regular HTTP or HTTPS page in a normal or maximized window.','请在普通或最大化窗口的 HTTP 或 HTTPS 网页上打开本工具。'],
  invalid:['Paste a full http:// or https:// address without login details or spaces.','请粘贴完整的 http:// 或 https:// 地址，不能含登录信息或空格。'],
  small:['The available area must be at least 840 × 420. Try a larger display.','可用区域至少需 840 × 420。请换用更大的显示区域。'],
  failed:['Could not open the pair. The original layout was restored. Try another link.','未能并排打开，原布局已恢复。请换一个链接。'],
  retry:['Layout incomplete. Reopen this tool to check the saved position.','布局操作未完成，请重新打开工具检查保存的位置。'],
  unavailable:['Cannot access the window or session storage. Reopen the tool in a regular window.','无法访问窗口或会话存储。请在普通窗口重新打开工具。'],
  note:['Opens a separate window. Reopen this tool in either window to restore the first.','将打开独立窗口。之后在任一窗口再次打开工具即可复原左窗。'],
  remains:['The right window stays open. Close it yourself when done.','右窗会保留，读完可自行关闭。'],
  closed:['The right window is no longer open.','右窗已关闭。'],
  working:['Arranging windows…','正在调整窗口…'], check:['Check the address','请检查链接'], wait:['Checking windows…','正在检查窗口…']
};
let lang='en', win, tab, state={}, message='wait', error=false, working=false;
const t=k=>words[k]?.[lang==='en'?0:1] || '';
function preview(){
  const value=$('link').value;
  const url=Pane.link(value);
  $('target').textContent=url?.origin || (value?t('check'):'');
  const requested=state.ratio || Number($('ratio').value);
  const area={left:screen.availLeft,top:screen.availTop,width:screen.availWidth,height:screen.availHeight};
  const layout=Pane.layout(area,requested);
  const n=state.ratio || (layout?Math.round(100*layout.left.width/area.width):requested);
  $('ratio').setAttribute('aria-valuetext',n+'% / '+(100-n)+'%');
  $('one').style.setProperty('--size',n+'%');
  $('pct').textContent=n+'%';
  $('rest').textContent=(100-n)+'%';
}
function render(){
  document.documentElement.lang=lang;
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  const s=state.status, setup=s==='idle' && Pane.eligible(win,tab);
  const final=['restored','forgotten'].includes(s);
  const reading=['ready','changed','gone'].includes(s);
  $('heading').textContent=t(reading?'reading':final?'ended':'idle');
  $('setup').hidden=$('start').hidden=!setup;
  $('source').textContent=setup?Pane.link(tab.url).host:'';
  $('restore').hidden=s!=='ready';
  $('force').hidden=s!=='changed';
  $('forget').hidden=!reading;
  $('again').hidden=!error || setup;
  $('message').textContent=t(working?'working':message);
  $('message').className=error || s==='changed'?'error':'';
  $('note').textContent=t(setup?'note':reading?(state.rightOpen?'remains':'closed'):'');
  document.querySelectorAll('main button, input').forEach(b=>b.disabled=working);
  preview();
}
async function language(value){
  lang=Pane.language(value);
  render();
  try { await chrome.storage.local.set({language:lang}); } catch { /* session only */ }
}
$('en').onclick=()=>language('en');
$('zh').onclick=()=>language('zh-CN');
$('link').oninput=()=>{error=false;message='';render();};
$('ratio').oninput=preview;
$('even').onclick=()=>{$('ratio').value=50;preview();};
async function request(action,extra={}){
  if(working)return;
  working=true;
  render();
  let reply;
  try {
    reply=await chrome.runtime.sendMessage({action,windowId:win.id,key:state.key,...extra});
  } catch { reply={error:'unavailable'}; }
  working=false;
  if(reply?.status==='paired')return request('check');
  if(reply?.status)state=reply;
  error=!!reply?.error;
  message=reply?.error || state.status;
  if(message==='idle'){
    error=!Pane.eligible(win,tab);
    message=error?'restricted':'';
  }
  render();
}
$('start').onclick=async()=>{
  if(!Pane.link($('link').value)){
    message='invalid';error=true;render();$('link').focus();return;
  }
  const area={left:screen.availLeft,top:screen.availTop,width:screen.availWidth,height:screen.availHeight};
  await request('start',{area,ratio:Number($('ratio').value),source:tab.url,tabId:tab.id,link:$('link').value});
};
$('link').onkeydown=e=>{if(e.key==='Enter' && !e.isComposing)$('start').click();};
$('restore').onclick=()=>request('restore');
$('force').onclick=()=>request('restore',{force:true});
$('forget').onclick=()=>{if(confirm(t('confirm')))request('forget');};
$('again').onclick=init;
async function init(){
  try {
    win=await chrome.windows.getCurrent();
    [tab]=await chrome.tabs.query({active:true,windowId:win.id});
    await request('check');
  } catch { message='unavailable';error=true;render(); }
  document.body.dataset.ready='true';
  if(!$('setup').hidden)$('link').focus();
}
(async()=>{
  try { lang=Pane.language((await chrome.storage.local.get('language')).language); } catch {}
  await init();
})();
