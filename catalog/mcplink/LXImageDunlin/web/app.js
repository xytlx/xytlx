const $=id=>document.getElementById(id);
const icons={
  folder:'M3 19V5h7l2 3h9v3M3 19l3-8h16l-3 8z',
  paste:'M8 5H4v16h16V5h-4M8 3h8v5H8zm0 10h8m-8 4h5',
  language:'M2 5h12M8 2v3M5 8q1 5 8 8M12 5Q10 14 3 17m9 4 5-12 5 12m-8-4h6',
  clear:'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7',
  film:'M3 4h18v16H3zM7 4v16M17 4v16M3 9h4m-4 6h4m10-6h4m-4 6h4',
  close:'M6 6l12 12M18 6 6 18',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  archive:'M3 4h18v5H3zM5 9v11h14V9m-9 5h4',
  document:'M5 3h10l4 4v14H5zm9 0v5h5M9 12h6m-6 4h5',
  link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  check:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM7 12l3 3 7-7',
  lock:'M5 10h14v11H5zm3 0V7a4 4 0 0 1 8 0v3m-4 4v3',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',prev:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',
  expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',collapse:'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6',
  alert:'M12 2 2 21h20zM12 9v5m0 3v.1'
};
function icon(name) {
  const ns='http://www.w3.org/2000/svg', el=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
  for(const [attr,val] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
    'stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) el.setAttribute(attr,val);
  path.setAttribute('d',icons[name]);el.append(path);return el;
}
let lang='en';
try { if(localStorage.getItem('dunlin.lang')==='zh-CN') lang='zh-CN'; } catch {}
const t=k=>messages[lang][k];
const pad=n=>String(n).padStart(2,'0');
const blank=()=>({images:[],issues:[],records:0,candidates:0});
let state=blank(),pos=0,scale=1,mode='',origin='',busy=false,urls=[],toastTimer;
function toast(key) {
  clearTimeout(toastTimer);$('toast').hidden=false;$('toast').textContent=t(key);
  toastTimer=setTimeout(()=>$('toast').hidden=true,3000);
}
function label(el) {
  const {label,only,icon:mark}=el.dataset;
  if (only) { el.title=t(only);el.setAttribute('aria-label',t(only)); }
  el.replaceChildren();
  if(mark) el.append(icon(mark));
  if(label) el.append(t(label));
}
function translate() {
  document.documentElement.lang=lang;
  document.title=t('subtitle')+' · LXImageDunlin';
  for (const el of document.querySelectorAll('[data-label],[data-only]')) label(el);
  $('find').append(Object.assign(document.createElement('kbd'),{textContent:'Alt /'}));
  $('open').title=t('emptyBody');
  $('path').title=t('pathNote');
  $('input').placeholder='{"result":{"content":[{"type":"image","mimeType":"image/png","data":"…"}]}}';
  refresh();
}
function switchLang() {
  lang=lang==='en'?'zh-CN':'en';
  $('toast').hidden=true;
  translate();
  try {localStorage.setItem('dunlin.lang',lang);} catch {toast('offline');}
}
function showSize(n) {
  if(n<1024) return n+' B';
  return n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(2)+' MiB';
}
function zoom(factor) {
  const im=state.images[pos];
  scale=Math.min(8,Math.max(.25,factor));
  $('fit').textContent=scale===1?t('fit'):Math.round(scale*100)+'%';
  $('fit').title=t('fit');
  $('zoomOut').disabled=!im || scale<=.25 || busy;
  $('zoomIn').disabled=!im || scale>=8 || busy;
  if(!im) return;
  const box=$('surface'),css=getComputedStyle(box);
  const w=box.clientWidth-2*parseFloat(css.paddingLeft), h=box.clientHeight-2*parseFloat(css.paddingTop);
  const size=Math.min(w/im.width,h/im.height)*scale;
  $('photo').style.width=Math.max(1,Math.round(im.width*size))+'px';
  $('photo').style.height=Math.max(1,Math.round(im.height*size))+'px';
  box.scrollTo((box.scrollWidth-box.clientWidth)/2,(box.scrollHeight-box.clientHeight)/2);
}
function toggleExpand() {
  const open=$('viewer').classList.toggle('expanded');
  $('expand').dataset.icon=$('expand').dataset.only=open?'collapse':'expand';
  label($('expand'));
  for (const el of document.querySelectorAll('header,.intro,aside,footer')) el.inert=open;
  document.body.style.overflow=open?'hidden':'';
  $('expand').focus();
}
function problem(code){return t(code==='dimensions'?'dimensionError':code);}
function refresh() {
  const {images,issues,records}=state, im=images[pos], count=images.length;
  $('viewer').setAttribute('aria-busy',String(busy));
  $('source').textContent=busy?t('busy'):mode==='sample'?'alpine-session.jsonl':mode==='paste'?t('pasted'):origin;
  $('source').title=$('source').textContent;
  $('summary').textContent=busy||!mode?'':records+' '+t(records===1?'recordOne':'records')+'  ·  '+count+' '+t(count===1?'imageOne':'images');
  $('badge').hidden=!mode;
  $('badge').classList.toggle('own',mode!=='sample');
  $('badge').textContent=mode==='sample'?t('demo'):t('own');
  $('issues').hidden=!issues.length || busy;
  $('issues').replaceChildren(icon('alert'),t('issues')+' ('+issues.length+')');
  $('empty').hidden=!!im;
  $('emptyTitle').textContent=t(busy?'busy':mode?'failed':'emptyTitle');
  $('reason').textContent=busy?'':issues.length?problem(issues[0].code):t('emptyBody');
  $('retry').hidden=busy;
  $('filename').textContent=im?.file || '—';
  $('counter').textContent=pad(count?pos+1:0)+' / '+pad(count);
  $('photo').hidden=!im;
  if (im) {
    if ($('photo').getAttribute('src')!==urls[pos]) $('photo').src=urls[pos];
    $('photo').alt=t('show')+' '+im.index+' · '+im.file;
  } else $('photo').removeAttribute('src');
  $('valid').hidden=!im;
  $('format').textContent=im?(im.mimeType==='image/webp'?'WebP':im.mimeType.slice(6).toUpperCase()):'—';
  $('dimensions').textContent=im?im.width+' × '+im.height+' px':'—';
  $('bytes').textContent=im?showSize(im.size):'—';
  $('bytes').title=im?im.size+' B':'';
  for (const key of ['record','line','block']) $(key).textContent=im?.[key]??'—';
  $('path').textContent=im?'content['+(im.block-1)+']  /  '+im.mimeType:'—';
  for (const id of ['fit','expand','all','save']) $(id).disabled=!im || busy;
  for (const id of ['open','paste','sample','clear']) $(id).disabled=busy;
  for (const id of ['prev','next']) $(id).hidden=count<2;
  $('manifest').disabled=!mode||busy;
  for(const [i,button] of [...$('strip').children].entries()) {
    button.setAttribute('aria-label',t('show')+' '+images[i].index);
    button.setAttribute('aria-pressed',String(i===pos));
  }
  zoom(scale);
}
function select(i) {
  if(!state.images.length || busy) return;
  pos=(i+state.images.length)%state.images.length;
  scale=1; refresh();
  const target=$('strip').children[pos];
  if ($('strip').contains(document.activeElement)) target.focus({preventScroll:true});
  target.scrollIntoView({block:'nearest',inline:'nearest'});
}
function reset() {
  if($('viewer').classList.contains('expanded')) toggleExpand();
  urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
  state=blank();scale=1;pos=0;mode='';origin='';
  $('strip').replaceChildren();$('toast').hidden=true;
}
async function checkDecode(im) {
  const img=new Image(), url=URL.createObjectURL(new Blob([im.bytes],{type:im.mimeType}));
  try {
    img.src=url;await img.decode();
    if (!img.naturalWidth || !img.naturalHeight) throw new Error();
    urls.push(url);
  } catch { URL.revokeObjectURL(url);throw new Error('decode'); }
}
async function load(kind,file) {
  if(busy) return;
  if(kind==='sample' && mode && mode!=='sample' && !confirm(t('confirmSample'))) return;
  reset();busy=true;refresh();
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  try {
    if(file && file.size>Dunlin.limits.input) throw new Error('limit');
    const source=file?new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()):
      kind==='sample'?sampleResult():$('input').value;
    state=await Dunlin.scan(source,checkDecode);
  } catch(e) {
    reset();
    state.issues=[{code:e.message==='limit'?'limit':'read'}];
  }
  origin=file?.name||'';mode=kind;
  state.images.forEach((im,i)=>{
    const button=document.createElement('button'),thumb=new Image();
    thumb.src=urls[i];thumb.alt='';button.title=im.file;
    button.append(thumb,Object.assign(document.createElement('span'),{textContent:pad(im.index)}));
    button.onclick=()=>select(i);$('strip').append(button);
  });
  busy=false;refresh();
}
function save(blob,name) {
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  toast('started');
}
const reportBytes=()=>new TextEncoder().encode(JSON.stringify(Dunlin.manifest(state),null,2)+'\n');
function info(key) {
  $('infoTitle').textContent=t(key);$('infoText').replaceChildren();
  const add=txt=>$('infoText').append(Object.assign(document.createElement('p'),{textContent:txt}));
  if(key==='help') {
    for(let i=1;i<=5;i++) add(t('guide'+i));
    add('LXImageDunlin 0.1.0 · MIT · © 2026 xytlx');
  } else {
    for(const issue of state.issues.slice(0,100)) {
      const place=['record','line','block'].filter(k=>issue[k]).map(k=>t(k)+' '+issue[k]);
      add([...place,problem(issue.code)].join(' · '));
    }
    if(state.issues.length>100) add(t('more'));
  }
  $('info').showModal();$('info').scrollTop=0;
}
function matches() {
  const query=$('query').value.toLowerCase().trim();
  $('hits').replaceChildren();
  for(const target of document.querySelectorAll('header button, main button[id]')) {
    if(target.disabled||target.inert||target.closest('[inert]')||!target.getClientRects().length) continue;
    const name=target.title && !target.dataset.label?target.title:target.id==='fit'?t('fit'):target.innerText;
    if (!name.toLowerCase().includes(query)) continue;
    const b=document.createElement('button'); b.textContent=name;
    b.onclick=()=>{ $('search').close(); target.focus(); };
    $('hits').append(b);
  }
  if(!$('hits').childElementCount) $('hits').textContent=t('noMatch');
}
function search() {
  $('query').value='';matches();$('search').showModal();$('query').focus();
}
$('query').oninput=matches;
$('query').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('hits').querySelector('button')?.click();}};
$('find').onclick=search;
$('help').onclick=()=>info('help');
$('issues').onclick=()=>info('issues');
$('language').onclick=$('editorLang').onclick=switchLang;
$('prev').onclick=()=>select(pos-1);$('next').onclick=()=>select(pos+1);
$('zoomIn').onclick=()=>zoom(scale*1.5);$('zoomOut').onclick=()=>zoom(scale/1.5);
$('fit').onclick=()=>zoom(1);$('expand').onclick=toggleExpand;
$('open').onclick=()=>$('file').click();
$('file').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file) load('file',file);};
$('paste').onclick=$('retry').onclick=()=>{$('editor').showModal();$('input').focus();};
$('sample').onclick=()=>load('sample');
$('clear').onclick=()=>{
  if((mode && mode!=='sample'||$('input').value) && !confirm(t('confirm'))) return;
  reset();$('input').value='';refresh();
};
$('extract').onclick=()=>{$('editor').close();load('paste');};
$('save').onclick=()=>{const im=state.images[pos];save(new Blob([im.bytes],{type:im.mimeType}),im.file);};
$('manifest').onclick=()=>save(new Blob([reportBytes()],{type:'application/json'}),'manifest.json');
$('all').onclick=()=>save(archive([...state.images.map(im=>[im.file,im.bytes]),['manifest.json',reportBytes()]]),'dunlin-images.zip');
for(const button of document.querySelectorAll('[data-close]')) button.onclick=()=>button.closest('dialog').close();
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>{
  e.preventDefault();
  if(!document.querySelector('dialog[open]') && e.dataTransfer.files.length===1) load('file',e.dataTransfer.files[0]);
});
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')) return;
  if(e.altKey && e.code==='Slash'){e.preventDefault();search();return;}
  if(e.altKey||e.ctrlKey||e.metaKey) return;
  if(e.key==='Escape' && $('viewer').classList.contains('expanded')) toggleExpand();
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();select(pos+(e.key==='ArrowLeft'?-1:1));
  }
});
new ResizeObserver(()=>zoom(scale)).observe($('surface'));
document.querySelector('[data-mark]').append(icon('film'));
translate();
load('sample');
