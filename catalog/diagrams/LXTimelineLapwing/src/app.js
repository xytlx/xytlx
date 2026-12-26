'use strict';
(() => {
  const C=Timing, $=id=>document.getElementById(id), esc=C.esc;
  const icons={
    new:'M5 3h9l5 5v13H5zM14 3v6h5M9 14h6m-3-3v6',
    folder:'M3 17V5h7l2 3h8v3M3 19l2-8h17l-3 8z',
    save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-8h10v8',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3Q12 12.5 12 14M12 17v.2',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    pencil:'M4 15 16 3l5 5L9 20l-6 1zM13 6l5 5',
    plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M6 6l12 12M18 6 6 18',
    link:'M9 15 15 9M11 7l3-3a4.95 4.95 0 0 1 7 7l-3 3M13 17l-3 3a4.95 4.95 0 0 1-7-7l3-3',
    undo:'M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v1',
    redo:'M15 5l6 6-6 6M20 11H10a6 6 0 0 0-6 6v1',
    select:'M4 3l16 9-7 2-3 7z',tag:'M3 4h10l8 8-9 9-9-9zM8 8h.5v.5H8z',
    prev:'M5 5v14M19 6l-9 6 9 6',next:'M19 5v14M5 6l9 6-9 6',
    scale:'M3 6h18v12H3zM7 6v6m5-6v3m5-3v6',down:'M6 9l6 6 6-6',
    fit:'M3 5v14M21 5v14M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3',
    clock:'M2 18h3V6h7v12h7V6h3',bit:'M2 17h6V7h9v10h5',
    bus:'M2 7h3l4 10h10l3-10M2 17h3L9 7h10l3 10',
    empty:'M1 16h4V6h5v12h5V9h4v7h4',sample:'M4 5h16v14H4zM4 9h16M7 15h3v-3h4v3h3',
    settings:'M4 6h5m4 0h7M4 17h10m4 0h2M9 4h4v4H9zM14 15h4v4h-4z',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7v.5',
    keys:'M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8',
    delete:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7'
  };
  function icon(key) {
    return `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[key]}"/></svg>`;
  }
  const pref='LXTimelineLapwing.language';
  let lang='en';
  try { if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN'; } catch {}
  function t(k,vars={}) {
    return words[k][lang==='en'?0:1].replace(/\{(\w+)\}/g,(_,key)=>vars[key]);
  }
  function name(el,s) {el.setAttribute('aria-label',s);el.title=s}
  function pressed(el,on){el.setAttribute('aria-pressed',String(on))}
  function translate(){
    document.documentElement.lang=lang;
    document.title='LXTimelineLapwing · '+t('app');
    document.querySelectorAll('[data-t],[data-icon],[data-name]').forEach(el=>{
      const {t:key,icon:i,name:n}=el.dataset;
      if(i||key) el.innerHTML=(i?icon(i):'')+(key?esc(t(key)):'');
      if(n) name(el,t(n));
    });
    pressed($('en'),lang==='en');pressed($('zh'),lang==='zh-CN');
  }
  let timer;
  function say(s,bad=false,hold=false) {
    clearTimeout(timer);
    $('notice').textContent=s;$('notice').className=bad?'bad':'';
    if(!hold)timer=setTimeout(()=>{$('notice').textContent=''},bad?5400:3000);
  }
  let doc=C.sample(), demo=true, idx=2, start=6, end=6, active='a', brush='select', zoom=1;
  const history=[],future=[], sc=$('scroll'), board=$('drawing');
  let w,h,rh,lh,drag=null, autoFit=false, lastTap=null;
  const current=()=>doc.rows[idx];
  const time=at=>at*doc.step+' '+doc.unit;
  const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
  const snap=()=>({doc:structuredClone(doc),demo,idx,start,end,active});
  function normalize(){
    idx=clamp(idx,0,Math.max(0,doc.rows.length-1));
    const last=current()?current().cells.length-1:0;
    start=clamp(start,0,last);end=clamp(end,0,last);
  }
  function remember(old,content=true) {
    if(JSON.stringify(old.doc)===JSON.stringify(doc))return;
    history.push(old); if(history.length>80)history.shift();
    future.length=0;if(content)demo=false;
  }
  function change(fn,content=true){
    const old=snap();fn();normalize();remember(old,content);render();
  }
  function restore(from,to) {
    if(!from.length)return;
    to.push(snap());
    ({doc,demo,idx,start,end,active}=from.pop());
    render();showCell();say('');
  }
  function replace(next,sample=false){
    change(()=>{doc=next;demo=sample;idx=sample?2:0;start=end=sample?6:0;active='a';brush='select';zoom=1;autoFit=false},false);
    sc.scrollLeft=sc.scrollTop=0;
  }
  function layout(){
    const css=getComputedStyle(document.documentElement);
    const head=parseFloat(css.getPropertyValue('--head'));
    const n=C.length(doc)||1;
    const available=Math.max(1,sc.clientWidth-head-45);
    const base=Math.max(29,available/n);
    w=autoFit? available/n:Math.max(16,base*zoom);
    w=Math.floor(w*1000)/1000;
    const probe=document.createElement('div');
    probe.style.cssText='position:absolute;visibility:hidden;height:var(--lane)';
    document.body.append(probe); h=probe.offsetHeight;probe.remove();
    rh=parseFloat(css.getPropertyValue('--rule'));lh=parseFloat(css.getPropertyValue('--link'));
    board.style.setProperty('--w',w+'px');board.style.setProperty('--plot',w*n+'px');
    board.style.setProperty('--start',Math.min(doc.a?.at||0,doc.b?.at||0)*w+'px');
    board.style.setProperty('--range',doc.a?C.delta(doc)/doc.step*w+'px':'0px');
    $('percent').textContent=Math.round(w/base*100)+'%';
  }
  function svg(content,height){
    return `<svg width="${C.length(doc)*w}" height="${height}" aria-hidden="true">${content}</svg>`;
  }
  const desc=k=>t('cursor',{key:k.toUpperCase(),name:C.row(doc,doc[k].id).name,t:time(doc[k].at)});
  function flag(k){
    const distance=(doc.a.at-doc.b.at)*w;
    const shift=Math.max(0,(24-Math.abs(distance))/2)*(distance>0?1:-1);
    const left=doc[k].at*w;
    return `<button class="flag ${k}" data-flag="${k}" title="${esc(desc(k))}" aria-label="${esc(desc(k))}"
      style="left:${left}px;${'margin-left:'+(k==='a'?shift:-shift)+'px;'}z-index:${k===active?4:3}">${k.toUpperCase()}</button>`;
  }
  function ruler(){
    return `<div class="line ruler">
      <div class="head"><span>${t('signals')}</span><span>${t('state')}</span></div>
      <div class="plot" id="ruler">${svg(C.pattern+C.ruler(doc,w,rh),rh)}${flag('a')}${flag('b')}</div></div>`;
  }
  function lane(r,i){
    const col=C.colors[r.color], selected=i===idx;
    const val=r.cells[end]??'—', missing=(C.length(doc)-r.cells.length)*w;
    const tip=r.name+' · '+t(r.type)+' · '+time(r.cells.length)+' · '+t('edit');
    const pins=['a','b'].map(k=>`<i class="pin ${k} ${doc[k].id===r.id?'on':''}" style="--at:${doc[k].at*w}px"></i>`).join('');
    const rect=selected?`<div class="focusCell" style="left:${Math.min(start,end)*w}px;width:${w*(Math.abs(start-end)+1)}px"></div>`:'';
    return `<div class="line lane${selected?' selected':''}">
      <button class="head" data-row="${i}" title="${esc(tip)}" aria-label="${esc(tip)}" style="--color:${col}">
        ${icon(r.type)}<span class="truncate">${esc(r.name)}</span><span class="val" title="${esc(val)}">${esc(val)}</span>
      </button>
      <div class="plot" data-lane="${i}">${missing?'<div class="short" style="width:'+missing+'px"></div>':''}
        ${rect}${svg(C.wave(r,w,h),h)}${pins}</div></div>`;
  }
  function annotation(m,i){
    const route=C.row(doc,m.a.id).name+' → '+C.row(doc,m.b.id).name;
    const info=m.label+' · '+route+' · '+time(m.a.at)+' → '+time(m.b.at);
    const max=Math.min(220,w*C.length(doc)), mid=clamp((m.a.at+m.b.at)*w/2,max/2,w*C.length(doc)-max/2);
    return `<div class="line annotation"><button class="head" data-link="${i}" title="${esc(info)}">
      ${icon('link')}<span class="truncate">${esc(m.label)}</span><span class="val">${C.delta(doc,m)} ${doc.unit}</span></button>
      <div class="plot">${svg(C.span(m,w,lh/2),lh)}
      <button class="measure" data-link="${i}" style="left:${mid}px;max-width:${max}px" title="${esc(info)}">${esc(route)}</button></div></div>`;
  }
  function detail(i=idx,x=end,hover=false){
    const r=doc.rows[i];if(!r){$('cell').textContent='';return}
    const bounds=hover?[x,x]:[Math.min(start,end),Math.max(start,end)];
    const v=r.cells[x]??'—';
    const s=`${r.name}  ·  ${bounds[0]*doc.step}–${(bounds[1]+1)*doc.step} ${doc.unit}  ·  ${v}`;
    $('cell').innerHTML=`<b>${esc(r.name)}</b>  ·  ${bounds[0]*doc.step}–${(bounds[1]+1)*doc.step} ${doc.unit}  ·  ${esc(v)}`;
    $('cell').title=s;
    if(!hover)name(board,t('grid')+' '+s);
  }
  function render(){
    const n=C.length(doc), total=doc.rows.length, blank=!total;
    $('rename').innerHTML='<span>'+esc(doc.title)+'</span>'+icon('pencil');
    name($('rename'),t('rename')+' · '+doc.title);$('sample').hidden=!demo;
    $('summary').innerHTML=[total===1?t('one'):t('summary',{n:total}),n===1?t('tick'):t('ticks',{n}),time(n)].join('<i></i>');
    $('scale').innerHTML=icon('scale')+`${doc.step} ${doc.unit} / ${t('div')}`+icon('down');name($('scale'),t('scale')+' · '+time(1));
    for(const k of ['a','b','delta']){
      const b=$(k), dt=k==='delta';
      b.innerHTML=(dt?'<em>Δt</em>':'<b>'+k.toUpperCase()+'</b>')+
        (blank?'—':dt?C.delta(doc):doc[k].at*doc.step)+'<small>'+doc.unit+'</small>';
      if(!dt)pressed(b,k===active);
      name(b,dt?t('measure')+' '+b.textContent:blank?k.toUpperCase():desc(k));
    }
    $('undo').disabled=!history.length;$('redo').disabled=!future.length;
    $('label').disabled=current()?.type!=='bus';
    for(const k of ['prev','next','mark','a','b','delta','edit','export','in','out','fit','percent']) $(k).disabled=blank;
    document.querySelectorAll('[data-tool]').forEach(b=>{pressed(b,b.dataset.tool===brush);b.disabled=blank});
    $('hint').textContent=blank?'':brush!=='select'?t('brush',{v:brush}):current().type==='bus'?t('busHint'):t('hint');
    $('blank').hidden=!blank;sc.hidden=blank;document.querySelector('.strip').hidden=blank;
    $('reload').hidden=blank;
    board.tabIndex=0;board.setAttribute('role','application');
    if(blank){board.innerHTML='';detail();$('percent').textContent='100%';return}
    const left=sc.scrollLeft,top=sc.scrollTop;
    layout();
    board.innerHTML=ruler()+doc.rows.map(lane).join('')+doc.links.map(annotation).join('');
    sc.scrollLeft=left;sc.scrollTop=top;detail();
    $('out').disabled=autoFit || w<=16 || zoom<=.25;$('in').disabled=!autoFit && zoom>=4;
  }
  function showCell(x=end,rowIndex=idx){
    if(!current())return;
    const offset=x*w, head=board.querySelector('.head').offsetWidth;
    if(offset<sc.scrollLeft)sc.scrollLeft=offset;
    if(offset+w+head+44>sc.clientWidth+sc.scrollLeft)sc.scrollLeft=offset+w+head+44-sc.clientWidth;
    if(rowIndex*h<sc.scrollTop)sc.scrollTop=rowIndex*h;
    if((rowIndex+1)*h+rh>sc.scrollTop+sc.clientHeight)sc.scrollTop=(rowIndex+1)*h+rh-sc.clientHeight;
  }
  function focusGrid(){if(current())board.focus({preventScroll:true})}
  function paint(v){
    change(()=>C.paint(current(),start,end,v));focusGrid();
  }
  function cursor(k,x,i=idx,follow=true){
    const r=doc.rows[i];active=k;
    doc[k]={id:r.id,at:clamp(x,0,r.cells.length)};
    if(follow){idx=i;start=end=Math.min(doc[k].at,r.cells.length-1)}
  }
  function jump(dir){
    const x=C.edge(current(),doc[active].at,dir);
    if(x===null){say(t('noEdge'));return}
    change(()=>cursor(active,x),false);showCell();focusGrid();
  }
  function setTool(key){
    brush=key;render();focusGrid();
  }
  function magnify(factor){
    if(factor==='fit'){autoFit=true;zoom=1}
    else {zoom=factor===1?1:clamp((autoFit?parseInt($('percent').textContent)/100:zoom)*factor,.25,4);autoFit=false}
    render();showCell();
  }
  function flagKey(e){
    const b=e.target.closest('[data-flag]');
    if(!b)return false;
    const k=b.dataset.flag;
    if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      const x=e.key==='Home'?0:e.key==='End'?128:doc[k].at+(e.key==='ArrowRight'?1:-1);
      change(()=>cursor(k,x,doc.rows.indexOf(C.row(doc,doc[k].id))),false);
      showCell();board.querySelector('[data-flag="'+k+'"]').focus({preventScroll:true});
    }else if(e.key==='Enter'||e.key===' '){active=k;anchors();}else return false;
    e.preventDefault();return true;
  }
  board.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||flagKey(e)||e.target!==board)return;
    const key=e.key.toLowerCase();
    if(['arrowleft','arrowright','arrowup','arrowdown','home','end'].includes(key)){
      if(key==='arrowup'||key==='arrowdown')idx+=key==='arrowup'?-1:1;
      else end=key==='home'?0:key==='end'?current().cells.length-1:end+(key==='arrowleft'?-1:1);
      normalize();if(!e.shiftKey||['arrowup','arrowdown'].includes(key))start=end;
      render();showCell();
    }else if(['0','1','x','z'].includes(key))paint(key.toUpperCase());
    else if(key==='enter')editCell();
    else if(key==='escape')setTool('select');
    else if(key==='a'||key==='b')change(()=>cursor(key,end),false);
    else if(key==='['||key===']')jump(key==='['?-1:1);
    else return;
    e.preventDefault();
  };
  document.addEventListener('keydown',e=>{
    if($('dialog').open)return;
    const k=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey)&&['z','y','s'].includes(k)){
      e.preventDefault();
      if(k==='s')download(false);else if(k==='y'||e.shiftKey)restore(future,history);else restore(history,future);
    }else if(k==='escape' && current())setTool('select');
  });
  function pos(e,element,round=false){
    const box=element.getBoundingClientRect();
    const x=(e.clientX-box.left)*C.length(doc)/box.width;
    return round?Math.round(x):Math.floor(x);
  }
  board.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    const area=e.target.closest('.plot');if(!area||area.closest('.annotation'))return;
    const old=snap();
    if(area.id==='ruler'){
      const x=pos(e,area,true), handle=e.target.closest('[data-flag]')?.dataset.flag;
      const k=handle||active;
      const i=handle?doc.rows.indexOf(C.row(doc,doc[k].id)):idx;
      drag={k,i,old,pointer:e.pointerId};
      cursor(k,handle?doc[k].at:x,i);
    }else{
      const i=Number(area.dataset.lane),x=pos(e,area);
      if(x<0||x>=doc.rows[i].cells.length)return;
      if(!e.shiftKey||idx!==i)start=x;
      end=x;idx=i;drag={i,old,pointer:e.pointerId,x};
    }
    e.preventDefault();board.setPointerCapture(e.pointerId);focusGrid();render();
  };
  board.onpointermove=e=>{
    if(!drag){
      const area=e.target.closest('[data-lane]');
      const hover=board.querySelector('.hoverCell');if(hover)hover.remove();
      if(!area){detail();return}
      const i=Number(area.dataset.lane),x=pos(e,area);
      detail(i,x,true);
      if(x>=0&&x<doc.rows[i].cells.length)area.insertAdjacentHTML('beforeend',`<div class="hoverCell" style="left:${x*w}px;width:${w}px"></div>`);
      return;
    }
    if(e.pointerId!==drag.pointer)return;
    const {i,k}=drag;
    const x=clamp(pos(e,$('ruler'),!!k),0,doc.rows[i].cells.length-(k?0:1));
    if(k?x===doc[k].at:x===end)return;
    if(k)cursor(k,x,i);else end=x;
    render();showCell();
  };
  board.onpointerleave=()=>{board.querySelector('.hoverCell')?.remove();detail()};
  board.onpointerup=e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    if(!drag.k&&brush!=='select')C.paint(current(),start,end,brush);
    remember(drag.old,!drag.k);
    // Pointer capture and the rebuilt lane remove the original browser click target.
    const single=!drag.k && brush==='select' && drag.x===end && start===end && !e.shiftKey;
    const twice=single && lastTap && lastTap.i===idx && lastTap.x===end &&
      e.timeStamp-lastTap.time<450 && Math.hypot(lastTap.cx-e.clientX,lastTap.cy-e.clientY)<5;
    lastTap=single&&!twice?{i:idx,x:end,time:e.timeStamp,cx:e.clientX,cy:e.clientY}:null;
    drag=null;render();if(twice)editCell();
  };
  board.onpointercancel=()=>{
    if(!drag)return;
    ({doc,demo,idx,start,end,active}=drag.old);drag=null;render();
  };
  board.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.row!==undefined){idx=+b.dataset.row;normalize();render();signal(false)}
    if(b.dataset.link!==undefined)anchors(+b.dataset.link);
    if(b.dataset.flag&&e.detail===0){active=b.dataset.flag;anchors()}
  };
  const dialog=$('dialog');
  const val=id=>$(id).value;
  const num=id=>Number(val(id));
  const field=(id,label,value,max=80,type='text')=>`<label>${esc(label)}
    <input id="${id}" type="${type}" value="${esc(value)}" ${type==='number'?`min="1" max="${max}"`:`maxlength="${max}"`}></label>`;
  function pick(id,label,options,selected){
    const html=options.map(o=>{
      const [v,s]=Array.isArray(o)?o:[o,o];
      return `<option value="${esc(v)}"${v===selected?' selected':''}>${esc(s)}</option>`;
    }).join('');
    return `<label>${esc(label)}<select id="${id}">${html}</select></label>`;
  }
  const pair=(a,b)=>'<div class="pair">'+a+b+'</div>';
  const para=k=>'<p>'+esc(t(k))+'</p>';
  const check=(ok,key='bad')=>{if(!ok)throw new Error(key)};
  const range=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
  function modal(title,body,apply,remove,submit='apply'){
    $('heading').textContent=t(title);$('fields').innerHTML=body;
    $('remove').hidden=!remove;$('cancel').hidden=!apply;
    $('apply').textContent=t(apply?submit:'ok');$('error').textContent='';
    $('remove').onclick=()=>{remove();dialog.close();say(t('deleted'));focusGrid()};
    $('form').onsubmit=e=>{
      e.preventDefault();
      try{if(apply)apply()}
      catch(err){
        if(!['bad','badText'].includes(err.message))throw err;
        $('error').textContent=t(err.message);return;
      }
      dialog.close();
      if(apply)focusGrid();
    };
    say('');dialog.showModal();
    const first=$('fields').querySelector('input,select')||$('apply');
    first.focus();if(first.type==='text')first.select();
  }
  function signal(add){
    if(add && doc.rows.length>=24){say(t('full'),true);return}
    const r=add?{type:'bit',name:'SIG_'+(doc.rows.length+1),color:doc.rows.length%6,cells:[]}:current();
    const types=['bit','bus','clock'].map(k=>[k,t(k)]);
    const colors=['mint','blue','purple','amber','teal','rose'].map((k,i)=>[i,t(k)]);
    const count=r.cells.length||C.length(doc)||24;
    const body=field('signalName',t('name'),r.name)+
      pair(pick('type',t('kind'),types,r.type),pick('color',t('color'),colors,r.color))+
      field('count',t('count'),count,128,'number')+'<div id="pattern"></div><div id="extra"></div>'+
      (add?'':para('resize')+para('removeNote'));
    modal(add?'add':'edit',body,()=>{
      const name=val('signalName'), type=val('type'), color=num('color'), n=num('count');
      check(C.text(name,80),'badText');check(range(n,1,128));
      let cells;
      if(type==='clock' && (add||val('regen')==='yes')){
        const high=num('hi'),low=num('lo');check(range(high,1,128)&&range(low,1,128));
        cells=C.clock(n,high,low,val('firstLevel')==='1');
      }else{
        const init=val('initial');check(C.text(init,32),'badText');
        cells=Array.from({length:n},(_,i)=>r.cells[i]??init);
      }
      const id=add?Array.from({length:25},(_,i)=>i+1).find(i=>!C.row(doc,i)):r.id;
      change(()=>{
        const entry={id,name,type,color,cells};
        if(add){doc.rows.push(entry);idx=doc.rows.length-1;start=end=0}
        else doc.rows[idx]=entry;
        C.repair(doc);
      });showCell();
    }, add?null:()=>change(()=>{doc.rows.splice(idx,1);C.repair(doc)}),add?'add':'apply');
    $('type').disabled=!add;
    function extra(){
      const type=val('type');
      if(type==='clock' && (add||val('regen')==='yes')){
        $('extra').innerHTML=pair(field('hi',t('highTime'),1,128,'number'),field('lo',t('lowTime'),1,128,'number'))+
          pick('firstLevel',t('first'),['0','1'],'0')+para('clockNote');
      }else{
        const label=t(add?'initial':'fill');
        $('extra').innerHTML=type==='bus'?field('initial',label,add?'0x00':r.cells.at(-1),32)+para('busNote'):
          pick('initial',label,['0','1','X','Z'],add?'0':r.cells.at(-1));
      }
    }
    $('pattern').hidden=add||r.type!=='clock';
    if(!$('pattern').hidden){
      $('pattern').innerHTML=pick('regen',t('regenerate'),[['keep',t('keep')],['yes',t('generate')]],'keep');
      $('regen').onchange=extra;
    }
    $('type').onchange=extra;extra();
  }
  function editCell(){
    const r=current(),bus=r.type==='bus',v=r.cells[end];
    const title=bus?'busLabel':'cellValue';
    modal(title,`<p>${esc(r.name)} · ${t('range',{start:Math.min(start,end)+1,end:Math.max(start,end)+1})}</p>`+
      (bus?field('input',t(title),v,32)+para('busNote'):pick('input',t(title),['0','1','X','Z'],v)),()=>{
        check(C.text(val('input'),32),'badText');paint(val('input'));
      });
  }
  function anchors(index){
    const editing=Number.isInteger(index), link=editing||index==='add';
    if(index==='add'&&doc.links.length>=12){say(t('maxLinks'),true);return}
    const m=editing?doc.links[index]:doc;
    function line(k){
      const key=k.toUpperCase(),p=m[k],r=C.row(doc,p.id);
      return pair(pick('source'+k,t('anchor',{key}),doc.rows.map((r,i)=>[r.id,(i+1)+' · '+r.name]),p.id).replace('<label>','<label class="wide">'),
        field('at'+k,t('at',{n:r.cells.length}),p.at,r.cells.length,'number').replace('min="1"','min="0"'));
    }
    const body=(link?field('linkName',t('link'),editing?m.label:'Δt '+(doc.links.length+1),48):'')+
      line('a')+line('b')+'<output id="interval"></output>'+para(link?'linkNote':'position');
    modal(editing?'editLink':link?'mark':'cursors',body,()=>{
      const point=k=>{
        const id=num('source'+k),at=num('at'+k);
        check(val('at'+k)!==''&&range(at,0,C.row(doc,id).cells.length));return {id,at};
      };
      const a=point('a'),b=point('b');
      if(link)check(C.text(val('linkName'),48),'badText');
      change(()=>{
        if(editing)doc.links[index]={label:val('linkName'),a,b};
        else {
          doc.a=a;doc.b=b;
          if(link)C.pin(doc,val('linkName'));
        }
      },link);
      if(link)sc.scrollTop=rh+h*doc.rows.length+lh*(editing?index+1:doc.links.length)-sc.clientHeight;
      else showCell(doc[active].at,doc.rows.indexOf(C.row(doc,doc[active].id)));
    },editing?()=>change(()=>doc.links.splice(index,1)):null);
    function update(){
      const valid=['a','b'].every(k=>val('at'+k)!==''&&range(num('at'+k),0,+$('at'+k).max));
      $('interval').textContent='Δt  '+(valid?time(Math.abs(num('ata')-num('atb'))):'—');
    }
    for(const k of ['a','b']){
      $('source'+k).onchange=()=>{
        const n=C.row(doc,num('source'+k)).cells.length,el=$('at'+k);
        el.max=n;el.value=Math.min(+el.value,n);
        el.parentNode.firstChild.nodeValue=t('at',{n});update();
      };
      $('at'+k).oninput=update;
    }
    update();
  }
  function help(keys){
    const pairs=['← ↑ ↓ →  + Shift','Home / End','0 1 X Z / Enter','A / B','[ / ]','Ctrl / ⌘ + Z / ⇧ Z','Esc'];
    modal(keys?'keys':'help',keys?para('keyIntro')+'<ul>'+pairs.map((s,i)=>'<li><kbd>'+s+'</kbd> '+t('key'+(i+1))+'</li>').join('')+'</ul>':
      ['scope','help1','help2','help3'].map(para).join(''));
  }
  function download(svg){
    try{
      const content=svg?C.svg(doc,lang):JSON.stringify(doc,null,2)+'\n';
      const blob=new Blob([content],{type:svg?'image/svg+xml;charset=utf-8':'application/json'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);
      a.download='LXTimelineLapwing'+(svg?'.svg':'.json');
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),20000);
      say(t(svg?'exported':'saved'));
    }catch{say(t('failed'),true)}
  }
  $('file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    $('open').disabled=true;say(t('loading'),false,true);
    try{
      if(file.size>1048576)throw new Error('Size');
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      replace(C.parse(raw));say(t('opened'));
    }catch{say(t('invalid'),true)}finally{$('open').disabled=false}
  };
  function language(next){
    lang=next;say('');translate();render();
    try{localStorage.setItem(pref,lang)}catch{say(t('language'))}
  }
  const load=()=>replace(C.sample(),true);
  const events={
    en:()=>language('en'),zh:()=>language('zh-CN'),new:()=>replace(C.blank(t('untitled'))),
    reload:load,example:load,help:()=>help(false),keys:()=>help(true),
    save:()=>download(false),export:()=>download(true),open:()=>$('file').click(),
    undo:()=>restore(history,future),redo:()=>restore(future,history),
    prev:()=>jump(-1),next:()=>jump(1),label:editCell,
    first:()=>signal(true),add:()=>signal(true),edit:()=>signal(false),
    rename:()=>modal('rename',field('title',t('title'),doc.title,96),()=>{
      check(C.text(val('title'),96),'badText');change(()=>doc.title=val('title'));
    }),
    scale:()=>modal('scale',pair(field('step',t('step'),doc.step,9999,'number'),pick('unit',t('unit'),C.units,doc.unit))+para('resizeTip'),()=>{
      check(range(num('step'),1,9999));change(()=>{doc.step=num('step');doc.unit=val('unit')});
    }),
    mark:()=>anchors('add'),delta:()=>anchors(),in:()=>magnify(1.25),out:()=>magnify(.8),
    percent:()=>magnify(1),fit:()=>magnify('fit'),close:()=>dialog.close(),cancel:()=>dialog.close()
  };
  for(const [id,fn] of Object.entries(events))$(id).onclick=fn;
  for(const k of ['a','b'])$(k).onclick=()=>{
    active=k;render();say(t('active',{key:k.toUpperCase()}));
  };
  document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
  let nextFrame;
  window.addEventListener('resize',()=>{
    cancelAnimationFrame(nextFrame);nextFrame=requestAnimationFrame(()=>{render();showCell()});
  });
  translate();render();
})();
