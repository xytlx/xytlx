(() => {
  const $=id=>document.getElementById(id);
  const esc=Hazel.escape;
  const icons={
    plus:'M12 5v14M5 12h14',minus:'M5 12h14',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',next:'m10 6 6 6-6 6',
    new:'M6 3h8l5 5v13H5V3h1m7 0v6h6M9 14h6m-3-3v6',
    folder:'M3 19V5h7l2 3h8v3M3 19l2-8h17l-2 8Z',
    search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 6 5 5',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.2',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',image:'M3 4h18v16H3ZM3 17l6-6 4 4 3-3 5 5M16 8h.2',
    code:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
    device:'M3 4h18v6H3ZM3 14h18v6H3ZM7 7h.5M7 17h.5',server:'M5 2h14v20H5ZM5 9h14M5 15h14M8 6h1m-1 6h1m-1 6h1',
    router:'M3 6h18v12H3Zm3 4h8l-2-2m6 6h-8l2 2',
    switch:'M2 7h20v10H2ZM6 11v2m4-2v2m4-2v2m4-2v2',
    vm:'m12 2 9 5v10l-9 5-9-5V7Zm0 20V12L3 7m9 5 9-5',
    desktop:'M3 4h18v13H3Zm9 13v4m-5 0h10',wireless:'M2 9q10-10 20 0M5 13q7-7 14 0M9 16q3-3 6 0m-3 4v.1',
    storage:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0Zm0 0v12a8 3 0 1 0 16 0V6M4 12a8 3 0 1 0 16 0',
    link:'M10 14a5 5 0 0 1 0-7l3-3a5 5 0 0 1 7 7l-2 2M14 10a5 5 0 0 1 0 7l-3 3a5 5 0 0 1-7-7l2-2',
    shield:'m12 2 8 3v6q0 7-8 11-8-4-8-11V5Zm-4 10 3 3 5-6',
    example:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
    pen:'m4 16 12-12q2-2 4 0t0 4L8 20l-5 1Zm10-10 4 4',undo:'m9 5-6 6 6 6M3 11h11q7 0 7 8',redo:'m15 5 6 6-6 6m6-6H10q-7 0-7 8',
    fit:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M8 9h8v6H8Z',
    check:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7 12l3 3 7-7',
    warn:'M12 3 1.5 21h21ZM12 9v5m0 3v.1',close:'M6 6l12 12M6 18 18 6',
    boards:'M8 3h8v5H8ZM2 16h7v5H2Zm13 0h7v5h-7ZM12 8v4m-7 4v-4h14v4'
  };
  const icon=(name)=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="glyph"><path d="'+icons[name]+'"/></svg>';
  const sample={
    title:'Orion Lab',
    devices:[
      ['GW-01','North gateway','Edge','router',['lan1','lan2']],
      ['GW-02','South gateway','Edge','router',['lan1','lan2']],
      ['SW-01','Core switch A','Fabric','switch',['g1','g2','g3','g4']],
      ['SW-02','Core switch B','Fabric','switch',['g1','g2','g3','g4']],
      ['SRV-01','Compute','Workloads','server',['eth0','eth1']],
      ['VM-01','Test machine','Workloads','vm',['eth0','eth1']],
      ['NAS-01','Lab archive','Workloads','storage',['eth0','eth1']]
    ].map(([id,name,zone,kind,ports])=>({id,name,zone,kind,ports})),
    links:[
      ['GW-01','lan1','SW-01','g1','Uplink A','data'],
      ['GW-02','lan1','SW-02','g1','Uplink B','backup'],
      ['SW-01','g2','SRV-01','eth0','10 Gb/s','data'],
      ['SW-01','g3','VM-01','eth0','Lab data','data'],
      ['SW-02','g2','VM-01','eth1','Standby','backup'],
      ['SW-02','g3','NAS-01','eth0','Mgmt','control']
    ].map(([a,p,b,q,label,style])=>({from:{device:a,port:p},to:{device:b,port:q},label,style}))
  };
  let language='en', state={graph:sample,source:'sample'},tab='devices', zoom=null, result;
  let timer,noticeKey='',noticeError=false,noticeDetail='',opening=false;
  const storageKey='hazelwing.lang';
  try{if(localStorage.getItem(storageKey)==='zh-CN')language='zh-CN'}catch{}
  const t=(key,values={})=>messages[language][key].replace(/\{(\w+)\}/g,(_,k)=>values[k]);
  const modal=$('modal'), map=$('map'), stage=$('stage');
  const past=[],future=[];
  function localize(parent){
    parent.querySelectorAll('[data-t]').forEach(el=>{el.textContent=t(el.dataset.t)});
    parent.querySelectorAll('[data-i]').forEach(el=>{
      if(!el.querySelector('.glyph'))el.insertAdjacentHTML('afterbegin',icon(el.dataset.i));
    });
    parent.querySelectorAll('[data-tip]').forEach(el=>{
      el.title=t(el.dataset.tip);el.setAttribute('aria-label',el.title);
    });
  }
  function switchLanguage(lang,remember=true){
    language=lang;
    if(remember)try{localStorage.setItem(storageKey,lang)}catch{}
    document.documentElement.lang=lang;
    document.title='LXTopoHazelwing · '+t('diagram');
    for(const key of ['en','zh'])$(key).setAttribute('aria-pressed',String(key==='en'?lang==='en':lang==='zh-CN'));
    localize(document);
    render();
    if(noticeKey)notice(noticeKey,noticeError,'');
  }
  function notice(key,error=false,detail=''){
    clearTimeout(timer);
    noticeKey=key;noticeError=error;noticeDetail=detail;
    const n=$('notice');
    n.hidden=!key;
    if(!key)return;
    n.setAttribute('role',error?'alert':'status');
    n.innerHTML=icon(error?'warn':'check')+'<span>'+esc(t(key)+' '+noticeDetail)+'</span>';
    if(key!=='loading')timer=setTimeout(()=>{n.hidden=true;noticeKey=''},error?7000:2600);
  }
  const snapshot=()=>structuredClone(state.graph);
  function commit(graph,source){
    Hazel.validate(graph,language);
    past.push(state); if(past.length>40)past.shift();
    future.length=0;
    state={graph,source:source||(state.source==='sample'?'modified':state.source)};
    if(source){zoom=null;tab='devices'}
    render();
    notice(source?'loaded':'saved');
  }
  function history(from,to){
    if(!from.length)return;
    to.push(state); state=from.pop();zoom=null;notice('');render();
  }
  function size(){
    const svg=map.querySelector('svg');
    if(!svg)return;
    const {width,height}=svg.viewBox.baseVal;
    const fit=Math.min((stage.clientWidth-28)/width,(stage.clientHeight-18)/height,1.5);
    const ratio=zoom??Math.max(.23,fit);
    svg.style.width=width*ratio+'px';svg.style.height=height*ratio+'px';
    $('percent').textContent=Math.round(ratio*100)+'%';
    return ratio;
  }
  new ResizeObserver(size).observe(stage);
  function changeZoom(factor){
    const current=size();
    if(!current)return;
    zoom=Math.max(.23,Math.min(3,current*factor));size();
  }
  const endpoints=l=>l.from.device+' / '+l.from.port+' ↔ '+l.to.device+' / '+l.to.port;
  const groups=()=>[...new Set(state.graph.devices.map(d=>d.zone))];
  function row(i,kind,name,sub,color,bad=false){
    return '<button class="row tint'+color+'" data-index="'+i+'" title="'+esc(name+' · '+sub)+'">'+
      '<span class="tile">'+icon(kind)+'</span><span class="rowtext"><strong>'+esc(name)+'</strong><small>'+esc(sub)+'</small></span>'+
      (bad?'<span class="issue" aria-label="'+t('unresolved')+'">'+icon('warn')+'</span>':icon('next'))+'</button>';
  }
  function inventory(){
    const {devices,links}=state.graph;
    const showing=tab==='devices';
    $('devices').setAttribute('aria-pressed',String(showing));$('links').setAttribute('aria-pressed',String(!showing));
    $('addDevice').hidden=!showing;$('addLink').hidden=showing;
    $('dc').textContent=devices.length;$('lc').textContent=links.length;
    let html='';
    if(showing){
      groups().forEach((zone,k)=>{
        const rows=devices.filter(d=>d.zone===zone);
        html+='<div class="zone tint'+k%3+'"><i></i><span title="'+esc(zone)+'">'+esc(zone)+'</span><small>'+rows.length+'</small></div>';
        for(const d of rows)html+=row(devices.indexOf(d),d.kind||'device',d.name||d.id,
          (d.name?d.id+'  ·  ':'')+(d.ports.length===1?t('onePort'):t('manyPorts',{n:d.ports.length})),k%3);
      });
    }else{
      html=links.map((l,i)=>row(i,'link',l.label||t('link')+' '+(i+1),endpoints(l),Hazel.styles.indexOf(l.style||'data'),result.warnings.some(w=>w.links.includes(i)))).join('');
    }
    $('list').innerHTML=html||'<p class="hint">'+t(showing?'noDevices':'noLinks')+'</p>';
  }
  function render(){
    const g=state.graph;
    result=Hazel.draw(g,language,true);
    $('title').textContent=g.title||t('defaultTitle');
    $('rename').title=t('rename')+' · '+$('title').textContent;
    $('rename').setAttribute('aria-label',$('rename').title);
    $('sample').textContent=t(state.source);
    $('summary').textContent=t('counts',{zones:groups().length,devices:g.devices.length,links:g.links.length});
    $('undo').disabled=!past.length;$('redo').disabled=!future.length;
    for(const id of ['fit','plus','minus','percent','svgBtn'])$(id).disabled=!g.devices.length;
    const n=result.warnings.length;
    $('checks').innerHTML=icon(n?'warn':'check')+(n?t('issues',{n}):t('ok'))+icon('next');
    $('checks').classList.toggle('attention',!!n);
    inventory();
    map.innerHTML=g.devices.length?result.svg:'';
    $('empty').hidden=!!g.devices.length; map.hidden=!g.devices.length;
    size();
  }
  function selectTab(id){
    tab=id;inventory();$('list').scrollTop=0;
  }
  function hideMenu(){
    $('menu').hidden=true;$('exportBtn').setAttribute('aria-expanded','false');
  }
  function show(title,content,focusId){
    hideMenu();
    modal.innerHTML='<div class="dialoghead"><h2 id="dialogTitle">'+t(title)+'</h2><button id="close" data-tip="close" data-i="close"></button></div>'+content;
    localize(modal);
    $('close').onclick=()=>modal.close();
    if(!modal.open)modal.showModal();
    if(focusId)$(focusId).focus();
  }
  const actions=(id,key,deletable=false)=>'<div class="actions">'+
    (deletable?'<button type="button" id="remove" class="remove">'+t('remove')+'</button>':'')+
    '<button type="button" id="cancel">'+t('cancel')+'</button><button class="primary" id="'+id+'">'+t(key)+'</button></div>';
  function confirmChange(title,question,onYes,action='load',back){
    show(title,'<p>'+esc(question)+'</p>'+actions('confirm',action),'cancel');
    $('cancel').onclick=()=>back?back():modal.close();
    $('confirm').onclick=()=>{modal.close();onYes()};
  }
  const input=(key,id,value='',extra='')=>'<label>'+t(key)+'<input autocomplete="off" id="'+id+'" value="'+esc(value)+'" '+extra+'></label>';
  const select=(key,id,options,selected)=>'<label>'+t(key)+'<select id="'+id+'">'+options.map(v=>'<option value="'+v+'" '+(v===selected?'selected':'')+'>'+t(v)+'</option>').join('')+'</select></label>';
  const dataList=(id,items)=>'<datalist id="'+id+'">'+items.map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist>';
  const value=id=>$(id).value;
  function edit(title,body,focusId,onSave,onRemove,refresh){
    show(title,'<form id="form" novalidate>'+body+'<p id="error" role="alert" tabindex="-1" hidden></p>'+actions('save','save',!!onRemove)+'</form>',focusId);
    const toggle=document.createElement('button');
    toggle.id='formLanguage';
    toggle.type='button';
    toggle.lang=language==='en'?'zh-CN':'en';
    toggle.textContent=language==='en'?'简体中文':'English';
    toggle.onclick=()=>{
      const scroll=modal.scrollTop;
      switchLanguage(toggle.lang);
      refresh();
      $('formLanguage').focus({preventScroll:true});
      modal.scrollTop=scroll;
    };
    $('close').before(toggle);
    $('cancel').onclick=()=>modal.close();
    if(onRemove)$('remove').onclick=onRemove;
    $('form').onsubmit=event=>{
      event.preventDefault();
      try{onSave();modal.close()}
      catch(e){$('error').hidden=false;$('error').textContent=e.message;$('error').focus()}
    };
  }

  function editDevice(i=-1,draft){
    const g=state.graph, old=g.devices[i];
    const d=draft||old||{id:'',name:'',zone:'',kind:'device',ports:[]};
    const ids=g.devices.map((a,j)=>a.zone===old?.zone?j:-1).filter(j=>j!==-1);
    const index=ids.indexOf(i);
    const source=Array.isArray(d.ports)?(d.ports.some(p=>/[,，]|^\[|^\s|\s$/u.test(p))?JSON.stringify(d.ports):d.ports.join(', ')):d.ports;
    const fields='<div class="pair">'+input('id','deviceId',d.id,'required')+select('kind','kind',Hazel.kinds,d.kind||'device')+'</div>'+
      input('name','name',d.name||'','placeholder="'+t('optional')+'"')+
      input('zone','zone',d.zone,'required list="zoneList"')+dataList('zoneList',groups())+
      '<label>'+t('ports')+'<textarea id="ports" rows="2" spellcheck="false">'+esc(source)+'</textarea></label>'+
      '<p class="hint">'+t('portHelp')+' '+t('portExact')+'</p>'+
      (old&&ids.length>1?'<div class="order"><span>'+t('order')+'</span><button type="button" id="up" data-i="up" data-tip="moveUp"></button><output id="position"></output><button type="button" id="down" data-i="down" data-tip="moveDown"></button></div>':'');
    let pos=draft?.pos??index;
    const read=()=>({id:value('deviceId'),zone:value('zone'),name:value('name'),kind:value('kind'),ports:value('ports'),pos});
    edit(old?'editDevice':'addDevice',fields,'deviceId',()=>{
      const row=read();delete row.pos;
      if(!row.name)delete row.name;
      if(row.ports.trimStart().startsWith('[')){
        try{row.ports=JSON.parse(row.ports)}catch{throw new Error(t('portError'))}
      }else row.ports=row.ports.split(/[,\n，]/).map(s=>s.trim()).filter(Boolean);
      const next=snapshot();
      if(old){
        next.devices[i]=row;
        if(old.id!==row.id)for(const l of next.links)for(const e of [l.from,l.to])if(e.device===old.id)e.device=row.id;
        if(row.zone===old.zone&&pos!==index){
          const sorted=ids.map(j=>next.devices[j]);
          sorted.splice(pos,0,sorted.splice(index,1)[0]);
          ids.forEach((j,k)=>{next.devices[j]=sorted[k]});
        }
      }else next.devices.push(row);
      commit(next);
    },old?()=>{
      const draft=read();
      confirmChange('deleteTitle',t('removeDevice'),()=>{
        const next=snapshot();next.devices.splice(i,1);commit(next);
      },'remove',()=>editDevice(i,draft));
    }:null,()=>editDevice(i,read()));
    if($('up')){
      const update=()=>{
        $('up').disabled=pos<=0;$('down').disabled=pos>=ids.length-1;
        $('position').textContent=(pos+1)+' / '+ids.length;
        $('position').parentNode.hidden=value('zone')!==old.zone;
      };
      $('up').onclick=()=>{pos--;update()};$('down').onclick=()=>{pos++;update()};$('zone').oninput=update;update();
    }
  }
  function editLink(i=-1,draft){
    const g=state.graph,old=g.links[i];
    const d=draft||old||{from:{device:'',port:''},to:{device:'',port:''}};
    const end=k=>'<fieldset><legend>'+t(k)+'</legend><div class="pair">'+input('device',k+'Device',d[k].device,'list="devList" required')+
      input('port',k+'Port',d[k].port,'list="'+k+'List" required')+'</div><div id="'+k+'Choices"></div></fieldset>';
    const read=()=>({from:{device:value('fromDevice'),port:value('fromPort')},to:{device:value('toDevice'),port:value('toPort')},
      label:value('label'),style:value('style')});
    edit(old?'editLink':'addLink',dataList('devList',g.devices.map(d=>d.id))+end('from')+end('to')+
      '<div class="pair">'+input('label','label',d.label||'','placeholder="'+t('optional')+'"')+select('style','style',Hazel.styles,d.style||'data')+
      '</div><p class="hint">'+t('linkHelp')+'</p>','fromDevice',()=>{
        const next=snapshot();next.links[old?i:next.links.length]=read();commit(next);
      },old?()=>{
        const draft=read();
        confirmChange('deleteTitle',t('removeLink'),()=>{
          const next=snapshot();next.links.splice(i,1);commit(next);
        },'remove',()=>editLink(i,draft));
      }:null,()=>editLink(i,read()));
    for(const k of ['from','to']){
      const update=()=>{
        const ports=g.devices.find(d=>d.id===value(k+'Device'))?.ports||[];
        $(k+'Choices').innerHTML=dataList(k+'List',ports);
      };
      $(k+'Device').oninput=update;update();
    }
  }
  function showChecks(){
    const warnings=result.warnings;
    show('review','<p>'+t(warnings.length?'repair':'nothing')+'</p>'+warnings.map(w=>
      '<div class="warning"><strong>'+icon('warn')+esc(w.message)+'</strong>'+w.links.map(i=>
        '<button data-fix="'+i+'">'+t('link')+' '+(i+1)+' · '+esc(endpoints(state.graph.links[i]))+icon('next')+'</button>').join('')+'</div>').join(''));
    modal.querySelectorAll('[data-fix]').forEach(b=>b.onclick=()=>editLink(Number(b.dataset.fix)));
  }
  async function openFile(file){
    if(!file||opening)return;
    opening=true; $('importBtn').disabled=true; notice('loading');
    try{
      if(file.size>524288){notice('tooLarge',true);return}
      const bytes=await file.arrayBuffer();
      const graph=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      try{Hazel.validate(graph,language)}catch(e){notice('badImport',true,e.message);return}
      notice('');
      confirmChange('open',t('replace'),()=>commit(graph,'imported'));
    }catch{notice('invalid',true)}
    finally{opening=false;$('importBtn').disabled=false}
  }
  function download(vector){
    const data=vector?Hazel.draw(state.graph,language).svg:JSON.stringify(state.graph,null,2);
    const url=URL.createObjectURL(new Blob([data],{type:vector?'image/svg+xml':'application/json'}));
    const a=document.createElement('a');
    a.href=url;a.download='LXTopoHazelwing.'+(vector?'svg':'json');a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    hideMenu();$('exportBtn').focus();
    const missing=vector&&result.warnings.some(w=>w.code!=='used_twice');
    notice(missing?'omitted':'downloaded',missing);
  }
  function findAction(){
    if(modal.open)return;
    const targets=['addDevice','addLink','devices','links','newBtn','importBtn','example','rename','undo','redo','fit','plus','minus','checks','help','exportBtn','en','zh'];
    const names={newBtn:'newFile',importBtn:'open',plus:'bigger',minus:'smaller',checks:'review',exportBtn:'export'};
    show('find',input('find','query')+'<p class="hint">'+t('findHint')+'</p><div id="matches"></div>','query');
    function focusAction(id){
      modal.close();
      if(['addDevice','addLink'].includes(id))selectTab(id==='addDevice'?'devices':'links');
      $(id).focus();
    }
    function update(){
      const q=value('query').trim().toLowerCase();
      const list=targets.filter(id=>!$(id).disabled).map(id=>[id,id==='en'||id==='zh'?$(id).textContent:t(names[id]||id)])
        .filter(([,name])=>name.toLowerCase().includes(q));
      $('matches').innerHTML=list.map(([id,name])=>'<button data-focus="'+id+'">'+esc(name)+icon('next')+'</button>').join('')||'<p>'+t('noResults')+'</p>';
      $('matches').querySelectorAll('button').forEach(b=>b.onclick=()=>focusAction(b.dataset.focus));
      $('query').onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing&&list.length){e.preventDefault();focusAction(list[0][0])}
      };
    }
    $('query').oninput=update; update();
  }
  $('newBtn').onclick=()=>confirmChange('startNew',t('replace'),()=>commit({devices:[],links:[]},'mine'),'new');
  $('example').onclick=()=>confirmChange('example',t('replace'),()=>commit(sample,'sample'));
  $('importBtn').onclick=()=>$('file').click();
  $('file').onchange=()=>{const f=$('file').files[0];$('file').value='';openFile(f)};
  $('exportBtn').onclick=()=>{
    if(!$('menu').hidden)return hideMenu();
    $('menu').hidden=false;$('exportBtn').setAttribute('aria-expanded','true');
  };
  $('svgBtn').onclick=()=>download(true);$('jsonBtn').onclick=()=>download(false);
  function rename(draft){
    edit('rename',input('title','newTitle',draft),'newTitle',()=>{
      const next=snapshot();next.title=value('newTitle');commit(next);
    },null,()=>rename(value('newTitle')));
  }
  $('rename').onclick=()=>rename(state.graph.title||'');
  $('devices').onclick=()=>selectTab('devices');$('links').onclick=()=>selectTab('links');
  $('addDevice').onclick=$('start').onclick=()=>{selectTab('devices');editDevice()};
  $('addLink').onclick=()=>editLink();
  $('list').onclick=e=>{
    const r=e.target.closest('[data-index]');
    if(r)(tab==='devices'?editDevice:editLink)(Number(r.dataset.index));
  };
  map.onclick=e=>{
    const item=e.target.closest('[data-node],[data-link]');
    if(!item)return;
    if(item.hasAttribute('data-node'))editDevice(Number(item.dataset.node));else editLink(Number(item.dataset.link));
  };
  map.onkeydown=e=>{
    if(['Enter',' '].includes(e.key)){e.preventDefault();map.onclick(e)}
  };
  $('en').onclick=()=>switchLanguage('en');$('zh').onclick=()=>switchLanguage('zh-CN');
  $('undo').onclick=()=>history(past,future);$('redo').onclick=()=>history(future,past);
  $('fit').onclick=()=>{zoom=null;size();stage.scrollTo(0,0)};
  $('percent').onclick=()=>{zoom=1;size()};
  $('plus').onclick=()=>changeZoom(1.2);$('minus').onclick=()=>changeZoom(1/1.2);
  $('checks').onclick=showChecks;$('find').onclick=findAction;
  $('help').onclick=()=>show('help','<ol>'+['h1','h2','h3','h4','h5'].map(key=>'<li>'+t(key)+'</li>').join('')+'</ol>');
  document.addEventListener('click',e=>{if(!e.target.closest('.export'))hideMenu()});
  document.addEventListener('focusin',e=>{if(!e.target.closest('.export'))hideMenu()});
  document.addEventListener('keydown',e=>{
    if(modal.open)return;
    if(e.altKey&&(e.code==='Slash'||e.key==='/')){e.preventDefault();findAction()}
    if(e.key==='Escape'&&!$('menu').hidden){hideMenu();$('exportBtn').focus()}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
  });
  switchLanguage(language,false);
})();
