'use strict';
Object.assign(words.en,{
  local:'Local player',open:'Open file',sample:'Load sample',media:'Local video or audio',guide:'Use on webpages',
  audioOnly:'Audio track',play:'Play',pause:'Pause',mute:'Mute',unmute:'Unmute',volume:'Volume',full:'Full screen',
  seek:'Playback position',privacy:'Files stay on this device. Originals are never changed.',hint:'Focus the speed-up button, then hold Space.',
  close:'Close',unzip:'Unzip the extension and keep its folder.',
  dev:'Open your browser’s extensions page and enable Developer mode.',
  install:'Choose Load unpacked.',manifest:'Select the extracted folder containing manifest.json.',
  toolbar:'Click LXTempoAzalea in the toolbar and choose a player.',
  access:'Use a regular webpage with a loaded player. Embedded frames and restricted pages are excluded.',
  sampleName:'Dusk crossing',sampleType:'Built-in sample · Silent video',own:'Local file',paused:'Paused',playing:'Playing',ended:'Ended',
  decoding:'Opening media…',failure:'Cannot decode this file. Try a supported MP4, WebM, WAV or MP3.',
  failedPlay:'Playback failed. Try a different file.',failedFull:'Full screen is unavailable here.'
});
Object.assign(words['zh-CN'],{
  local:'本地播放器',open:'打开文件',sample:'载入示例',media:'本地视频或音频',guide:'在网页上使用',
  audioOnly:'音频文件',play:'播放',pause:'暂停',mute:'静音',unmute:'取消静音',volume:'音量',full:'全屏',
  seek:'播放位置',privacy:'文件只在本机播放，原文件保持不变。',hint:'聚焦“按住加速”后，按住空格键临时加速。',
  close:'关闭',unzip:'解压扩展压缩包，保留解压后的文件夹。',
  dev:'打开浏览器扩展管理页，开启“开发者模式”。',
  install:'点击“加载已解压的扩展程序”。',manifest:'选择包含 manifest.json 的文件夹。',
  toolbar:'在工具栏点击 LXTempoAzalea，选择一个播放器。',
  access:'请在已加载播放器的普通网页上使用，不支持嵌入框架和受限页面。',
  sampleName:'暮色行舟',sampleType:'内置示例 · 无声视频',own:'本地文件',paused:'已暂停',playing:'播放中',ended:'已结束',
  decoding:'正在打开媒体…',failure:'无法解码此文件，请尝试支持的 MP4、WebM、WAV 或 MP3。',
  failedPlay:'无法播放，请尝试其他文件。',failedFull:'当前无法进入全屏。'
});
const $=id=>document.getElementById(id);
const encoded='@@video@@';
const sample=URL.createObjectURL(new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],{type:'video/webm'}));
let media=$('media'), source, name='', controller, status='', pending;
const ui=AzaleaUI((op,value)=>{if(controller)ui.show(controller.run(op,value))});
const t=ui.t;
function clock(seconds){
  const n=Math.floor(seconds||0);
  return [Math.floor(n/3600)||null,Math.floor(n/60)%60,n%60].filter(v=>v!==null)
    .map((v,i)=>String(v).padStart(i?2:1,'0')).join(':');
}
function time(){
  const d=Number.isFinite(media.duration)?media.duration:0;
  $('time').textContent=clock(media.currentTime);
  $('duration').textContent=clock(d);
  $('seek').max=d||1;
  $('seek').value=media.currentTime;
  $('seek').setAttribute('aria-valuetext',clock(media.currentTime)+' / '+clock(d));
  $('seek').disabled=!d;
}
function icon(id,label,symbol){
  $(id).setAttribute('aria-label',t(label));
  $(id).title=t(label);
  $(id).querySelector('use').setAttribute('href','#'+symbol);
}
function render(){
  const quiet=media.muted||media.volume===0;
  $('playState').textContent=t(media.ended?'ended':media.paused?'paused':'playing');
  $('name').textContent=name||t('sampleName');
  $('kind').textContent=t(name?'own':'sampleType');
  $('fileStatus').textContent=status?t(status):'';
  $('volume').value=quiet?0:media.volume;
  icon('play',media.paused?'play':'pause',media.paused?'playIcon':'pauseIcon');
  icon('mute',quiet?'unmute':'mute',quiet?'muteIcon':'speaker');
  time();
}
document.addEventListener('azalea-language',render);
function load(file) {
  if(pending) pending();
  const url=file?URL.createObjectURL(file):sample;
  const next=document.createElement('video');
  next.id='media';
  next.playsInline=true;
  next.preload='auto';
  next.dataset.label='media';
  next.volume=media.volume;
  next.muted=media.muted;
  status='decoding';
  render();
  function stop(){
    next.onerror=null;
    next.onloadeddata=null;
    clearTimeout(timer);
    if(file) URL.revokeObjectURL(url);
    next.removeAttribute('src');
    next.load();
    pending=null;
  }
  function invalid(){
    stop();
    status='failure';
    render();
  }
  pending=stop;
  const timer=setTimeout(invalid,15000);
  next.onerror=invalid;
  next.onloadeddata=()=>{
    clearTimeout(timer);
    pending=null;
    next.onloadeddata=null;
    ui.end();
    media.pause();
    media.replaceWith(next);
    if(source && source!==sample)URL.revokeObjectURL(source);
    media=next;
    source=url;
    name=file?.name||'';
    status='';
    media.setAttribute('aria-label',t('media'));
    $('name').title=name;
    $('sound').hidden=!!media.videoWidth;
    $('expand').disabled=!media.videoWidth;
    $('mute').disabled=$('volume').disabled=!file;
    $('play').disabled=false;
    controller=AzaleaCore.session(media);
    ui.show(controller.read());
    next.onerror=()=>{status='failure';render()};
    next.ontimeupdate=time;
    next.ondurationchange=time;
    next.onratechange=()=>ui.show(controller.read());
    next.onpause=next.onplay=next.onended=next.onvolumechange=render;
    render();
  };
  next.src=url;
}
$('play').disabled=true;
$('play').onclick=async()=>{
  if(!media.paused)media.pause();
  else {
    try{await media.play()}
    catch{status='failedPlay';render()}
  }
};
$('seek').oninput=()=>{media.currentTime=+$('seek').value;time()};
$('volume').oninput=()=>{media.muted=false;media.volume=+$('volume').value};
$('mute').onclick=()=>{
  if(media.volume===0){media.volume=1;media.muted=false}
  else media.muted=!media.muted;
  render();
};
$('expand').onclick=async()=>{
  try{await media.requestFullscreen()}
  catch{status='failedFull';render()}
};
$('guide').onclick=()=>$('helpTitle').closest('dialog').showModal();
$('close').onclick=()=>$('helpTitle').closest('dialog').close();
$('open').onclick=()=>$('file').click();
$('file').onchange=()=>{
  const file=$('file').files[0];
  if(file)load(file);
  $('file').value='';
};
$('sample').onclick=()=>load();
load();
