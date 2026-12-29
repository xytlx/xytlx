function startLocal() {
  const key='LXGalleryPhlox.lang';
  const core=galleryCore(), panel=document.querySelector('#panel');
  let preference;
  try {preference=localStorage.getItem(key)} catch {}
  const ui=viewer(panel,true,preference,value=>localStorage.setItem(key,value));
  const {q,el,t,label,on,button,notify,fill}=ui;
  const input=el('input',panel); input.id='files';input.type='file';input.multiple=true;input.hidden=true;
  input.accept='image/png,image/jpeg,image/webp,image/avif,image/gif';
  const mask=label(el('div',panel),'dropHere');mask.id='dropMask';mask.hidden=true;
  const guide=el('dialog',panel);guide.id='guide';guide.setAttribute('aria-labelledby','guideTitle');
  const head=el('div',guide,'line');label(el('h2',head),'help').id='guideTitle';
  button(head,'guideClose','close',true,'close').onclick=()=>guide.close();
  for(const k of ['instructions','formats','limits','keys','exportHelp']) label(el('p',guide),k);
  q('#help').onclick=()=>guide.showModal();
  const finder=el('dialog',panel);finder.id='finder';finder.setAttribute('aria-labelledby','findTitle');
  const title=el('div',finder,'line');label(el('h2',title),'actions').id='findTitle';
  button(title,'searchClose','close',true,'close').onclick=()=>finder.close();
  const query=el('input',finder);query.id='query';query.type='text';query.autocomplete='off';
  query.dataset.label='actions';
  const matches=el('div',finder,'matches');
  let returnTo, candidates=[], active=0;
  function focusResult(i){
    if (!candidates[i]) return;
    finder.close();candidates[i].focus();
  }
  function search(){
    const queryText=query.value.trim().toLowerCase();matches.replaceChildren();active=0;
    candidates=['choose','save','sheet','detail','columns','clear','demo','lang','help'].map(id=>q('#'+id))
      .filter(b=>!b.disabled && b.getClientRects().length && Object.values(strings).some(table=>table[b.id].toLowerCase().includes(queryText)));
    candidates.forEach((b,i)=>{
      const option=el('button',matches,'',t(b.id));option.type='button';
      option.setAttribute('aria-current',String(i===active));option.onclick=()=>focusResult(i);
    });
    if(!candidates.length) label(el('p',matches),'nothing');
  }
  function find() {
    if(guide.open || finder.open)return;
    returnTo=document.activeElement;query.value='';search();finder.showModal();query.focus();
  }
  on(finder,'cancel',e=>{e.preventDefault();finder.close();returnTo?.focus()});
  on(query,'input',search);
  on(query,'keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();focusResult(active)}
    if(!candidates.length || !['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();active=(active+(e.key==='ArrowDown'?1:-1)+candidates.length)%candidates.length;
    Array.from(matches.children).forEach((b,i)=>b.setAttribute('aria-current',String(i===active)));
    matches.children[active].scrollIntoView({block:'nearest'});
  });
  on(window,'keydown',e=>{if(e.altKey && (e.key==='/'||e.code==='Slash')){e.preventDefault();find()}});
  q('#actions').onclick=find;
  on(window,'storage',e=>{
    if(e.key===key) {ui.setLanguage(e.newValue);if(finder.open)search()}
  });
  function replace(list,kind,focus=false) {
    for(const item of ui.items) item.image.close?.();
    fill(list,kind,focus);
  }
  const demo=()=>replace(sampleSet(),'source');
  q('#demo').onclick=()=>{demo();q('.frame').focus()};
  q('#clear').onclick=()=>{replace([],'own');q('#choose').focus()};
  q('#choose').onclick=()=>input.click();
  let busy=false;
  function lock(value) {
    busy=value;ui.work.inert=value;ui.work.setAttribute('aria-busy',String(value));
  }
  async function load(files) {
    if(busy || !files?.length)return;
    const batch=Array.from(files), items=[];
    lock(true);notify('busy');
    let budget=64000000;
    try {
      for (const f of batch.slice(0,60)) {
        if(!input.accept.split(',').includes(f.type) || !f.size || f.size>25000000) continue;
        let image;
        try {
          image=await createImageBitmap(f);
          const {width:w,height:h}=image;
          if(w*h>40000000 || !w || !h) {image.close();continue}
          const ratio=Math.min(1,2048/Math.max(w,h),Math.sqrt(budget/(w*h)));
          if(ratio<=0){image.close();break}
          if(ratio<1) {
            const resized=await createImageBitmap(image, {resizeWidth:Math.max(1,Math.floor(w*ratio)),
              resizeHeight:Math.max(1,Math.floor(h*ratio)),resizeQuality:'high'});
            image.close();image=resized;
          }
          budget-=image.width*image.height;
          items.push({name:f.name,image,w,h});
        } catch {image?.close()}
      }
      if(items.length) {
        replace(items,'own');
        if(batch.length>items.length)notify('skipped',batch.length-items.length);
      } else notify('invalid');
    } finally {
      lock(false);
      if(items.length) q('.frame').focus({preventScroll:true});
      else q('#choose').focus({preventScroll:true});
    }
  }
  on(input,'change',()=>{load(input.files);input.value=''});
  on(window,'dragover',e=>{
    e.preventDefault();
    if(!busy && e.dataTransfer.types.includes('Files'))mask.hidden=false;
  });
  on(window,'dragleave',e=>{if(!e.relatedTarget)mask.hidden=true});
  on(window,'drop',e=>{e.preventDefault();mask.hidden=true;if(!guide.open&&!finder.open)load(e.dataTransfer.files)});
  async function save(){
    if(!ui.items.length||busy)return;
    lock(true);notify('saving');
    try {
      const columns=Math.min(+q('#columns').value,ui.items.length);
      const {width,height,cell,block}=core.sheet(ui.items.length,columns);
      const canvas=el('canvas');canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#091013';ctx.fillRect(0,0,width,height);
      ui.items.forEach(({name,image},i)=>{
        const x=cell*(i%columns),y=block*Math.floor(i/columns);
        const ratio=Math.min((cell-26)/image.width,(block-56)/image.height);
        const w=image.width*ratio,h=image.height*ratio;
        ctx.drawImage(image,x+(cell-w)/2,y+(block-30-h)/2,w,h);
        ctx.font='bold 16px monospace';ctx.fillStyle='#61eada';
        ctx.fillText(String(i+1).padStart(2,'0'),x+14,y+block-14);
        ctx.font='16px system-ui';ctx.fillStyle='#ffffff';
        ctx.fillText(name,x+45,y+block-14,cell-59);
      });
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob) throw Error();
      const link=el('a');link.download='LXGalleryPhlox.png';link.href=URL.createObjectURL(blob);
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);notify('done');
    } catch {notify('failed')}
    finally {lock(false);q('#save').focus({preventScroll:true})}
  }
  q('#save').onclick=save;
  ui.updateLabels();demo();
}
