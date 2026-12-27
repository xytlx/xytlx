'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const live=location.protocol==='chrome-extension:';
  const key='LXStashMural.lang';
  let lang='en';
  try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
  const t=(id,...args)=>Copy[id][Number(lang==='zh-CN')].replace(/\{(\d+)\}/g,(_,i)=>args[i]);
  const e=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths={
    open:'M3 19V5h7l3 3h8v3H6L3 19h16l3-8',
    sample:'M4 8l8-5 8 5-8 5zM4 12l8 5 8-5M4 16l8 5 8-5',
    merge:'M5 4v5q0 4 5 4h8m-5-5 5 5-5 5M5 21v-2q0-3 3-3',
    scan:'M3 4h18v14H3zM3 9h18M7 6.5h1M7 21h10',
    save:'M12 3v12m-5-5 5 5 5-5M4 14v6h16v-6',
    restore:'M11 4H4v16h16v-7M14 3h7v7M21 3 10 14',
    undo:'M9 5l-6 6 6 6M3 11h11q7 0 7 8',
    clear:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
    unique:'M8 8h12v12H8zM4 16V4h12M11 14l2 2 4-4',
    guide:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.2',
    local:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
    up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',remove:'M6 6l12 12M6 18 18 6',
    edit:'M4 16 16 4l4 4L8 20H4zm10-10 4 4',collapsed:'M9 6l6 6-6 6',
    groups:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    eye:'M2 12q10-16 20 0-10 16-20 0zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    tab:'M3 5h7l2 3h9v12H3z',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.3'
  };
  const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[id]+'"/></svg>';
  const number=i=>String(i+1).padStart(2,'0');
  const sample=()=>[
    ['Coastal fieldwork','blue',false,[
      ['Tide tables for the north shore','tides','stations/north?month=may'],
      ['Estuary trail map','atlas','routes/estuary'],
      ['Shorebird field notes','journal','birds/waders']]],
    ['Design references','purple',true,[
      ['Coastal color studies','palette','marine?view=swatches'],
      ['Type specimens','type','collections/serif'],
      ['Grid and scale','studio','layout/grid']]],
    ['Travel plans','green',false,[
      ['Ferry timetable','ferry','spring'],
      ['Walking routes','atlas','routes/estuary']]],
    ['Reading list','orange',true,[
      ['A history of navigation','books','navigation'],
      ['Island geology','field','islands'],
      ['Weather systems','climate','wind']]]].map(([title,color,collapsed,items])=>({
        title,color,collapsed,tabs:items.map(([title,host,path])=>({title,url:'https://'+host+'.example/'+path}))
      }));
  const make=(groups,source,selected=true)=>({groups,source,selected:groups.map(()=>selected),strip:false,dirty:false,skipped:0});
  let state=live?make([],'empty'):make(sample(),'sample');
  let history=[],notice=null,busy=false,merge=false,modal=null;
  const dialog=document.querySelector('dialog');
  const name=g=>g.title||t('untitled');
  const count=groups=>groups.reduce((n,g)=>n+g.tabs.length,0);
  const selected=()=>state.groups.filter((g,i)=>state.selected[i]);
  const output=()=>Archive.project(selected(),state.strip);
  const position=()=>[$('groups').scrollTop,$('preview').scrollTop,window.scrollY];
  function inform(id,args=[],error=false,extra='') {
    notice=id?{id,args,error,extra}:null;
    showNotice();
  }
  function showNotice() {
    const n=$('notice');
    n.hidden=!notice;
    n.className=notice?.error?'error':'';
    if(!notice) { n.textContent=''; return; }
    n.textContent=t(notice.id,...notice.args);
    if(notice.extra.length) n.textContent+=' '+t('partial')+' · '+notice.extra.map(x=>x.tab?t('tabError',x.group,x.tab):t('groupError',x.group)).join(' · ');
  }
  function error(ex) {
    const id=['limit','invalid','url','version','scanError','windowError'].includes(ex.message)?ex.message:'invalid';
    inform(id,[],true);
  }
  function control(action,i,j,label,disabled=false) {
    const shape=({editGroup:'edit',editTab:'edit',tabUp:'up',tabDown:'down',removeGroup:'clear'})[action]||action;
    const text=e(t(action)+' · '+label);
    return '<button class="small" data-do="'+action+'" data-i="'+i+'" data-j="'+j+'" title="'+text+'" aria-label="'+text+'"'+(disabled?' disabled':'')+'>'+icon(shape)+'</button>';
  }
  function groupCard(g,i) {
    const label=e(name(g)),on=state.selected[i];
    const title=e(t('select')+' · '+name(g)+' · '+t(g.color)+' · '+t(g.collapsed?'collapsed':'expanded'));
    const bars=g.tabs.slice(0,5).map(()=>'<i></i>').join('');
    return '<article class="note '+g.color+(on?' chosen':'')+'">'+
      '<label class="check"><input type="checkbox" aria-label="'+title+'" data-select="'+i+'" '+(on?'checked':'')+'></label>'+
      '<button class="jump" data-do="focus" data-i="'+i+'" title="'+label+'" aria-label="'+e(t('focus'))+' · '+label+'">'+
      '<span class="mini" aria-hidden="true"><span>'+bars+'</span></span>'+
      '<span class="noteText"><b dir="auto">'+label+'</b><small>'+t('count',g.tabs.length)+' · '+t(g.collapsed?'collapsed':'expanded')+'</small></span></button>'+
      '<div class="move">'+control('up',i,0,name(g),i===0)+control('down',i,0,name(g),i===state.groups.length-1)+'</div></article>';
  }
  function section(g,i) {
    const label=name(g);
    return '<section class="group '+g.color+'" id="section'+i+'">'+
      '<div class="sectionHead"><h3 dir="auto">'+e(label)+'</h3><span class="meta">'+t(g.color)+' · '+t(g.collapsed?'collapsed':'expanded')+'</span>'+
      control('editGroup',i,0,label)+control('removeGroup',i,0,label)+'</div>'+
      g.tabs.map((tab,j)=>{
        const u=Archive.address(tab.url);
        const detail=(tab.url.match(/^https?:\/\/[^/?#]+(.*)$/i)||[])[1]||'';
        const title=tab.title||u.host;
        return '<div class="link"><span class="index">'+number(j)+'</span><span class="glyph" aria-hidden="true">'+e(u.hostname[0].toUpperCase())+'</span>'+
          '<div class="linkBody"><b dir="auto">'+e(title)+'</b><div class="url" dir="ltr">'+e(u.protocol)+'//<strong>'+e(u.host)+'</strong><span>'+e(detail)+'</span></div>'+
          '</div>'+
          '<div class="rowTools">'+control('tabUp',i,j,title,j===0)+control('tabDown',i,j,title,j===g.tabs.length-1)+
          control('editTab',i,j,title)+control('remove',i,j,title)+'</div></div>';
      }).join('')+'</section>';
  }
  function paint(pos=position()) {
    document.documentElement.lang=lang;
    document.title='LXStashMural · '+t('title');
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    $('mode').textContent=t(live?'extension':'mode');
    document.querySelector('h1').textContent=t('title');
    $('intro').textContent=t(live?'liveIntro':'intro');
    for(const id of ['guide','open','merge','sample','scan','unique','undo','clear','save','restore'])
      $(id).innerHTML=icon(id)+t(id==='guide'&&live?'help':id);
    $('scan').hidden=$('restore').hidden=!live;
    $(live?'scan':'open').className='primary';
    $(live?'restore':'save').className='primary';
    $('leftTitle').innerHTML=icon('groups')+t('source');
    $('rightTitle').innerHTML=icon('eye')+t('preview');
    $('preview').setAttribute('aria-label',lang==='en'?'Tab details':'标签页详情');
    $('source').dataset.source=state.source;
    $('source').textContent=state.groups.length?t(state.source+'Tag'):'';
    $('source').hidden=!state.groups.length;
    $('all').textContent=t(state.selected.every(Boolean)&&state.groups.length?'none':'all');
    const included=selected(),projected=output(),n=count(included);
    const queries=included.flatMap(g=>g.tabs).filter(tab=>Archive.strip(tab.url)!==tab.url).length;
    $('summary').textContent=t('summary',included.length,n);
    $('groups').innerHTML=state.groups.map(groupCard).join('')||
      '<div class="empty">'+icon('groups')+'<b>'+t('empty')+'</b>'+t(live?'liveStart':'start')+'</div>';
    $('map').innerHTML='<div class="dots"><i></i><i></i><i></i></div>'+
      included.slice(0,8).map(g=>'<span class="'+g.color+' rail '+(g.collapsed?'shut':'')+'"><b>'+e(name(g))+'</b>'+
      (g.collapsed?'':g.tabs.slice(0,4).map(()=>'<i></i>').join(''))+'</span>').join('')+
      (included.length>8?'<b>+'+(included.length-8)+'</b>':'');
    $('map').hidden=!n;
    let index=0;
    $('preview').innerHTML=state.groups.map((g,i)=>state.selected[i]?section(projected[index++],i):'').join('')||
      '<div class="empty">'+icon('scan')+'<b>'+t(state.groups.length?'choose':'ready')+'</b>'+t(state.groups.length?'emptyPreview':live?'liveStart':'start')+'</div>';
    $('strip').checked=state.strip;
    $('cleanLabel').textContent=t('strip');
    $('warning').textContent=t(queries?(state.strip?'stripped':'warning'):'clean',queries);
    $('warning').className=queries&&!state.strip?'caution':'';
    $('limits').textContent=t('limits');
    $('local').innerHTML=icon('local')+t('local');
    $('merge').title=t('mergeHint');
    $('unique').title=t('uniqueHint');
    $('restore').title=state.source==='sample'?t('sampleOnly'):t('trust');
    $('all').disabled=$('clear').disabled=!state.groups.length;
    $('undo').disabled=!history.length;
    $('unique').disabled=n<2;
    $('merge').disabled=!state.groups.length||state.source==='sample';
    $('save').disabled=!n;
    $('restore').disabled=!n||state.source==='sample';
    $('strip').disabled=!queries&&!state.strip;
    if(state.skipped) $('source').textContent+=' · '+t('skipped',state.skipped);
    showNotice();
    $('groups').scrollTop=pos[0];
    $('preview').scrollTop=pos[1];
    window.scrollTo(0,pos[2]);
  }
  function update(change,reset=false) {
    const previous=state;
    const next=structuredClone(state);
    next.dirty=true;
    state=change(next)||next;
    history.push(previous);
    if(history.length>15) history.shift();
    inform(null);
    paint(reset?[0,0,0]:position());
  }
  function replace(next) {
    const run=()=>update(()=>next,true);
    if(state.dirty) confirmAction('replaceTitle','protect','replace',run);
    else run();
  }
  function switchLanguage(value,persist=true) {
    lang=value==='zh-CN'?'zh-CN':'en';
    if(persist) try { localStorage.setItem(key,lang); } catch { if(!notice) inform('denied'); }
    paint();
  }
  $('en').onclick=()=>switchLanguage('en');
  $('zh').onclick=()=>switchLanguage('zh-CN');
  window.addEventListener('storage',ev=>{
    if(ev.key!==key) return;
    if(dialog.open) { dialog.addEventListener('close',()=>switchLanguage(ev.newValue,false),{once:true}); }
    else switchLanguage(ev.newValue,false);
  });
  $('guide').onclick=()=>{
    const steps=live?['use1','use2','use3']:['install1','install2','install3','use1','use2','use3'];
    show('guideTitle','<ol>'+steps.map((id,i)=>'<li>'+icon(['open','scan','tab','groups','save','restore'][live?i+3:i])+t(id)+'</li>').join('')+'</ol><p>'+t('privacy')+'</p>');
  };
  function show(title,html,action,run) {
    modal=run;
    $('dialogContent').innerHTML='<h2 id="dialogTitle">'+t(title)+'</h2>'+html+
      '<p role="alert" id="problem"></p><div class="dialogActions"><button id="cancel">'+t(action?'cancel':'close')+'</button>'+
      (action?'<button class="primary" id="apply">'+t(action)+'</button>':'')+'</div>';
    $('cancel').onclick=()=>dialog.close();
    if(action) $('apply').onclick=()=>{
      try { const fn=modal; fn(); dialog.close(); }
      catch(ex){ $('problem').textContent=t(ex.message==='url'?'url':'invalid'); }
    };
    dialog.showModal();
  }
  function confirmAction(title,message,action,run) {
    show(title,'<p>'+t(message)+'</p>',action,run);
  }
  function edit(i,j,isGroup) {
    const g=state.groups[i],item=isGroup?g:g.tabs[j];
    const html='<label>'+t('name')+'<input id="editTitle" maxlength="'+(isGroup?256:1024)+'" value="'+e(item.title)+'"></label>'+
      (isGroup?'<label>'+t('color')+'<select id="color">'+Archive.colors.map(c=>'<option value="'+c+'" '+(c===g.color?'selected':'')+'>'+t(c)+'</option>').join('')+
      '</select></label><label><input id="collapse" type="checkbox" '+(g.collapsed?'checked':'')+'>'+t('collapsed')+'</label>':
      '<label>'+t('urlLabel')+'<input dir="ltr" maxlength="4096" id="editUrl" value="'+e(item.url)+'"></label><p>'+t('last')+'</p>')+
      '<small>'+t('sizeTitle')+'</small>';
    show(isGroup?'editGroup':'editTab',html,'apply',()=>{
      const changed=isGroup?{...g,title:$('editTitle').value,color:$('color').value,collapsed:$('collapse').checked}:
        {title:$('editTitle').value,url:$('editUrl').value};
      Archive.validate([isGroup?changed:{...g,tabs:[changed]}]);
      update(s=>{if(isGroup) s.groups[i]=changed; else s.groups[i].tabs[j]=changed;});
    });
  }
  $('sample').onclick=()=>replace(make(sample(),'sample'));
  $('clear').onclick=()=>confirmAction('clearTitle','protect','clear',()=>update(()=>make([],'empty')));
  $('undo').onclick=()=>{if(history.length){state=history.pop();inform(null);paint();}};
  $('strip').onchange=()=>update(s=>{s.strip=$('strip').checked;});
  $('all').onclick=()=>update(s=>{s.selected.fill(!s.selected.every(Boolean));});
  function jump(i) {
    const section=$('section'+i);
    if(section) $('preview').scrollTop+=section.getBoundingClientRect().top-$('preview').getBoundingClientRect().top;
  }
  $('groups').onchange=ev=>{
    const i=Number(ev.target.dataset.select);
    update(s=>{s.selected[i]=ev.target.checked;});
    document.querySelector('[data-select="'+i+'"]').focus({preventScroll:true});
    if(state.selected[i]) jump(i);
  };
  function swap(a,i,k) {if(k>=0&&k<a.length) [a[i],a[k]]=[a[k],a[i]];}
  function drop(s,i) {s.groups.splice(i,1);s.selected.splice(i,1);}
  function act(ev) {
    const b=ev.target.closest('button');
    if(!b||busy) return;
    const action=b.dataset.do,i=Number(b.dataset.i),j=Number(b.dataset.j);
    if(action==='editTab'||action==='editGroup') return edit(i,j,action==='editGroup');
    if(action==='focus') {
      if(!state.selected[i]) update(s=>{s.selected[i]=true;});
      jump(i);
      $('preview').focus();
      return;
    }
    const delta=action==='up'||action==='tabUp'?-1:1;
    const move=action==='up'||action==='down';
    update(s=>{
      if(move) {swap(s.groups,i,i+delta);swap(s.selected,i,i+delta);}
      else if(action==='removeGroup') drop(s,i);
      else if(action==='remove') {
        s.groups[i].tabs.splice(j,1);
        if(!s.groups[i].tabs.length) drop(s,i);
      } else swap(s.groups[i].tabs,j,j+delta);
    });
    const target=move?i+delta:i;
    const tab=['tabUp','tabDown'].includes(action)?j+delta:j;
    const focus=document.querySelector('[data-do="'+action+'"][data-i="'+target+'"][data-j="'+tab+'"]:not(:disabled)')||
      document.querySelector('[data-do="focus"][data-i="'+target+'"]')||$('undo');
    focus.focus({preventScroll:true});
    if(move) jump(target);
  }
  $('groups').onclick=$('preview').onclick=act;
  $('unique').onclick=()=>{
    let removed=0;
    update(s=>{
      const seen=new Set();
      for(let i=0;i<s.groups.length;i++) {
        if(!s.selected[i]) continue;
        const g=s.groups[i];
        g.tabs=g.tabs.filter(tab=>{
          const key=Archive.address(s.strip?Archive.strip(tab.url):tab.url).href;
          if(seen.has(key)){removed++;return false;}
          seen.add(key);
          return true;
        });
        if(!g.tabs.length) drop(s,i--);
      }
    });
    inform('removed',[removed]);
  };
  $('save').onclick=()=>{
    try {
      const content=Archive.stringify(output());
      const a=document.createElement('a');
      a.download='LXStashMural'+(state.source==='sample'?'-sample':'')+'-v1.json';
      a.href=URL.createObjectURL(new Blob([content],{type:'application/json'}));
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      if(state.selected.every(Boolean)) state.dirty=false;
      inform('saved');
    } catch(ex) {error(ex);}
  };
  function lock(value) {
    busy=value;
    document.querySelector('main').inert=value;
    document.querySelector('main').setAttribute('aria-busy',value);
  }
  $('open').onclick=$('merge').onclick=ev=>{
    merge=ev.currentTarget.id==='merge';
    $('file').value='';
    $('file').click();
  };
  $('file').onchange=async()=>{
    const f=$('file').files[0];
    if(!f||busy) return;
    lock(true);inform('busy');
    try {
      if(f.size>Archive.bytes) throw new Error('limit');
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      const loaded=Archive.parse(raw);
      inform(null);
      if(merge) {
        const both=state.groups.concat(loaded);
        const result=Archive.unique(both);
        Archive.stringify(result);
        const first=new Map(both.flatMap((g,i)=>g.tabs.map(tab=>[tab,state.selected[i]??true])));
        const next=make(result,'merged');
        next.selected=result.map(g=>first.get(g.tabs[0])??true);
        next.strip=state.strip;
        next.dirty=true;
        update(()=>next,true);
        inform('merged',[count(both)-count(result)]);
      } else replace(make(loaded,'file'));
    } catch(ex){error(ex);}
    finally {lock(false);}
  };
  $('scan').onclick=async()=>{
    if(!live||busy) return;
    lock(true);inform('busy');
    try {
      const {groups,skipped}=await NativeGroups.scan(chrome);
      inform(null);
      if(!groups.length) {inform('noGroups',[],true);return;}
      const next=make(groups,'live',false);
      next.skipped=skipped;
      replace(next);
    } catch { inform('scanError',[],true); }
    finally {lock(false);}
  };
  $('restore').onclick=()=>{
    if(!live||busy||state.source==='sample') return;
    const groups=output();
    try { Archive.stringify(groups); } catch(ex) {error(ex);return;}
    const html='<p>'+t('trust')+'</p><div class="review" tabindex="0">'+groups.map(g=>
      '<h3 class="'+g.color+'">'+e(name(g))+' · '+t(g.color)+' · '+t(g.collapsed?'collapsed':'expanded')+'</h3>'+
      g.tabs.map(tab=>'<div dir="ltr">'+e(tab.url)+'</div>').join('')).join('')+'</div><p>'+t('summary',groups.length,count(groups))+'</p>';
    show('confirm',html,'confirm',()=>{restore(groups);});
  };
  async function restore(groups) {
    const total=count(groups);
    lock(true);
    inform('progress',[0,total]);
    try {
      const result=await NativeGroups.restore(chrome,groups,n=>inform('progress',[n,total]));
      inform('done',[result.opened,total],!!result.errors.length,result.errors);
    } catch {inform('windowError',[],true);}
    finally {lock(false);}
  }
  paint([0,0,0]);
})();
