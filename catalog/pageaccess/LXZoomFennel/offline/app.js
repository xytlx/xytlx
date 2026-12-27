(() => {
  'use strict';
  const key='LXZoomFennel.language',root=document.querySelector('main');
  const {el,graphic,style,ui,viewer}=LXZF;
  style(document);
  let value;
  try{value=localStorage.getItem(key)}catch{}
  const view=ui(document.documentElement,value,lang=>{
    try{localStorage.setItem(key,lang)}catch{lamp.tell('here')}
  });
  window.addEventListener('storage',e=>{if(e.key===key)view.set(e.newValue)});
  const input=el(root,'input','','file');input.type='file';input.hidden=true;
  input.accept='image/png,image/jpeg,image/webp,image/gif,image/avif';
  view.label(input,'open');
  const lamp=viewer(root,view,{
    open:()=>input.click(),
    samples:()=>samples.showModal(),
    setup:()=>setup.showModal()
  });
  const setup=view.modal('setupDialog','install');
  view.text(el(setup,'p'),'offline');
  for(const k of ['guide1','guide2','guide3','guide4']){
    const row=el(setup,'div','step');graphic(row,k);view.text(el(row,'p'),k);
  }
  const samples=view.modal('samplesDialog','chooseSample');
  const drop=view.text(el(lamp.table,'div','drop'),'drop');drop.hidden=true;
  let seq=0;
  const showSample=(key,art)=>{
    seq++;lamp.set(art,art.width,art.height,null,key);samples.close();
  };
  for(const key of ['landscape','chart']){
    const art=makeArt(key);
    const btn=view.button(samples,key,null,()=>showSample(key,art),'','sampleBtn');
    const thumb=el(btn,'canvas');thumb.width=260;thumb.height=144;thumb.setAttribute('aria-hidden','true');
    thumb.getContext('2d').drawImage(art,0,0,260,144);
    view.text(el(btn,'span'),key);
    if(key==='landscape')showSample(key,art);
  }
  async function load(file){
    const token=++seq;
    if(!file||file.size>32*1024*1024||!/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type)){lamp.tell('invalid');return}
    lamp.tell('loading');
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();
      img.src=url;
      await img.decode();
      if(seq===token)lamp.set(img,img.naturalWidth,img.naturalHeight,file.name,null);
    }catch{if(seq===token)lamp.tell('invalid')}
    finally{URL.revokeObjectURL(url)}
  }
  input.addEventListener('change',()=>{if(input.files.length)load(input.files[0]);input.value=''});
  document.addEventListener('dragover',e=>{e.preventDefault();drop.hidden=false});
  document.addEventListener('dragleave',e=>{if(!e.relatedTarget)drop.hidden=true});
  document.addEventListener('drop',e=>{e.preventDefault();drop.hidden=true;load(e.dataTransfer.files[0])});
  document.addEventListener('paste',e=>{
    if(e.clipboardData.files.length){e.preventDefault();load(e.clipboardData.files[0])}
  });
  view.translate();
})();
