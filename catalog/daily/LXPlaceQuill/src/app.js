'use strict';
(() => {
  const $ = sel => document.querySelector(sel);
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className=cls;
    if (text != null) el.textContent=text;
    return el;
  };
  const svgNS='http://www.w3.org/2000/svg';
  const paths={
    folder:'M3 6V4h7l3 3h8v13H3zM9 14h6m-3-3v6',
    drop:'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 6v10m-4-4 4 4 4-4',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3v.1',
    layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    double:'M10 4h10v12h-4M14 9H4v12h10zM7 13h4m-4 4h3',
    file:'M5 3h9l5 5v13H5zM14 3v6h5M9 14h6m-6 3h4',
    clear:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4 0v-7',
    lock:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    close:'M5 5l14 14M5 19L19 5',
    import:'M12 4v12m-5-5 5 5 5-5M3 16v5h18v-5',
    export:'M12 16V3m-5 5 5-5 5 5M3 14v7h18v-7',
    report:'M5 4h14v17H5zM9 2v4h6V2M8 11h8m-8 4h8',
    cross:'M3 12h5m8 0h5M12 3v5m0 8v5M19 12a7 7 0 1 0-14 0 7 7 0 1 0 14 0',
    sort:'M6 3v18m-4-4 4 4 4-4M12 5h9m-9 5h6m-6 5h3',
    arrow:'M9 5l7 7-7 7',
    peak:'M2 19l8-14 5 9 3-5 5 10zM7 11l3 2 3-2',
    water:'M3 8q2-3 5 0t5 0 5 0l3 1M3 13q2-3 5 0t5 0 5 0l3 1M3 18q2-3 5 0t5 0 5 0l3 1',
    flag:'M5 21V4m0 1c5-5 10 5 15 0v9c-5 5-10-5-15 0',
    tent:'M2 20 14 3M22 20 10 3M4 18h16m-12 0 4-6 4 6'
  };
  function icon(key) {
    const svg=document.createElementNS(svgNS,'svg');
    for (const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
      'stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true,class:'ico'})) svg.setAttribute(k,v);
    const p=document.createElementNS(svgNS,'path');
    p.setAttribute('d',paths[key]);
    svg.append(p);
    return svg;
  }
  function terrain() {
    const svg=document.createElementNS(svgNS,'svg');
    svg.setAttribute('viewBox','0 0 260 110');
    svg.setAttribute('preserveAspectRatio','none');
    for (let n=0;n<20;n++) {
      const line=document.createElementNS(svgNS,'path');
      const h = 6*n;
      line.setAttribute('d','M-10 '+(48+h)+' C60 '+(75+h)+' 90 '+(h-60)+' 160 '+(h+6)+
        ' S245 '+(h-38)+' 278 '+(h-10));
      line.setAttribute('fill','none');
      line.setAttribute('stroke','#a5cfa6');
      line.setAttribute('opacity',.11+.06*Math.cos(n/3));
      svg.append(line);
    }
    $('.terrain').append(svg);
  }

  const pref='LXPlaceQuill.language';
  let lang='en';
  try { if (localStorage.getItem(pref)==='zh-CN') lang='zh-CN'; } catch {}
  const t=(key,vars={}) => messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>vars[k]);
  const query=$('#query'), order=$('#order'), dialog=$('dialog');
  let rows=[], visible=[], selected=null, files=[], categories=new Map(), budget=0;
  let demo=true, unit='m', filters={}, report=[], progress=null, pageSize=60;
  const colors=[
    ['#94c19a','#ddeee7','#375c3c'], ['#99c8d2','#dfeff1','#326371'],
    ['#acc3f3','#d1f3f7','#2a5bbf'], ['#bda0df','#e1e7f4','#7143a4'],
    ['#c3b0d3','#ece6f0','#624478']
  ];
  function styleCategory(el,category) {
    const color=colors[categories.get(category).color];
    for(const [i,k] of ['--mark','--tint','--glyph'].entries()) el.style.setProperty(k,color[i]);
  }
  function sourceText(r) {
    return files.find(f=>f.id===r.file).ambiguous ? r.source+' · #'+r.file : r.source;
  }
  function reindex() {
    rows=PlaceIndex.indexRows(rows);
    categories=new Map();
    const names=new Set();
    const repeats=new Set();
    for (const f of files) {
      if(names.has(f.name)) repeats.add(f.name);
      names.add(f.name);
    }
    for (const f of files) f.ambiguous=repeats.has(f.name);
    for(const r of rows) {
      if (!categories.has(r.category)) categories.set(r.category,{count:0,color:categories.size%colors.length});
      categories.get(r.category).count++;
    }
  }
  function reset() {
    filters={};
    order.value='original';
    query.value='';
    selected=null;
    pageSize=60;
    render(true);
  }
  function loadSample() {
    demo=true; files=[]; rows=[]; budget=0; report=[];
    for(const [name,xml] of sample) {
      const data=PlaceFiles.parse(name,xml,PlaceFiles.rowLimit);
      add(name,data);
    }
    reindex();
    reset();
  }
  function add(name,data) {
    const id=files.length+1;
    files.push({name,id,count:data.rows.length});
    budget+=data.size;
    for (const r of data.rows) rows.push({...r,source:name,file:id});
  }

  function translate() {
    document.documentElement.lang=lang;
    document.title='LXPlaceQuill · '+t('index');
    $('#en').setAttribute('aria-pressed',lang==='en');
    $('#zh').setAttribute('aria-pressed',lang==='zh-CN');
    for(const el of document.querySelectorAll('[data-label],[data-icon]')) {
      el.replaceChildren();
      if (el.dataset.icon) el.append(icon(el.dataset.icon));
      if (el.dataset.label) el.append(t(el.dataset.label));
    }
    for(const [sel,key] of Object.entries({'#query':'search','#wipe':'wipe','#order':'order',
      '#plot':'plotInfo','#close':'close','#files':'import','#directory':'folder'})) $(sel).setAttribute('aria-label',t(key));
    query.placeholder=t('search');
    $('#export').title=t('exportTip');
  }
  function chooseLanguage(code) {
    lang=code;
    try { localStorage.setItem(pref,lang); $('#storage').hidden=true; }
    catch { $('#storage').hidden=false; }
    const scroll=['#rows','#sources','#categories'].map(sel=>[sel,$(sel).scrollTop]);
    translate();
    render(false);
    for (const [sel,y] of scroll) $(sel).scrollTop=y;
  }

  function layer(btn,label,count,active,symbol,category) {
    btn.setAttribute('aria-pressed',active);
    const mark=symbol ? icon(symbol) : make('span','swatch');
    if(!symbol) styleCategory(mark,category);
    btn.replaceChildren(mark,make('bdi','label',label),make('span','num',count));
  }
  function sidebar() {
    layer($('#all'),t('all'),rows.length,!Object.keys(filters).length && !query.value,'pin');
    layer($('#same'),t('same'),rows.filter(r => r.copies > 1).length,!!(filters.same||filters.group),'double');
    $('#same').disabled=!rows.some(r=>r.copies>1);
    for(const [kind,values] of [['file',files],['category',categories]]) {
      const wrap=$(kind==='file'?'#sources':'#categories');
      const old=wrap.scrollTop;
      wrap.replaceChildren();
      for(const item of values) {
        const source=kind==='file';
        const key=source ? item.id : item[0];
        const label=source ? item.name+(item.ambiguous?' · #'+key:'') : (key||t('uncategorized'));
        const b=make('button');
        layer(b,label,source?item.count:item[1].count,filters[kind]===key,source?'file':null,key);
        b.onclick=()=>{
          if(filters[kind]===key) delete filters[kind];
          else filters[kind]=key;
          render(true);
          wrap.children[Number(b.dataset.i)]?.focus({preventScroll:true});
        };
        b.dataset.i=wrap.childElementCount;
        wrap.append(b);
      }
      wrap.scrollTop=old;
      wrap.previousElementSibling.hidden=!rows.length;
    }
    $('#clear').disabled=!rows.length || !!progress;
  }

  function entry(r) {
    const b=make('button','entry');
    b.dataset.id=r.id;
    b.setAttribute('aria-pressed',r===selected);
    b.tabIndex=r===selected ? 0 : -1;
    const glyph=make('span','symbol');
    styleCategory(glyph,r.category);
    const sampleIcons={Viewpoints:'peak',Water:'water',Trailheads:'flag',Campsites:'tent'};
    glyph.append(icon(demo ? sampleIcons[r.category]||'pin' : 'pin'));
    const info=make('span','entryText');
    const title=make('span','entryName');
    title.append(make('bdi','',r.name||t('unnamed')));
    if (r.copies>1) {
      const badge=make('span','badge',t('duplicate'));
      badge.prepend(icon('double'));
      title.append(badge);
    }
    const meta=make('span','minor');
    meta.append(make('bdi','',r.category||t('uncategorized')),make('span','separator'),make('bdi','',sourceText(r)));
    info.append(title,meta);
    if (filters.same || filters.group) {
      info.append(make('span','pair',coord(r.lat,true)+'  /  '+coord(r.lon,false)));
    }
    const arrow=icon('arrow');
    arrow.classList.add('arrow');
    b.append(glyph,info,arrow);
    b.onclick=()=>select(r,true);
    return b;
  }
  function select(r,focus) {
    selected=r;
    const old=$('#rows [aria-pressed=true]');
    if (old) { old.tabIndex=-1; old.setAttribute('aria-pressed',false); }
    const b=$('#rows [data-id="'+r.id+'"]');
    b.tabIndex=0;
    b.setAttribute('aria-pressed',true);
    if(focus) {
      b.focus({preventScroll:true});
      keepVisible();
    }
    detail();
  }
  function keepVisible() {
    const b=$('#rows [aria-pressed=true]');
    if(!b) return;
    const box=$('#rows');
    const parent=box.getBoundingClientRect(),row=b.getBoundingClientRect();
    if(row.top<parent.top || row.bottom>parent.bottom) box.scrollTop+=row.top-parent.top;
  }
  new ResizeObserver(keepVisible).observe($('#rows'));
  function fillList(start) {
    const list=$('#rows');
    const frag=document.createDocumentFragment();
    for(const r of visible.slice(start,pageSize)) frag.append(entry(r));
    list.append(frag);
  }
  $('#rows').onscroll=()=>{
    const list=$('#rows');
    if(list.scrollTop+list.clientHeight>=list.scrollHeight-180 && pageSize<visible.length) {
      pageSize+=60;
      fillList(pageSize-60);
    }
  };
  $('#rows').onkeydown=e=>{
    const delta={ArrowDown:1,ArrowUp:-1}[e.key];
    if(!delta) return;
    e.preventDefault();
    const i=visible.indexOf(selected)+delta;
    if(!visible[i]) return;
    if (i>=pageSize) {pageSize+=60;fillList(pageSize-60);}
    select(visible[i],true);
  };

  const coord = (n,lat) => {
    const dir=n===0 ? '' : (lat ? (n>0?'N':'S') : (n>0?'E':'W'));
    return Math.abs(n)+'° '+dir;
  };
  const canvas=make('canvas');
  $('#plot').append(canvas);
  let dots=[];
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!selected || !w || !h) return;
    const scale=devicePixelRatio||1;
    canvas.width=w*scale;
    canvas.height=h*scale;
    const ctx=canvas.getContext('2d');
    ctx.scale(scale,scale);
    const i=visible.indexOf(selected);
    const x=dots[i].x*w/100,y=dots[i].y*h/100;
    ctx.strokeStyle='#bcd0f999';
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    ctx.moveTo(0,y);ctx.lineTo(w,y);
    ctx.moveTo(x,0);ctx.lineTo(x,h);
    ctx.stroke();
    ctx.setLineDash([]);
    for(let j=0;j<dots.length;j++) {
      if(i===j) continue;
      const p=dots[j];
      ctx.beginPath();
      ctx.fillStyle=colors[categories.get(visible[j].category).color][0];
      ctx.arc(p.x*w/100,p.y*h/100,visible.length>500?2:4.7,0,Math.PI*2);
      ctx.fill();
      ctx.strokeStyle='#1b4136';
      ctx.lineWidth=1.4;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x,y,12,0,Math.PI*2);
    ctx.fillStyle='#96b1e944';
    ctx.fill();
    ctx.strokeStyle='#ccdcfa';
    ctx.lineWidth=1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x,y,5.8,0,Math.PI*2);
    ctx.fillStyle='#d1dffb';
    ctx.fill();
    ctx.strokeStyle='#16382e';
    ctx.stroke();
  }
  new ResizeObserver(draw).observe($('#plot'));
  function nearest(e) {
    let best=13,index=-1;
    for (let i=0;i<dots.length;i++) {
      const d=Math.hypot(dots[i].x*canvas.clientWidth/100-e.offsetX,dots[i].y*canvas.clientHeight/100-e.offsetY);
      if (d<best) { best=d; index=i; }
    }
    return index;
  }
  canvas.onmousemove=e=>{
    const i=nearest(e);
    canvas.style.cursor=i<0?'default':'pointer';
    canvas.title=i<0?'':visible[i].name||t('unnamed');
  };
  canvas.onclick=e=>{
    const i=nearest(e);
    if(i<0) return;
    if(i>=pageSize) {
      const old=pageSize;
      pageSize=i+60;
      fillList(old);
    }
    select(visible[i],true);
  };
  function detail() {
    const d=$('#detail'),r=selected;
    d.replaceChildren();
    if(!r) {
      canvas.width=0;
      canvas.title='';
      $('#readout').textContent='';
      return;
    }
    $('#readout').textContent=coord(+r.lat.toFixed(5),true)+'   /   '+coord(+r.lon.toFixed(5),false);
    draw();
    const title=make('h3','',r.name||t('unnamed'));
    const note=make('p','',r.note||t('noNote'));
    title.dir=note.dir='auto';
    const list=make('dl');
    function pair(k,v,cls='') {
      const cell=make('dd',cls,v);
      cell.dir='auto';
      list.append(make('dt','',t(k)),cell);
      return cell;
    }
    pair('lat',coord(r.lat,true),'coord');
    pair('lon',coord(r.lon,false),'coord');
    const has=r.meters!=null;
    const value=pair('alt',has ? PlaceIndex.height(r.meters,unit)+' '+unit : t('missing'),'coord');
    const swap=make('button','',unit==='m'?'ft':'m');
    swap.id='unit';
    swap.title=t(unit==='m'?'feet':'metres');
    swap.setAttribute('aria-label',swap.title);
    swap.onclick=()=>{
      unit=unit==='m'?'ft':'m';
      detail();
      $('#unit').focus({preventScroll:true});
    };
    value.append(swap);
    if (r.mode && r.mode!=='GPX ele') pair('mode',r.mode);
    pair('category',r.category||t('uncategorized'));
    pair('source',sourceText(r));
    d.append(title,note,list);
    if (r.copies>1 && !filters.group) {
      const compare=make('button','',t('compare',{n:r.copies}));
      compare.prepend(icon('double'));
      compare.id='compare';
      compare.onclick=()=>{
        query.value='';
        filters={group:r.key};
        render(true);
        $('#rows [aria-pressed=true]').focus();
      };
      d.append(compare);
    }
  }
  function render(rewind) {
    $('#demo').hidden=!demo;
    $('#wipe').hidden=!query.value;
    visible=PlaceIndex.findRows(rows,{...filters,query:query.value});
    if (order.value==='alpha') visible.sort((a,b)=>a.key.localeCompare(b.key,'en'));
    if (order.value==='byFile') visible.sort((a,b)=>a.source.localeCompare(b.source,'en'));

    if (!visible.includes(selected) || rewind) selected=visible[0]||null;
    const n=visible.length;
    $('#total').textContent=n===rows.length ? (n===1?t('single'):t('rows',{n})) : t('subset',{n,total:rows.length});
    $('#reset').hidden=!query.value && !Object.keys(filters).length;
    $('#export').disabled=!n || !!progress;
    $('#order').disabled=!n;
    const list=$('#rows');
    const prior=list.scrollTop;
    list.replaceChildren();
    if (rewind) pageSize=60;
    fillList(0);
    list.scrollTop=rewind?0:prior;
    list.hidden=$('.inspector').hidden=!n;
    $('#empty').hidden=!!n;
    $('#empty h2').textContent=t(rows.length?'none':'empty');
    $('#empty p').textContent=t(rows.length?'tip':'start');
    $('#sample').hidden=!!rows.length;
    sidebar();
    dots=PlaceIndex.plotPositions(visible);
    detail();
    notice();
  }

  function notice() {
    const area=$('#notice');
    area.hidden=!progress && !report.length;
    $('#report').hidden=!!progress;
    if(progress) {
      $('#message').textContent=t('busy',progress);
      return;
    }
    const n=report.reduce((sum,r)=>sum+(r.count||0),0);
    const warning=report.some(r=>r.error||r.invalid||r.skipped);
    area.classList.toggle('warn',warning);
    $('#message').textContent=n ? (n===1?t('addedOne'):t('added',{n}))+(warning?' · '+t('warning'):'') : t('unchanged');
  }
  function show(key) {
    const body=$('#body');
    body.replaceChildren();
    $('#dialogTitle').textContent=t(key);
    $('#actions').hidden=key!=='clearTitle';
    if(key==='guide') {
      for(let i=1;i<=5;i++) {
        body.append(make('p','',t('help'+i)));
        if(i===1) body.append(make('p','',t('folderHelp')));
      }
    } else if(key==='report') {
      for(const item of report) {
        const el=make('article');
        el.append(make('h3','',item.name));
        if (item.count!=null) el.append(make('p','',[
          t('accepted')+' '+item.count,t('invalid')+' '+item.invalid,t('skipped')+' '+item.skipped
        ].join(' · ')));
        if(item.error) el.append(make('p','error',t(item.error)));
        body.append(el);
      }
    } else body.append(make('p','',t('clearText')));
    dialog.showModal();
    dialog.scrollTop=0;
  }

  async function ingest(list) {
    if(progress || !list.length) return;
    report=[];
    // Keep the current index usable across asynchronous file reads.
    const pending=[];
    let bytes=0, used=demo?0:budget, count=demo?0:rows.length;
    $('#folder').disabled=$('#import').disabled=$('#export').disabled=$('#clear').disabled=$('#sample').disabled=true;
    let i=0;
    for(const file of list) {
      progress={n:++i,total:list.length};
      notice();
      if(i>PlaceFiles.maxFiles) { report.push({name:'',error:'fewer'}); break; }
      const item={name:file.name};
      try {
        if(((demo?0:files.length)+pending.length>=PlaceFiles.maxFiles) || bytes+file.size>PlaceFiles.batchLimit) throw Error('limit');
        bytes+=file.size;
        const data=await PlaceFiles.read(file,PlaceFiles.rowLimit-count);
        if(used+data.size>PlaceFiles.batchLimit) throw Error('limit');
        item.count=data.rows.length;
        item.invalid=data.invalid;
        item.skipped=data.skipped;
        if(!item.count) item.error='zero';
        else {
          pending.push({name:file.name,data});
          count+=item.count;
          used+=data.size;
        }
      } catch (err) {
        item.error=['limit','format','broken','unsafe','encoding'].includes(err.message)?err.message:'read';
      }
      report.push(item);
    }
    progress=null;
    $('#folder').disabled=$('#import').disabled=$('#sample').disabled=false;
    if (pending.length) {
      if(demo) {rows=[];files=[];budget=0;demo=false;}
      for(const item of pending) add(item.name,item.data);
      reindex();
      reset();
    } else render(false);
  }

  function download() {
    const head=['name','description','category','source','fileId','lat','lon','alt','mode'].map(key=>t(key));
    head[7]+=' ('+unit+')';
    const blob=new Blob([PlaceIndex.csv(visible,head,unit)],{type:'text/csv;charset=utf-8'});
    const link=make('a');
    link.href=URL.createObjectURL(blob);
    link.download='LXPlaceQuill.csv';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }

  $('#folder').hidden=!('webkitdirectory' in $('#directory'));
  $('#folder').onclick=()=>$('#directory').click();
  $('#directory').onchange=e=>{
    const matching=Array.from(e.target.files).filter(f=>/\.(?:kml|gpx)$/i.test(f.name));
    e.target.value='';
    if (matching.length) ingest(matching);
    else { report=[{name:'',error:'noFiles'}]; notice(); }
  };
  $('#import').onclick=()=>$('#files').click();
  $('#files').onchange=e=>{
    const files=Array.from(e.target.files);
    e.target.value='';
    ingest(files);
  };
  document.addEventListener('dragover',e=>{
    e.preventDefault();
    if (!progress && !dialog.open && e.dataTransfer.types.includes('Files')) $('#drop').hidden=false;
  });
  document.addEventListener('dragleave',e=>{if(!e.relatedTarget) $('#drop').hidden=true;});
  document.addEventListener('drop',e=>{
    e.preventDefault();
    $('#drop').hidden=true;
    if(!dialog.open) ingest(Array.from(e.dataTransfer.files));
  });
  $('#help').onclick=()=>show('guide');
  $('#report').onclick=()=>show('report');
  $('#close').onclick=$('#cancel').onclick=()=>dialog.close();
  $('#clear').onclick=()=>show('clearTitle');
  $('#confirm').onclick=()=>{
    dialog.close();
    rows=[]; files=[]; demo=false; budget=0; report=[];
    $('#body').replaceChildren();
    reindex();
    reset();
    $('#import').focus();
  };
  $('#sample').onclick=()=>{loadSample(); query.focus();};
  $('#export').onclick=download;
  $('#en').onclick=()=>chooseLanguage('en');
  $('#zh').onclick=()=>chooseLanguage('zh-CN');
  $('#all').onclick=reset;
  $('#reset').onclick=()=>{reset(); query.focus();};
  $('#same').onclick=()=>{
    if (filters.same || filters.group) { delete filters.same; delete filters.group; }
    else { filters.same=true; order.value='alpha'; }
    render(true);
  };
  query.oninput=()=>render(true);
  $('#wipe').onclick=()=>{query.value=''; render(true); query.focus();};
  order.onchange=()=>render(true);
  document.addEventListener('keydown',e=>{
    if (dialog.open || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.key==='/' && e.target!==query) {e.preventDefault(); query.focus();}
    if(e.target===query && e.key==='Escape') $('#wipe').click();
    if(e.target===query && (e.key==='ArrowDown'||e.key==='Enter') && selected) {
      e.preventDefault();
      $('#rows [aria-pressed=true]').focus();
    }
  });
  terrain();
  translate();
  loadSample();
})();
