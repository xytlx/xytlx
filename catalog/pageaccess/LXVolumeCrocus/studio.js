'use strict';
// Three deterministic nonmusical noise signals. Retain a small peak envelope for drawing.
function noise(kind,seconds){
 const hz=16000, length=hz*seconds;
 const buffer=new ArrayBuffer(44+2*length), data=new DataView(buffer);
 function put(i,s){for(const char of s)data.setUint8(i++,char.charCodeAt(0))}
 put(0,'RIFF');data.setUint32(4,36+length*2,true);put(8,'WAVEfmt ');
 data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,1,true);
 data.setUint32(24,hz,true);data.setUint32(28,hz*2,true);data.setUint16(32,2,true);
 data.setUint16(34,16,true);put(36,'data');data.setUint32(40,length*2,true);
 let seed=73+kind,low=0,splash=0;
 const values=new Float32Array(length);
 for(let i=0;i<length;i++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  const white=seed/2147483648-1, u=i/hz;
  low=.925*low+.075*white;
  const wind=.56+.22*Math.sin(2.25*u)+.16*Math.sin(4.15*u+.3)+.06*Math.cos(11*u);
  splash=white>.996?.56:splash*.984;
  const sample=[(low+.07*white)*wind,(.2+wind*.9)*low*.77,white*(splash+.075+.025*Math.cos(3*u))][kind];
  values[i]=sample*.34*Math.min(1,u*8,(seconds-u)*8);
  data.setInt16(44+2*i,Math.round(values[i]*32767),true);
 }
 return {blob:new Blob([buffer],{type:'audio/wav'}),peaks:envelope(values)};
}
function envelope(values){
 const arr=new Float32Array(720);
 let max=.00001;
 for(let i=0;i<values.length;i++){
  const pos=Math.floor(i*arr.length/values.length);
  arr[pos]=Math.max(arr[pos],Math.abs(values[i]));max=Math.max(max,arr[pos]);
 }
 return arr.map(x=>x/max);
}
function draw(canvas,track,small=false){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const ratio=Math.min(devicePixelRatio,2);
 canvas.width=w*ratio;canvas.height=h*ratio;
 const context=canvas.getContext('2d');context.scale(ratio,ratio);
 if(!track?.peaks)return;
 const step=small?3:4, half=h*.47;
 context.fillStyle=small&&track!==selected?'#7e9eb9':'#59e7cc';
 for(let j=0;j<w;j+=step){
  let value=0;
  for(let n=Math.floor(j/w*720);n<Math.min(720,Math.ceil((j+step)/w*720));n++)value=Math.max(value,track.peaks[n]);
  const r=Math.max(1,value*half);
  context.fillRect(j,h/2-r,step-1,r*2);
 }
}
const tracks=[];
let selected,playingFrame;
const nameOf=x=>x.key?t(x.key):x.file;
const time=s=>!Number.isFinite(s)?'--:--':[Math.floor(s/60),Math.floor(s)%60].map(n=>String(n).padStart(2,'0')).join(':');
function add(blob,volume,key,peaks){
 const video=blob.type.startsWith('video/')||/\.(mp4|webm|mov|m4v)$/i.test(blob.name||'');
 const player=make(video?'video':'audio','');
 player.preload='metadata';player.volume=volume;player.hidden=true;
 const track={player,key,peaks,video,file:blob.name,initial:volume,draft:Math.round(volume*100)};
 tracks.push(track);
 player.onloadedmetadata=()=>{if(tracks.includes(track)){timing();renderTracks();if(track===selected)graph()}};
 player.onerror=()=>{if(!tracks.includes(track))return;track.failed=true;renderTracks();if(selected===track){showTrack();status('unsupported','error')}};
 player.onplay=player.onpause=player.onended=()=>{if(selected===track){playIcon();timing()}};
 player.ontimeupdate=()=>{if(selected===track)timing()};
 $('players').append(player);player.src=URL.createObjectURL(blob);
 return track;
}
function samples(){
 const keys=['sea','air','rain'];
 const missing=keys.filter(k=>!tracks.some(x=>x.key===k));
 if(tracks.length+missing.length>20)return status('tooMany','error');
 for(const key of missing){
  const i=keys.indexOf(key);
  const {blob,peaks}=noise(i,[18,12,15][i]);
  add(blob,[.42,.28,.55][i],key,peaks);
 }
 choose(tracks.find(x=>x.key));
}
function timing(){
 cancelAnimationFrame(playingFrame);
 const player=selected?.player;
 $('elapsed').textContent=time(player?.currentTime||0);$('duration').textContent=time(player?.duration);
 const progress=player?.duration?player.currentTime/player.duration*100:0;
 $('seek').value=progress;$('needle').style.left=progress+'%';paint($('seek'));
 $('seek').setAttribute('aria-valuetext',time(player?.currentTime||0));
 $('seek').disabled=!player?.duration||!Number.isFinite(player.duration);
 if(player&&!player.paused)playingFrame=requestAnimationFrame(timing);
}
function playIcon(){
 const k=!selected||selected.player.paused?'play':'pause';
 $('play').replaceChildren(icon(k));label($('play'),t(k));
}
function graph(){
 draw($('wave'),selected);
 $('fallback').textContent=!selected?t('none'):selected.failed?t('unsupported'):selected.peaks?'':t(selected.player.readyState?'nowave':'loading');
}
function renderTracks(){
 $('tracks').replaceChildren();$('amount').textContent=tracks.length;
 $('samples').disabled=tracks.filter(x=>x.key).length===3;
 for(const [i,x] of tracks.entries()){
  const btn=make('button','track'),title=make('strong','',nameOf(x)),plot=make('canvas','');
  const who=t(x.key?'sample':'user');
  btn.setAttribute('aria-pressed',String(selected===x));
  title.append(make('span','',who));
  label(btn,nameOf(x)+' · '+who+' · '+pct(x.player.volume));
  btn.append(x===selected?icon('wave'):make('span','digits',String(i+1).padStart(2,'0')),title,plot,
   make('span','digits',x.failed?'!':time(x.player.duration)),make('span','digits value',pct(x.player.volume)));
  btn.onclick=()=>{choose(x);$('tracks').children[i].focus({preventScroll:true})};
  $('tracks').append(btn);draw(plot,x,true);
 }
 if(!tracks.length)$('tracks').append(make('p','hint',t('none')));
}
function showTrack(){
 const x=selected;
 $('name').textContent=x?nameOf(x):t('open');$('name').title=$('name').textContent;
 $('type').textContent=x?t(x.key?'sample':'user')+'  /  '+t(x.video?'video':'audio'):t('preview');
 $('gain').value=x?.draft??0;paint($('gain'));
 $('original').textContent=x?pct(x.initial):'—';
 for(const id of ['gain','restore','setGain','play','test','use'])$(id).disabled=!x||!!x.failed;
 $('remove').disabled=!x;playIcon();graph();timing();renderTracks();
}
function choose(x){
 if(selected&&selected!==x){selected.player.pause();selected.player.hidden=true}
 selected=x;
 if(selected)selected.player.hidden=!selected.video;
 status();showTrack();
}
$('play').onclick=async()=>{
 const p=selected.player;
 if(!p.paused)return p.pause();
 try{await p.play()}catch(e){if(e.name!=='AbortError')status('unsupported','error')}
};
$('seek').oninput=()=>{const p=selected.player;p.currentTime=p.duration*Number($('seek').value)/100;timing()};
$('gain').oninput=()=>{selected.draft=+$('gain').value;status()};
async function adjust(value){
 const x=selected;
 const change=Core.delta([{id:0,volume:x.player.volume,original:x.initial}],value);
 if(!await approve(change,()=>nameOf(x)))return;
 x.player.volume=change[0].target;x.draft=Math.round(x.player.volume*100);
 showTrack();status(value===null?'restored':'applied');
}
$('restore').onclick=()=>adjust(null);$('setGain').onclick=()=>adjust(+$('gain').value);
$('test').onclick=()=>adjust(+$('level').value);
$('use').onclick=()=>{level(Math.round(selected.player.volume*100));status('reviewed')};
$('remove').onclick=()=>{
 const i=tracks.indexOf(selected);
 tracks.splice(i,1);
 const p=selected.player;p.pause();p.remove();URL.revokeObjectURL(p.src);
 p.removeAttribute('src');p.load();
 choose(tracks[i]||tracks.at(-1));
};
$('open').onclick=()=>$('files').click();
$('samples').onclick=samples;
$('files').onchange=async e=>{
 const files=[...e.target.files];e.target.value='';
 if(!files.length)return;
 if(files.length+tracks.length>20)return status('tooMany','error');
 const items=files.map(f=>add(f,.25));
 choose(items[0]);
 for(const [i,file] of files.entries()){
  // Bound optional waveform work to small audio files. Playback uses the original blob.
  const x=items[i];
  if(x.video||file.size>8*1024*1024||!tracks.includes(x))continue;
  try{
   const decoder=new OfflineAudioContext(1,1,12000);
   const decoded=await decoder.decodeAudioData(await file.arrayBuffer());
   x.peaks=envelope(decoded.getChannelData(0));
   if(tracks.includes(x)){graph();renderTracks()}
  }catch{/* Native playback remains available if waveform decoding is unsupported. */}
 }
};

