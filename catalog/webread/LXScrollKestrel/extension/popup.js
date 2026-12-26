const K=ScrollKestrel,$=id=>document.getElementById(id);
let lang='en',session=null,blocked=false,target,p={...K.defaults},invalid=false;
try{lang=K.locale(localStorage.getItem('lxsk.lang'))}catch{}
const t=(a,b)=>lang==='en'?a:b;
function draw(sync=true){
  document.documentElement.lang=lang;
  document.body.dataset.state=blocked?'blocked':session?(session.paused?'paused':'active'):'off';
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  $('ls').textContent=t('Wheel speed','滚动倍率');
  $('ll').textContent=t('Line height · line events only','行高 · 仅用于按行滚动');
  $('lm').textContent=t('Smoothing','平滑时间');
  $('lc').textContent=t('Preset · copy or paste a code','预设 · 复制或粘贴代码');
  $('apply').textContent=t('Apply','应用');
  $('sv').textContent=p.speed.toFixed(2)+'×';
  $('lv').textContent=p.line+' px';
  $('mv').textContent=matchMedia('(prefers-reduced-motion: reduce)').matches?t('Reduced motion · 0 ms','已减弱动态效果 · 0 ms'):p.smooth+' ms';
  for(const key of ['speed','line','smooth'])$(key).value=p[key];
  if(sync)$('code').value=K.code(p);
  $('message').textContent=blocked?t('Unavailable here. Open a regular HTTP or HTTPS page and try again.','此页不可用。请在普通 HTTP 或 HTTPS 网页重试。'):
    invalid?t('Invalid preset. Paste a complete SK1 code.','预设无效。请粘贴完整的 SK1 代码。'):
    session?t('This page only. Navigation clears the controls.','仅此页生效，导航后自动清除。'):
    t('Enable to tune this page. Other tabs keep their own settings.','启用后仅调整本页，其他标签页保持原样。');
  $('activate').disabled=blocked;
  $('activate').textContent=blocked?t('Unavailable','不可用'):!session?t('Enable on this page','在本页启用'):session.paused?t('Resume','恢复调速'):t('Pause','暂停调速');
  $('more').hidden=!session;
  $('show').textContent=session?.shown?t('Hide meter','隐藏面板'):t('Show meter','显示面板');
  $('off').textContent=t('Turn off','关闭调速');
}
async function probe(patch){
  const [r]=await chrome.scripting.executeScript({target,func:change=>globalThis.lxsk?.(change)||null,args:[patch]});
  if(!r?.documentId)throw Error('Missing document');
  target={tabId:target.tabId,documentIds:[r.documentId]};
  return r.result;
}
function fail(){blocked=true;session=null;draw(false)}
let pending=Promise.resolve();
function change(patch,install=false){
  async function send(){
    if(blocked)return;
    try{
      if(install)await chrome.scripting.executeScript({target,files:['core.js','page.js']});
      session=await probe(patch);
      if(!session && !patch.off)throw Error('Document ended');
      draw(false);
    }catch{fail()}
  }
  pending=pending.then(send);
  return pending;
}
async function start(){
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!/^https?:/.test(tab.url))throw Error('Restricted');
    target={tabId:tab.id};
    session=await probe(null);
    if(session){p=session.p;if(session.lang!==lang)await change({lang})}
    draw();
  }catch{draw();fail()}
  document.body.dataset.ready='yes';
}
$('activate').onclick=async()=>{
  $('activate').disabled=true;
  await change(session?{paused:!session.paused}:{p,lang,shown:true,paused:false},!session);
};
$('off').onclick=()=>change({off:true});
$('show').onclick=()=>change({shown:!session.shown});
for(const id of ['en','zh'])$(id).onclick=()=>{
  lang=id==='en'?'en':'zh-CN';
  try{localStorage.setItem('lxsk.lang',lang)}catch{}
  draw(false);if(session)change({lang});
};
function tune(value){
  p=value;invalid=false;draw();
  if(session)change({p});
}
for(const key of ['speed','line','smooth'])$(key).oninput=()=>tune({...p,[key]:Number($(key).value)});
$('apply').onclick=()=>{
  const next=K.parse($('code').value);
  if(next)tune(next);
  else{invalid=true;draw(false)}
};
$('code').onkeydown=e=>{if(e.key==='Enter')$('apply').click()};
start();
