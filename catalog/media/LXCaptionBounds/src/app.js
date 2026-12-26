const $=id=>document.getElementById(id);
const key='LXCaptionBounds.language';
let language='en';
try{if(localStorage.getItem(key)==='zh-CN')language='zh-CN'}catch{}
function t(id,args={}){
  return messages[language][id].replace(/\{(\w+)\}/g,(_,k)=>args[k]);
}
function el(tag,text,className){
  const v=document.createElement(tag);
  if(text!=null)v.textContent=text;
  if(className)v.className=className;
  return v;
}
function message(id,text){
  $(id).hidden=!text;
  $(id).textContent=text;
}
const frames=[{ratio:'16∶9',w:1920,h:1080},{ratio:'4∶3',w:1440,h:1080},{ratio:'9∶16',w:1080,h:1920}];
const controls=[
  ['size',18,156,68,'px'],['outline',0,12,3,'px'],['margin',0,25,7,'%'],
  ['bottom',0,40,11,'%'],['opacity',0,100,48,'%']
];
const demo=[
  '1','00:00:01,000 --> 00:00:04,900','The tide turns at first light.','',
  '2','00:00:05,000 --> 00:00:08,600','Beyond the inlet, the last lantern fades into the morning.','',
  '3','00:00:08,100 --> 00:00:10,000','潮水退去，礁石露出了水面。','',
  '4','00:00:10,700 --> 00:00:14,500','We follow the ribbon of foam along the shore, past the red marker.','',
  '5','00:00:15,000 --> 00:00:18,200','The bell echoes twice.','海雾里传来两声钟响。','',
  '6','00:00:18,900 --> 00:00:23,000','A quiet hour before the ferry arrives.','',
  '7','00:00:23,600 --> 00:00:27,000','NorthbreakwaterObservationStation','',
  '8','00:00:27,100 --> 00:00:32,000','We turn for home.'
].join('\n');
const canvas=$('preview'), g=canvas.getContext('2d');
const probe=el('canvas').getContext('2d');
const art=el('canvas');
let files=[],errors=[],batchErrors=[],current=0,selected=0,format=0,background=null,example=true;
let page=0,filtered=[],style,fallback=false,activeFont,reading=false,tooMany=false;
let notice='',isBusy=false,lastFailed=false;
const perPage=30;
const active=()=>files[current];
const item=()=>active().cues[selected];
const fits=v=>v.wide?'wide':v.unsafe?'unsafe':'fit';
const tone=v=>v.wide?'bad':v.unsafe?'warning':'good';
const flagged=c=>c.overlap!==null || c.outputs.some(v=>v.unsafe);
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
function clock(ms){
  const number=v=>String(Math.floor(v)).padStart(2,'0');
  return number(ms/3600000)+':'+number(ms/60000%60)+':'+number(ms/1000%60)+'.'+String(ms%1000).padStart(3,'0');
}
function setNotice(id){
  notice=id;
  message('notice',id?t(id,{n:files.length}):'');
}
function showErrors(){
  if(tooMany){message('errors',t('batch'));return}
  const notes=errors.map(e=>t('invalid',{name:e.name,reason:t(e.code,{n:e.line})}));
  if(lastFailed)notes.push(t('kept'));
  message('errors',notes.join('\n'));
}
function translate(){
  document.documentElement.lang=language;
  document.title='LXCaptionBounds · '+t('checks');
  $('en').setAttribute('aria-pressed',language==='en');
  $('zh').setAttribute('aria-pressed',language==='zh-CN');
  for(const e of document.querySelectorAll('[data-t]'))e.textContent=t(e.dataset.t);
  for(const e of document.querySelectorAll('[data-label]')){
    const text=t(e.dataset.label);
    e.setAttribute('aria-label',text);
    if(e.tagName==='BUTTON')e.title=text;
  }
  if(!$('imageError').hidden)message('imageError',t('badImage'));
  showErrors();
  setNotice(notice);
  if(files.length)render();
}
for(const [id,loc] of [['en','en'],['zh','zh-CN']]){
  $(id).onclick=()=>{
    const scroll=window.scrollY;
    language=loc;
    try{localStorage.setItem(key,language)}catch{}
    translate();
    window.scrollTo(0,scroll);
  };
}
$('help').onclick=()=>$('helpDialog').showModal();
$('close').onclick=()=>$('helpDialog').close();

