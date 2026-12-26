'use strict';
const byId=id=>document.getElementById(id);
const pageRoot=document.documentElement;
const key='LXFocusPrism.language';
let lang='en',doc,headings=[],noticeKey,theme='light';
try {lang=Prism.language(localStorage.getItem(key));} catch {}
const t=k=>Prism.messages[lang][k];
const svgNS='http://www.w3.org/2000/svg';
const lines={
  book:'M12 6Q7 3 2 4V19Q7 18 12 21Q17 18 22 19V4Q17 3 12 6V21',
  back:'M20 12H4M11 5L4 12L11 19',folder:'M3 18V5H10L12 8H21V11M3 19H19L22 11H6Z',
  puzzle:'M4 4H10C8 -1 16 -1 14 4H20V10C25 8 25 16 20 14V20H14C16 15 8 15 10 20H4V14C9 16 9 8 4 10Z',
  toc:'M4 6H5M4 12H5M4 18H5M9 6H21M9 12H21M9 18H21',
  chevron:'M6 9L12 15L18 9',moon:'M20 15A9 9 0 0 1 9 4A9 9 0 1 0 20 15Z',
  sun:'M12 7A5 5 0 1 0 12 17A5 5 0 1 0 12 7M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5',
  selection:'M3 8V3H8M16 3H21V8M21 16V21H16M8 21H3V16M8 9H16M8 13H14M8 17H12',
  reset:'M4 10A8 8 0 1 1 6 18M4 4V10H10',close:'M6 6L18 18M18 6L6 18',
  toggle:'M8 5H16A7 7 0 0 1 16 19H8A7 7 0 0 1 8 5M16 9A3 3 0 1 0 16 15A3 3 0 1 0 16 9'
};
for(const icon of document.querySelectorAll('i[data-icon]')){
  const svg=document.createElementNS(svgNS,'svg');
  const path=document.createElementNS(svgNS,'path');
  path.setAttribute('d',lines[icon.dataset.icon]);
  svg.setAttribute('viewBox','0 0 24 24');
  svg.append(path);icon.setAttribute('aria-hidden','true');icon.append(svg);
}
const paper=byId('paper'),desk=document.querySelector('.desk');
function notify(k){
  noticeKey=k;
  byId('notice').hidden=!k;
  byId('notice').textContent=k?t(k):'';
}
function localize(value,save=false) {
  lang=Prism.language(value);
  pageRoot.lang=lang;
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
  for(const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label',t(el.dataset.label));
  byId('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
  byId('en').setAttribute('aria-pressed',String(lang==='en'));
  notify(noticeKey);
  if(doc){
    if(doc.mode==='sample'){
      const pos=readAnchor();
      const chosen=selectionBlocks();
      doc.blocks=Prism.parse(sampleText[lang]);
      render();
      restoreAnchor(pos);
      if(chosen?.length) selectAgain(chosen);
    } else if(doc.error) describeError();
    else metadata();
  }
  if(typeof translateOffline==='function') translateOffline();
  if(save){
    try{localStorage.setItem(key,lang);}catch{notify('noStorage');}
  }
}
byId('en').onclick=()=>localize('en',true);
byId('zh').onclick=()=>localize('zh-CN',true);
window.addEventListener('storage',e=>{if(e.key===key) localize(e.newValue);});
function describeError(){
  byId('error').querySelector('h1').textContent=t(['empty','tooLong'].includes(doc.error)?'emptyTitle':'restrictedTitle');
  byId('error').querySelector('p').textContent=t(doc.error);
}
function present(next){
  doc=next;
  notify();
  byId('busy').hidden=true;
  document.body.dataset.ready=next.error||next.mode;
  desk.hidden=!!next.error;
  byId('error').hidden=!next.error;
  if(next.error) describeError();
  else {render();window.scrollTo(0,0);}
}
function metadata(){
  byId('mode').textContent=doc.filename||t(doc.mode);
  const raw=doc.blocks.map(b=>b.text).join(' ');
  const words=(raw.match(/[\u3400-\u9fff]|[^\s\u3400-\u9fff]+/gu)||[]).length;
  byId('length').textContent=t('duration').replace('{n}',Math.max(1,Math.ceil(words/220)));
  if(!headings.length && byId('toc').firstChild) byId('toc').firstChild.textContent=t('start');
}
function render(){
  const fragment=document.createDocumentFragment();
  const stack=[];
  headings=[];
  doc.blocks.forEach((b,i)=>{
    const kind=/^(p|h[1-6]|li|pre|blockquote)$/.test(b.kind)?b.kind:'p';
    const el=document.createElement(kind);
    el.dataset.index=i;
    el.dir='auto';
    if(kind==='pre'){
      const code=document.createElement('code');
      code.textContent=b.text;el.append(code);
    }else if(b.code?.length){
      let from=0;
      for(const [start,end] of b.code){
        const code=document.createElement('code');
        code.textContent=b.text.slice(start,end);
        el.append(b.text.slice(from,start),code);
        from=end;
      }
      el.append(b.text.slice(from));
    }else el.textContent=b.text;
    if(kind==='li'){
      const depth=Math.min(b.depth||0,stack.length,10);
      stack.length=Math.min(stack.length,depth+1);
      const tag=b.list==='ol'?'ol':'ul';
      if(stack[depth]?.localName!==tag){
        const parent=depth?stack[depth-1].lastElementChild:fragment;
        const list=document.createElement(tag);
        if(tag==='ol' && b.start) list.start=b.start;
        parent.append(list);stack[depth]=list;
      }
      stack[depth].append(el);
    }else{
      stack.length=0;
      if(kind.startsWith('h')){
        el.tabIndex=-1;
        headings.push(el);
      }
      fragment.append(el);
      if(doc.mode==='sample' && i===0) fragment.append(landscape());
    }
  });
  paper.replaceChildren(fragment);
  const toc=byId('toc');
  toc.replaceChildren();
  for(const el of headings.length?headings:[paper]){
    const button=document.createElement('button');
    button.textContent=el===paper?t('start'):el.textContent;
    if(/^H[3-6]$/.test(el.tagName)) button.className='sub';
    button.onclick=()=>{
      if(document.body.clientWidth<=940) byId('indexDetails').open=false;
      el.focus({preventScroll:true});
      if(el===paper || el===paper.firstElementChild) window.scrollTo(0,0);
      else el.scrollIntoView({block:'start'});
      track();
    };
    toc.append(button);
  }
  metadata();
  requestAnimationFrame(track);
}
function readAnchor(){
  if(scrollY<12) return;
  const block=[...paper.querySelectorAll('[data-index]')].find(el=>el.getBoundingClientRect().bottom>95);
  if(block) return [block.dataset.index,block.getBoundingClientRect().top];
}
function restoreAnchor(at){
  if(at){
    const el=paper.querySelector('[data-index="'+at[0]+'"]');
    if(el) window.scrollBy(0,el.getBoundingClientRect().top-at[1]);
  }
}
function track(){
  if(!doc || doc.error) return;
  const extent=document.documentElement.scrollHeight-innerHeight;
  const progress=extent<=0?100:Math.min(100,Math.round(scrollY*100/extent));
  byId('percent').textContent=progress+'%';
  byId('fill').style.width=progress+'%';
  let active=0;
  headings.forEach((el,i)=>{if(el.getBoundingClientRect().top<=145) active=i;});
  if(progress===100 && extent>1) active=Math.max(0,headings.length-1);
  const nav=byId('toc');
  const current=nav.children[active];
  if(current && !current.hasAttribute('aria-current')){
    nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
    current.setAttribute('aria-current','location');
    if(current.offsetTop<nav.scrollTop || current.offsetTop+current.offsetHeight>nav.scrollTop+nav.clientHeight)
      nav.scrollTop=current.offsetTop-32;
  }
}
function restyle(){
  const at=readAnchor();
  const size=+byId('size').value;
  for(const id of ['size','spacing','width']){
    const input=byId(id);
    const value=input.value+(id==='spacing'?'':'px');
    byId(id+'Value').textContent=value;
    pageRoot.style.setProperty('--'+id,value);
    input.style.setProperty('--fraction',100*(input.value-input.min)/(input.max-input.min)+'%');
  }
  byId('smaller').disabled=size<=14;
  byId('larger').disabled=size>=32;
  paper.dataset.family=byId('family').value;
  pageRoot.dataset.theme=theme;
  for(const id of ['light','dark']) byId(id).setAttribute('aria-pressed',String(theme===id));
  restoreAnchor(at);
  track();
}
for(const id of ['size','spacing','width','family']) byId(id).oninput=restyle;
for(const id of ['light','dark']) byId(id).onclick=()=>{theme=id;restyle();};
byId('smaller').onclick=()=>{byId('size').stepDown();restyle();};
byId('larger').onclick=()=>{byId('size').stepUp();restyle();};
byId('reset').onclick=()=>{
  for(const id of ['size','spacing','width']) byId(id).value=byId(id).defaultValue;
  byId('family').value='serif';theme='light';restyle();
};
let compact;
function arrange(){
  const narrow=document.body.clientWidth<=940;
  if(compact===narrow) return;
  compact=narrow;
  for(const id of ['styles','indexDetails']) byId(id).open=!narrow;
}
new ResizeObserver(arrange).observe(document.body);
addEventListener('scroll',track,{passive:true});
addEventListener('resize',track);
arrange();localize(lang);restyle();
