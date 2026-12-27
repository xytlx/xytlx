'use strict';
(()=>{
  const $ = id=>document.getElementById(id);
  const icons={
    folder:'M3 19V5h7l3 3h8v3M3 19l3-8h16l-3 8Z',
    save:'M4 3h12l4 4v14H4ZM8 3v6h8V3M8 20v-7h8v7',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
    sample:'M4 5q4-2 8 1 4-3 8-1v14q-4-2-8 1-4-3-8-1ZM12 6v14',
    new:'M5 3h9l5 5v13H5ZM14 3v6h5m-10 6h6m-3-3v6',
    plus:'M5 12h14M12 5v14',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    model:'m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5',
    software:'M3 4h18v16H3ZM3 9h18M6 6.5h.1m2.6 0h.1M7 12l2 2-2 2m5 0h4',
    sliders:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10M8 4h4v4H8Zm6 6h4v4h-4ZM7 16h4v4H7Z',
    copy:'M9 9h11v12H9ZM5 15H3V3h11v2',down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10h.01',
    lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
    check:'M4 13l5 5L20 6',tick:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7 12l3 3 7-7',
    warn:'M12 3 2 21h20ZM12 9v5m0 3h.1'
  };
  function el(tag,cls,text) {
    const node=document.createElement(tag);
    if(cls) node.className=cls;
    if(text!==undefined) node.textContent=text;
    return node;
  }
  function icon(k){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('class','ico');
    svg.setAttribute('aria-hidden','true');
    p.setAttribute('d',icons[k]);
    svg.append(p);
    return svg;
  }
  function caption(node,text,shape=node.dataset.icon){
    node.replaceChildren(...(shape?[icon(shape)]:[]),document.createTextNode(text));
  }
  const blank=()=>({model:{},software:{},params:''});
  function example(){
    return {sample:true,runs:[
      {model:{name:'Aster 7B Instruct',version:'2.1.0',author:'Aster Research Group',id:'aster/7b-instruct',key:'aster2025',
        url:'https://example.org/models/aster-7b',date:'2025-03-14',accessed:'2025-09-18'},
       software:{name:'Petal Runtime',version:'0.8.4',author:'Petal Systems',id:'petal/runtime',key:'petal2025',
        url:'https://example.org/petal/releases/0.8.4',date:'2025-07-22',accessed:'2025-09-18'},
       params:'temperature = 0.2, top_p = 0.95, seed = 42'},
      {model:{name:'Willow Embed',version:'r17',author:'Willow NLP Lab',id:'willow/embed-r17',key:'willow2024',
        url:'https://example.org/willow/embed',date:'2024-12-04',accessed:'2025-09-20'},
       software:{name:'Reed Vector',version:'1.3',author:'Reed Computing',id:'reed/v1.3',key:'reed2025',
        url:'https://example.org/reed',date:'2025-05-13',accessed:'2025-09-20'},
       params:'batch_size = 32, pooling = mean, normalize = true'},
      {model:{name:'Iris Vision 3B',version:'1.2',author:'Iris Vision Lab',key:'iris2025',id:'iris/3b',
        url:'https://example.org/iris',date:'2025-04-01',accessed:'2025-09-27'},
       software:{name:'Violet Engine',version:'3.0',key:'violet2025',author:'Violet Studio',id:'violet/stable',
        url:'https://example.org/violet',date:'2025-06-03',accessed:'2025-09-27'},
       params:'image_size = 512, top_k = 5'}
    ]};
  }
  const storageKey='LXCiteOrchid.lang';
  let lang='en';
  try{if(localStorage.getItem(storageKey)==='zh-CN') lang='zh-CN';}catch{}
  let project=example(),current=0,role='model',mode='overview',dirty=false,protectedWork=false;
  let text='',message='',timer,allResults,revision=0;
  const t=(key,values={})=>labels[lang][key].replace(/\{(\w+)\}/g,(_,v)=>values[v]);
  const number=i=>String(i+1).padStart(2,'0');
  const formats={overview:'txt',bibtex:'bib',ris:'ris',methods:'txt'};
  const active=()=>project.runs[current];
  function report(key,kind='ok'){
    clearTimeout(timer);message=key;
    $('status').hidden=!key;
    $('status').dataset.kind=kind;
    $('status').textContent=key?t(key):'';
    if(key && kind==='ok') timer=setTimeout(()=>report(''),3600);
  }
  function pressed(id,on){$(id).setAttribute('aria-pressed',String(on));}
  function translate(next,save){
    lang=next;
    document.documentElement.lang=lang;
    if(save) try{localStorage.setItem(storageKey,lang);}catch{}
    pressed('en',lang==='en');pressed('zh',lang==='zh-CN');
    for(const n of document.querySelectorAll('[data-i]')) caption(n,t(n.dataset.i));
    $('paper').setAttribute('aria-label',t('preview'));
    $('params').placeholder=t('paramHint');
    $('key').placeholder=t('auto');
    if(message) $('status').textContent=t(message);
    paint();
  }
  for(const key of ['name','version','author','id','key','url','date','accessed']){
    const box=el('div','field '+key);
    const label=el('label');
    label.id=key+'Label';label.htmlFor=key;label.dataset.i=key;
    const input=el('input');
    input.id=key;input.maxLength=Orchid.limits[key];input.spellcheck=false;input.autocomplete='off';
    if(['date','accessed'].includes(key)) input.placeholder='YYYY-MM-DD';
    if(key==='url') input.placeholder='https://';
    input.setAttribute('aria-describedby',key+'Hint');
    const hint=el('small');hint.id=key+'Hint';
    box.append(label,input,hint);
    $('fields').append(box);
  }
  function switchFields(){
    for(const key of Orchid.fields) $(key).value=active()[role][key]??'';
    $('params').value=active().params??'';
    paint();
  }
  function change(i,which='model'){
    current=i;role=which;
    $('paper').scrollTop=0;
    report('');
    switchFields();
  }
  function edit(e){
    if(!e.target.matches('input,textarea')) return;
    const {id,value}=e.target;
    if(id==='params') active().params=value;
    else active()[role][id]=value;
    dirty=true;revision++;
    report('');
    paint();
  }
  $('fields').addEventListener('input',edit);
  $('params').addEventListener('input',edit);
  function drawLibrary(){
    $('count').textContent=project.runs.length;
    $('add').disabled=project.runs.length>=Orchid.maxRuns;
    $('add').title=$('add').disabled?t('tooMany'):'';
    while($('runs').childElementCount>project.runs.length) $('runs').lastChild.remove();
    project.runs.forEach((run,i)=>{
      let node=$('runs').children[i];
      if(!node){
        node=el('button','run');node.onclick=()=>change(i);
        $('runs').append(node);
      }
      node.setAttribute('aria-pressed',i===current);
      const title=run.model.name || t('emptyRun'),sub=run.software.name || t('emptySoftware');
      node.title=title+' / '+sub;
      const lines=el('span','runText');
      lines.append(el('strong','',title),el('span','',sub));
      node.replaceChildren(el('span','num',number(i)),lines);
      if(allResults.entries.slice(i*2,i*2+2).some(e=>e.issues.length) || allResults.missingParams.includes(i+1)){
        const why=el('span','attention');why.append(icon('warn'),el('span','sr',t('pending')));node.append(why);
      }
    });
  }
  function drawFields(){
    $('editing').textContent=t('run',{n:number(current)});
    $('nameLabel').textContent=t(role+'Name');
    $('issues').replaceChildren();
    const pair=allResults.entries.slice(current*2,current*2+2);
    for(const e of pair){
      pressed(e.role,e.role===role);
      caption($(e.role),t(e.role));
      if(e.issues.length) $(e.role).append(el('span','badge',String(e.issues.length)));
    }
    const record=pair.find(e=>e.role===role);
    for(const key of Orchid.fields){
      const issue=record.issues.find(x=>x.field===key);
      const hint=$(key+'Hint');
      hint.textContent='';
      $(key).setAttribute('aria-invalid',String(!!issue && issue.reason!=='missing'));
      if(!issue) continue;
      if(key==='key'){
        const fix=el('button','fix',t('use',{key:record.key}));
        fix.id='fix';
        fix.onclick=()=>{
          $('key').value=record.key;
          $('key').dispatchEvent(new Event('input',{bubbles:true}));
          $('key').focus();
        };
        hint.append(t(issue.reason)+' · ',fix);
      } else if(issue.reason==='invalid' && key==='accessed') hint.textContent=t('accessCheck');
      else if(issue.reason==='invalid' && key==='url') hint.textContent=t('urlCheck');
      else hint.textContent=t(issue.reason);
    }
    const missing=allResults.missingParams.includes(current+1);
    const warn=pair.some(e=>e.issues.length) || missing;
    $('issues').className=warn?'warning':'complete';
    caption($('issues'),t(missing?'paramsMissing':warn?'fieldsHint':'checked'),warn?'warn':'tick');
  }
  function drawPreview(){
    const result=$('all').checked?allResults:Orchid.format(project,lang,current);
    for(const k of Object.keys(formats)) pressed(k,k===mode);
    const paper=$('paper'),frag=document.createDocumentFragment();
    let any=false;
    const lines=[];
    for(const item of result.entries){
      const {info:f,role:type}=item;
      if(item.text) {
        any=true;
        lines.push('['+item.key+'] '+item.text);
      }
      if(mode!=='overview') continue;
      if($('all').checked && type==='model') frag.append(el('h3','groupTitle',t('run',{n:number(item.run-1)})));
      const block=el('article','reference '+type);
      const head=el('div','refHead');
      const kind=el('h3');
      caption(kind,t(type),type);
      head.append(kind,el('code','citeKey',item.key));
      block.append(head);
      if(!f.name) block.append(el('p','empty',t('emptyRef')));
      else {
        const p=el('p','citation');
        if(f.author) p.append(f.author);
        if(f.date) p.append(' ('+f.date.slice(0,4)+')');
        if(p.textContent) p.append('. ');
        p.append(el('em','',f.name));
        if(f.version) p.append(' ('+t('versionLabel')+' '+f.version+')');
        p.append('.');
        block.append(p);
        if(f.id) block.append(el('div','meta','ID · '+f.id));
        if(f.url) block.append(el('div','urlLine',f.url));
        if(f.accessed) block.append(el('div','meta',t('accessed')+' '+f.accessed));
      }
      frag.append(block);
    }
    text=mode==='overview'?lines.join('\n\n'):result[mode];
    if(mode==='overview' && project.sample && text) text=result.notice+'\n\n'+text;
    if(!any) paper.replaceChildren(el('p','empty',t('empty')));
    else if(mode==='overview') paper.replaceChildren(frag);
    else paper.replaceChildren(el(mode==='methods'?'p':'pre',mode,text));
    $('download').disabled=$('copy').disabled=!text;
    caption($('download'),t('download',{format:mode==='bibtex'?'BibTeX':mode==='ris'?'RIS':mode==='methods'?t('methods'):t('defaultOutput')}));
  }
  function paint(){
    $('tag').textContent=t(project.sample?'demo':'yours');
    $('tag').className=project.sample?'example':'personal';
    try{allResults=Orchid.format(project,lang);}
    catch {
      $('save').disabled=$('download').disabled=$('copy').disabled=true;
      $('paper').textContent=t('badData');
      report('badData','error');return;
    }
    $('save').disabled=false;
    drawLibrary();drawFields();drawPreview();
  }
  function replace(next){
    if((dirty || protectedWork) && !confirm(t('replace'))) return false;
    project=next;dirty=false;protectedWork=false;revision++;
    $('all').checked=false;
    mode='overview';change(0);
    return true;
  }
  $('blank').onclick=()=>{if(replace({runs:[blank()]})) $('name').focus();};
  $('sample').onclick=()=>replace(example());
  $('add').onclick=()=>{
    if(project.runs.length>=Orchid.maxRuns) return;
    project.runs.push(blank());dirty=true;revision++;
    change(project.runs.length-1);$('name').focus();
  };
  $('remove').onclick=()=>{
    if(!confirm(t('removeConfirm'))) return;
    project.runs.splice(current,1);
    if(!project.runs.length){project.runs.push(blank());project.sample=false;}
    dirty=true;revision++;change(Math.min(current,project.runs.length-1));$('name').focus();
  };
  $('en').onclick=()=>translate('en',true);
  $('zh').onclick=()=>translate('zh-CN',true);
  $('help').onclick=()=>$('guide').showModal();
  for(const type of Orchid.roles) $(type).onclick=()=>change(current,type);
  for(const k of Object.keys(formats)) $(k).onclick=()=>{mode=k;$('paper').scrollTop=0;paint();};
  $('all').onchange=()=>{$('paper').scrollTop=0;paint();};
  $('copy').onclick=async()=>{
    const content=text;
    try{await navigator.clipboard.writeText(content);report('copied');}
    catch{
      const area=$('manual').querySelector('textarea');
      area.value=content;$('manual').showModal();area.select();
    }
  };
  function download(data,ext){
    const a=el('a');
    const href=URL.createObjectURL(new Blob([data],{type:ext==='json'?'application/json':'text/plain;charset=utf-8'}));
    const scope=ext==='json'?'project':mode+($('all').checked?'-all':'-'+number(current));
    a.download='LXCiteOrchid-'+(project.sample?'sample-':'')+scope+'.'+ext;
    a.href=href;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
    report('saved');
  }
  $('download').onclick=()=>download(text,formats[mode]);
  $('save').onclick=()=>{download(JSON.stringify(project,null,2),'json');protectedWork ||= dirty;dirty=false;};
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    if(!file) return;
    const start=revision;
    $('file').value='';
    $('open').disabled=true;
    report('opening','busy');
    try{
      if(file.size>Orchid.maxBytes) throw new Error();
      const next=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
      Orchid.format(next,lang);
      if(start!==revision){report('');return;}
      if(replace(next)) {protectedWork=true;report('loaded');}else report('');
    }catch{report('failed','error');}
    finally{$('open').disabled=false;}
  };
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
  translate(lang,false);
  switchFields();
})();
