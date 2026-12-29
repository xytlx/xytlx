'use strict';
(async()=>{
  const $=id=>document.getElementById(id), core=globalThis.LXDimGentianCore;
  const messages={
    tag:['Offline studio','离线工作台'],title:['Image dimmer','网页图片独立调暗'],open:['Open image','打开图片'],help:['Help','帮助'],find:['Find action','查找操作'],
    original:['Original','原图'],split:['Split view','分屏对比'],dimmed:['Adjusted','调整后'],samples:['Test images','测试图片'],
    sample0:['Alpine light','高山晨光'],sample1:['Wave profiles','波形曲线'],sample2:['Violet orbit','紫色星轨'],
    sample:['Sample','内置样图'],personal:['Local image','本机图片'],tip:['Drag the divider to compare','拖动分界线对比'],remove:['Remove file','移除文件'],
    adjust:['Adjustments','亮度调节'],reset:['Reset','重置'],img:['Image','图片'],bg:['Background','背景图'],
    brightness:['Brightness','亮度'],light:['Image brightness','图片亮度'],back:['Background brightness','背景图亮度'],
    divider:['Comparison divider','对比分界线'],exempt:['Keep this image at full brightness','此图保持原亮度'],exempted:['Exempt','已豁免'],
    hold:['Hold to see original','按住看原图'],export:['Export style notes','导出样式说明'],
    saveHint:['Save the settings and CSS as a text file.','将当前设置和 CSS 保存为文本文件。'],
    privacy:['Images stay on this device. Only your language is saved.','图片仅在本机预览，只记住语言选择。'],
    saved:['Style notes prepared. Check your downloads.','样式说明已生成，请查看下载记录。'],
    keys:['Enter focuses the first result. Esc goes back.','回车聚焦首项，Esc 返回。'],close:['Close','关闭'],nothing:['No action found. Try another word.','未找到操作，请换个关键词。'],
    invalid:['Choose a valid PNG, JPEG or WebP up to 20 MiB and 32 megapixels.','请选择有效的 PNG、JPEG 或 WebP，最大 20 MiB、3200 万像素。'],
    loading:['Opening image…','正在打开图片…'],done:['Image loaded','图片已载入'],cleared:['Adjustments reset','已重置调节'],
    how:['Open a PNG, JPEG or WebP, or drop one here. Drag the dividing line. Drag the dial vertically or use the slider and arrow keys. Each sample and your local image can have its own exemption.','打开或拖入 PNG、JPEG 或 WebP，拖动分界线对照。上下拖动旋钮，或用滑块和方向键调节。每张样图与本机图片都可以单独豁免。'],
    howBg:['Image and Background have separate settings. Background previews the effect on an opaque layer. Export saves the image setting and the background setting if you tried it. No image is included.','图片和背景图可独立设置。背景图模式模拟不透明图层。导出包含图片设置，以及试用过的背景设置，不含图片。'],
    howExt:['For a live page, load the unpacked extension, click its toolbar icon, then Dim images. Pick an image to exempt it or select a background. Undo & close removes all changes.','要调整实际网页，请加载解压后的扩展，点击工具栏图标和“调暗图片”。点选图片可豁免，背景图需单独选择。“撤销并关闭”会移除所有调整。']
  };
  const pref='LXDimGentian.lang';
  let lang=await core.language(()=>localStorage.getItem(pref));
  const t=k=>messages[k][lang==='en'?0:1];
  let current=0, local=null, bg=false, tried=false, view='split', held=false, timer, notice='', loading=false;
  const exemptions=new Set();
  const thumb=i=>$('sample'+i);
  const level=()=>$(bg?'back':'light');
  const pressed=(el,yes)=>el.setAttribute('aria-pressed',String(yes));
  const toggle=(id,fn)=>$(id).addEventListener('click',fn);
  const say=(key)=>{
    clearTimeout(timer);notice=key;$('notice').textContent=t(key);
    if(key!=='loading')timer=setTimeout(()=>{notice='';$('notice').textContent=''},3500);
  };
  function render(){
    const n=+level().value, exempt=exemptions.has(current), effective=exempt?100:n;
    const turns=(n-10)*3;
    $('value').textContent=n;
    $('arc').setAttribute('stroke-dasharray',turns+' 360');
    $('hand').setAttribute('transform','rotate('+(225+turns)+' 120 120)');
    $('stage').dataset.view=held?'original':view;
    $('stage').style.setProperty('--split',$('divider').value+'%');
    $('after').style.filter=core.filter('none',effective);
    $('r').textContent=exempt?t('exempted'):t('dimmed')+' · '+effective+'%';
    $('exempt').checked=exempt;
    $('filename').textContent=current===3?local.name:t('sample'+current);
    $('filename').title=$('filename').textContent;
    $('before').alt=$('filename').textContent;
    $('origin').textContent=t(current===3?'personal':'sample');
    $('tip').textContent=view==='split'?t('tip'):'';
    $('remove').hidden=!local;
    $('back').hidden=!bg;$('light').hidden=bg;
    for(const id of ['original','split','dimmed'])pressed($(id),id===view);
    pressed($('modeImage'),!bg);pressed($('background'),bg);pressed($('hold'),held);
    for(const el of document.querySelectorAll('[data-p]'))pressed(el,+el.dataset.p===n);
    for(const el of $('strip').children)pressed(el,el.id==='sample'+current);
    for(const id of ['light','back','divider'])$(id).setAttribute('aria-valuetext',$(id).value+'%');
  }
  function translate(){
    document.documentElement.lang=lang;document.title='LXDimGentian · '+t('title');
    for(const el of document.querySelectorAll('[data-i]'))el.textContent=t(el.dataset.i);
    for(const id of ['light','back','divider'])$(id).setAttribute('aria-label',t(id));
    $('query').setAttribute('aria-label',t('find'));$('query').placeholder=t('find');
    $('files').setAttribute('aria-label',t('open'));
    pressed($('en'),lang==='en');pressed($('zh'),lang==='zh-CN');
    if(notice)$('notice').textContent=t(notice);
    render();
  }
  function select(i){
    current=i;const src=i===3?local.url:plates[i];
    $('size').textContent='';
    $('before').src=src;$('after').src=src;
    render();
  }
  $('before').onload=()=>{$('size').textContent=$('before').naturalWidth+' × '+$('before').naturalHeight+' px'};
  function addThumb(i,src){
    const b=document.createElement('button'),im=new Image(),caption=document.createElement('span');
    b.id='sample'+i;im.alt='';im.src=src;
    if(i===3)caption.textContent=local.name;else caption.dataset.i=b.id;
    b.append(im,caption);b.onclick=()=>select(i);$('strip').append(b);
  }
  plates.forEach((src,i)=>addThumb(i,src));
  function removeFile(){
    if(!local)return;
    if(current===3)select(0);
    thumb(3).remove();exemptions.delete(3);URL.revokeObjectURL(local.url);local=null;render();
  }
  async function load(file){
    if(loading||!file)return;
    const types=['image/png','image/jpeg','image/webp'];
    if(!types.includes(file.type)||!file.size||file.size>20*1024*1024)return say('invalid');
    loading=true;$('open').disabled=true;$('stage').setAttribute('aria-busy','true');say('loading');
    let url;
    try{
      const head=new Uint8Array(await file.slice(0,12).arrayBuffer());
      const bytes=String.fromCharCode(...head);
      const signatures=[head[0]===137&&bytes.slice(1,4)==='PNG',head[0]===255&&head[1]===216&&head[2]===255,bytes.startsWith('RIFF')&&bytes.slice(8)==='WEBP'];
      if(!signatures[types.indexOf(file.type)])throw Error();
      url=URL.createObjectURL(file);
      const im=new Image();im.src=url;await im.decode();
      if(!im.naturalWidth||im.naturalWidth*im.naturalHeight>32000000)throw Error();
      removeFile();local={url,name:file.name};addThumb(3,url);select(3);say('done');
    }catch{
      if(url)URL.revokeObjectURL(url);say('invalid');
    }finally{
      $('open').disabled=false;loading=false;$('stage').setAttribute('aria-busy','false');
    }
  }
  toggle('open',()=>$('files').click());
  $('files').onchange=e=>{load(e.target.files[0]);e.target.value=''};
  window.ondragover=e=>e.preventDefault();
  window.ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0])};
  toggle('remove',removeFile);
  toggle('export',()=>{
    const txt=core.notes(lang,+$('light').value,+$('back').value,exemptions.has(current),tried);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([txt],{type:'text/plain;charset=utf-8'}));
    link.download='LXDimGentian-style.txt';link.click();say('saved');setTimeout(()=>URL.revokeObjectURL(link.href),15000);
  });
  for(const id of ['original','split','dimmed'])toggle(id,()=>{view=id;render()});
  toggle('modeImage',()=>{bg=false;render()});
  toggle('background',()=>{bg=true;tried=true;render()});
  $('exempt').onchange=e=>{if(e.target.checked)exemptions.add(current);else exemptions.delete(current);render()};
  for(const id of ['light','back','divider'])$(id).oninput=render;
  for(const btn of document.querySelectorAll('[data-p]'))btn.onclick=()=>{level().value=btn.dataset.p;render()};
  toggle('reset',()=>{exemptions.clear();bg=false;tried=false;view='split';$('light').value=60;$('back').value=45;$('divider').value=44;render();say('cleared')});
  for(const id of ['en','zh'])toggle(id,()=>{lang=id==='zh'?'zh-CN':'en';translate();try{localStorage.setItem(pref,lang)}catch{}});
  window.addEventListener('storage',e=>{if(e.key===pref||e.key===null){lang=e.newValue==='zh-CN'?'zh-CN':'en';translate()}});
  const hold=$('hold');
  function reveal(yes){held=yes;render()}
  hold.onpointerdown=e=>{hold.setPointerCapture(e.pointerId);reveal(true)};
  hold.onlostpointercapture=hold.onblur=window.onblur=()=>reveal(false);
  hold.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();reveal(true)}};
  hold.onkeyup=()=>reveal(false);
  for(let i=0;i<=54;i++){
    const tick=document.createElementNS('http://www.w3.org/2000/svg','path');
    tick.setAttribute('transform','rotate('+(135+i*5)+' 120 120)');
    tick.setAttribute('d','M223 120h'+(i%6?5:10));tick.setAttribute('stroke',i%6?'#64637c':'#c7bcee');
    tick.setAttribute('stroke-width','1.6');$('ticks').append(tick);
  }
  let startY,initial;
  $('dial').onpointerdown=e=>{startY=e.clientY;initial=+level().value;$('dial').setPointerCapture(e.pointerId)};
  $('dial').onpointermove=e=>{if($('dial').hasPointerCapture(e.pointerId)){level().value=core.level(initial+(startY-e.clientY)/1.5);render()}};
  const search=$('search'),query=$('query');
  function results(){
    const list=$('results');list.replaceChildren();
    for(const item of document.querySelectorAll('main button,main input:not([type=file]),header button:not(#find)')){
      if(item.disabled||!item.getClientRects().length)continue;
      const name=item.getAttribute('aria-label')||item.innerText||item.labels?.[0]?.innerText;
      if(!name||!name.toLowerCase().includes(query.value.trim().toLowerCase()))continue;
      const btn=document.createElement('button');btn.textContent=name;
      btn.onclick=()=>{search.close();item.focus()};list.append(btn);
    }
    if(!list.children.length)list.textContent=t('nothing');
  }
  function showSearch(){if(document.querySelector('dialog[open]'))return;query.value='';results();search.showModal();query.focus()}
  toggle('find',showSearch);toggle('help',()=>$('guide').showModal());
  for(const btn of document.querySelectorAll('[data-close]'))btn.onclick=()=>btn.closest('dialog').close();
  query.oninput=results;query.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('results').querySelector('button')?.click()};
  document.addEventListener('keydown',e=>{
    if(e.altKey&&e.code==='Slash'){e.preventDefault();showSearch()}
    if(e.key==='Escape'&&search.open){e.preventDefault();search.close()}
  });
  select(0);translate();document.body.dataset.ready='yes';
})();
