const symbols = {
  puzzle:'M4 4h5a3 3 0 1 1 6 0h5v6a3 3 0 1 0 0 6v4h-6a3 3 0 1 0-6 0H4v-6a3 3 0 1 0 0-6Z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.3Q12 12.4 12 14 M12 17v.2',
  exit:'M5 5l14 14M19 5L5 19',
  paste:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 12h8m-8 4h5',
  folder:'M3 19V5h7l2 3h9v3M3 19l3-8h16l-3 8z',
  refresh:'M3 4v6h6M4 9a9 9 0 1 1 0 7',
  pick:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5M9 9l8 3-4 1-1 4z',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6',
  pen:'M5 15 17 3l4 4L9 19l-5 1zM14 6l4 4',
  crop:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M10 4h4v16h-4z',
  copy:'M8 8h12v13H8zM15 5V3H3v13h2',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  toggle:'M7 6h10a6 6 0 1 1 0 12H7A6 6 0 1 1 7 6 M17 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6'
};
function symbol(key) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  for(const [name,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.75,
      'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) svg.setAttribute(name,value);
  path.setAttribute('d',symbols[key]);svg.append(path);
  return svg;
}

function workbench(root,initial,options) {
  const $=id=>root.getElementById(id);
  const app=$('app'), grid=$('grid'), surface=$('surface'), out=$('output');
  const cell=10, high=30, xPad=16, yPad=10;
  let language=options.lang, model, source, sel, crop, timer, pending;
  let dragging, pointerFrame, renderFrame, alive=true;
  const t=(key,fields={})=>messages[language][key].replace(/\{(\w+)\}/g,(_,field)=>fields[field]);
  const clamp=(n,max)=>Math.min(max,Math.max(1,n));
  const element=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  function notice(key,kind='ok'){
    clearTimeout(timer);
    const el=$('notice');
    el.hidden=!key;el.dataset.kind=kind;el.textContent=key?t(key):'';
    if(key && kind!=='busy')timer=setTimeout(()=>el.hidden=true,kind==='error'?6500:3000);
  }
  function translate(lang){
    if(app.lang===lang&&language===lang&&model)return;
    language=lang==='zh-CN'?'zh-CN':'en';
    app.lang=language;
    if(!options.web){
      document.documentElement.lang=language;
      document.title='LXColumnIlex · '+t('select');
    }
    for(const el of app.querySelectorAll('[data-t],[data-icon]')){
      if(el.dataset.t) el.textContent=t(el.dataset.t);
      if(el.dataset.icon) {
        el.querySelector('svg')?.remove();
        el.prepend(symbol(el.dataset.icon));
      }
    }
    for(const el of app.querySelectorAll('[data-label]'))el.setAttribute('aria-label',t(el.dataset.label));
    $('en').setAttribute('aria-pressed',language==='en');
    $('zh').setAttribute('aria-pressed',language==='zh-CN');
    $('editor').title=t('editor');
    if(model)update();
    notice();
  }
  for(const [id,lang] of [['en','en'],['zh','zh-CN']])$(id).onclick=()=>{
    translate(lang);options.remember(lang);
  };

  // Only paint the visible cells. All geometry is in CSS pixels before zoom.
  function paint(){
    if(!model||!alive)return;
    const {rows,width}=model;
    const {left,right,top,bottom}=ColumnEngine.bounds(sel);
    const sx=grid.scrollLeft, sy=grid.scrollTop;
    const first=Math.max(0,Math.floor((sy-yPad)/high));
    const last=Math.min(rows.length,first+Math.ceil(grid.clientHeight/high)+2);
    const x0=Math.max(0,Math.floor((sx-xPad)/cell));
    const x1=x0+Math.ceil(grid.clientWidth/cell)+2;
    const lines=document.createDocumentFragment(), ticks=document.createDocumentFragment(), nums=document.createDocumentFragment();
    for(let j=x0;j<x1;j++){
      const x=xPad+(j+.5)*cell-sx, active=j>=left-1&&j<right;
      const major=j===0||(j+1)%5===0;
      const tick=element('i',undefined,(major?'major ':'')+(active?'active':''));
      tick.style.left=x+'px';ticks.append(tick);
      if(major){
        const label=element('span',j+1,active?'active':'');
        label.style.left=x-18+'px';ticks.append(label);
      }
    }
    for(let i=first;i<last;i++){
      const row=rows[i], active=i>=top-1&&i<bottom;
      const num=element('div',i+1,active?'active':'');
      num.style.top=yPad+i*high-sy+'px';nums.append(num);
      const sample=source.key==='sample';
      const line=element('div',undefined,sample&&!i?'row sampleHeader':'row');
      const start=row[x0]===''?x0-1:x0;
      line.style.top=i*high+'px';line.style.left=start*cell+'px';
      for(let j=start;j<Math.min(x1,row.length);j++){
        if(row[j]==='')continue;
        const wide=row[j+1]==='';
        let cls='';
        if(sample&&i) {
          if(j<10||j>=59)cls='soft';
          if(j>=50&&j<56)cls=row[50]==='O'?'good':'warn';
        }
        if(active && j+(wide?1:0)>=left-1&&j<right)cls='inside';
        const glyph=element('span',row[j],cls);
        glyph.style.width=(wide?2:1)*cell+'px';line.append(glyph);
      }
      lines.append(line);
    }
    $('numbers').replaceChildren(nums);$('ruler').replaceChildren(ticks);$('cells').replaceChildren(lines);
    surface.style.width=width*cell+'px';surface.style.height=rows.length*high+'px';
    Object.assign($('rect').style,{left:(left-1)*cell+'px',top:(top-1)*high+'px',
      width:(right-left+1)*cell+'px',height:(bottom-top+1)*high+'px'});
  }
  function schedule(){
    cancelAnimationFrame(renderFrame);renderFrame=requestAnimationFrame(paint);
  }
  function update(){
    const {rows,width}=model;
    const {left,right,top,bottom}=ColumnEngine.bounds(sel);
    const cols=right-left+1,count=bottom-top+1;
    $('name').textContent=source.name||t(source.key);
    $('name').title=$('name').textContent;
    $('tag').hidden=source.key!=='sample';
    $('dims').textContent=t('dimensions',{rows:rows.length,cols:width});
    $('size').textContent=t('size',{rows:count,cols});
    $('pos').textContent='R '+top+'–'+bottom+'   C '+left+'–'+right;
    grid.setAttribute('aria-label',t('grid')+' '+$('pos').textContent);
    for(const [id,n] of Object.entries({x:left,u:right,y:top,v:bottom})){
      $(id).value=n;$(id).max='xu'.includes(id)?width:rows.length;
    }
    try { crop=ColumnEngine.slice(model,sel); }
    catch {crop=null;}
    out.value=crop?crop.text:'';
    $('copy').disabled=$('save').disabled=!crop;
    $('edge').hidden=!!crop&&!crop.expanded;
    $('edge').dataset.t=crop?'expanded':'hint';
    $('edge').textContent=t($('edge').dataset.t);
    schedule();
  }
  function reveal(x,y){
    const left=(x-1)*cell,top=(y-1)*high;
    if(left<grid.scrollLeft)grid.scrollLeft=left;
    if(top<grid.scrollTop)grid.scrollTop=top;
    if(left+cell+2*xPad>grid.scrollLeft+grid.clientWidth)grid.scrollLeft=left+cell+2*xPad-grid.clientWidth;
    if(top+high+2*yPad>grid.scrollTop+grid.clientHeight)grid.scrollTop=top+high+2*yPad-grid.clientHeight;
  }
  function selectAll(){
    sel={x:1,y:1,u:model.width,v:model.rows.length};update();
  }
  function use(next){
    source=next;model=next.model;
    grid.scrollTo(0,0);
    if(next.key==='sample'){
      sel={x:24,y:3,u:35,v:12};update();
    }else if(model.rows.length*model.width<=2000000)selectAll();
    else{sel={x:1,y:1,u:1,v:1};update();}
    paint();notice();
  }
  function propose(data){
    const next={...data,tab:+$('tab').value,model:ColumnEngine.layout(data.raw,+$('tab').value)};
    if(source && source.key!=='sample'&&source.raw!==next.raw){
      pending=next;$('confirm').showModal();
    }else use(next);
  }
  $('replace').onclick=()=>{use(pending);$('confirm').close();};
  $('confirm').onclose=()=>pending=null;
  $('all').onclick=()=>{selectAll();grid.focus();};
  $('tab').onchange=()=>{
    const tab=+$('tab').value;
    try{
      model=ColumnEngine.layout(source.raw,tab);
      source.model=model;sel.x=clamp(sel.x,model.width);sel.u=clamp(sel.u,model.width);
      update();notice();
    }catch{ $('tab').value=source.tab||4;notice('limit','error');return; }
    source.tab=tab;
  };
  for(const id of ['x','u','y','v'])$(id).onchange=()=>{
    const b=ColumnEngine.bounds(sel);
    sel={x:b.left,u:b.right,y:b.top,v:b.bottom};
    sel[id]=clamp(Math.trunc(+$(id).value)||1,+$(id).max);
    update();reveal(sel[id==='x'?'x':'u'],sel[id==='y'?'y':'v']);
  };
  function point(e){
    const box=surface.getBoundingClientRect();
    const zoom=box.width/surface.offsetWidth;
    return {x:clamp(Math.floor((e.clientX-box.left)/(cell*zoom))+1,model.width),
      y:clamp(Math.floor((e.clientY-box.top)/(high*zoom))+1,model.rows.length)};
  }
  function extend(e){
    const p=point(e);
    if(p.x!==sel.u||p.y!==sel.v){sel.u=p.x;sel.v=p.y;update();}
  }
  function autoScroll(){
    if(!dragging)return;
    const b=grid.getBoundingClientRect(), {clientX:x,clientY:y}=dragging;
    if(x<b.left||x>b.right||y<b.top||y>b.bottom) {
      grid.scrollBy(x<b.left?-20:x>b.right?20:0,y<b.top?-30:y>b.bottom?30:0);extend(dragging);
    }
    pointerFrame=requestAnimationFrame(autoScroll);
  }
  grid.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    grid.focus();notice();
    const {x,y}=point(e);
    if(!e.shiftKey)sel={x,y,u:x,v:y};
    else Object.assign(sel,{u:x,v:y});
    update();grid.setPointerCapture(e.pointerId);dragging=e;autoScroll();
  };
  grid.onpointermove=e=>{if(dragging&&e.pointerId===dragging.pointerId){dragging=e;extend(e);}};
  grid.onlostpointercapture=()=>{dragging=null;cancelAnimationFrame(pointerFrame);};
  grid.onscroll=schedule;
  grid.onkeydown=e=>{
    const mod=e.ctrlKey||e.metaKey;
    if(mod&&e.key.toLowerCase()==='c'){e.preventDefault();if(crop)copy();return;}
    if(mod&&e.key.toLowerCase()==='a'){e.preventDefault();selectAll();return;}
    let {u,v}=sel;
    switch(e.key){
      case 'ArrowRight':u++;break;
      case 'ArrowLeft':u--;break;
      case 'ArrowUp':v--;break;
      case 'ArrowDown':v++;break;
      case 'Home':u=1;if(mod)v=1;break;
      case 'End':u=model.width;if(mod)v=model.rows.length;break;
      default:return;
    }
    e.preventDefault();u=clamp(u,model.width);v=clamp(v,model.rows.length);
    sel=e.shiftKey?{...sel,u,v}:{x:u,y:v,u,v};update();reveal(u,v);
  };
  async function copy(){
    try{await navigator.clipboard.writeText(crop.text);notice('copied');}
    catch{out.focus();out.select();notice('blocked','error');}
  }
  $('copy').onclick=copy;
  $('save').onclick=()=>{
    const url=URL.createObjectURL(new Blob([crop.text],{type:'text/plain;charset=utf-8'}));
    try{
      const a=element('a');a.download='columns.txt';a.href=url;a.click();notice('saved');
    }catch{notice('saveFail','error');}
    finally{setTimeout(()=>URL.revokeObjectURL(url),30000);}
  };
  for(const btn of app.querySelectorAll('[data-dismiss]'))btn.onclick=()=>btn.closest('dialog').close();
  function guide(install){
    const content=$('guideContent');content.replaceChildren();
    $('guideTitle').textContent=install?t('install'):t('guideHead');
    if(install){
      content.append(element('p',t('installNote')));
      const list=element('ol');
      ['folder','toggle','puzzle','pick'].forEach((icon,i)=>{
        const li=element('li');li.append(symbol(icon),element('span',t('install'+(i+1))));list.append(li);
      });
      content.append(list);
    }else{
      for(const key of ['how','widthHead','width','outputHead','outputInfo','limit'])
        content.append(element(key.endsWith('Head')?'h3':'p',t(key)));
    }
    $('guide').showModal();
  }
  $('install').onclick=()=>guide(true);$('help').onclick=()=>guide(false);
  $('again').onclick=options.again||null;$('exit').onclick=options.exit||null;
  const resize=new ResizeObserver(schedule);resize.observe(grid);
  translate(language);propose(initial);
  return {translate,propose,notice,t,$,raw:()=>model.raw,close:()=>{
    alive=false;resize.disconnect();clearTimeout(timer);cancelAnimationFrame(renderFrame);cancelAnimationFrame(pointerFrame);
  }};
}
