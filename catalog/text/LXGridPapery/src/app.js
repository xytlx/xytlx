(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const key = 'LXGridPapery.language';
  const language = value => value === 'zh-CN' ? value : 'en';
  let lang = 'en';
  try { lang = language(localStorage.getItem(key)); } catch {}
  const t = (k,args={}) => messages[lang][k].replace(/\{(\w+)\}/g,(_,a)=>args[a]);
  const pressed = (id,on) => $(id).setAttribute('aria-pressed',String(on));
  const label = (node,s) => {
    node.setAttribute('aria-label',s);
    if (node.tagName==='BUTTON') node.title=s;
  };
  const text = (node,s) => {
    node.textContent = s;
    if (node.dataset.i) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      const use = document.createElementNS(svg.namespaceURI,'use');
      svg.setAttribute('class','i');
      svg.setAttribute('aria-hidden','true');
      use.setAttribute('href','#i-'+node.dataset.i);
      svg.append(use);
      node.prepend(svg);
    }
  };
  for (const node of document.querySelectorAll('[data-i]:not([data-t])')) {
    const children = [...node.childNodes];
    text(node,'');
    node.append(...children);
  }

  const palettes = {
    ocean:['#89B6CE','#347CA7'], jade:['#8FC7B5','#197966'], slate:['#B2BCC5','#526376'],
    berry:['#C5AEDF','#8456B8'], iris:['#B2ADD8','#7061BB']
  };
  const presets = {
    paper:{a4:['A4',297,210],a3:['A3',420,297],a5:['A5',210,148],a6:['A6',148,105],
      letter:['US Letter',279.4,215.9],legal:['US Legal',355.6,215.9]},
    board:{wide:['1920 × 1080',1920,1080],small:['1280 × 720',1280,720],
      tablet:['1600 × 1200',1600,1200],large:['3840 × 2160',3840,2160],tile:['512 × 512',512,512]}
  };
  const fields = ['w','h','gap','margin','every','minor','major'];
  const limits = {w:[8,1200],h:[8,1200],gap:[0.5,300],margin:[0,600],minor:[0.05,2.5],major:[0.05,2.5]};
  const fmt = n => Number.isFinite(n) ? String(+n.toFixed(6)) : '';
  const example = board => {
    const [light,bold] = board ? palettes.jade : palettes.ocean;
    const px = n=>Grid.mm(n,'px');
    return board ?
      {unit:'px', preset:'wide', w:px(1920),h:px(1080),gap:px(40),margin:px(40),
        minor:px(1),major:px(2),every:5,light,bold,ppi:96} :
      {unit:'mm',preset:'a4',w:297,h:210,gap:5,margin:10,minor:0.15,major:0.3,every:5,light,bold,ppi:300};
  };
  const work = {paper:example(false), board:example(true)};
  let mode = 'paper', state = work.paper, sheet, pixels, zoom=1, blue=true, busy=false;
  let notice=null, timer, problem=null;
  const queue = [];
  const display = n => fmt(Grid.units(n,state.unit));
  const dimensions = p => p.join(' × ')+' px';
  const settings = () => {
    const {unit,preset,ppi} = state;
    $('preset').replaceChildren(...Object.entries(presets[mode]).map(([k,[name]])=>new Option(name,k)),
      new Option(t('custom'),'custom'));
    $('preset').value=preset;
    $('unit').value=unit;
    for (const span of document.querySelectorAll('.unit')) span.textContent=unit;
    const pp = mode==='paper' ? [96,150,300,600] : [48,96,192];
    $('ppi').replaceChildren(...pp.map(n=>new Option(mode==='paper' ? n+' ppi' : n/96+'×',n)));
    $('ppi').value=String(ppi);
    for (const id of ['paper','board']) pressed(id,id===mode);
  };
  function fill() {
    settings();
    for (const id of fields) $(id).value=id==='every' ? fmt(state[id]) : display(state[id]);
    for (const id of ['light','bold']) $(id).value=state[id];
    refresh();
  }

  function feedback(k,args={},hold=false) {
    clearTimeout(timer);
    notice=k ? {k,args} : null;
    $('notice').hidden=!notice;
    $('notice').textContent=k ? t(k,args) : '';
    if (k && !hold) timer=setTimeout(()=>feedback(null),5500);
  }
  function errorMessage(code) {
    const name = {minor:'minorWidth',major:'majorWidth'}[code] || code;
    if (limits[code]) {
      const [a,b] = limits[code].map(x=>Grid.units(x,state.unit));
      return t('range',{field:t(name),low:Math.ceil(a*1e6-1e-7)/1e6,high:Math.floor(b*1e6+1e-7)/1e6,unit:state.unit});
    }
    return t(code==='every'?'interval':code);
  }
  function refresh() {
    problem=null;
    sheet=null;
    pixels=null;
    for (const id of fields) {
      $(id).removeAttribute('aria-invalid');
      $(id).classList.toggle('long',$(id).value.length>=8);
    }
    try {
      sheet = Grid.layout(state);
      pixels = Grid.raster(sheet,state.ppi);
    } catch (err) {
      if (!(err instanceof RangeError)) throw err;
      problem=err.message;
      const target={room:'margin',thick:'gap',pixels:'ppi'}[problem] || problem;
      if ($(target)) $(target).setAttribute('aria-invalid','true');
    }
    if (pixels) $('ppi').removeAttribute('aria-invalid');
    $('error').hidden=!problem;
    $('error').textContent=problem ? errorMessage(problem) : '';
    $('stage').style.visibility=sheet?'visible':'hidden';
    document.querySelector('.caption').hidden=!sheet;
    $('pixels').textContent=pixels ? dimensions(pixels) : '—';
    $('pdf').disabled=!sheet||busy;
    $('png').disabled=!pixels||busy;
    $('bundle').disabled=!queue.length||busy;
    $('add').disabled=!pixels||queue.length>=8||busy;
    const range=Math.min(state.w,state.h);
    $('slider').step=String({in:0.01,mm:0.5,px:1}[state.unit]);
    $('slider').max=display(Math.max(0,(range-state.gap)/2)) || '1';
    $('slider').value=display(state.margin) || '0';
    for (const id of ['light','bold']) {
      $(id+'Text').textContent=state[id];
      $(id).parentElement.style.setProperty('--color',state[id]);
    }
    for (const [id,[light,bold]] of Object.entries(palettes)) pressed(id,light===state.light && bold===state.bold);
    pressed('blue',blue);
    pressed('white',!blue);
    $('sheet').classList.toggle('dark',blue);
    $('zoom').textContent=Math.round(zoom*100)+'%';
    $('minus').disabled=zoom<=0.5;
    $('plus').disabled=zoom>=4;
    if (sheet) {
      text($('cells'),t('cells',{x:sheet.cols,y:sheet.rows}));
      text($('pitch'),t('pitch',{n:display(sheet.gap),unit:state.unit}));
      $('wide').textContent=display(sheet.w)+' '+state.unit;
      $('tall').textContent=display(sheet.h)+' '+state.unit;
      $('viewNote').textContent=t(blue?'note':'printNote');
      label($('page'),[$('wide'),$('tall'),$('cells'),$('pitch')].map(n=>n.textContent).join(', '));
    }
    draw();
  }

  function translate() {
    document.documentElement.lang=lang;
    document.title='LXGridPapery · '+t('studio');
    pressed('en',lang==='en');
    pressed('zh',lang==='zh-CN');
    for (const node of document.querySelectorAll('[data-t]')) text(node,t(node.dataset.t));
    for (const node of document.querySelectorAll('[data-a]')) label(node,t(node.dataset.a));
    for (const id of Object.keys(palettes)) label($(id),t(id));
    settings();
    if (notice) $('notice').textContent=t(notice.k,notice.args);
    batchList();
    refresh();
  }
  function choose(next,save=true) {
    lang=language(next);
    if (save) try {localStorage.setItem(key,lang);} catch {}
    translate();
  }
  $('en').onclick=()=>choose('en');
  $('zh').onclick=()=>choose('zh-CN');
  window.addEventListener('storage',event=>{
    if (event.key===key || event.key===null) choose(event.newValue,false);
  });

  // Both raster views share coordinates. Only the inspection view boosts contrast.
  function paint(canvas,s,width,height,proof=false) {
    canvas.width=width;
    canvas.height=height;
    const ctx=canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.setTransform(width/s.w,0,0,height/s.h,0,0);
    const segments=Grid.lines(s);
    for (const heavy of [false,true]) {
      ctx.beginPath();
      for (const [x,y,x2,y2,strong] of segments) {
        if (strong===heavy) {ctx.moveTo(x,y);ctx.lineTo(x2,y2);}
      }
      const color = heavy ? s.bold : s.light;
      ctx.strokeStyle=proof ? 'color-mix(in srgb, '+color+', white '+(heavy?65:8)+'%)' : color;
      ctx.lineWidth=heavy?s.major:s.minor;
      ctx.stroke();
    }
  }
  function draw() {
    if (!sheet) return;
    const space=$('space'), stage=$('stage');
    const style=getComputedStyle(space);
    const avail=(n,a,b)=>Math.max(1,n-parseFloat(style[a])-parseFloat(style[b])-2);
    const w=avail(stage.clientWidth,'paddingLeft','paddingRight');
    const h=avail(stage.clientHeight,'paddingTop','paddingBottom');
    const scale=Math.min(w/sheet.w,h/sheet.h)*zoom;
    const x=scale*sheet.w, y=scale*sheet.h;
    const ratio=Math.min(Math.max(2,devicePixelRatio),4096/Math.max(x,y));
    $('sheet').style.width=x+'px';
    $('sheet').style.height=y+'px';
    document.querySelector('.vertical').style.width=y+'px';
    paint($('page'),sheet,Math.max(1,Math.round(x*ratio)),Math.max(1,Math.round(y*ratio)),blue);
  }
  new ResizeObserver(draw).observe($('stage'));
  function magnify(n) {
    zoom=n;
    refresh();
    for (const a of ['Left','Top']) {
      const size = a==='Left'?'Width':'Height';
      $('stage')['scroll'+a]=($('stage')['scroll'+size]-$('stage')['client'+size])/2;
    }
  }
  $('plus').onclick=()=>magnify(zoom+0.25);
  $('minus').onclick=()=>magnify(zoom-0.25);
  $('fit').onclick=()=>magnify(1);
  $('white').onclick=()=>{blue=false;refresh();};
  $('blue').onclick=()=>{blue=true;refresh();};
  for (const id of ['paper','board']) $(id).onclick=()=>{
    if (id===mode) return;
    mode=id;
    state=work[id];
    zoom=1;
    feedback(null);
    fill();
  };
  $('reset').onclick=()=>{
    state=work[mode]=example(mode==='board');
    zoom=1;
    fill();
    feedback('restored');
  };
  $('unit').onchange=e=>{state.unit=e.target.value;feedback(null);fill();};
  $('preset').onchange=e=>{
    state.preset=e.target.value;
    if (state.preset!=='custom') {
      const [,a,b]=presets[mode][state.preset];
      const dim=state.h>state.w ? [b,a] : [a,b];
      [state.w,state.h]=dim.map(n=>Grid.mm(n,mode==='board'?'px':'mm'));
    }
    feedback(null);
    fill();
  };
  $('rotate').onclick=()=>{
    [state.w,state.h]=[state.h,state.w];
    feedback(null);
    fill();
  };
  for (const id of fields) $(id).oninput=()=>{
    const n=$(id).valueAsNumber;
    state[id]=id==='every'?n:Grid.mm(n,state.unit);
    if (id==='w'||id==='h') state.preset=$('preset').value='custom';
    feedback(null);
    refresh();
  };
  $('slider').oninput=()=>{
    $('margin').value=$('slider').value;
    $('margin').oninput();
  };
  for (const id of ['light','bold']) $(id).oninput=()=>{
    state[id]=$(id).value.toUpperCase();
    feedback(null);
    refresh();
  };
  for (const [id,[light,bold]] of Object.entries(palettes)) {
    const button=document.createElement('button');
    button.id=id;
    button.style.setProperty('--a',light);
    button.style.setProperty('--b',bold);
    button.onclick=()=>{
      state.light=light;
      state.bold=bold;
      feedback(null);
      fill();
    };
    $('swatches').append(button);
  }
  $('ppi').onchange=()=>{state.ppi=+$('ppi').value;feedback(null);refresh();};

  async function png(s,[width,height]) {
    const canvas=document.createElement('canvas');
    paint(canvas,s,width,height);
    try {
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if (!blob) throw new Error('PNG');
      return new Uint8Array(await blob.arrayBuffer());
    } finally {
      canvas.width=canvas.height=0;
    }
  }
  function batchList() {
    $('badge').textContent=queue.length;
    $('empty').hidden=!!queue.length;
    $('queue').replaceChildren();
    queue.forEach(({sheet:s,pixels:p},i)=>{
      const li=document.createElement('li');
      const remove=document.createElement('button');
      remove.dataset.i='cross';
      remove.className='bare';
      text(remove,'');
      label(remove,t('remove',{n:i+1}));
      remove.disabled=busy;
      remove.onclick=()=>{
        queue.splice(i,1);
        batchList();
        refresh();
        const buttons=$('queue').querySelectorAll('button');
        (buttons[i] || buttons[i-1] || $('add')).focus();
      };
      li.append((i+1)+'.  '+dimensions(p)+' · '+t('pitch',{n:fmt(Grid.units(s.gap,s.unit)),unit:s.unit}),remove);
      $('queue').append(li);
    });
    if (!busy) $('batchStatus').textContent=!pixels?t('adjust'):queue.length===8?t('full'):'';
  }
  $('guide').onclick=()=>$('help').showModal();
  $('closeHelp').onclick=()=>$('help').close();
  $('batch').onclick=()=>{batchList();$('tray').showModal();};
  $('closeBatch').onclick=()=>$('tray').close();
  $('add').onclick=()=>{
    const count=queue.reduce((n,item)=>n+item.pixels[0]*item.pixels[1],pixels[0]*pixels[1]);
    if (count>48000000) {
      $('batchStatus').textContent=t('budget');
      return;
    }
    queue.push({sheet,pixels});
    batchList();
    refresh();
  };
  async function exportFile(type) {
    const snapshot=sheet, size=pixels;
    busy=true;
    const batch=type==='zip';
    const args={type:type.toUpperCase()};
    const name='LXGridPapery-'+(batch?'batch':type==='pdf'?fmt(snapshot.w)+'x'+fmt(snapshot.h)+'mm':size.join('x'))+'.'+type;
    feedback('working',args,true);
    if (batch) $('batchStatus').textContent=t('working',args);
    refresh();
    batchList();
    let result;
    try {
      let data;
      if (batch) {
        const files=[];
        for (const [i,item] of queue.entries()) {
          const prefix='grid-'+String(i+1).padStart(2,'0');
          files.push([prefix+'.pdf',Grid.pdf(item.sheet)],[prefix+'.png',await png(item.sheet,item.pixels)]);
        }
        data=Grid.zip(files);
      } else data=type==='pdf'?Grid.pdf(snapshot):await png(snapshot,size);
      const mime={pdf:'application/pdf',png:'image/png',zip:'application/zip'};
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([data],{type:mime[type]}));
      link.download=name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      result='done';
    } catch {
      result='failed';
    } finally {
      busy=false;
      feedback(result,{name});
      batchList();
      if (batch) $('batchStatus').textContent=t(result,{name});
      refresh();
    }
  }
  $('bundle').onclick=()=>exportFile('zip');
  $('pdf').onclick=()=>exportFile('pdf');
  $('png').onclick=()=>exportFile('png');
  fill();
  translate();
})();
