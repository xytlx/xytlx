'use strict';
let seq=0, looping=true, soloId=null, beforeSolo=null, frame=0;
const running=t=>!t.audio.paused;
const title=t=>t.sample?tr(t.sample):t.name;
const time=s=>Math.floor(s/60)+':'+pad(Math.floor(s%60));
function track(blob,levels,duration,name,sample){
  const audio=new Audio(URL.createObjectURL(blob));
  audio.volume=sample?[.62,.45,.54,.38][samples.indexOf(sample)]:.5;
  audio.loop=looping;
  const t={id:++seq,audio,levels,duration,name,sample,muted:false,
    color:palette[(sample?samples.indexOf(sample):seq-1)%4]};
  audio.onended=audio.onpause=audio.onplay=()=>{if(rows.includes(t))updateTransport()};
  audio.onerror=()=>{if(rows.includes(t))say('failed')};
  return t;
}
function loadSamples(){
  for(const [i,s] of samples.entries()){
    if(rows.some(t=>t.sample===s)||rows.length>=12)continue;
    const a=texture(i);rows.push(track(a.blob,a.peaks,a.duration,null,s));
  }
  if(soloId!==null){Sound.mix(rows,'solo',[soloId]);sync()}
  say('ready');draw();
}
async function add(files){
  if(!files.length||busy)return;
  pending(true,'loading');
  let n=0;
  try{
    for(const file of files){
      if(rows.length>=12)break;
      if(!file.size||file.size>32*1024*1024)continue;
      try{
        const data=await new OfflineAudioContext(1,1,16000).decodeAudioData(await file.arrayBuffer());
        const t=track(file,peaks(data.getChannelData(0)),data.duration,file.name,null);
        if(soloId!==null){beforeSolo.set(t.id,false);t.muted=t.audio.muted=true}
        rows.push(t);n++;
      }catch{/* Invalid tracks leave the current mix intact. */}
    }
    say(n===files.length?'added':'bad',{n:n===files.length?n:files.length-n});
  }finally{pending(false);draw()}
}
function endSolo(){
  if(beforeSolo) for(const t of rows) t.muted=beforeSolo.get(t.id)??false;
  beforeSolo=null;soloId=null;sync();
}
function sync(){for(const t of rows)t.audio.muted=t.muted}
function command(mode,ids=[]){
  if(mode==='solo'&&soloId===ids[0]){
    endSolo();say('restored');
  }else{
    if(mode==='solo'){
      if(!beforeSolo)beforeSolo=new Map(rows.map(t=>[t.id,t.muted]));
      soloId=ids[0];
    }else{soloId=null;beforeSolo=null}
    Sound.mix(rows,mode,ids);sync();
    say(({mute:'localMute',release:'localRelease',solo:'soloed',restore:'restored'})[mode],{n:ids.length});
  }
  selected.clear();draw();
}
function discard(targets){
  rows=rows.filter(r=>!targets.includes(r));
  if(targets.some(t=>t.id===soloId)){soloId=null;beforeSolo=null}
  for(const t of targets){
    const a=t.audio;
    a.pause();URL.revokeObjectURL(a.src);a.removeAttribute('src');a.load();
  }
  say(targets.length>1?'cleared':'removed');draw();
}
function remove(t){
  if(!t.sample&&!confirm(tr('confirm')))return;
  discard([t]);
}
async function toggle(tracks){
  if(tracks.some(running)){
    for(const t of tracks)t.audio.pause();
    say('paused');
  }else{
    const results=await Promise.allSettled(tracks.map(t=>t.audio.play()));
    say(results.some(r=>r.status==='rejected')?'failed':'live');
  }
  updateTransport();
}
function updateTransport(){
  const b=$('#play');if(!b)return;
  const key=rows.some(running)?'pause':'play';
  decorate(b,key,key);
  for(const t of rows){
    if(t.button)decorate(t.button,running(t)?'stop':'start',running(t)?'pause':'play',true,title(t));
  }
  summary();tick();
}
function tick(){
  cancelAnimationFrame(frame);
  for(const t of rows)if(t.canvas)renderWave(t);
  if(rows.some(running))frame=requestAnimationFrame(tick);
}
function renderWave(t){
  const {canvas,audio,seek,levels,duration}=t;
  const progress=Math.min(1,audio.currentTime/duration)||0;
  const w=Math.round(canvas.clientWidth*devicePixelRatio),h=Math.round(canvas.clientHeight*devicePixelRatio);
  if(!w||!h)return;
  const px=Math.floor(progress*w);
  if(canvas.width===w&&canvas.height===h&&t.px===px)return;
  t.px=px;canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  const n=Math.max(10,Math.floor(canvas.clientWidth/3.2)),step=w/n;
  for(let i=0;i<n;i++){
    const a=Math.max(2,levels[Math.floor(i*levels.length/n)]*h*.85);
    ctx.fillStyle=i*step<px?'#fff3df':t.color;
    ctx.fillRect(i*step,(h-a)/2,Math.max(1,step*.62),a);
  }
  if(px>0){ctx.fillStyle='#fff';ctx.fillRect(px,0,2*devicePixelRatio,h)}
  seek.value=audio.currentTime;
  seek.setAttribute('aria-valuetext',time(audio.currentTime)+' / '+time(duration));
  t.meta.textContent=tr(t.sample?'test':'file')+' · '+time(audio.currentTime)+' / '+time(duration);
}
function slider(key,t,max,step,value){
  const s=el('input',key==='level'?'gain':'seek');s.type='range';s.min=0;s.max=max;s.step=step;s.value=value;
  label(s,tr(key)+' · '+title(t));return s;
}
function line(t){
  const name=title(t), r=el('div','line source'+(t.muted?' muted':''));
  r.style.setProperty('--tone',t.color);
  const dest=el('div','identity');
  if(t.sample)dest.innerHTML=art(samples.indexOf(t.sample));
  else{const bg=el('span','symbol');bg.innerHTML=icon('file');dest.append(bg)}
  const data=el('div'),text=el('strong','',name);text.title=name;text.dir='auto';
  t.meta=el('small');data.append(text,t.meta);dest.append(data);
  const wave=el('div','waveform'), scrub=el('div','scrub');
  t.button=btn(running(t)?'stop':'start',running(t)?'pause':'play','toggle',()=>toggle([t]),true,name);
  t.canvas=el('canvas');t.canvas.setAttribute('aria-hidden','true');t.px=-1;
  t.seek=slider('seek',t,t.duration,.01,t.audio.currentTime);
  t.seek.oninput=()=>{t.audio.currentTime=Number(t.seek.value);renderWave(t)};
  t.seek.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      t.audio.currentTime=Math.max(0,Math.min(t.duration,t.audio.currentTime+(e.key==='ArrowRight'?1:-1)));
      renderWave(t);
    }
  };
  scrub.append(t.canvas,t.seek);wave.append(t.button,scrub);
  const volume=el('div','volume'),value=el('span','value');
  const gain=slider('level',t,100,1,Math.round(t.audio.volume*100));
  gain.oninput=()=>{
    t.audio.volume=gain.value/100;
    value.textContent=gain.value+'%';gain.style.setProperty('--gain',value.textContent);
    gain.setAttribute('aria-valuetext',value.textContent);
  };
  gain.oninput();volume.append(gain,value);
  const actions=el('div','tools');
  const mute=btn(t.muted?'release':'mute',t.muted?'sound':'mute','single',()=>command(t.muted?'release':'mute',[t.id]),false,name);
  mute.setAttribute('aria-pressed',t.muted);
  const solo=btn('solo','solo','solo',()=>command('solo',[t.id]),false,name);
  solo.setAttribute('aria-pressed',soloId===t.id);solo.disabled=rows.length<2;
  if(soloId===t.id)label(solo,tr('soloOff')+' · '+name);
  const del=btn('remove','close','remove',()=>remove(t),true,name);
  actions.append(mute,solo,del);r.append(checkBox(t,name),dest,wave,volume,actions);
  return r;
}
function toolbar(){
  const picker=el('input');picker.type='file';picker.multiple=true;picker.accept='audio/*';picker.hidden=true;
  picker.onchange=()=>add(Array.from(picker.files));
  const load=btn('add','plus','secondary',()=>picker.click());load.id='addAudio';load.disabled=rows.length>=12;
  const demo=btn('demo','wave','secondary',loadSamples);demo.id='demo';
  $('#add').append(picker);
  const demos=rows.filter(t=>t.sample);
  if(demos.length){
    const clear=btn('clearSamples','close','subtle',()=>discard(demos));clear.id='clearSamples';
    $('#add').append(clear);
  }
  if(rows.length<12&&samples.some(s=>!rows.find(t=>t.sample===s)))$('#add').append(demo);
  $('#add').append(load);
  const play=btn(rows.some(running)?'pause':'play',rows.some(running)?'pause':'play','primary',()=>toggle(rows));
  play.id='play';
  const back=btn('rewind','rewind','square',()=>{for(const t of rows)t.audio.currentTime=0;tick();say('reset')},true);
  const loop=btn('loop','loop','loop',()=>{
    looping=!looping;loop.setAttribute('aria-pressed',looping);
    for(const t of rows)t.audio.loop=looping;
  });
  loop.setAttribute('aria-pressed',looping);
  play.disabled=back.disabled=loop.disabled=!rows.length;
  $('#controls').append(play,back,loop);
  requestAnimationFrame(tick);
}
function summary(){
  $('#summary').textContent=[['total',rows.length],['playing',rows.filter(running).length],['muted',rows.filter(t=>t.muted).length]].map(([k,n])=>tr(k,{n})).join('   /   ');
}
const app={offline:true,eligible:()=>true,owned:t=>t.muted,columns:['track','wave','level','actions'],command,line,toolbar,summary};
window.addEventListener('resize',tick);
boot();loadSamples();
