'use strict';
(() => {
  const samples = [
  "# Field guide for a night hike\nWrite a pocket guide for first-time hikers joining a moonlit walk.\nKeep it practical, calm and easy to read under a headlamp.\n\n## Route context\nThe trail starts at Cedar Lake and climbs to a ridge overlook.\nDistance: 4.8 km round trip. Elevation gain: 180 m.\nThe group leaves at 18:30 and returns before 21:00.\n\n## What to bring\n- A headlamp with a spare set of batteries\n- A warm layer for the exposed ridge\n- Water, a small snack and a paper trail map\n\n## Writing guidelines\n1. Address the reader directly.\n2. Use short sentences and concrete examples.\n3. Explain unfamiliar terms the first time they appear.\n4. Keep all distances and times exactly as given.\n\n## Trail etiquette\nDescribe how to pass other walkers without blinding them.\nInclude a reminder to stay on the path and leave wildlife alone.\n\n## Output format\nOpen with a two-sentence introduction.\nUse three short sections followed by a packing checklist.\nKeep the guide under 350 words.\n\n## Final checks\nVerify every distance and time against the route notes.\nFlag any missing information instead of guessing.\nReturn only the finished guide.",
  "# 月夜徒步口袋指南\n请为第一次参加月夜徒步的读者写一份袖珍指南。\n措辞简洁平实，方便读者在头灯下快速查看。\n\n## 路线背景\n从杉木湖出发，沿小径上坡，抵达山脊观景台后原路返回。\n往返共 4.8 公里，累计爬升 180 米。\n队伍在 18:30 出发，预计在 21:00 前返回。\n\n## 随身物品\n- 一盏头灯和一组备用电池\n- 在迎风山脊穿的保暖外套\n- 饮用水、少量零食和纸质路线图\n\n## 写作要求\n1. 直接称呼读者。\n2. 使用短句，举出具体例子。\n3. 第一次提到陌生术语时解释它的含义。\n4. 原样保留路线资料中的距离和时间。\n\n## 步道礼仪\n说明与其他徒步者擦肩而过时，怎样避免头灯直射对方。\n提醒读者沿步道行走，给野生动物留出空间。\n\n## 输出格式\n用两句话介绍活动，再分三小节展开说明。\n文末列一份便于出发前核对的物品清单。\n全文控制在 500 字以内。\n\n## 最后核对\n逐一对照路线资料中的距离和时间。\n标出缺少的信息，不要推测。\n只返回写好的指南。"
];
  const $ = id=>document.getElementById(id);
  const create = (tag,text,cls)=>{
    const node=document.createElement(tag);
    if(text!==undefined) node.textContent=text;
    if(cls) node.className=cls;
    return node;
  };
  function on(id, fn){ $(id).addEventListener('click',fn); }
  const editor=$('draft'), mirror=$('mirror'), ticks=$('ticks'), review=$('review');
  const extension=location.protocol==='chrome-extension:', body=document.body;
  const pref='LXPromptFurl.language';
  let lang='en', mode='edit', baseline='', source='draft', example=null;
  let parts=[], rows=[], heights=[], current=-1, activePart=-1, draftVersion=0;
  let fileId=0, status='', isError=false, demoStatus='', demoUndo=null;
  let plain=false;
  let link, fieldText='', restore=null, errorKey='', busy=false;
  let guide='', askState=null, sampleField=false;
  const t=(key,params={})=>(Messages[lang][key]||'').replace(/\{(\w+)\}/g,(_,k)=>params[k]);
  const count=n=>n.toLocaleString(lang);
  const content=(id,s)=>{ $(id).textContent=s; };
  const label=(id,key)=>{
    $(id).setAttribute('aria-label',t(key));
    $(id).title=t(key);
  };
  function notice(key='',error=false){
    status=key; isError=error;
    content('status',t(key));
    $('status').dataset.error=String(error);
  }
  function demoNotice(key='',error=false){
    demoStatus=key;
    content('demoStatus',t(key));
    $('demoStatus').dataset.error=String(error);
  }
  function controls(){
    const text=editor.value;
    content('source',t(source==='example' && text!==example?'draft':source));
    $('copy').disabled=$('save').disabled=!text;
    $('apply').disabled=busy || !link || !!errorKey || text===fieldText || !text;
    $('applyDemo').disabled=!text;
    $('undo').disabled=busy || restore===null || !!errorKey;
    $('undoDemo').disabled=!demoUndo;
    $('copy').classList.toggle('primary',!extension || !link || !!errorKey);
    for (const id of ['edit','sections','changes','spaces']) $(id).setAttribute('aria-pressed',id===mode);
  }
  function translate(next,save=false){
    lang=next==='zh-CN'?'zh-CN':'en';
    document.documentElement.lang=lang;
    document.title='LXPromptFurl · '+t('title');
    for(const el of document.querySelectorAll('[data-i]')) el.textContent=t(el.dataset.i);
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    content('context',t(extension?'extension':'offline'));
    for(const id of ['first','last']) label(id,id);
    label('draft','prompt');
    label('minimap','jump');
    editor.placeholder=t('empty');
    notice(status,isError);
    content('demoStatus',t(demoStatus));
    if(extension) destination();
    if(guide) showGuide(guide);
    if(askState) questionText();
    outline();
    if(mode!=='edit') showReview(true);
    position();
    controls();
    if(save) {
      try { localStorage.setItem(pref,lang); }
      catch { notice('sessionOnly'); }
    }
  }
  on('en',()=>translate('en',true));
  on('zh',()=>translate('zh-CN',true));
  addEventListener('storage',event=>{ if(event.key===pref) translate(event.newValue); });

  // The native textarea owns selection, IME, undo and plain text. A non-interactive
  // text mirror supplies the ruler's soft-wrap heights and heading colors.
  function measure(){
    if(plain || mode!=='edit' || !editor.clientWidth) return;
    mirror.style.width=editor.clientWidth+'px';
    const elements=Array.from(mirror.children);
    heights=elements.map(el=>el.offsetTop);
    const sizes=elements.map(el=>el.offsetHeight);
    const labels=Array.from(ticks.children);
    sizes.forEach((h,i)=>{
      if(labels[i]) labels[i].style.height=h+'px';
    });
    const direct= Math.abs(mirror.offsetHeight-editor.scrollHeight)>2 && editor.scrollHeight>editor.clientHeight;
    editor.classList.toggle('direct',direct);
    mirror.style.visibility=direct?'hidden':'';
    sync();
  }
  function sync(){
    const shift='translateY('+(-editor.scrollTop)+'px)';
    mirror.style.transform=ticks.style.transform=shift;
    drawMap();
  }
  function redraw(){
    const text=editor.value;
    rows=text.split('\n');
    plain=rows.length>10000 || text.length>1000000;
    for(const id of ['sections','changes','spaces','minimap']) $(id).disabled=plain;
    $('changes').disabled=plain || baseline.length>1000000 || baseline.split('\n',10001).length>10000;
    $('gutter').hidden=mirror.hidden=plain;
    editor.classList.toggle('direct',plain);
    parts=plain?[]:Furl.sections(text);
    if(plain) {
      ticks.replaceChildren();
      mirror.replaceChildren();
      heights=[];
      outline();
      position();
      controls();
      return;
    }
    const frag=document.createDocumentFragment(), num=document.createDocumentFragment();
    for(const [i,line] of rows.entries()){
      frag.append(create('div',line,/^#{1,6}\s/.test(line)?'heading':/^\s*(- |\d+\. )/.test(line)?'bullet':''));
      num.append(create('div',String(i+1)));
    }
    mirror.replaceChildren(frag);
    ticks.replaceChildren(num);
    current=-1;
    content('lines',t('lines',{n:count(rows.length)}));
    content('chars',t('chars',{n:count(Array.from(text).length)}));
    outline();
    position();
    measure();
    controls();
  }
  function position(){
    const caret=editor.selectionDirection==='backward'?editor.selectionStart:editor.selectionEnd;
    const before=editor.value.slice(0,caret);
    const index=before.split('\n').length-1;
    content('pos',mode==='edit'?t('position',{line:count(index+1),col:count(Array.from(before.slice(before.lastIndexOf('\n')+1)).length+1)}):t('check'));
    content('lines',t('lines',{n:count(rows.length)}));
    content('chars',t('chars',{n:count(Array.from(editor.value).length)}));
    if(index!==current) {
      for (const stack of [ticks,mirror]){
        stack.children[current]?.classList.remove('here');
        stack.children[index]?.classList.add('here');
      }
      current=index;
    }
    const part=parts.findLastIndex(p=>p.line<=index+1);
    if(part!==activePart){
      $('outline').children[activePart]?.removeAttribute('aria-current');
      $('outline').children[part]?.setAttribute('aria-current','true');
      activePart=part;
    }
  }
  function jump(offset){
    changeMode('edit');
    editor.focus({preventScroll:true});
    editor.setSelectionRange(offset,offset);
    position();
    editor.scrollTop=offset && offset===editor.value.length?editor.scrollHeight:Math.max(0,(heights[current]||0)-32);
    sync();
  }
  on('first',()=>jump(0));
  on('last',()=>jump(editor.value.length));
  editor.addEventListener('scroll',sync);
  for(const event of ['select','keyup','click','selectionchange']) editor.addEventListener(event,position);
  editor.addEventListener('input',event=>{
    if(!extension && event.inputType==='insertFromPaste' && !baseline && rows.length===1 && !rows[0]){
      baseline=editor.value;
    }
    draftVersion++;
    notice();
    redraw();
  });
  function outline(){
    activePart=-1;
    const list=$('outline');
    const scroll=list.scrollTop;
    list.replaceChildren();
    content('count',count(parts.length));
    if(!parts.length) list.append(create('p',t(plain?'plain':'noParts')));
    for (const p of parts){
      const b=create('button',undefined,'plain');
      b.append(create('b',String(p.line).padStart(2,'0')),create('span',p.title||t('untitled')));
      b.title=p.title;
      b.onclick=()=>jump(p.offset);
      list.append(b);
    }
    list.scrollTop=scroll;
  }
  function drawMap(){
    const canvas=$('map'), w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||!rows.length) return;
    if(plain){canvas.width=0;return;}
    const scale=devicePixelRatio;
    canvas.width=w*scale; canvas.height=h*scale;
    const ctx=canvas.getContext('2d');
    ctx.scale(scale,scale);
    const mapH=h-20, pitch=mapH/Math.max(rows.length,15);
    const total=editor.scrollHeight||1;
    const top=10+mapH*editor.scrollTop/total;
    const range=Math.min(1,editor.clientHeight/total)*mapH;
    ctx.fillStyle='#203836';
    ctx.fillRect(4,top,w-8,range);
    ctx.fillStyle='#90f3c8';
    ctx.fillRect(4,top,2,range);
    const step=Math.max(1,Math.floor(rows.length/(mapH*2)));
    for(let i=0;i<rows.length;i+=step){
      const line=rows[i], y=10+pitch*i;
      const title=/^#/.test(line), bullet=/^(-|\d+\.) /.test(line);
      ctx.fillStyle=title?'#99f5cd':bullet?'#6ebfb5':'#66898d';
      let x=16;
      for(const word of line.slice(0,98).split(/\s+/)){
        const n=Math.min(w-x-10,word.length*(w-25)/93);
        if(n>0) ctx.fillRect(x,y,n,Math.max(1,Math.min(2.6,pitch*.56)));
        x+=n+2;
        if(x>=w-10) break;
      }
    }
  }
  on('minimap',e=>{
    const r=$('map').getBoundingClientRect();
    const index=e.detail?Math.floor((e.clientY-r.top-10)/(r.height-20)*Math.max(rows.length,15)):current+1;
    const n=Math.min(rows.length-1,Math.max(0,index));
    jump(rows.slice(0,n).reduce((x,y)=>x+y.length+1,0));
  });
  new ResizeObserver(()=>{measure();drawMap();}).observe($('surface'));
  new ResizeObserver(drawMap).observe($('map'));

  function showReview(keep){
    const states=keep?Array.from(review.querySelectorAll('details'),d=>d.open):[];
    const scroll=keep?review.scrollTop:0;
    review.replaceChildren();
    label('review',mode);
    const note=create('div',undefined,'headnote');
    review.append(note);
    const row=(n,s,cls='')=>{
      const div=create('div',undefined,'line '+cls);
      div.append(create('b',n),create('span',s));
      review.append(div);
    };
    if(mode==='sections'){
      if(!parts.length) note.textContent=t('noParts');
      else {
        for(const k of ['all','fold']){
          const b=create('button',t(k));
          b.onclick=()=>{for(const d of review.querySelectorAll('details')) d.open=k==='all';};
          note.append(b);
        }
      }
      parts.forEach((p,i)=>{
        const d=create('details'), s=create('summary');
        s.append(create('b',p.line+'–'+p.end),document.createTextNode(p.title));
        d.open=states[i]??true;
        d.append(s,create('pre',rows.slice(p.line-1,p.end).join('\n')));
        review.append(d);
      });
    } else if (mode==='changes'){
      const edits=Furl.diff(baseline,editor.value);
      note.textContent=t(edits.length?'changeKey':'same');
      for(const x of edits) row(x.sign+' '+x.line,x.text||'↵',x.sign==='-'?'remove':'add');
    } else {
      note.textContent=t('marks');
      rows.forEach((s,i)=>row(i+1,Furl.mark(s)+(i<rows.length-1?'↵':'')));
    }
    review.scrollTop=scroll;
  }
  function changeMode(next){
    mode=next;
    $('writing').hidden=mode!=='edit';
    review.hidden=mode==='edit';
    if(mode==='edit') measure();
    else showReview(false);
    controls();
    position();
  }
  for(const id of ['edit','sections','spaces','changes']) on(id,()=>changeMode(mode===id?'edit':id));

  function showGuide(kind){
    guide=kind;
    const install=kind==='install';
    content('guideTitle',t(install?'installTitle':'how'));
    const steps=$('instructions');
    steps.replaceChildren();
    const icons=['open','install','new','apply'];
    for(let i=1;i<=4;i++){
      const row=create('div');
      if(install) row.append($(icons[i-1]).querySelector('svg').cloneNode(true));
      row.append(create('p',t((install?'install':'how')+i)));
      steps.append(row);
    }
    if(!$('guide').open) $('guide').showModal();
  }
  on('install',()=>showGuide('install'));
  on('help',()=>showGuide('help'));
  on('closeGuide',()=>$('guide').close());
  $('guide').onclose=()=>{guide='';};

  function questionText(){
    const {kind,demo,old,text}=askState;
    const replacing=kind==='confirm';
    content('qTitle',t(replacing?'discard':kind==='undo'?'askUndo':'ask'));
    content('qText',t(replacing?'lost':demo?'demoWarn':'warning'));
    content('confirm',t(kind));
    const container=$('compare');
    container.replaceChildren();
    if(!replacing){
      if(!demo) container.append(create('bdi',link.host+' · '+link.label));
      for(const [k,v] of [['previous',old],['replacement',text]]){
        const preview=create('pre',v||t('emptyValue'));
        preview.tabIndex=0;
        preview.setAttribute('role','region');
        preview.setAttribute('aria-label',t(k));
        container.append(create('p',t(k)),preview);
      }
    }
  }
  function ask(kind='confirm',demo=false,old='',text=''){
    askState={kind,demo,old,text};
    const modal=$('question');
    modal.returnValue='';
    questionText();
    return new Promise(resolve=>{
      modal.onclose=()=>{ askState=null;resolve(modal.returnValue==='yes'); };
      modal.showModal();
      $('cancel').focus();
    });
  }
  on('cancel',()=>$('question').close('no'));
  on('confirm',()=>$('question').close('yes'));
  function load(text,origin){
    draftVersion++;
    editor.value=text;
    editor.setSelectionRange(0,0);
    editor.scrollTop=0;
    source=origin;
    example=origin==='example'?editor.value:null;
    baseline=link?fieldText:editor.value;
    mode='edit';
    review.hidden=true;
    $('writing').hidden=false;
    redraw();
    notice();
  }
  async function replace(text,origin){
    if(editor.value && editor.value!==example && !(await ask())) return;
    load(text,origin);
    editor.focus();
  }
  on('new',()=>replace('','draft'));
  on('sample',()=>replace(samples[lang==='en'?0:1],'example'));
  on('open',()=>$('file').click());
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    if(!file) return;
    $('file').value='';
    const version=draftVersion, id=++fileId;
    notice('loading');
    try{
      if(file.size>2097152) throw Error();
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(id!==fileId) return;
      if(text.includes('\0')) throw Error();
      if(version!==draftVersion){ notice('fileChanged',true);return; }
      notice();
      await replace(text,'loaded');
    } catch { notice('fileError',true); }
  };
  on('copy',async()=>{
    try {
      await navigator.clipboard.writeText(editor.value);
      notice('copied');
    } catch {
      changeMode('edit');
      editor.focus();
      editor.select();
      notice('copyError',true);
    }
  });
  on('save',()=>{
    const a=create('a'), url=URL.createObjectURL(new Blob([editor.value],{type:'text/plain;charset=utf-8'}));
    a.href=url;
    a.download='prompt.txt';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    notice('saving');
  });

  // A real, in-memory local text area for practicing the same two-step operation.
  on('lab',()=>{
    if(!sampleField){ $('field').value=t('demoValue');sampleField=true; }
    $('experiment').showModal();
  });
  on('closeLab',()=>$('experiment').close());
  $('field').oninput=()=>demoNotice();
  async function practice(undo){
    const target=$('field'), old=undo?demoUndo.after:target.value;
    const next=undo?demoUndo.before:editor.value;
    if(!await ask(undo?'undo':'apply',true,old,next)) return;
    const check=Furl.guard(target.value,old,next,target.maxLength);
    if(check!=='ok') {demoNotice(check,true);return;}
    target.value=next;
    demoUndo=undo?null:{before:old,after:next};
    demoNotice(undo?'restored':'success');
    controls();
  }
  on('applyDemo',()=>practice(false));
  on('undoDemo',()=>practice(true));

  // Target an exact document, not whichever tab has focus when Confirm is clicked.
  async function exchange(action,expected='',replacement=''){
    try {
      const [r]=await chrome.scripting.executeScript({
        target:{tabId:link.tab,documentIds:[link.doc]},func:fieldOperation,
        args:[action,link.key,expected,replacement]
      });
      return r?.result || {code:'stale'};
    } catch { return {code:'stale'}; }
  }
  function destination(){
    const filled=restore!==null && !errorKey;
    body.dataset.state=errorKey?'blocked':!link?'loading':filled?'filled':'locked';
    content('connection',t(errorKey?'blocked':!link?'reading':filled?'filled':'lock'));
    content('host',link?.host||'');
    content('label',link?.label||'');
    content('reason',t(errorKey||'nosend'));
    $('reason').dataset.error=String(!!errorKey);
    $('receipt').hidden=!filled;
    content('actual',filled?fieldText:'');
    controls();
  }
  async function connect(){
    const token=location.hash.slice(1), [tab,doc,key]=token.split('/');
    history.replaceState(null,'',location.pathname);
    if(!/^\d+$/.test(tab) || !doc || !key) errorKey=token==='noField'?'noField':'restricted';
    else {
      link={tab:Number(tab),doc,key};
      const result=await exchange('read');
      if(result.code!=='ok') errorKey='stale';
      else {
        Object.assign(link,{host:result.host,label:result.label});
        fieldText=result.text;
        load(fieldText,'target');
      }
    }
    editor.readOnly=false;
    $('new').disabled=$('open').disabled=$('sample').disabled=false;
    destination();
  }
  async function write(undo){
    if(!link||errorKey||busy) return;
    const old=fieldText, next=undo?restore:editor.value;
    if(next===null || !await ask(undo?'undo':'apply',false,old,next)) return;
    busy=true;
    controls();
    notice('writing');
    const result=await exchange('write',old,next);
    busy=false;
    if(result.code==='ok'){
      restore=undo?null:old;
      fieldText=result.text;
      baseline=fieldText;
      if(mode==='changes') showReview(false);
      notice(undo?'restored':'success');
    } else {
      if(result.code!=='limit') errorKey=result.code==='rejected'?'rejected':'stale';
      notice(errorKey||'limit',true);
    }
    destination();
  }
  on('apply',()=>write(false));
  on('undo',()=>write(true));
  on('return',async()=>{
    try { await chrome.tabs.update(link.tab,{active:true}); }
    catch { errorKey='stale';destination(); }
  });

  body.classList.toggle('connected',extension);
  try { lang=localStorage.getItem(pref)==='zh-CN'?'zh-CN':'en'; } catch {}
  if(extension){
    editor.readOnly=true;
    $('new').disabled=$('open').disabled=$('sample').disabled=true;
  }
  load(extension?'':samples[lang==='en'?0:1],extension?'draft':'example');
  translate(lang);
  if(extension) connect();
})();
