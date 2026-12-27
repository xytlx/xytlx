(() => {
  'use strict';
  const $=sel=>document.querySelector(sel);
  const {ui,element:el,icon}=DunlinUI;
  const key='dunlin.language';
  let language='en';
  try{if(localStorage.getItem(key)==='zh-CN')language='zh-CN'}catch{}
  const {t,translate}=ui(language);
  const desk=$('#reader'),article=$('article'),aside=$('aside'),editor=$('#edit'),raw=$('#raw');
  const compact=matchMedia('(max-width:690px)');
  let items=[],sample=true,content='',filename='',pending='',problem='',busy=false,locked=null,frame=0;
  function toggle(open){
    aside.hidden=!open;$('#restore').hidden=open;
    if(!open)$('#restore').focus();else panel.focus();
  }
  function jump(row){
    desk.scrollTop+=row.node.getBoundingClientRect().top-desk.getBoundingClientRect().top-34;
    locked=desk.scrollTop;
    if(compact.matches)toggle(false);
    return true;
  }
  function position(i,n){
    $('#position').textContent=t('position')+' '+(i+1)+' / '+n;
    $('#now').textContent=items[i].title;$('#progress').max=n;$('#progress').value=i+1;
  }
  const panel=DunlinPanel(aside,{language,hide:()=>toggle(false),jump,position});
  function showSource(){
    $('#origin').textContent=sample?t('source'):filename||t('pasted');
    $('#origin').title=$('#origin').textContent;
    $('#sample').disabled=sample;
  }
  function compose(blocks,keep=false){
    const old=items,at=keep?panel.current:0;
    const offset=keep?old[at].node.getBoundingClientRect().top:0;
    const frag=document.createDocumentFragment();
    items=[];article.classList.toggle('example',sample);
    if(sample){
      const kicker=el('div','kicker',t('leaf')+'   /   01');frag.append(kicker);
    }
    for(const block of blocks){
      if(block.level){
        const h=keep?old[items.length].node:el('h'+block.level);
        h.textContent=block.title;h.dir='auto';frag.append(h);
        items.push({...block,node:h});
      }else{
        const p=el(block.kind==='code'?'pre':'p','',block.text);p.dir='auto';frag.append(p);
        if(sample&&items.length===1){
          const art=$('#plate').content.cloneNode(true);art.querySelector('figcaption').textContent=t('figure');
          frag.append(art);
        }
      }
    }
    article.replaceChildren(frag);
    desk.scrollTop=keep?desk.scrollTop+items[at].node.getBoundingClientRect().top-offset:0;
    locked=desk.scrollTop;showSource();panel.set(items,at,keep);
    if(keep)panel.tell('');
  }
  function setSample(keep=false){
    sample=true;content=filename='';
    compose(DunlinCore.parse(journal[language]),keep);
  }
  function error(key){
    problem=key;$('#problem').textContent=key?t(key):'';
  }
  function display(value){
    language=value==='zh-CN'?value:'en';
    document.documentElement.lang=language;
    translate(document,language);
    document.title='LXHeadingDunlin · '+t('reader');
    for(const node of document.querySelectorAll('[data-art]')){
      node.querySelector('svg')?.remove();node.prepend(icon(node.dataset.art));
    }
    panel.language(language);error(problem);
    if(sample)setSample(!!items.length);
    else{showSource();position(panel.current,items.length)}
  }
  for(const button of document.querySelectorAll('[data-lang]')){
    button.addEventListener('click',()=>{
      display(button.dataset.lang);
      try{localStorage.setItem(key,language)}catch{panel.tell('temporary')}
    });
  }
  window.addEventListener('storage',event=>{if(event.key===key)display(event.newValue)});
  function openEditor(text,name=''){
    pending=name;raw.value=text;error('');
    $('main').inert=true;$('#install').disabled=true;
    editor.show();raw.focus();
  }
  function dismiss(){
    if(raw.value!==content&&raw.value.trim()&&!confirm(t('dirty')))return;
    editor.close();
  }
  editor.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
  editor.addEventListener('close',()=>{
    $('main').inert=false;$('#install').disabled=false;
    raw.value='';$('#paste').focus();
  });
  $('#cancel').onclick=dismiss;
  $('#paste').onclick=()=>openEditor(content,filename);
  $('#openFile').onclick=()=>$('#file').click();
  function validate(text){
    try{
      const blocks=DunlinCore.parse(text);
      if(blocks.some(x=>x.level))return blocks;
      error('invalid');
    }catch{error('limit')}
    return null;
  }
  $('#file').onchange=async event=>{
    const file=event.target.files[0];event.target.value='';
    if(!file||busy)return;
    openEditor('');busy=raw.disabled=$('#apply').disabled=$('#cancel').disabled=true;
    error('reading');
    try{
      if(file.size>1048576){error('limit');return}
      const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(!editor.open)return;
      pending=file.name;raw.value=value;error('');validate(value);
    }catch{error('filesError')}
    finally{busy=raw.disabled=$('#apply').disabled=$('#cancel').disabled=false;raw.focus()}
  };
  raw.oninput=()=>{if(!busy){pending='';error('')}};
  $('#apply').onclick=()=>{
    const blocks=validate(raw.value);if(!blocks)return;
    sample=false;content=raw.value;filename=pending;
    compose(blocks);editor.close();
  };
  $('#sample').onclick=()=>$('#reset').showModal();
  $('#cancelReset').onclick=()=>$('#reset').close();
  $('#confirmReset').onclick=()=>{$('#reset').close();setSample()};
  $('#install').onclick=()=>$('#guide').showModal();
  $('#done').onclick=()=>$('#guide').close();
  $('#restore').onclick=()=>toggle(true);
  compact.addEventListener('change',()=>toggle(!compact.matches));
  desk.addEventListener('scroll',()=>{
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;if(locked!==null&&Math.abs(locked-desk.scrollTop)<1)return;
      locked=null;
      const edge=desk.getBoundingClientRect().top+Math.min(105,desk.clientHeight*.24);
      const i=Math.max(0,items.findLastIndex(r=>r.node.getBoundingClientRect().top<=edge));
      if(i!==panel.current)panel.mark(i,true);
    });
  },{passive:true});
  display(language);
  if(compact.matches){aside.hidden=true;$('#restore').hidden=false}
})();
