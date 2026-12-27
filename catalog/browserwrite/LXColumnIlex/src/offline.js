const key='LXColumnIlex.lang';
function readLanguage(){
  try{return localStorage.getItem(key);}catch{return 'en';}
}
const feed=[
 ['AURORA-2','wind.speed','12.8 m/s','OK','north ridge'],
 ['DELTA-04','air.temp','18.3 C','OK','shelter 04'],
 ['HARBOR-3','wave.height','1.42 m','OK','outer buoy'],
 ['SUMMIT-1','air.pressure','992 hPa','OK','east slope'],
 ['CANOPY-7','leaf.wetness','73 %','CHECK','forest edge'],
 ['HARBOR-3','sea.temp','16.4 C','OK','outer buoy'],
 ['DELTA-04','humidity','64 %','OK','shelter 04'],
 ['SUMMIT-1','wind.gust','26.1 m/s','CHECK','east slope'],
 ['AURORA-2','cloud.base','1420 m','OK','north ridge'],
 ['CANOPY-7','soil.temp','12.9 C','OK','forest edge'],
 ['HARBOR-3','tide.level','2.24 m','OK','outer buoy'],
 ['DELTA-04','rain.rate','0.2 mm/h','OK','shelter 04'],
 ['CANOPY-7','light.flux','112 lux','OK','forest edge'],
 ['SUMMIT-1','visibility','1.5 km','CHECK','east slope'],
 ['AURORA-2','wind.dir','288 deg','OK','north ridge'],
 ['DELTA-04','dew.point','11.2 C','OK','shelter 04'],
 ['SUMMIT-1','air.temp','8.3 C','OK','east slope'],
 ['HARBOR-3','wave.period','8.7 s','OK','outer buoy'],
 ['AURORA-2','sky.temp','-9.3 C','OK','north ridge'],
 ['CANOPY-7','humidity','77 %','OK','forest edge']
];
function line(time,station,channel,value,status,place){
  return time.padEnd(11)+station.padEnd(12)+channel.padEnd(15)+value.padEnd(12)+status.padEnd(9)+place;
}
const sample={key:'sample',name:'night-shift.log',raw:[line('UTC','STATION','CHANNEL','READING','STATE','LOCATION'),
  ...feed.map((record,i)=>line('21:08:'+String(i*3).padStart(2,'0'),...record))].join('\n')};
const api=workbench(document,sample,{lang:readLanguage(),remember:lang=>{try{localStorage.setItem(key,lang);}catch{}}});
const {$,t,propose,notice}=api;
window.addEventListener('storage',e=>{if(e.key===key)api.translate(e.newValue);});
function enter(edit){
  $('entry').value=edit?current():'';
  $('inputTitle').textContent=t(edit?'editor':'paste');
  $('intro').textContent=t(edit?'compare':'note');
  $('problem').textContent='';$('inputBox').showModal();$('entry').focus();
}
const current=api.raw;
$('paste').onclick=()=>enter(false);
$('editor').onclick=()=>enter(true);
$('apply').onclick=()=>{
  const raw=$('entry').value;
  if(!raw.trim()){$('problem').textContent=t('empty');return;}
  try{
    if(new TextEncoder().encode(raw).length>1048576)throw Error('limit');
    if(current().replace(/\r\n?/g,'\n')===raw){$('inputBox').close();notice('unchanged');return;}
    propose({key:'source',raw});
    $('inputBox').close();
  }catch(e){$('problem').textContent=t(e.message==='limit'?'limit':'fileError');}
};
$('sample').onclick=()=>propose(sample);
$('open').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value='';
  if(!file)return;
  $('open').disabled=true;
  notice('loading','busy');
  try{
    if(file.size>1048576)throw Error('limit');
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(!raw.trim())throw Error('empty');
    notice();
    propose({key:'file',name:file.name,raw});
  }catch(e){notice(e.message==='limit'?'limit':'fileError','error');}
  finally{$('open').disabled=false;}
};
