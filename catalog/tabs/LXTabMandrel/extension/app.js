'use strict';
(() => {
  const live = location.protocol==='chrome-extension:' && typeof Native!=='undefined';
  const $ = id=>document.getElementById(id);
  const modal=document.querySelector('dialog');
  const paths={
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2.3c-1 .8-2 1-2 2.7m0 3v.1',
    branch:'M4 3h6v5H4zM14 9h6v5h-6zM14 17h6v5h-6zM7 8v10q0 2 2 2h5M7 11h7',
    plus:'M5 12h14M12 5v14', close:'M5 5l14 14M19 5 5 19',
    edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
    tabs:'M3 6h16v14H3zM6 3h16v14M3 10h16',info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6m0-10v.2',
    export:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
    import:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
    shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 11l3 3 5-5',
    next:'M4 12h16m-6-6 6 6-6 6', undo:'M9 5l-6 6 6 6m-6-6h11q7 0 7 8',
    scan:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5m3-3h10',
    sample:'M4 3h16v18H4zM8 8h8m-8 4h6m-6 4h4',
    folder:'M2 5h8l2 3h10v12H2z',check:'M4 12l5 5L20 6',skip:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M6 18 18 6',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2Q3 12 12 22Q21 12 12 2'
  };
  function el(tag,cls='',...children){
    const e=document.createElement(tag);
    e.className=cls;
    e.append(...children);
    return e;
  }
  function icon(name){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','icon');
    path.setAttribute('d',paths[name]);
    svg.append(path);
    return svg;
  }
  const examples=[
    {pattern:'*.atlas.test',group:'Research'},
    {pattern:'private.atlas.test',group:null},
    {pattern:'studio.test',group:'Design'},
    {pattern:'paper.test',group:'Reading'},
    {pattern:'*.paper.test',group:'Reading'}
  ];
  const sample=['docs.atlas.test','map.atlas.test','private.atlas.test','studio.test',
      'paper.test','blog.paper.test','news.test','chrome://settings'].join('\n');
  let text=sample;
  const key='mandrel.rules', langKey='mandrel.language';
  let temp=false,invalid=false;
  function read(k){try{return localStorage.getItem(k);}catch{temp=true;return null;}}
  function write(k,value){try{localStorage.setItem(k,value);}catch{temp=true;}}
  let lang=read(langKey)==='zh-CN'?'zh-CN':'en';
  let rules=live?[]:examples;
  const cached=read(key);
  if(cached!==null) try {rules=Mandrel.parse(cached);} catch {invalid=true;rules=[];}
  let state=null, receipt=null, filter='all', rows=[], moves=[], message=null, busy=false;
  let draft=null;
  function t(key,vars={}){
    return words[key][lang==='en'?0:1].replace(/\{(\w+)\}/g,(_,k)=>vars[k]);
  }
  function label(id,key=id,only=false){
    const e=$(id);
    e.replaceChildren();
    if(e.dataset.icon) e.append(icon(e.dataset.icon));
    if(only){ e.title=t(key); e.setAttribute('aria-label',t(key)); }
    else e.append(t(key));
  }
  function button(id,key,action,cls=''){
    const b=el('button',cls,t(key));
    b.type='button';
    if(id) b.id=id;
    b.onclick=action;
    return b;
  }
  const colors=['blue','purple','cyan','orange','green','pink','red','yellow','grey'];
  function color(group){
    const existing=state?.groups.find(g=>g.title===group);
    if(existing && colors.includes(existing.color)) return existing.color;
    const names=[...new Set(rules.map(r=>r.group).filter(Boolean))];
    return colors[names.indexOf(group)%colors.length]||'grey';
  }
  function badge(group){
    return group===null ? el('span','badge grey',icon('skip'),t('skip')) :
      el('span','badge '+color(group),el('span','dot'),el('bdi','',group));
  }
  function announce(key,vars={},error=false){
    message=key?{key,vars,error}:null;
    status();
  }
  function status(){
    $('storage').hidden=!temp&&!invalid;
    $('storage').textContent=temp?t('temporary'):invalid?t('invalidSaved'):'';
    $('notice').hidden=!message&&!busy;
    $('notice').className=message?.error?'warning':'';
    $('notice').textContent=busy?t('busy'):message?t(message.key,message.vars):'';
  }
  function localTabs(){
    return text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map((value,id)=>{
      const url=/^[a-z][a-z\d+.-]*:\/\//i.test(value)?value:'https://'+value;
      return Mandrel.tab({url,id});
    });
  }
  function paintRules(){
    $('rules').replaceChildren();
    $('ruleCount').textContent=rules.length;
    $('ruleLabels').replaceChildren(el('span','',t('domainLabel')),el('span','',t('target')));
    $('ruleLabels').hidden=!rules.length;
    if(!rules.length) $('rules').append(el('p','empty',t('noRules')));
    rules.forEach(({pattern,group},index)=>{
      const type=group===null?'except':pattern.startsWith('*.')?'wild':'exact';
      const btn=button('','edit',()=>show('edit',{index,pattern,group:group??'',exclude:group===null}),'plain edit');
      btn.replaceChildren(icon('edit'));
      btn.title=t('edit')+' '+pattern;
      btn.setAttribute('aria-label',btn.title);
      const e=el('div','rule ruleGrid '+(group===null?'grey':color(group)),
        el('div','pattern',el('bdi','mono',pattern),el('small','',t(type))),badge(group),btn);
      $('rules').append(e);
    });
    $('examples').hidden=rules.length>0;
    $('export').disabled=$('clear').disabled=!rules.length;
  }
  function paintResults(){
    const tabs=live?state?.tabs||[]:localTabs();
    rows=Mandrel.plan(tabs,rules,state?.groups);
    moves=rows.filter(r=>r.reason==='move');
    const same=rows.filter(r=>r.reason==='same');
    const skipped=rows.filter(r=>!['move','same'].includes(r.reason));
    const choices={all:rows,ready:moves,same,skipped};
    if (!choices[filter].length) filter='all';
    $('tabCount').textContent=rows.length;
    $('summary').replaceChildren();
    $('summary').hidden=!tabs.length;
    $('tabLabels').hidden=!tabs.length;
    $('tabLabels').replaceChildren(...['host','via','result'].map(k=>el('span','',t(k))));
    const filters=el('div','filters');
    for(const [key,set] of Object.entries(choices)){
      if(key==='same'&&!set.length) continue;
      const b=button('',key,()=>{filter=key;paintResults();$('summary').querySelector('[aria-pressed=true]').focus();});
      b.append(el('b','',set.length));
      b.setAttribute('aria-pressed',filter===key);
      filters.append(b);
    }
    const bar=el('div','bar');
    bar.setAttribute('aria-hidden','true');
    for(const r of rows) {
      const part=el('span',['same','move'].includes(r.reason)?color(r.rule.group):'grey');
      bar.append(part);
    }
    $('summary').append(filters,bar);
    const list=$('results');
    list.replaceChildren();
    if(!tabs.length) list.append(el('p','empty',icon('tabs'),t(!live?'noTabs':state?'noOther':'noScan')));
    choices[filter].forEach(row=>{
      const {reason,rule,host}=row;
      const dest=['move','same'].includes(reason);
      const why=rule?el('div','via',el('bdi','',rule.pattern)):el('span','via','—');
      if(rule) why.title=t('row',{n:rule.index+1})+' · '+t(rule.group===null?'except':rule.wild?'wild':'exact');
      const result=dest?badge(rule.group):el('span','reason '+reason,t(reason));
      if(reason==='same') result.prepend(icon('check'),el('span','sr',t('same')));
      const name=el('div','tabname',icon('globe'),el('bdi','',host||t('hiddenAddress')));
      if(!host)name.classList.add('muted');
      list.append(el('div','result tabGrid',name,why,result));
    });
    $('review').disabled=!moves.length;
    $('undo').disabled=!receipt;
    $('undo').hidden=!receipt;
  }
  function paint(){
    document.documentElement.lang=lang;
    document.title='LXTabMandrel · '+t('title');
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    for(const k of ['help','title','rulesTitle','add','import','export','examples','priority','explain','previewTitle','editTabs','undo','review','privacy']) label(k);
    label('mode',live?'live':'offline');
    label('intro',live?'introLive':'introLab');
    label('scope',live?'scopeLive':'scopeLab');
    label('clear','clear',true);
    $('scan').hidden=!live;
    $('editTabs').hidden=live;
    label('scan',state?'rescan':'scan');
    $('scan').className=state?'':'primary';
    paintRules();
    paintResults();
    status();
  }

  function switchLanguage(to,persist=true){
    const pos=[$('rules').scrollTop,$('results').scrollTop,modal.scrollTop];
    lang=to;
    if(persist) write(langKey,to);
    paint();
    if(modal.open) drawDialog();
    $('rules').scrollTop=pos[0];
    $('results').scrollTop=pos[1];
    modal.scrollTop=pos[2];
  }
  function useRules(next,msg){
    try { Mandrel.validate(next); } catch(e){return invalidRule(e);}
    write(key,Mandrel.serialize(next));
    rules=next;
    invalid=false;
    filter='all';
    if(modal.open) modal.close();
    announce(msg,{n:rules.length});
    paint();
  }

  function show(kind,data={}){
    draft={kind,...data};
    drawDialog();
    modal.showModal();
    modal.scrollTop=0;
    ($('pattern')||$('inputTabs')||$('close')).focus();
  }
  function invalidRule(error){
    const key=Object.hasOwn(words,error.message)?error.message:'format';
    if(!modal.open) return announce(key,{},true);
    draft.error=key;
    $('error').textContent=t(key);
  }
  const cancel=()=>modal.close();
  const actions=(...buttons)=>el('div','dialogActions',...buttons);
  function drawDialog(){
    const d=draft;
    const body=$('content');
    const back=button('cancel','cancel',cancel);
    body.replaceChildren();
    $('dialogTitle').textContent=t(d.kind);
    $('zhDialog').textContent=lang==='en'?'简体中文':'English';
    $('zhDialog').lang=lang==='en'?'zh-CN':'en';
    label('close','close',true);
    $('error').textContent=d.error?t(d.error):'';
    if(d.kind==='edit'||d.kind==='add'){
      const form=el('form');
      const field=(id,key)=>{
        const i=el('input');
        i.id=id;
        i.autocomplete='off';
        i.spellcheck=false;
        i.value=d[id];
        i.oninput=()=>{d[id]=i.value;};
        form.append(el('label','',t(key),i));
        return i;
      };
      const pattern=field('pattern','domainLabel');
      pattern.placeholder='*.atlas.test';
      form.append(el('p','hint',t('hint')));
      const select=el('select');
      select.id='kind';
      select.add(new Option(t('assign'),'group'));
      select.add(new Option(t('exclude'),'except'));
      select.value=d.exclude?'except':'group';
      form.append(el('label','',t('kind'),select));
      const group=field('group','target');
      group.placeholder=t('groupHint');
      group.parentElement.hidden=d.exclude;
      const suggestions=el('datalist');
      suggestions.id='existing';
      group.setAttribute('list',suggestions.id);
      for(const value of new Set([...rules.map(r=>r.group),...(state?.groups||[]).map(g=>g.title)])){
        if(value) suggestions.append(new Option(value,value));
      }
      form.append(suggestions);
      select.onchange=()=>{
        d.exclude=select.value==='except';
        group.parentElement.hidden=d.exclude;
      };
      const save=button('save','save',null,'primary');
      save.type='submit';
      form.onsubmit=event=>{
        event.preventDefault();
        const next=rules.slice();
        next[d.index]={pattern:pattern.value.trim(),group:d.exclude?null:group.value.trim()};
        useRules(next,'saved');
      };
      const foot=actions(back,save);
      if(d.kind==='edit') foot.prepend(button('delete','delete',
        ()=>useRules(rules.filter((_,i)=>i!==d.index),'removed'),'danger plain'));
      form.append(foot);
      body.append(form);
    }
    if(d.kind==='editTabs'){
      const input=el('textarea');
      input.id='inputTabs';
      input.spellcheck=false;
      input.value=d.text;
      input.oninput=()=>{d.text=input.value;};
      body.append(el('label','',t('addresses'),input),el('p','hint',t('addressesHint')),
        actions(button('sample','sample',()=>{d.text=input.value=sample;}),back,
          button('preview','preview',()=>{
            if(input.value.length>100000||input.value.split('\n').length>500) return invalidRule(Error('tooMany'));
            text=input.value;
            filter='all';
            announce(null);
            modal.close();
            paintResults();
          },'primary')));
    }
    if(d.kind==='replace'){
      body.append(el('p','',t('replaceText',{n:rules.length,m:d.rules.length})));
      for(const r of d.rules) body.append(el('div','line',el('bdi','mono',r.pattern),badge(r.group)));
      body.append(actions(back,button('replace','replace',()=>useRules(d.rules,'replaced'),'primary')));
    }
    if(d.kind==='clear') body.append(el('p','',t('emptyText')),actions(back,
      button('empty','empty',()=>useRules([],'replaced'),'danger')));
    if(d.kind==='reviewTitle'){
      const names=new Set(moves.map(r=>r.rule.group));
      body.append(el('p','summaryText',t('matched',{n:moves.length,m:names.size})),
        el('p','hint',t(live?'reviewNote':'labNote')));
      for(const group of names){
        const tabs=moves.filter(r=>r.rule.group===group);
        body.append(el('div','groupHead',badge(group),el('span','',t(tabs[0].dest===undefined?'created':'reuse'))));
        for(const tab of tabs){
          const old=state?.groups.find(g=>g.id===tab.groupId);
          const line=el('div','line',el('bdi','mono',tab.host));
          line.append(live?el('small','',t('before')+' · '+(old?old.title||t('untitled'):t('ungrouped'))):
            el('small','',tab.rule.pattern));
          body.append(line);
        }
      }
      body.append(live?actions(back,button('confirm','confirm',()=>run('apply'),'primary')):
        actions(button('dismiss','close',cancel,'primary')));
    }
    if(d.kind==='help'){
      body.append(el('h3','',t('how')));
      for(let i=1;i<=4;i++) body.append(el('div','step',icon(['','folder','edit','import','tabs'][i]),el('span','',t('step'+i))));
      body.append(el('h3','',t('tips')));
      for(const k of ['helpRules','helpPrivacy','helpUndo']) body.append(el('p','',t(k)));
      body.append(actions(button('dismiss','close',cancel,'primary')));
    }
  }
  async function run(action){
    if(!live||busy) return;
    if(modal.open) modal.close();
    busy=true;
    document.querySelector('main').inert=true;
    status();
    try {
      if(action==='apply'){
        const info=await Native.apply(state,moves,color);
        if(info.changes.length) receipt=info;
        announce(info.failed?'partial':'done',{n:info.changes.length,m:info.failed},!!info.failed);
      } else if(action==='undo'&&receipt){
        const r=await Native.undo(receipt);
        receipt=null;
        announce('undone',{n:r.restored,m:r.skipped},!!r.skipped);
      } else announce(null);
      state=await Native.snapshot();
    } catch(e){
      state=null;
      announce(e.message==='changed'?'changed':'failure',{},true);
    } finally {
      filter='all';
      busy=false;
      document.querySelector('main').inert=false;
      paint();
    }
  }
  $('add').onclick=()=>show('add',{index:rules.length,pattern:'',group:'',exclude:false});
  $('editTabs').onclick=()=>show('editTabs',{text});
  $('help').onclick=()=>show('help');
  $('examples').onclick=()=>useRules(examples,'replaced');
  $('clear').onclick=()=>show('clear');
  $('close').onclick=cancel;
  $('review').onclick=()=>show('reviewTitle');
  $('scan').onclick=()=>run('scan');
  $('undo').onclick=()=>run('undo');
  $('en').onclick=()=>switchLanguage('en');
  $('zh').onclick=()=>switchLanguage('zh-CN');
  $('zhDialog').onclick=()=>switchLanguage(lang==='en'?'zh-CN':'en');
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    if(!file) return;
    $('file').value='';
    try {
      if(file.size>1048576) throw Error('limit');
      const next=Mandrel.parse(await file.text());
      if(!modal.open&&!busy) show('replace',{rules:next});
    } catch(e){invalidRule(e);}
  };
  $('export').onclick=()=>{
    try{
      const file=new Blob([Mandrel.serialize(rules)],{type:'application/json'});
      const a=el('a');
      a.href=URL.createObjectURL(file);
      a.download='LXTabMandrel-rules.json';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
      announce('exported');
    }catch{announce('failure',{},true);}
  };
  addEventListener('storage',event=>{
    if(event.key===langKey) switchLanguage(event.newValue==='zh-CN'?'zh-CN':'en',false);
  });
  document.querySelectorAll('i[data-icon]').forEach(i=>i.replaceWith(icon(i.dataset.icon)));
  paint();
})();
