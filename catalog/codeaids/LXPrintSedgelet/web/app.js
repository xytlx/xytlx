(() => {
  const get=id=>document.getElementById(id);
  const bind=(id,fn)=>{get(id).onclick=fn;};
  const press=(id,on)=>get(id).setAttribute('aria-pressed',String(on));
  const element=(tag,cls,value)=>{
    const el=document.createElement(tag);
    el.className=cls;
    if(value!==undefined)el.textContent=value;
    return el;
  };
  const key='LXPrintSedgelet.lang';
  let lang='en';
  try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN';}catch{}
  const t=(k,args={})=>messages[lang][k].replace(/\{(\w+)\}/g,(_,a)=>args[a]);
  const count=n=>t(n===1?'line':'lines',{n});
  let files=[],active=0,demo=false,paper='A4',job=null,offset=0,pair=true,zoom=0,scale=1;
  let busy=false,editing=false,backup=null,notice='',timer;
  const opts=()=>({files,lang,paper,size:parseInt(get('size').value,10),header:get('header').value,
    numbers:get('numbers').checked,wrap:get('wrap').checked,separate:get('separate').checked});
  function notify(message,undo=false){
    clearTimeout(timer);
    notice=message;
    get('notice').hidden=!message;
    get('undo').hidden=!undo;
    if(!message)return;
    get('message').textContent=t(message);
    if(!undo)timer=setTimeout(()=>notify(''),6000);
  }
  bind('dismiss',()=>notify(''));
  function translate(){
    document.documentElement.lang=lang;
    document.title='LXPrintSedgelet · '+t('title');
    document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
    document.querySelectorAll('[data-ph]').forEach(el=>el.placeholder=t(el.dataset.ph));
    document.querySelectorAll('[data-label]').forEach(el=>{
      el.title=t(el.dataset.label);
      const visible=el.querySelector('[data-t]')?.textContent;
      el.setAttribute('aria-label',visible&&el.title!==visible?visible+' · '+el.title:el.title);
    });
    press('en',lang==='en');press('zh',lang==='zh-CN');
    if(notice)get('message').textContent=t(notice);
    list();refresh();
  }
  function language(next){
    lang=next;
    try{localStorage.setItem(key,next);}catch{notify('savedSession');}
    translate();
  }
  bind('en',()=>language('en'));
  bind('zh',()=>language('zh-CN'));
  window.addEventListener('storage',event=>{
    if(event.key===key&&!document.querySelector('dialog[open]')){
      lang=event.newValue==='zh-CN'?'zh-CN':'en';translate();
    }
  });

  function list(){
    get('badge').hidden=!demo;
    get('hint').textContent=t(demo?'sampleHint':files.length?'fileHint':'empty');
    get('sample').hidden=!!files.length;
    get('details').hidden=!files.length;
    get('files').replaceChildren(...files.map((f,i)=>{
      const b=element('button','file');
      b.title=f.name;
      b.append(element('span','tag',String(i+1).padStart(2,'0')),element('span','name',f.name),
        element('span','count',count(f.text.split(/\r\n?|\n/).length)));
      b.setAttribute('aria-pressed',String(i===active));
      b.onclick=()=>{
        active=i;
        list();
        const first=job?.index.findIndex(p=>p.spans.some(s=>s.file===i));
        if(first>=0)jump(first);
        const current=get('files').children[i];current.focus({preventScroll:true});
        current.scrollIntoView({block:'nearest'});
      };
      return b;
    }));
    get('up').disabled=!active;
    get('down').disabled=active>=files.length-1;
    get('ranges').value=files[active]?.ranges||'';
    const f=files[active];
    if(f&&f.start>1)get('rangeHelp').textContent=t('bounds',{a:f.start,b:f.start+f.text.split(/\r\n?|\n/).length-1});
    else get('rangeHelp').textContent=t('rangeHint');
  }
  function replace(next,index,example=false){
    files=next;active=index;demo=example;offset=0;
    list();refresh(true);
    const first=job?.index.findIndex(p=>p.spans.some(s=>s.file===active));
    if(first>0)jump(first);
    get('files').children[active]?.scrollIntoView({block:'nearest'});
  }
  function loadSample(){
    notify('');replace(samples.map(f=>({...f,start:1,ranges:''})),0,true);
  }
  bind('sample',loadSample);
  bind('remove',()=>{
    backup={files:[...files],active,demo};
    replace(files.filter((_,i)=>i!==active),Math.max(0,active-1),demo&&files.length>1);
    notify('removed',true);
    if(!files.length)get('sample').focus();
  });
  bind('undo',()=>{if(backup)replace(backup.files,backup.active,backup.demo);notify('');backup=null;});
  function move(step){
    const copy=files.slice();
    copy.splice(active+step,0,...copy.splice(active,1));
    notify('');replace(copy,active+step,demo);
  }
  bind('up',()=>move(-1));bind('down',()=>move(1));
  function openEditor(edit){
    editing=edit;
    const f=edit?files[active]:null;
    get('filename').value=f?.name||'snippet-'+(demo?1:files.length+1)+'.txt';
    get('source').value=f?.text||'';
    get('start').value=f?.start||1;
    get('editTitle').textContent=t(edit?'edit':'paste');
    get('editInfo').hidden=!edit;
    get('editInfo').textContent=t(demo?'editSample':'editHint');
    get('editError').textContent='';
    get('apply').textContent=t(edit?'save':'add');
    get('editor').showModal();
  }
  bind('paste',()=>openEditor(false));bind('edit',()=>openEditor(true));
  bind('cancel',()=>get('editor').close());
  function tooMuch(next){return next.length>20||next.reduce((sum,f)=>sum+f.text.length,0)>200000;}
  bind('apply',()=>{
    const name=get('filename').value,text=get('source').value,start=Number(get('start').value);
    const error=k=>{get('editError').textContent=t(k);};
    if(!name.trim()||/[\p{Cc}\u2028\u2029]/u.test(name)||!text||text.includes('\0')||
        !text.isWellFormed()||!Number.isInteger(start)||start<1||start>10000000)return error('fieldError');
    const next=demo?(editing?[files[active]]:[]):files.slice();
    const index=editing?(demo?0:active):next.length;
    const old=next[index];
    const unchanged=old&&old.text.replace(/\r\n?/g,'\n')===text;
    next[index]={name,text:unchanged?old.text:text,start,ranges:unchanged&&old.start===start?old.ranges:''};
    if(tooMuch(next))return error('limit');
    get('editor').close();
    notify('');
    replace(next,index);
    get('ranges').focus();
  });
  bind('open',()=>get('pick').click());
  get('pick').onchange=async event=>{
    const picked=Array.from(event.target.files);event.target.value='';
    if(!picked.length)return;
    const next=demo?[]:files.slice(),index=next.length;
    if(picked.length+index>20||picked.reduce((n,f)=>n+f.size,0)>600060)return notify('limit');
    busy=true;get('studio').setAttribute('aria-busy','true');get('studio').querySelector('aside').inert=true;
    notify('');refresh();
    try{
      const decoder=new TextDecoder('utf-8',{fatal:true});
      for(const f of picked){
        const text=decoder.decode(await f.arrayBuffer());
        if(!text||text.includes('\0')||f.name.length>255||!f.name.trim()||/[\p{Cc}\u2028\u2029]/u.test(f.name))throw Error();
        next.push({name:f.name,text,start:1,ranges:''});
      }
      if(tooMuch(next))notify('limit');
      else {files=next;active=index;demo=false;offset=0;list();}
    }catch{notify('badFile');}
    finally{
      busy=false;get('studio').removeAttribute('aria-busy');get('studio').querySelector('aside').inert=false;
      refresh(true);
      const pos=job?.index.findIndex(p=>p.spans.some(s=>s.file===active));
      if(pos>0)jump(pos);
      get('files').children[active]?.scrollIntoView({block:'nearest'});
    }
  };
  get('ranges').oninput=()=>{
    if(!files.length)return;
    if(!get('undo').hidden)notify('');
    files[active].ranges=get('ranges').value;
    refresh(true);
    const pos=job?.index.findIndex(p=>p.spans.some(s=>s.file===active));
    if(pos>=0)jump(pos);
  };
  for(const id of ['numbers','wrap','separate','size','header'])get(id).oninput=()=>refresh();
  bind('a4',()=>{paper='A4';refresh();});
  bind('letter',()=>{paper='Letter';refresh();});

  function refresh(reset=false){
    if(reset)offset=0;
    press('a4',paper==='A4');press('letter',paper==='Letter');
    job=null;
    const error=get('error');error.replaceChildren();
    if(busy||!files.length)error.append(element('strong','',t(busy?'busy':'empty')));
    else {
      try{job=Sedge.paginate(opts());}
      catch(e){error.append(element('strong','',t('invalid')),element('p','',e.message));}
    }
    error.hidden=!!job;
    for(const id of ['html','json','print','page','smaller','bigger','fit','single','pair'])get(id).disabled=!job;
    get('status').hidden=!job;
    get('layoutStyle').textContent=job?Sedge.style(job):'';
    get('stats').textContent=job?t(job.pages.length===1?'one':'summary',{count:count(job.lineCount),pages:job.pages.length}):'';
    get('printSheets').replaceChildren();
    draw();
  }
  function ruler(width){
    const r=element('div','ruler');r.setAttribute('aria-hidden','true');
    r.append(element('span','mm','mm'));
    function tick(el,mm){el.style.left=mm/job.width*100+'%';r.append(el);}
    for(let i=2;i<job.width;i+=2){
      const bar=element('i','');
      bar.style.height=(i%10?3:7)+'px';tick(bar,i);
      if(i%(width<340?40:20)===0&&i<job.width-6)tick(element('span','',i),i);
    }
    for(const m of [14,job.width-14])tick(element('i','mark'),m);
    return r;
  }
  function draw(){
    const proof=get('proof'),stage=get('stage');
    const n=job?.pages.length||0;
    const multi=pair&&n>1;
    offset=Math.min(Math.max(0,n-(multi?2:1)),Math.max(0,offset));
    press('single',!pair);press('pair',pair);
    get('prev').disabled=!offset;
    get('next').disabled=!job||offset+(multi?2:1)>=n;
    get('page').value=job?offset+1:'';
    get('total').textContent='/ '+n;
    proof.replaceChildren();
    if(!job){get('fit').textContent='—';return;}
    const pw=job.width*96/25.4,ph=job.height*96/25.4;
    scale=zoom||Math.max(.2,Math.min((stage.clientWidth-(multi?76:54))/(multi?2:1)/pw,(stage.clientHeight-79)/ph,1.25));
    get('fit').textContent=Math.round(scale*100)+'%';
    get('smaller').disabled=scale<=.2;get('bigger').disabled=scale>=2;
    for(const p of job.pages.slice(offset,offset+(multi?2:1))){
      const el=element('div','paper');
      el.style.width=pw*scale+'px';el.style.height=(28+ph*scale)+'px';
      el.append(ruler(pw*scale));
      el.insertAdjacentHTML('beforeend',Sedge.sheet(job,p));
      el.lastElementChild.style.transform='scale('+scale+')';
      proof.append(el);
    }
  }
  function jump(i){offset=i;draw();get('stage').scrollTo(0,0);}
  bind('prev',()=>jump(offset-(pair?2:1)));
  bind('next',()=>jump(offset+(pair?2:1)));
  get('page').onchange=()=>jump((Number.parseInt(get('page').value,10)||1)-1);
  get('page').onkeydown=e=>{if(e.key==='Enter')get('page').blur();};
  bind('single',()=>{pair=false;zoom=0;draw();});
  bind('pair',()=>{pair=true;zoom=0;draw();});
  bind('smaller',()=>{zoom=Math.max(.2,scale-.1);draw();});
  bind('bigger',()=>{zoom=Math.min(2,scale+.1);draw();});
  bind('fit',()=>{zoom=0;draw();});
  new ResizeObserver(draw).observe(get('stage'));

  function download(type){
    if(!job)return;
    const data=type==='html'?Sedge.html(job):JSON.stringify(job,null,2);
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([data],{type:type==='html'?'text/html;charset=utf-8':'application/json'}));
    a.download='LXPrintSedgelet-pages.'+type;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    notify('exported');
  }
  bind('html',()=>download('html'));bind('json',()=>download('json'));
  bind('print',()=>{if(job)window.print();});
  window.addEventListener('beforeprint',()=>{
    get('printSheets').innerHTML=job?job.pages.map(p=>Sedge.sheet(job,p)).join(''):'';
  });
  window.addEventListener('afterprint',()=>get('printSheets').replaceChildren());
  bind('help',()=>get('guide').showModal());bind('close',()=>get('guide').close());

  const actions=['open','paste','ranges','edit','up','down','remove','sample','a4','letter','size','header','numbers','wrap','separate','single','pair','smaller','fit','bigger','prev','page','next','html','json','print','help','en','zh'];
  function matches(){
    const q=get('query').value.trim().toLowerCase(),results=get('results');
    results.replaceChildren();
    for(const id of actions){
      const target=get(id);
      if(target.disabled||!target.getClientRects().length||target.closest('[inert]'))continue;
      const name=messages[lang][id]||target.textContent;
      if(!name.toLowerCase().includes(q))continue;
      const b=element('button','',name);
      b.onclick=()=>{get('search').close();target.focus();};
      results.append(b);
    }
    if(!results.children.length)results.append(element('p','',t('noResults')));
  }
  function find(){
    if(document.querySelector('dialog[open]'))return;
    get('query').value='';get('search').showModal();matches();
  }
  bind('find',find);
  get('query').oninput=matches;
  get('query').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)get('results').querySelector('button')?.click();};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&get('search').open){e.preventDefault();get('search').close();return;}
    if(e.altKey&&(e.key==='/'||e.code==='Slash')){e.preventDefault();find();}
  });
  loadSample();translate();
})();
