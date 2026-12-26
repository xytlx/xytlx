'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const key='LXBusyVeil.language', DAY=86400000;
  let language='en', files=[], source='empty', failure='', revision=0, first=null;
  let failureIndex=0, fileCount=0;
  try { if(localStorage.getItem(key)==='zh-CN') language='zh-CN'; } catch {}
  const msg=(k,n)=>strings[language][k].replace('{n}',String(n));
  const pad=x=>String(x).padStart(2,'0');
  const time=m=>pad(Math.floor(m/60))+':'+pad(m%60);
  const span=([a,b])=>time(a)+'–'+time(b);
  const format=(value,opts)=>new Intl.DateTimeFormat(language,{timeZone:'UTC',...opts}).format(Busy.day(value));
  const zone=$('zone'), start=$('from'), end=$('to'), canvas=$('sheet');
  const zones=new Set(['UTC','America/New_York','America/Los_Angeles','Europe/London','Europe/Paris',
    'Asia/Shanghai','Asia/Tokyo','Asia/Kolkata','Australia/Sydney',...Intl.supportedValuesOf('timeZone')]);
  for(const z of [...zones].sort()) zone.add(new Option(z,z));
  zone.value='UTC';

  // No source fields are accepted here. Every label comes from a validated
  // date, a numeric offset or a merged pair of minute positions.
  function paint(days) {
    const cols=Math.min(7,days.length), rows=Math.ceil(days.length/7);
    let min=8*60, max=18*60;
    for(const d of days) for(const [a,b] of d.blocks) {
      min=Math.min(min,Math.floor(a/60)*60);
      max=Math.max(max,Math.ceil(b/60)*60);
    }
    const hours=(max-min)/60, step=Math.max(62,Math.round(890/hours));
    const x0=174, top=160, width=212, grid=step*hours, rowHeight=top+grid+60;
    const W=x0+width*7+36;
    canvas.width=W;
    canvas.height=rowHeight*rows;
    const cx=canvas.getContext('2d',{alpha:false});
    cx.fillStyle='#ffffff';
    cx.fillRect(0,0,W,canvas.height);
    cx.textAlign='center';
    cx.textBaseline='middle';
    const label=(s,x,y,size,weight=500,color='#292744')=>{
      cx.fillStyle=color;
      cx.font=weight+' '+size+'px "Segoe UI", system-ui, sans-serif';
      cx.fillText(s,x,y);
    };
    const line=(x,y,w,h,c='#dedfec')=>{
      cx.fillStyle=c; cx.fillRect(Math.round(x),Math.round(y),w,h);
    };
    const column=width*7/cols;
    for(let r=0;r<rows;r++) {
      const week=days.slice(7*r,r*7+7);
      const y=r*rowHeight+top;
      if (r) line(0,y-top,W,3,'#d3d3e2');
      const {date,offset}=week[0];
      const suffix=offset===0?'':(offset>0?'+':'−')+time(Math.abs(offset));
      label(date.slice(0,4),x0/2,y-101,30,650);
      label('UTC'+suffix,x0/2,y-54,24,550,'#53489a');
      const gridWidth=column*week.length;
      for(let h=0;h<=hours;h++) {
        const Y=y+h*step;
        label(time(min+h*60),x0/2,Y,27,500,'#53566f');
        line(x0,Y,gridWidth,2);
        if (h<hours && hours<=14) {
          for(let x=0;x<gridWidth;x+=16) line(x0+x,Y+step/2,7,1,'#e7e8f0');
        }
      }
      line(x0,y,2,grid);
      week.forEach((d,i)=>{
        const x=x0+column*i, mid=x+column/2;
        const labelDay=format(d.date,{weekday:'short'});
        label(labelDay,mid,y-104,28,600,'#575977');
        const stamp=d.date.slice(0,4)===date.slice(0,4)?format(d.date,{month:'short',day:'numeric'}):d.date;
        label(stamp,mid,y-54,stamp.length>8?27:34,650);
        line(x+column,y,2,grid);
        for(const [a,b] of d.blocks) {
          const height=(b-a)*step/60, gap=Math.min(3,height/10);
          const y1=y+(a-min)*step/60;
          cx.fillStyle='#5a47c9';
          cx.beginPath();
          cx.roundRect(x+9,y1+gap,column-18,Math.max(1,height-2*gap),Math.min(13,height/4));
          cx.fill();
          if(height>=38) label(span([a,b]),mid,y1+height/2,26,600,'#fff');
        }
      });
    }
  }
  function criticalPNG(canvas) {
    const encoded=canvas.toDataURL('image/png');
    if(!encoded.startsWith('data:image/png;base64,')) throw new Error('failed');
    const bytes=Uint8Array.from(atob(encoded.split(',')[1]),c=>c.charCodeAt(0));
    const view=new DataView(bytes.buffer);
    const parts=[bytes.slice(0,8)], names=[];
    let pos=8;
    while(pos<bytes.length) {
      const size=view.getUint32(pos)+12;
      const name=String.fromCharCode(...bytes.slice(pos+4,pos+8));
      if(['IHDR','IDAT','IEND'].includes(name)) {
        parts.push(bytes.slice(pos,pos+size));
        names.push(name);
      }
      pos+=size;
    }
    if(pos!==bytes.length || !/^IHDR(IDAT)+IEND$/.test(names.join(''))) throw new Error('failed');
    return new Blob(parts,{type:'image/png'});
  }

  function clearResult() {
    $('result').hidden=true;
    $('save').disabled=true;
    $('notice').hidden=true;
    $('list').replaceChildren();
    $('status').textContent='';
    canvas.width=canvas.height=1;
    first=null;
  }
  function notice(code,index=0) {
    $('notice').hidden=false;
    $('notice').classList.toggle('error',!['none','loading','empty'].includes(code));
    $('reason').textContent=(index?msg('badFile',index):'')+msg(code);
    $('jump').hidden=code!=='none' || !first;
    $('utc').hidden=!['shift','clock'].includes(code) || zone.value==='UTC';
  }
  function render() {
    document.querySelector('main').setAttribute('aria-busy',String(source==='loading'));
    clearResult();
    const n=(Date.parse(end.value)-Date.parse(start.value))/DAY+1;
    const valid=n>0 && n<=31;
    $('duration').textContent=valid?msg(n===1?'single':'duration',n):'';
    $('prev').disabled=$('next').disabled=!valid;
    $('source').hidden=source==='empty';
    $('demo').hidden=source==='source';
    $('loaded').textContent=source==='files'?msg(fileCount===1?'file':'many',fileCount):msg(source);
    $('subtitle').textContent=msg('info');
    if(source==='loading'||source==='empty'||failure) return notice(failure||source,failure?failureIndex:0);
    if (!valid) return notice('range');
    try {
      const data=Busy.project(files,start.value,end.value,zone.value);
      first=data.first;
      const active=data.days.filter(d=>d.blocks.length);
      if(!active.length) return notice('none');
      const count=active.reduce((n,d)=>n+d.blocks.length,0);
      const dateLabel=d=>format(d,{month:'short',day:'numeric',year:'numeric'});
      $('subtitle').textContent=(source==='source'?msg('sample')+'  ·  ':'')+dateLabel(start.value)+
        (n===1?'':' – '+dateLabel(end.value))+'  ·  '+msg(count===1?'unique':'total',count);
      paint(data.days);
      for (const d of active) {
        const li=document.createElement('li'), b=document.createElement('b'), text=document.createElement('span');
        b.textContent=d.date;
        text.textContent=d.blocks.map(span).join('   /   ');
        li.append(b,text);
        $('list').append(li);
      }
      $('status').textContent=msg('busyOnly');
      $('save').disabled=false;
      $('result').hidden=false;
    } catch(e) {
      clearResult();
      notice(Object.hasOwn(strings.en,e.message)?e.message:'format',e.fileIndex);
    }
  }
  function setLanguage(lang,persist=false) {
    language=lang==='zh-CN'?'zh-CN':'en';
    document.documentElement.lang=language;
    document.title='LXBusyVeil · '+msg('title');
    if(persist) try {localStorage.setItem(key,language);} catch {}
    $('en').setAttribute('aria-pressed',language==='en');
    $('zh').setAttribute('aria-pressed',language==='zh-CN');
    for(const el of document.querySelectorAll('[data-t]')) el.textContent=msg(el.dataset.t);
    for(const el of document.querySelectorAll('[data-name]')) {
      el.title=msg(el.dataset.name);
      el.setAttribute('aria-label',el.title);
    }
    render();
  }
  $('en').onclick=()=>setLanguage('en',true);
  $('zh').onclick=()=>setLanguage('zh-CN',true);
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null) setLanguage(e.newValue);});
  $('help').onclick=()=>document.querySelector('dialog').showModal();
  $('close').onclick=()=>document.querySelector('dialog').close();
  function setRange(t,n=7) {
    start.value=Busy.dateText(t);
    end.value=Busy.dateText(t+(n-1)*DAY);
  }
  function monday() {
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone.value,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const obj=Object.fromEntries(parts.map(p=>[p.type,p.value]));
    const t=Date.UTC(+obj.year,+obj.month-1,+obj.day);
    return t-(new Date(t).getUTCDay()+6)%7*DAY;
  }
  function demo() {
    revision++;
    failure='';
    zone.value='UTC';
    const t=monday();
    setRange(t);
    const stamp=(d,hm)=>Busy.dateText(t+d*DAY).replaceAll('-','')+'T'+hm+'00';
    const slots=[[0,'0900','1030'],[0,'1000','1100'],[0,'1400','1530'],
      [1,'1030','1230'],[1,'1530','1700'],[2,'0830','1000'],[2,'1130','1300'],[2,'1430','1600'],
      [3,'0930','1130'],[3,'1300','1430'],[4,'1100','1230'],[4,'1500','1730'],[5,'0930','1100']];
    files=[['BEGIN:VCALENDAR','VERSION:2.0',...slots.map(([d,a,b],i)=>
      ['BEGIN:VEVENT','UID:demo-'+i,'DTSTART:'+stamp(d,a),'DTEND:'+stamp(d,b),'END:VEVENT'].join('\n')),'END:VCALENDAR'].join('\n')];
    source='source';
    render();
  }
  function move(delta) {
    const n=(Date.parse(end.value)-Date.parse(start.value))/DAY+1;
    setRange(Date.parse(start.value)+delta*n*DAY,n);
    render();
  }
  $('prev').onclick=()=>move(-1);
  $('next').onclick=()=>move(1);
  $('jump').onclick=()=>{setRange(Busy.day(first));render();};
  $('utc').onclick=()=>{zone.value='UTC';render();};
  $('week').onclick=()=>{setRange(monday());render();};
  $('demo').onclick=demo;
  $('clear').onclick=()=>{
    revision++;
    files=[]; failure=''; source='empty';
    render();
    $('pick').focus();
  };
  for(const control of [start,end,zone]) control.oninput=render;
  $('pick').onclick=()=>$('files').click();
  $('files').onchange=e=>{
    if(e.target.files.length) load([...e.target.files]);
    e.target.value='';
  };
  async function load(batch) {
    const token=++revision;
    files=[]; source='loading'; failure='';
    fileCount=batch.length;
    failureIndex=0;
    let current=0;
    render();
    try {
      if(!batch.length) throw new Error('format');
      if(batch.length>20 || batch.reduce((n,f)=>n+f.size,0)>8388608) throw new Error('limit');
      const next=[];
      for(const file of batch) {
        current++;
        if(!/\.ics$/i.test(file.name)) throw new Error('format');
        const bytes=new Uint8Array(await file.arrayBuffer());
        if(token!==revision) return;
        // Unfold before decoding. A producer may split a UTF-8 sequence.
        let count=0;
        for(let i=0;i<bytes.length;i++) {
          const fold=bytes[i]===13 && bytes[i+1]===10?2:bytes[i]===10?1:0;
          if(fold && (bytes[i+fold]===32||bytes[i+fold]===9)) i+=fold;
          else bytes[count++]=bytes[i];
        }
        next.push(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,count)));
      }
      files=next;
      source='files';
    } catch(e) {
      if(token!==revision) return;
      source='files';
      failureIndex=current;
      failure=e.message==='limit'?'limit':'format';
    } finally {
      if(token===revision) render();
    }
  }
  document.addEventListener('dragover',e=>e.preventDefault());
  document.addEventListener('drop',e=>e.preventDefault());
  $('pick').ondragover=()=>$('pick').classList.add('over');
  $('pick').ondragleave=()=>$('pick').classList.remove('over');
  $('pick').ondrop=e=>{
    $('pick').classList.remove('over');
    load([...e.dataTransfer.files]);
  };
  $('save').onclick=()=>{
    if($('save').disabled || $('result').hidden) return;
    try {
      const link=document.createElement('a');
      link.download='busy-times.png';
      link.href=URL.createObjectURL(criticalPNG(canvas));
      document.body.append(link); link.click(); link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      $('status').textContent=msg('saved');
    } catch { $('status').textContent=msg('failed'); }
  };
  setLanguage(language);
  demo();
})();