$('example').onclick=()=>commit([...rules,...demos.filter(r=>!rules.some(x=>x.site===r.site))]);
$('ruleFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';
 if(!file)return;
 if(file.size>131072)return status('bad','error');
 try{await review(await file.text())}catch{status('bad','error')}
};
$('help').onclick=()=>$('guide').showModal();
let previous,match=[];
function jump(el){
 if(!el)return;
 $('palette').close();el.focus();
}
function search(){
 const query=$('query').value.toLowerCase().trim();
 match=all('header button,main button,main input:not([type=file])').filter(el=>!el.disabled&&el.getClientRects().length);
 const list=$('results');list.replaceChildren();
 const name=el=>el.getAttribute('aria-label')||el.labels?.[0]?.textContent||el.textContent;
 match=match.filter(el=>name(el).toLowerCase().includes(query));
 for(const el of match){
  const b=make('button','',name(el));b.onclick=()=>jump(el);list.append(b);
 }
 if(!match.length)list.textContent=t('noresults');
}
$('find').onclick=()=>{
 previous=document.activeElement;$('query').value='';search();$('palette').showModal();$('query').focus();
};
$('palette').oncancel=()=>setTimeout(()=>previous?.focus(),0);
$('query').oninput=search;
$('query').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();jump(match[0])}};
document.addEventListener('keydown',e=>{
 if(e.altKey&&e.code==='Slash'&&!document.querySelector('dialog[open]')){e.preventDefault();$('find').onclick()}
});
window.addEventListener('resize',()=>{graph();renderTracks()});
onLanguage=showTrack;language(lang);samples();