for(const [id,min,max,value,unit] of controls){
  const label=el('label');
  label.htmlFor=id;
  label.dataset.t=id;
  const wrap=el('div',null,'track');
  const input=el('input');
  Object.assign(input,{id,type:'range',min,max,value});
  const output=el('output');
  output.setAttribute('for',id);
  output.id=id+'Value';
  wrap.append(input,output);
  $('sliders').append(label,wrap);
}
frames.forEach(({ratio,w,h},index)=>{
  const button=el('button');
  const shape=el('i');
  shape.style.width=Math.round(w/Math.max(w,h)*21)+'px';
  shape.style.height=Math.round(h/Math.max(w,h)*21)+'px';
  button.append(shape,el('span',ratio),el('small',w+' × '+h),el('strong'));
  button.onclick=()=>{format=index;render()};
  $('formats').append(button);
});
function reset(){
  $('font').value='system-ui';
  $('wrap').value='keep';
  $('color').value='#0b1120';
  for(const [id,,,value] of controls)$(id).value=value;
  updateStyle();
}
function checkFont(name){
  if(name==='system-ui')return true;
  if(!name || /[\\\x00-\x1f"]/.test(name))return false;
  // Compare two fallback stacks. A missing family leaves the stack-dependent widths.
  return ['WimQqz 0123456','字幕检视台'].some(text=>{
    const width=base=>{
      probe.font='600 64px "' + name + '", '+base;
      return probe.measureText(text).width;
    };
    probe.font='600 64px monospace';
    const base=probe.measureText(text).width;
    return width('monospace')!==base && width('monospace')===width('serif');
  });
}
function updateStyle(){
  style={font:$('font').value.trim()||'system-ui',wrap:$('wrap').value,color:$('color').value};
  for(const [id,min,max,,unit] of controls){
    style[id]=Number($(id).value);
    $(id+'Value').value=style[id]+' '+unit;
    $(id).style.setProperty('--pct',(style[id]-min)*100/(max-min)+'%');
    $(id).setAttribute('aria-valuetext',style[id]+' '+unit);
  }
  $('hex').textContent=style.color.toUpperCase();
  fallback=!checkFont(style.font);
  $('fontNote').hidden=!fallback;
  activeFont='600 '+style.size+'px '+(fallback||style.font==='system-ui'?'system-ui':'"'+style.font+'", system-ui');
  probe.font=activeFont;
  probe.textAlign='left';
  probe.direction='ltr';
  if(files.length)scan();
}
function layout(cue,frame){
  return CaptionCore.layout(cue,frame,style,text=>probe.measureText(text));
}
function setBusy(value){
  isBusy=value;
  $('export').disabled=value;
  $('open').disabled=value;
  $('example').disabled=value;
  $('files').disabled=value;
  $('filter').disabled=value;
  for(const id of ['next','previous','nextPage','prevPage'])if(value)$(id).disabled=true;
  $('checks').setAttribute('aria-busy',value);
}
let generation=0;
async function scan(){
  const version=++generation;
  const cache=new Map();
  const measure=text=>{
    if(!cache.has(text)){
      if(cache.size>12000)cache.clear();
      cache.set(text,probe.measureText(text));
    }
    return cache.get(text);
  };
  if(!reading&&!isBusy)setNotice('');
  for(const f of files)f.ready=false;
  const cues=files.flatMap(f=>f.cues);
  let start=performance.now();
  for(let i=0;i<cues.length;i++){
    const cue=cues[i];
    cue.outputs=frames.map(frame=>CaptionCore.summary(CaptionCore.layout(cue,frame,style,measure)));
    for(const o of cue.outputs){
      o.unsafe=o.unsafeLines.length>0;
      o.wide=o.wideLines.length>0;
    }
    if(performance.now()-start>45 && i<cues.length-1){
      if(!isBusy){setBusy(true);setNotice('scanning')}
      await pause();
      if(version!==generation)return;
      start=performance.now();
    }
  }
  for(const f of files)f.ready=true;
  if(!reading){
    setBusy(false);
    setNotice('');
    render();
  }
}
function draw(){
  const frame=frames[format],{w,h}=frame;
  const cue=item(),v=layout(cue,frame);
  if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h}
  if(art.width!==w || art.height!==h){
    art.width=w;
    art.height=h;
    const paper=art.getContext('2d');
    if(background){
      paper.fillStyle='#10151c';
      paper.fillRect(0,0,w,h);
      const scale=Math.max(w/background.width,h/background.height);
      paper.drawImage(background,(w-background.width*scale)/2,(h-background.height*scale)/2,
        background.width*scale,background.height*scale);
    }else coast(paper,w,h);
  }
  g.drawImage(art,0,0);
  g.save();
  const x=v.insetX,y=v.insetY;
  g.lineWidth=2.3;
  g.strokeStyle='#63ffed';
  g.setLineDash([14,9]);
  g.strokeRect(x,y,w-2*x,h-2*y);
  g.setLineDash([]);
  g.lineWidth=5;
  for(const [a,b,sx,sy] of [[x,y,1,1],[w-x,y,-1,1],[w-x,h-y,-1,-1],[x,h-y,1,-1]]){
    g.beginPath();g.moveTo(a+sx*36,b);g.lineTo(a,b);g.lineTo(a,b+sy*36);g.stroke();
  }
  g.restore();
  g.font=activeFont;
  g.direction='ltr';
  g.textAlign='left';
  g.lineJoin='round';
  g.lineWidth=style.outline*2;
  for(const row of v.rows){
    if(style.opacity){
      g.globalAlpha=style.opacity/100;
      g.fillStyle=style.color;
      g.fillRect(row.x,row.y,row.width,row.height);
      g.globalAlpha=1;
    }
    if(style.outline){
      g.strokeStyle='#08090b';
      g.strokeText(row.text,row.origin,row.baseline);
    }
    g.fillStyle='white';
    g.fillText(row.text,row.origin,row.baseline);
  }
  canvas.setAttribute('aria-label',frame.ratio+' · '+cue.lines.join(' / ')+' · '+t(fits(v)));
  const extra=cue.overlap?' · '+t('overlap',{n:cue.overlap}):'';
  $('status').className=cue.overlap&&!v.unsafe?'warning':tone(v);
  $('status').textContent=t('current',{n:cue.source,result:t(fits(v))})+extra;
  $('measure').textContent=t(v.rows.length===1?'rowOne':'measured',{w:Math.ceil(v.width),h:Math.ceil(v.height),rows:v.rows.length});
  $('position').textContent=t('cue',{n:selected+1,total:active().cues.length});
  $('safety').textContent=t('safe',{p:style.margin});
  $('time').textContent=clock(cue.start)+' – '+clock(cue.end);
  $('previous').disabled=selected===0;
  $('next').disabled=selected===active().cues.length-1;
  [...$('formats').children].forEach((button,i)=>{
    button.setAttribute('aria-pressed',format===i);
    const o=cue.outputs[i];
    button.lastChild.textContent=t(fits(o));
    button.lastChild.className=tone(o);
  });
}

function table(){
  const list=active().cues;
  const bad=list.filter(flagged);
  $('count').textContent=t('count',{n:list.length,issues:bad.length});
  filtered=$('filter').checked?bad:list;
  const pages=Math.ceil(filtered.length/perPage);
  page=Math.max(0,Math.min(page,pages-1));
  $('empty').hidden=!!filtered.length;
  $('pagination').hidden=pages<2;
  $('prevPage').disabled=!page;
  $('nextPage').disabled=page>=pages-1;
  $('page').textContent=t('pages',{n:page+1,total:pages});
  const rows=document.createDocumentFragment();
  for(const cue of filtered.slice(page*perPage,(page+1)*perPage)){
    const tr=el('tr');
    const cell=el('td'), button=el('button',String(cue.source));
    button.setAttribute('aria-label',t('select',{id:cue.id,n:cue.source}));
    cell.append(button,el('small','#'+cue.id));
    tr.append(cell,el('td',cue.lines.join('\n')));
    if(item()===cue)tr.setAttribute('aria-current','true');
    for(const o of cue.outputs){
      const td=el('td');
      const detail=(key,lines,kind)=>{
        const ref=lines.length?' · '+t('lines',{n:lines.join(', ')}):'';
        td.append(el('div',t(key)+ref,kind));
      };
      if(!o.unsafe)detail('fit',[],'good');
      if(o.wide)detail('wide',o.wideLines,'bad');
      const outside=o.unsafeLines.filter(line=>!o.wideLines.includes(line));
      if(outside.length)detail('unsafe',outside,'warning');
      td.append(el('small',o.width+' px'));
      tr.append(td);
    }
    const timing=el('td',cue.overlap?t('overlap',{n:cue.overlap}):t('clear'),cue.overlap?'warning':'good');
    timing.append(el('small',clock(cue.start)+' – '+clock(cue.end)));
    tr.append(timing);
    tr.onclick=()=>{
      if(isBusy)return;
      selected=list.indexOf(cue);
      render();
      $('preview').focus({preventScroll:true});
      document.querySelector('.monitor').scrollIntoView({block:'start'});
    };
    rows.append(tr);
  }
  $('list').replaceChildren(rows);
}
function render(){
  if(!active()?.ready)return;
  draw();
  table();
  const list=active().cues;
  const end=list.reduce((n,c)=>Math.max(n,c.end),0);
  const track=document.createDocumentFragment();
  for(const cue of list){
    const marker=el('i',null,cue===item()?'current':flagged(cue)?'warn':'');
    marker.style.left=cue.start/end*100+'%';
    marker.style.width=(cue.end-cue.start)/end*100+'%';
    track.append(marker);
  }
  $('track').replaceChildren(track);
}
function chooseFile(){
  current=Number($('files').value);
  $('files').title=active().name;
  message('fullName',Array.from(active().name).length>20?active().name:'');
  selected=page=0;
  $('filter').checked=false;
  render();
}
function load(batch,isDemo){
  example=isDemo;
  batchErrors=errors;
  files=batch;
  $('files').replaceChildren(...files.map((f,i)=>new Option((files.length>1?(i+1)+' · ':'')+f.name,i)));
  $('files').value='0';
  $('example').hidden=example;
  $('exampleTag').hidden=!example;
  chooseFile();
  scan();
}
function restore(){
  tooMany=false;
  errors=[];
  lastFailed=false;
  showErrors();
  load([{name:'First light.srt',cues:CaptionCore.parse(demo)}],true);
}
async function readBatch(batch){
  if(!batch.length)return;
  tooMany=batch.length>20;
  if(tooMany){
    message('errors',t('batch'));
    return;
  }
  reading=true;setBusy(true);setNotice('reading');
  let total=0;
  const next=[],skipped=[];
  for(const f of batch){
    try{
      if(!/\.srt$/i.test(f.name)||f.size>2097152)throw new Error();
      const content=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      const cues=CaptionCore.parse(content);
      if(total+cues.length>10000)throw Object.assign(new Error(),{code:'total'});
      total+=cues.length;
      next.push({name:f.name,cues});
    }catch(e){
      skipped.push({name:f.name,code:typeof e.code==='string'&&Object.hasOwn(messages.en,e.code)?e.code:'read',line:e.line});
    }
  }
  errors=skipped;
  lastFailed=!next.length;
  reading=false;
  setBusy(false);setNotice('');
  if(next.length)load(next,false);
  else render();
  showErrors();
}
async function imageFile(file){
  if(!file)return;
  $('pick').disabled=true;
  try{
    if(file.size>12*1024*1024)throw new Error();
    const head=new Uint8Array(await file.slice(0,8).arrayBuffer());
    if(!((head[0]===255&&head[1]===216&&head[2]===255)||head.join(',')==='137,80,78,71,13,10,26,10'))throw new Error();
    const pic=await createImageBitmap(file);
    if(pic.width*pic.height>32000000){pic.close();throw new Error()}
    setBackground(pic);
  }catch{message('imageError',t('badImage'))}
  finally{$('pick').disabled=false}
}
function setBackground(pic){
  background?.close();
  background=pic;
  art.width=1;
  $('clearImage').hidden=!pic;
  message('imageError','');
  if(active().ready)draw();
}
function download(){
  try{
    const report={
      app:'LXCaptionBounds',version:'0.1.0',language,example,legend:t('legend'),style,
      fallback,effectiveFont:fallback?'system-ui':style.font,fontWarning:fallback?t('fontNote'):t('hint'),
      files:files.map(file=>({name:file.name,cues:file.cues.map(c=>({
        id:c.id,source:c.source,lastLine:c.source+c.lines.length-1,start:c.start,end:c.end,
        overlap:c.overlap,outputs:c.outputs.map(o=>({...o,result:t(fits(o))}))
      }))})),
      errors:batchErrors.map(e=>({...e,message:t(e.code,{n:e.line})}))
    };
    const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
    const link=el('a');
    link.download='LXCaptionBounds-report.json';
    link.href=url;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    setNotice('sent');
  }catch{setNotice('failed')}
}
function move(by){
  if(isBusy)return;
  selected+=by;
  const index=filtered.indexOf(item());
  if(index>=0)page=Math.floor(index/perPage);
  render();
}
$('previous').onclick=()=>move(-1);
$('next').onclick=()=>move(1);
$('prevPage').onclick=()=>{page--;table()};
$('nextPage').onclick=()=>{page++;table()};
$('filter').onchange=()=>{page=0;table()};
$('files').onchange=chooseFile;
$('open').onclick=()=>$('srt').click();
$('srt').onchange=()=>{const batch=[...$('srt').files];$('srt').value='';readBatch(batch)};
$('example').onclick=restore;
$('pick').onclick=()=>$('image').click();
$('image').onchange=()=>{const file=$('image').files[0];$('image').value='';imageFile(file)};
$('clearImage').onclick=()=>setBackground(null);
$('reset').onclick=reset;
$('export').onclick=download;
for(const id of ['font','wrap','color',...controls.map(c=>c[0])])$(id).oninput=updateStyle;
translate();
reset();
restore();
