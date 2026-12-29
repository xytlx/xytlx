'use strict';
(() => {
  const {$,t,bind,icon,bytes,duration,bar,pct,node} = UI;
  const locales = {
    title:['Download review','下载分析'], setup:['Set up extension','安装扩展'],
    intro:['Review a snapshot offline. Use the extension to control live downloads.','离线查看进度快照。要暂停或继续实际下载，请使用扩展。'],
    queue:['Latest progress','最新进度'], example:['Sample data','示例数据'],loaded:['Imported JSON','已导入 JSON'],
    replay:['Replay','回放'],
    demo:['Load sample','载入示例'],import:['Import JSON','导入 JSON'],
    speed:['Download speed','下载速度'],eta:['Time left','预计剩余时间'],breaks:['Interruptions','中断次数'],
    timeline:['Speed over time','下载速度变化'],peak:['Peak','峰值'], cursor:['Select sample','选择采样点'],
    method:['How it works','计算与格式说明'], privacy:['On this device only. No download history saved.','仅在本机处理，不保存下载记录。'],
    importHelp:['Choose a local file or paste a snapshot from the extension.','选择本地文件，或粘贴从扩展导出的快照。'],
    choose:['Choose JSON file','选择 JSON 文件'], paste:['Paste JSON','粘贴 JSON'],cancel:['Cancel','取消'],
    constraints:['Up to 2 MiB. Use increasing ms and cumulative bytes for each transfer.','上限 2 MiB。每项任务的 ms 须递增，bytes 表示累计字节。'],
    analyze:['Analyze','开始分析'],independent:['The offline viewer cannot see your browser downloads. For live controls, use Chrome or Edge on desktop.','离线页无法读取浏览器下载。请在桌面版 Chrome 或 Edge 中使用扩展控制下载。'],
    unzip:['Extract the extension ZIP into a folder you can keep.','将扩展压缩包解压到准备长期保留的文件夹。'],
    developer:['Open your extensions page and turn on Developer mode.','打开扩展管理页，开启开发者模式。'],
    load:['Choose Load unpacked.','选择“加载已解压的扩展程序”。'],
    folder:['Select the folder that contains manifest.json.','选中包含 manifest.json 的文件夹。'],
    toolbar:['Pin LXTransferOriole and click its bird icon.','固定 LXTransferOriole，点击小鸟图标。'],
    privacyExt:['The downloads permission covers this browser profile across tabs. The shelf clears when closed.','下载权限覆盖当前浏览器配置下的各个标签页。收起后清空面板。'],
    formula:['Speed is the byte change between adjacent readings divided by elapsed time. Time left uses that speed and rounds up to seconds. Actual speeds vary.','速度为相邻两次采样的字节增量除以时间差。剩余时间按该速度估算，向上取整到秒。实际网速会波动。'],
    interval:['A dash means insufficient data. The chart marks each interval at its end. Gaps indicate unavailable rates. Replay steps through readings, not real time.','横线表示数据不足。各时段速度标在区间末端，空缺代表无法测速。回放按采样点推进，不按真实时间播放。'],
    events:['Interruptions include reported interruptions, byte count drops and at least 5 seconds of unchanged active readings. A flat period is a possible stall, not proof of failure. Manual pauses do not count.','中断统计包括明确中断、累计字节回退和下载中至少 5 秒无增长。无增长只提示可能停滞，不能证明下载失败。手动暂停不计入。'],
    schema:['JSON accepts a snapshot or an array. Group by optional name. Use ms (milliseconds), bytes, optional total and state (active, paused, complete, interrupted, review).','可导入快照或 JSON 数组。按可选的 name 分组，必填 ms（毫秒）及 bytes，可选 total 和 state（active、paused、complete、interrupted、review）。'],
    limits:['Limit: 100 tasks and 10,000 readings total. Only the chosen language is remembered.','最多 100 项任务，合计 10,000 个采样点。仅记住手动选择的语言。'],
    syntax:['Invalid JSON. Check quotes, brackets and commas.','无法解析 JSON，请检查引号、括号和逗号。'],
    format:['Use a nonempty array of valid readings. See How it works for an example.','请使用非空的有效采样数组，可在“计算与格式说明”中查看示例。'],
    order:['Use increasing nonnegative integer ms within each transfer.','每个任务的 ms 必须是严格递增的非负整数。'],
    counts:['Use nonnegative integer bytes. Set total to a positive integer at least as large, or omit it.','bytes 须为非负整数，total 须为不小于 bytes 的正整数。总量未知时请省略 total。'],
    large:['Use at most 2 MiB, 100 transfers and 10,000 readings.','请限制在 2 MiB、100 项任务和 10,000 个采样点以内。'],
    readError:['Cannot read this file. Choose another file or paste the text.','文件无法读取。请改选其他文件或粘贴文本。'],
    play:['Replay samples','回放采样'],stop:['Pause replay','暂停回放'],reading:['Reading…','正在读取…'],
    points:['readings','个采样点'], remaining:['remaining','待下载'],
    jump:['Inspect','定位'], calm:['No interruption detected in these readings.','当前采样未检测到中断。'],
    partial:['Two consecutive active readings are needed to estimate speed.','需要两个连续的下载中采样点才能估算速度。'],
    single:['One reading. Import more samples to see speed changes.','仅有一个采样点，请导入更多数据查看速度变化。'],
    pausedNote:['Manual pauses are excluded from interruptions.','手动暂停不计入中断。'],
    noRate:['No measurable intervals','暂无可测速区间']
  };
  const MiB=1048576;
  function demo(){
    const sets=[
      ['Coastline-atlas.zip',1024,[8,11,10,13,12,16,13,15,9,11,10,7,0,0,0,6,10,9,13,11,14,17,12,14,12,15,11,10,14,12],'active'],
      ['Studio-session.wav',512,[4,6,5,8,4,9,6,10,8,6,3,0,0,0,0,0,0],'paused'],
      ['Terrain-preview.png',null,[2,1,3,3,5,4,6,4,3,6,2,1,3,4,2,4,6,5,4,2,2,1,0],'interrupted'],
      ['Survey-notes.pdf',64,[1,3,5,4,6,5,4,4],'complete']
    ];
    return sets.map(([name,mb,rates,final],idx)=>{
      const total=mb?mb*MiB:null;
      let amount=0;
      const samples=[{ms:0,bytes:0,total,state:'active'}];
      rates.forEach((v,i)=>{
        amount+=2*v*MiB;
        const state=idx===1 && !v?'paused':i===rates.length-1?final:'active';
        samples.push({ms:(i+1)*2000,bytes:amount,total,state});
      });
      return {name,samples};
    });
  }
  let tasks=demo(), selected=0, index=tasks[0].samples.length-1, example=true;
  let timer, loading=false, attempt=0, error='', lastText='', draft=false;
  const task=()=>tasks[selected];
  const title=i=>tasks[i].name || t('task')+' '+String(i+1).padStart(2,'0');
  function stamp(ms) {
    const s=Math.floor(ms/1000), pad=x=>String(x).padStart(2,'0');
    return (s>=3600?pad(Math.floor(s/3600))+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60)+
      (ms%1000?'.'+String(ms%1000).padStart(3,'0'):'');
  }
  function elapsed(i){return task().samples[i].ms-task().samples[0].ms;}
  const speedText=v=>v===null?'—':bytes(v)+'/s';
  function list(){
    const jobs=$('jobs'), scroll=jobs.scrollTop;
    const focused=[...jobs.children].indexOf(document.activeElement);
    jobs.replaceChildren();
    $('source').textContent=t(example?'example':'loaded');
    $('source').classList.toggle('loaded',!example);
    $('count').textContent=tasks.length;
    tasks.forEach((job,i)=>{
      const s=job.samples.at(-1), value=pct(s), name=title(i);
      const btn=node('button','job '+s.state);
      btn.setAttribute('aria-pressed',selected===i);
      const top=node('span','jobTitle'), type=node('i');
      type.append(icon(/\.zip$/i.test(name)?'zip':/\.wav$/i.test(name)?'wave':/\.png$/i.test(name)?'image':'file'));
      const label=node('bdi','',name);
      label.title=name;
      top.append(type,label,node('b','',value===null?'—':value+'%'));
      const meta=node('span','jobMeta');
      meta.append(node('span','',t(s.state)),node('span','',bytes(s.bytes)+(s.total?' / '+bytes(s.total):' · '+t('unknown'))));
      btn.append(top,bar(s,name),meta);
      btn.onclick=()=>{
        stop();
        selected=i;
        index=task().samples.length-1;
        for(const [j,item] of [...jobs.children].entries())item.setAttribute('aria-pressed',j===i);
        detail();
      };
      jobs.append(btn);
    });
    if(focused>=0)jobs.children[focused]?.focus({preventScroll:true});
    jobs.scrollTop=scroll;
    $('summary').textContent=tasks.reduce((n,r)=>n+r.samples.length,0)+' '+t('points');
  }
  function chart(){
    const svg=$('chart'), w=svg.clientWidth, h=svg.clientHeight;
    if(!w || !h)return;
    const samples=task().samples;
    svg.replaceChildren();
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    const rates=samples.map((s,i)=>Oriole.rate(samples[i-1],s));
    const peak=Math.max(0,...rates);
    const show=rates.some(x=>x!==null);
    $('peak').textContent=show?t('peak')+'  '+speedText(peak):'—';
    svg.setAttribute('aria-label',t('timeline')+' · '+$('peak').textContent+' · '+stamp(elapsed(index))+' · '+speedText(rates[index]));
    function draw(tag,attrs,parent=svg,value) {
      const el=document.createElementNS(svg.namespaceURI,tag);
      for(const [key,v] of Object.entries(attrs))el.setAttribute(key,v);
      if(value!=null)el.textContent=value;
      parent.append(el);
      return el;
    }
    if(!show){
      draw('text',{x:w/2,y:h/2,'text-anchor':'middle'},svg,t('noRate'));
      return;
    }
    const unit=[1,1024,MiB,MiB*1024,MiB*MiB,MiB*MiB*1024].filter(n=>peak>=n).at(-1)||1;
    const max=Math.ceil(peak/unit/4 || 1)*4, bottom=h-26, start=w<480?35:45, right=w-14;
    const end=elapsed(samples.length-1);
    const x=ms=>start+(right-start)*ms/end, y=rate=>bottom-rate/unit/max*(bottom-24);
    const grad=draw('linearGradient',{id:'amber',x1:0,x2:0,y1:0,y2:1},draw('defs',{}));
    draw('stop',{offset:'0%','stop-color':'#4ce1ee','stop-opacity':'.28'},grad);
    draw('stop',{offset:'100%','stop-color':'#4ce1ee','stop-opacity':'.015'},grad);
    const unitName=bytes(unit).split(' ')[1]+'/s';
    draw('text',{x:0,y:11},svg,unitName);
    for(let i=0;i<=4;i++){
      const v=max*i/4, level=y(v*unit);
      draw('line',{x1:start,x2:right,y1:level,y2:level,stroke:'#414956','stroke-width':1,'stroke-dasharray':i?'3 4':'none'});
      draw('text',{x:start-13,y:level+4,'text-anchor':'end'},svg,v);
    }
    const ticks=Math.max(1,Math.min(6,Math.floor((right-start)/(end%1000?98:70)),end));
    for(let i=0;i<=ticks;i++){
      const ms=Math.round(end*i/ticks);
      draw('text',{x:x(ms),y:h-4,'text-anchor':!i?'start':i===ticks?'end':'middle'},svg,stamp(ms));
    }
    let points=[];
    function flush(){
      if(points.length===1)draw('circle',{cx:points[0][0],cy:points[0][1],r:3,fill:'#5ce4f0'});
      if(points.length>1){
        const path='M'+points.join(' L');
        draw('path',{d:path+' V'+bottom+' H'+points[0][0]+' Z',fill:'url(#amber)'});
        draw('path',{d:path,stroke:'#5ce4f0','stroke-width':2.6,fill:'none'});
      }
      points=[];
    }
    rates.forEach((rate,i)=>{
      if(rate===null){flush();return;}
      points.push([x(elapsed(i)),y(rate)]);
    });
    flush();
    const current=x(elapsed(index));
    draw('line',{x1:current,x2:current,y1:18,y2:bottom,stroke:'#91ecf5','stroke-width':1,'stroke-dasharray':'3 4'});
    if(rates[index]!==null)draw('circle',{cx:current,cy:y(rates[index]),r:6,class:'point'});
  }
  function controls(){
    $('play').replaceChildren(icon(timer?'pause':'resume'));
    $('play').title=t(timer?'stop':'play');
    $('play').setAttribute('aria-label',$('play').title);
    $('play').disabled=$('cursor').disabled=task().samples.length===1;
  }
  function stop(){clearInterval(timer);timer=null;controls();}
  function detail(){
    const rows=task().samples, s=rows[index], m=Oriole.measure(rows.slice(0,index+1));
    const ratio=pct(s);
    document.querySelector('.details').className='details '+s.state;
    $('filename').textContent=title(selected);
    const when=index<rows.length-1 ? t('replay')+' '+stamp(elapsed(index))+' · ':'';
    $('status').textContent=when+t(s.state);
    $('percent').textContent=ratio==null?'—':ratio+'%';
    $('progress').replaceChildren(bar(s,title(selected)));
    $('vol').textContent=bytes(s.bytes)+(s.total?' / '+bytes(s.total):'');
    $('rem').textContent=s.total?bytes(s.total-s.bytes)+' '+t('remaining'):t('unknown');
    $('speed').textContent=speedText(m.speed);
    $('eta').textContent=duration(m.eta);
    $('breaks').textContent=m.breaks;
    $('breaks').classList.toggle('flag',!!m.breaks);
    $('time').textContent=stamp(elapsed(index));
    $('end').textContent=stamp(elapsed(rows.length-1));
    $('cursor').max=rows.length-1;
    $('cursor').value=index;
    $('cursor').setAttribute('aria-valuetext',$('time').textContent+' · '+t(s.state)+' · '+speedText(m.speed));
    const insight=$('insight'), all=Oriole.incidents(rows);
    const focus=insight.contains(document.activeElement);
    insight.replaceChildren();
    if(all.length){
      const {i,type}=all.find(pt=>pt.i>index) || all[0];
      const btn=node('button','',t('jump')+' '+stamp(elapsed(i)));
      btn.onclick=()=>{stop();index=i;detail();$('cursor').focus();};
      insight.append(icon('info'),t(type),btn);
      if(focus)btn.focus({preventScroll:true});
    }else{
      const message=rows.length===1?'single':s.state==='paused'?'pausedNote':m.speed===null?'partial':'calm';
      insight.append(icon('info'),t(message));
    }
    controls();
    chart();
  }
  function load(data,isDemo){
    stop();tasks=data;selected=0;example=isDemo;
    index=task().samples.length-1;
    list();$('jobs').scrollTop=0;detail();
  }
  function reading(){
    $('error').hidden=!error;
    $('error').textContent=error?t(error):'';
    $('apply').textContent=t(loading?'reading':'analyze');
    $('choose').disabled=$('apply').disabled=$('input').disabled=loading;
  }
  function analyze(text){
    try {
      const data=Oriole.parse(text);
      load(data,false);
      error='';
      $('reader').close();
      lastText=text;
    } catch(e) { error=Object.hasOwn(locales,e.message)?e.message:'format'; }
    reading();
  }
  function show(id){stop();$(id).showModal();}
  $('setup').onclick=()=>show('guide');
  $('explain').onclick=()=>show('method');
  $('demo').onclick=()=>load(demo(),true);
  $('import').onclick=()=>{
    error='';reading();
    if(!draft)$('input').value=lastText;
    show('reader');
  };
  $('input').oninput=()=>{draft=true;};
  $('apply').onclick=()=>analyze($('input').value);
  $('choose').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    $('file').value='';
    if(!file)return;
    const turn=++attempt;
    loading=true;error='';reading();
    try {
      if(file.size>Oriole.sizeLimit){error='large';return;}
      const text=await file.text();
      if(turn===attempt)analyze(text);
    } catch {error='readError';}
    finally{if(turn===attempt){loading=false;reading();}}
  };
  $('reader').onclose=()=>{attempt++;loading=false;reading();};
  document.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
  $('cursor').oninput=()=>{stop();index=Number($('cursor').value);detail();};
  $('play').onclick=()=>{
    if(timer){stop();return;}
    if(index===task().samples.length-1)index=0;
    timer=setInterval(()=>{
      if(++index===task().samples.length-1)stop();
      detail();
    },500);
    detail();
  };
  new ResizeObserver(chart).observe($('plot'));
  bind(locales,()=>{document.title='LXTransferOriole · '+t('title');list();detail();reading();});
})();
