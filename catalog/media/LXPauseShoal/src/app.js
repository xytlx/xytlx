'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const paths = {
    shield:'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5ZM8 12l3 3 5-6',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17v.2',
    signal:'M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4',
    wave:'M1 12h4l3-9 5 18 3-13 3 4h4',
    folder:'M3 18V5a1 1 0 0 1 1-1h5l3 3h7a1 1 0 0 1 1 1v2M3 19l3-9h16l-3 9Z',
    export:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',
    close:'M6 6l12 12M6 18 18 6',left:'M14 5l-7 7 7 7',right:'M10 5l7 7-7 7',
    prev:'M5 5v14M19 5 9 12l10 7Z',next:'M19 5v14M5 5l10 7-10 7Z',
    play:'M7 4l13 8-13 8Z',pause:'M6 5h4v14H6ZM14 5h4v14h-4Z',stop:'M6 6h12v12H6Z',
    tune:'M3 7h5m4 0h9M3 17h10m4 0h4M8 4h4v6H8Zm5 10h4v6h-4Z',
    reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
    scan:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M6 12h3l2-4 3 8 2-4h2',
    undo:'M9 4 3 10l6 6M3 10h12a6 6 0 0 1 6 6v3',
    listen:'M3 15v-3a9 9 0 0 1 18 0v3M3 14h4v7H5a2 2 0 0 1-2-2Zm18 0h-4v7h2a2 2 0 0 0 2-2Z',
    skip:'M4 5l8 7-8 7Zm9 0 8 7-8 7Z',keep:'M4 12l5 5L20 6',
    pending:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
    heard:'M3 12l5 5 12-12'
  };
  function icon(key) {
    const fill = ['play','prev','next','pause','stop'].includes(key) ? 'currentColor' : 'none';
    return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path fill="'+fill+'" d="'+paths[key]+'"/></svg>';
  }
  document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));

  const key = 'LXPauseShoal.language';
  let language = 'en';
  try { if (localStorage.getItem(key)==='zh-CN') language='zh-CN'; }
  catch { $('storage').hidden = false; }
  const t = (id,args={}) => messages[language][id].replace(/\{(\w+)\}/g,(_,k)=>args[k]);
  const label = (el,s) => { el.setAttribute('aria-label',s); el.title=s; };
  const pad = n => String(n).padStart(2,'0');
  const dbText = n => (Number.isFinite(n) ? n.toFixed(1).replace('-','−') : '−∞') + ' dBFS';
  const defaults = { db:-42, min:.8 };
  const rate = 24000;
  const pageSize = 10;
  const mib = 1024*1024;
  const decoder = new OfflineAudioContext(2,1,rate);
  let output, session, pending = 0, busy = false, progress, errors = [];
  let notice = ['drop'], page=0;
  function recording(name,buffer,demo=false) {
    const channels = Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
    const analysis = Shoal.analyze(channels,buffer.sampleRate);
    return {name,buffer,demo,analysis,duration:analysis.duration, ...defaults,
      staged:{...defaults},rows:Shoal.find(analysis,defaults.db,defaults.min),history:[],
      current:0,pos:0,skip:false};
  }
  function makeDemo() {
    const data = Shoal.example(rate);
    const buffer = decoder.createBuffer(2,data[0].length,rate);
    data.forEach((ch,i)=>buffer.copyToChannel(ch,i));
    return recording('',buffer,true);
  }
  const demo=makeDemo();
  const files = [];
  let file = demo;
  const nameOf = item => item.demo ? t('sampleName') : item.name;
  const totalMarked = () => file.rows.filter(r=>r.choice==='skip');
  const changed = () => file.staged.db!==file.db || file.staged.min!==file.min;

  function say(id,args) {
    notice=[id,args];
    showNotice();
  }
  function showNotice() {
    let [id,args]=notice;
    if (session?.preview != null) {
      id='inReview'; args={n:session.preview+1};
    } else if (id==='decision') args={...args,choice:t(args.choice)};
    $('message').textContent=t(id,args);
    $('loading').hidden=!busy;
    if (busy) $('loading').textContent=t('loading',progress);
    $('errors').hidden=!errors.length;
    $('errors').replaceChildren(...errors.map(([kind,name])=>{
      const p=document.createElement('p');
      p.textContent=t(kind,{name});
      return p;
    }));
  }
  function localize() {
    document.documentElement.lang=language;
    document.title='LXPauseShoal · '+t('title');
    $('en').setAttribute('aria-pressed',language==='en');
    $('zh').setAttribute('aria-pressed',language==='zh-CN');
    document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
    document.querySelectorAll('[data-label]').forEach(el=>label(el,t(el.dataset.label)));
    document.querySelectorAll('[data-tip]').forEach(el=>el.title=t(el.dataset.tip));
    render();
  }
  function switchTo(value) {
    language=value;
    try {localStorage.setItem(key,value);$('storage').hidden=true;}
    catch { $('storage').hidden=false; }
    localize();
  }

  // Schedule source offsets on the audio clock. The UI clock only moves the cursor.
  function clock(s) {
    const now=output.currentTime;
    while (s.index+1<s.blocks.length && now>=s.blocks[s.index+1].when) s.index++;
    const block=s.blocks[s.index];
    return Math.min(block.end,block.start+Math.max(0,now-block.when));
  }
  function halt() {
    pending++;
    if (!session) return;
    const old=session;
    file.pos=clock(old);
    session=null;
    cancelAnimationFrame(old.frame);
    for (const node of old.nodes) {
      node.onended=null;
      node.stop();
      node.disconnect();
    }
    controls();
    tick();
  }
  async function startPlayback(preview=null) {
    halt();
    const token=++pending;
    if (preview===null && file.pos>=file.duration-.00001) file.pos=0;
    const spans=preview!==null ? [Shoal.context(file.rows[preview],file.duration)]
      : Shoal.plan(file.rows,file.pos,file.duration,file.skip);
    if (!spans.length) {
      file.pos=file.duration;
      tick();
      say('allSkipped');
      return;
    }
    try {
      output ??= new AudioContext();
      if (output.state!=='running') await output.resume();
      if (pending!==token) return;
      const s={nodes:[],blocks:[],index:0,preview};
      session=s;
      let when=output.currentTime+.035;
      for (const [start,end] of spans) {
        const source=output.createBufferSource();
        source.buffer=file.buffer;
        source.connect(output.destination);
        s.nodes.push(source);
        s.blocks.push({start,end,when});
        source.start(when,start,end-start);
        when+=end-start;
      }
      s.nodes.at(-1).onended=()=>{
        if (session!==s) return;
        session=null;
        cancelAnimationFrame(s.frame);
        s.nodes.forEach(node=>node.disconnect());
        file.pos=s.blocks.at(-1).end;
        if (preview!==null) {
          file.rows[preview].heard=true;
          say('reviewed',{n:preview+1});
        }
        controls();
        tick();
      };
      function animate() {
        if (session!==s) return;
        file.pos=clock(s);
        tick();
        s.frame=requestAnimationFrame(animate);
      }
      notice=['drop'];
      controls();
      animate();
    } catch {
      halt();
      say('playError');
    }
  }

  function tick() {
    const {peaks,rate,step}=file.analysis;
    const sec=file.pos;
    const peak=peaks[Math.min(peaks.length-1,Math.floor(sec*rate/step))];
    $('position').textContent=Shoal.time(sec);
    $('seek').value=sec;
    $('seek').setAttribute('aria-valuetext',Shoal.time(sec));
    $('level').textContent=dbText(Shoal.level(peak));
    $('led').style.width=Math.max(0,Math.min(100,100+Shoal.level(peak)*1.35))+'%';
    $('cursor').style.left=(sec/file.duration*100)+'%';
  }

  function draw() {
    const canvas=$('wave'), w=canvas.clientWidth, h=canvas.clientHeight;
    if (!w || !h) return;
    const dpr=window.devicePixelRatio||1;
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    const ctx=canvas.getContext('2d');
    ctx.scale(dpr,dpr);
    const x=t=>t/file.duration*w;
    const bottom=h-26;
    ctx.font='12px Consolas, monospace';
    const factor=Math.max(1,Math.ceil(w/76));
    const tickSize=[.1,.2,.5,1,2,3,5,10,15,20,30,60,120,300,600,900,1800,3600].find(n=>file.duration/n<=factor)||7200;
    for (let sec=0;sec<file.duration;sec+=tickSize) {
      const a=Math.round(x(sec));
      ctx.fillStyle='#242a46';
      ctx.fillRect(a,0,1,bottom+4);
      ctx.fillStyle='#a9b4d6';
      const word=Shoal.time(sec).slice(0,tickSize<1 ? -2 : -4);
      if (a+ctx.measureText(word).width<w) ctx.fillText(word,a+3,h-7);
      for (let m=1;m<5;m++) ctx.fillRect(a+x(tickSize*m/5),bottom,1,3);
    }
    let last=-30;
    file.rows.forEach((row,i)=>{
      const a=x(row.start), b=x(row.end), center=(a+b)/2;
      const active=file.current===i;
      const color=row.choice==='skip'?'#c8d9fa':row.choice==='keep'?'#6cebd9':'#b8adff';
      ctx.fillStyle=color+(active?'35':'17');
      ctx.fillRect(a,0,b-a,bottom);
      ctx.fillStyle=color+(active?'dd':'70');
      ctx.fillRect(a,0,1,bottom);ctx.fillRect(b-1,0,1,bottom);
      if (b-a>=24 && center>last+24) {
        const word=pad(i+1), width=ctx.measureText(word).width+10;
        ctx.fillStyle=active?color:'#343958';
        ctx.beginPath();
        ctx.roundRect(center-width/2,6,width,19,4);ctx.fill();
        ctx.fillStyle=active?'#151632':color;
        ctx.fillText(word,center-width/2+5,20);
        last=center;
      }
    });
    const {lanes,peaks}=file.analysis;
    const tracks=lanes.length===2?lanes:[peaks];
    const laneHeight=(bottom-23)/tracks.length;
    tracks.forEach((lane,j)=>{
      const y=23+laneHeight*(j+.5);
      ctx.fillStyle='#39415f';ctx.fillRect(0,y,w,1);
      let tint=j?'#53dcc9':'#a596ff';
      if (tracks.length===1) {
        tint=ctx.createLinearGradient(0,y-4,0,y+4);
        tint.addColorStop(0,'#a596ff');
        tint.addColorStop(1,'#53dcc9');
      }
      ctx.fillStyle=tint;
      const stride=2.65;
      for (let left=0;left<w;left+=stride) {
        const end=Math.min(lane.length,Math.ceil((left+stride)*lane.length/w));
        let peak=0;
        for (let k=Math.floor(left*lane.length/w);k<end;k++) peak=Math.max(peak,lane[k]);
        const amp=Math.min(1,Math.pow(peak,.55)*1.65)*laneHeight*.48;
        ctx.fillRect(left,y-amp,1.8,Math.max(.8,amp*2));
      }
      if (tracks.length===2) {
        ctx.fillStyle='#10152e';ctx.fillRect(6,y-10,17,20);
        ctx.fillStyle=tint;ctx.fillText(j?'R':'L',11,y+4);
      }
    });
  }

  function settings() {
    const {db,min}=file.staged;
    $('limit').value=db;
    $('minimum').value=min;
    $('threshold').textContent=String(db).replace('-','−')+' dBFS';
    $('seconds').textContent=min.toFixed(1)+' '+t('s');
    for (const [id,out] of [['limit','threshold'],['minimum','seconds']]) {
      const el=$(id);
      el.style.setProperty('--fill',100*(+el.value-el.min)/(el.max-el.min)+'%');
      el.setAttribute('aria-valuetext',$(out).textContent);
    }
    $('scan').querySelector('span').textContent=t(file.history.length || file.rows.some(r=>r.heard)?'rescan':'scan');
  }
  function controls() {
    const mode=!session?'idle':session.preview===null?'play':'preview';
    const glyph={idle:'play',play:'pause',preview:'stop'}[mode];
    $('play').dataset.mode=mode;
    label($('play'),t(glyph));
    $('play').innerHTML=icon(glyph);
    const marked=totalMarked();
    if (!marked.length) file.skip=false;
    $('skipMode').disabled=!marked.length;
    $('skipMode').checked=file.skip;
    $('undo').disabled=!file.history.length;
    $('prev').disabled=$('next').disabled=!file.rows.length;
    $('sum').textContent=changed()?t('dirty'):marked.length?t('sum',{
      n:marked.length,s:marked.reduce((n,r)=>n+r.end-r.start,0).toFixed(2)
    }):file.rows.length?t('summary'):'';
    $('count').textContent=t('count',{n:file.rows.length});
    $('count').title=t('limit')+' '+file.db+' dBFS · '+t('minimum')+' '+file.min+' '+t('s');
    $('rows').querySelectorAll('.pause').forEach(el=>{
      const i=+el.dataset.index;
      const r=file.rows[i];
      el.dataset.choice=r.choice;
      el.classList.toggle('current',file.current===i);
      const state=r.choice==='pending' && r.heard?'heard':r.choice;
      const active=session?.preview===i;
      const listen=el.querySelector('.listen');
      listen.setAttribute('aria-pressed',active);
      listen.innerHTML=icon(active?'stop':'listen')+t(active?'stop':'listen');
      listen.title=t(active?'stop':'listenTip');
      const skip=el.querySelector('.skip');
      skip.disabled=!r.heard;
      skip.title=t(r.heard?'skip':'blocked');
      skip.setAttribute('aria-pressed',r.choice==='skip');
      el.querySelector('.keep').setAttribute('aria-pressed',r.choice==='keep');
      el.querySelector('.state').innerHTML=icon(state)+t(state);
    });
    settings();
    showNotice();
  }
  function list() {
    const rows=file.rows, start=page*pageSize;
    const root=$('rows');
    root.replaceChildren();
    const longest=rows.reduce((n,r)=>Math.max(n,r.end-r.start),.001);
    rows.slice(start,start+pageSize).forEach((r,k)=>{
      const i=start+k;
      const el=document.createElement('div');
      el.className='pause cells';
      el.dataset.index=i;
      el.setAttribute('role','group');
      el.setAttribute('aria-label',t('segment')+' '+(i+1));
      const length=r.end-r.start;
      el.innerHTML='<span class="idx">'+pad(i+1)+'</span>'+
        '<button class="jump">'+Shoal.time(r.start)+'<span> → </span>'+Shoal.time(r.end)+'</button>'+
        '<span class="length">'+length.toFixed(2)+' '+t('s')+'<i><b style="width:'+length/longest*100+'%"></b></i></span>'+
        '<span class="db">'+dbText(r.db)+'</span><span class="state"></span>'+
        '<div class="decisions"><button class="listen"></button>'+
        '<button class="keep">'+icon('keep')+t('keep')+'</button>'+
        '<button class="skip">'+icon('skip')+t('skip')+'</button></div>';
      const jump=el.querySelector('.jump');
      jump.title=t('selection',{n:i+1});
      jump.onclick=()=>focusRow(i);
      el.querySelector('.listen').onclick=()=>{
        if (session?.preview===i) { halt(); return; }
        file.current=i;
        draw();
        startPlayback(i);
      };
      for (const choice of ['skip','keep']) el.querySelector('.'+choice).onclick=()=>{
        if (!Shoal.decide(file,i,choice)) return;
        halt();
        file.current=i;
        if (choice==='skip') file.skip=true;
        say('decision',{n:i+1,choice});
        controls();draw();
      };
      root.append(el);
    });
    $('none').hidden=!!rows.length;
    $('pages').hidden=rows.length<=pageSize;
    $('back').disabled=page===0;
    $('forward').disabled=start+pageSize>=rows.length;
    $('page').textContent=t('page',{a:start+1,b:Math.min(start+pageSize,rows.length),n:rows.length});
    controls();
  }
  function render() {
    $('name').textContent=nameOf(file);
    $('name').dir='auto';
    $('sample').hidden=!file.demo;
    const channels=file.buffer.numberOfChannels;
    $('info').textContent=[file.demo?t('synthetic'):'',Shoal.time(file.duration).slice(0,file.duration<1?-1:-4),
      rate/1000+' kHz',channels===1?t('mono'):channels===2?t('stereo'):t('channels',{n:channels})]
      .filter(Boolean).join('  ·  ');
    $('queue').hidden=file.demo;
    $('track').replaceChildren(...files.map((f,i)=>new Option((i+1)+' / '+files.length+'   '+f.name,i,false,f===file)));
    $('open').disabled=$('remove').disabled=$('export').disabled=$('track').disabled=busy;
    $('seek').max=Math.max(.01,Math.ceil(file.duration*100)/100);
    $('total').textContent='/ '+Shoal.time(file.duration);
    list();
    draw();
    tick();
  }
  function select(item) {
    halt();
    file=item;
    page=Math.floor(file.current/pageSize);
    notice=['drop'];
    render();
  }
  function focusRow(i) {
    halt();
    file.current=i;
    file.pos=file.rows[i].start;
    const nextPage=Math.floor(i/pageSize);
    if (page!==nextPage) {page=nextPage;list();}
    say('drop');
    controls();draw();tick();
  }
  function step(delta) {
    const n=file.rows.length;
    if (n) focusRow((file.current+delta+n)%n);
  }

  async function load(items) {
    if (busy || !items.length) return;
    halt();
    busy=true;
    errors=[];
    let first=null, n=0;
    let bytes=files.reduce((acc,f)=>acc+f.buffer.length*f.buffer.numberOfChannels*4,0);
    progress={i:1,n:items.length};
    render();
    try {
      for (const [index,item] of items.entries()) {
        progress.i=index+1;
        showNotice();
        try {
          if (item.size>256*mib || bytes>=512*mib) throw new RangeError();
          const audio=await decoder.decodeAudioData(await item.arrayBuffer());
          const size=audio.numberOfChannels*audio.length*4;
          if (bytes+size>512*mib) throw new RangeError();
          const entry=recording(item.name,audio);
          first??=entry;
          files.push(entry);
          n++;
          bytes+=size;
        } catch (err) {
          errors.push([err instanceof RangeError?'large':'failed',item.name]);
        }
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    } finally {
      busy=false;
      select(first||file);
      if (n) say('loaded',{n});
    }
  }

  $('open').onclick=()=>$('files').click();
  $('files').onchange=e=>{load([...e.target.files]);e.target.value='';};
  window.addEventListener('dragover',e=>e.preventDefault());
  window.addEventListener('drop',e=>{e.preventDefault();load([...e.dataTransfer.files]);});
  $('track').onchange=()=>select(files[+$('track').value]);
  $('remove').onclick=()=>{
    const i=files.indexOf(file);
    if (i<0) return;
    files.splice(i,1);
    errors=[];
    select(files[i]||files.at(-1)||demo);
  };
  $('export').onclick=()=>{
    const batch=files.length?files:[demo];
    try {
      const text=Shoal.csv(batch.map(f=>({...f,name:nameOf(f)})),messages[language]);
      const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
      const link=document.createElement('a');
      link.href=url;
      link.download='LXPauseShoal.csv';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      say('saved',{n:batch.length});
    } catch { say('exportFail'); }
  };

  $('play').onclick=()=>session?halt():startPlayback();
  $('seek').oninput=e=>{
    const value=+e.target.value;
    halt();
    file.pos=Math.min(file.duration,value);
    tick();
  };
  $('skipMode').onchange=e=>{
    const on=e.target.checked;
    const resume=session?.preview===null;
    halt();
    file.skip=on;
    controls();
    if (resume) startPlayback();
  };
  $('prev').onclick=()=>step(-1);
  $('next').onclick=()=>step(1);
  $('forward').onclick=()=>focusRow((page+1)*pageSize);
  $('back').onclick=()=>focusRow((page-1)*pageSize);
  $('undo').onclick=()=>{
    const i=Shoal.undo(file);
    if (i==null) return;
    if (file.rows[i].choice==='skip') file.skip=true;
    focusRow(i);
    say('decision',{n:i+1,choice:file.rows[i].choice});
  };
  $('limit').oninput=$('minimum').oninput=()=>{
    file.staged={db:+$('limit').value,min:+$('minimum').value};
    controls();
  };
  $('reset').onclick=()=>{file.staged={...defaults};controls();};
  $('scan').onclick=()=>{
    halt();
    Object.assign(file,file.staged);
    file.rows=Shoal.find(file.analysis,file.db,file.min);
    file.current=page=0;
    file.history=[];
    file.skip=false;
    say('scanned',{n:file.rows.length});
    render();
  };
  $('en').onclick=()=>switchTo('en');
  $('zh').onclick=()=>switchTo('zh-CN');
  const dialog=document.querySelector('dialog');
  $('help').onclick=()=>dialog.showModal();
  $('close').onclick=()=>dialog.close();
  new ResizeObserver(draw).observe($('graph'));
  localize();
})();
