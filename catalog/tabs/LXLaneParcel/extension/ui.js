'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const pref='LXLaneParcel.lang';
  let lang='en';
  try { if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN'; } catch {}
  const t=(k,values={})=>messages[lang][k].replace(/\{(\w+)\}/g,(_,key)=>values[key]);
  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if (cls) el.className=cls;
    if (text!==undefined) el.textContent=text;
    return el;
  };
  const paths={
    help:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20 M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17v.2',
    box:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M8 4.5l9 5',
    arrow:'M3 12h17m-7-7 7 7-7 7',
    undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',
    refresh:'M4 4v6h6M4 10a8.5 8.5 0 1 1 .8 6',
    save:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
    window:'M2 5q0-2 2-2h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2ZM2 9h20M6 6h.2m3 0h.2',
    route:'M3 6h7a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h13m-4-4 4 4-4 4',
    check:'M5 12l5 5L20 6',
    alert:'M12 3 1.5 21h21ZM12 10v4m0 3v.2',
    protect:'M12 2l9 4v5q0 7-9 11-9-4-9-11V6ZM8 12l3 3 5-6',
    lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3',
    notes:'M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h3',
    calendar:'M3 5h18v16H3ZM3 10h18M8 3v4m8-4v4M8 15h1m5 0h1',
    weather:'M7 18a4 4 0 0 1 0-8 6 6 0 0 1 11.6 1A3.5 3.5 0 0 1 18 18ZM5 4l1 1M2 8h1M10 2v1',
    wave:'M2 7q3-4 7 0t7 0q3-4 6 0M2 12q3-4 7 0t7 0q3-4 6 0M2 17q3-4 7 0t7 0q3-4 6 0',
    photo:'M3 4h18v16H3ZM4 18l5-6 4 4 3-3 5 6M16 9h.1',
    book:'M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2ZM12 6v15',
    map:'M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2ZM9 3v16m6-14v16',
    sheet:'M3 4h18v16H3ZM3 10h18M3 15h18M10 4v16',
    train:'M6 17q-1 0-1-2V6q0-3 3-3h8q3 0 3 3v9q0 2-1 2ZM5 10h14M9 14h.1m6 0h.1M9 17l-4 4m10-4 4 4',
    web:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M2 12h20M12 2q-9 10 0 20 9-10 0-20',
    folder:'M2 5h8l2 3h10v12H2Z'
  };
  function icon(key) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',paths[key]);svg.append(path);
    return svg;
  }
  function caption(id,key,label) { $(id).replaceChildren(icon(key),label); }
  const digits=n=>String(n).padStart(2,'0');
  let windows=[],a,b,selected=new Set(),busy=true,code='',locked=false,ticket=null,history=null,mode='normal';
  let marked=[];
  function choose(left,right) {
    a=windows.find(w=>w.id===left)||windows[0];
    b=windows.find(w=>w.id===right&&w!==a)||windows.find(w=>w!==a);
  }
  const name=w=>w.name||t('window',{n:digits(windows.indexOf(w)+1)});
  const headline=w=>{
    const tab=w.tabs.find(t=>t.active)||w.tabs[0];
    return live ? name(w)+' · '+label(tab).slice(0,75) : name(w);
  };
  function label(tab) {
    return Lane.reason(tab)==='restricted'?t('protectedPage'):(tab.title||host(tab)||t('untitled'));
  }
  function host(tab) {
    try {return new URL(tab.url).hostname;} catch {return '';}
  }
  function options(id,ws,current) {
    const el=$(id);
    el.replaceChildren(...ws.map(w=>new Option(headline(w),String(w.id),false,w===current)));
    el.disabled=busy||locked||!ws.length;
  }
  function row(tab,index,side) {
    const source=side==='source', blocked=Lane.reason(tab);
    const chosen=source&&selected.has(tab.id);
    const moved=!source&&marked.includes(tab.id);
    const r=node(source?'label':'div','row '+side+(chosen?' chosen':'')+(moved?' arrived':''));
    if (source) {
      const box=node('input');box.type='checkbox';box.checked=chosen;
      box.id='tab-'+tab.id;box.disabled=busy||locked||!!blocked||!b;
      box.addEventListener('change',()=>{
        if(box.checked)selected.add(tab.id);else selected.delete(tab.id);
        code='';marked=[];render();$(box.id).focus({preventScroll:true});
        const start=$('targetList').querySelector('.divider');
        if(start) $('targetList').scrollTop=start.offsetTop-$('targetList').offsetTop;
      });
      r.append(box);
    }
    r.append(node('span','number',digits(index+1)));
    const symbols=['calendar','notes','weather','wave','photo','book','map','sheet','train','folder','map'];
    const color=live ? [...host(tab)].reduce((s,c)=>s+c.charCodeAt(0),0)%8 : (tab.id-1)%9;
    const badge=node('span','site c'+color);
    badge.append(icon(blocked==='restricted'?'lock':live?'web':symbols[tab.id-1]||'notes'));
    const copy=node('span','copy'),title=node('b','title',label(tab));
    title.dir='auto';r.title=title.textContent;
    copy.append(title,node('span','domain',blocked==='restricted'?t('noMove'):host(tab)));
    r.append(badge,copy);
    if (blocked) {
      const lock=node('span','tag');lock.append(icon('lock'),t(blocked));r.append(lock);
    } else if (chosen || side==='preview' || moved) {
      const tag=node('span','mark');tag.append(icon(moved?'check':'arrow'));r.append(tag);
    }
    return r;
  }
  function describe(status,n) {
    const hints={
      moved:'movedHint',changed:live?'changedHint':'changedDemo',
      ready:ticket?'again':n===1?'position':'positions'
    };
    const title=status==='moved'&&ticket?.count===1?'movedOne':status;
    const values={n:ticket?.count||n,start:(b?.tabs.length||0)+1,end:(b?.tabs.length||0)+n};
    const failure=['changed','failed','unavailable','partial','last','locked','occupied','needTwo','restored'].includes(status);
    const success=['moved','undone'].includes(status);
    const area=$('status');
    area.dataset.code=status;area.className=failure?'error':success?'success':'';
    const sign=node('span','indicator');sign.append(icon(failure?'alert':success?'check':status==='busy'?'refresh':'route'));
    const content=node('div');
    const detail=status==='changed' && history?.confirmed ? t('review',{n:history.confirmed}) : t(hints[status]||status+'Hint',values);
    content.append(node('strong','',t(title,values)),node('p','',detail));
    area.replaceChildren(sign,content);
  }
  function render(){
    const scroll=['sourceList','targetList'].map(id=>$(id).scrollTop);
    const chosen=(a?.tabs||[]).filter(t=>selected.has(t.id)),n=chosen.length;
    const state=!b?'windows':a.tabs.every(Lane.reason)?'locked':!n?'empty':
      n===a.tabs.length?'last':mode==='fail'&&n<2?'needTwo':'ready';
    const current=busy?'busy':code||state;
    document.documentElement.lang=lang;
    document.title='LXLaneParcel · '+t(live?'heading':'practice');
    for(const id of ['en','zh'])$(id).setAttribute('aria-pressed',String(id===lang.slice(0,2)));
    $('mode').textContent=t(live?'real':'practice');
    caption('help',live?'help':'box',t(live?'help':'install'));
    document.querySelector('h1').textContent=t('heading');
    $('lead').textContent=t(live?'liveLead':'demoLead');
    caption('refresh','refresh',t(live?'refresh':'reset'));
    $('refresh').disabled=busy;
    $('export').hidden=live;$('export').disabled=busy;
    caption('export','save',t('export'));
    caption('fromLabel','window',t('from'));caption('toLabel','window',t('to'));
    $('sourceCount').textContent=t('count',{n,m:a?.tabs.length||0});
    const m=b?.tabs.length||0;
    $('targetCount').textContent=t(m===1?'one':'tabs',{n:m})+(n?' + '+n:'');
    options('source',windows,a);options('target',windows.filter(w=>w!==a),b);
    const left=$('sourceList'),right=$('targetList');
    left.replaceChildren(...(a?a.tabs.map((tab,i)=>row(tab,i,'source')):[node('p','blank',t('emptySource'))]));
    right.replaceChildren();
    if (b) {
      b.tabs.forEach((tab,i)=>{
        if(tab.id===marked[0])right.append(node('div','divider verified',t('added')));
        right.append(row(tab,i,'target'));
      });
      if(n) {
        right.append(node('div','divider',t('end')));
        chosen.forEach((tab,i)=>right.append(row(tab,m+i,'preview')));
      } else if(!marked.length) right.append(node('p','blank',t('waiting')));
    } else right.append(node('p','blank',t('emptyTarget')));
    left.scrollTop=scroll[0];right.scrollTop=scroll[1];
    $('sign').replaceChildren(icon('arrow'));
    describe(current,n);
    caption('undo','undo',t(ticket&&ticket.count<ticket.order.length?'restore':'undo'));
    $('undo').disabled=busy||locked||!ticket||ticket.base[0].id!==a?.id||ticket.base[1].id!==b?.id;
    $('move').replaceChildren(t(!n?'move':n===1?'moveOne':'moveMany',{n}),icon('arrow'));
    $('move').disabled=busy||locked||state!=='ready'||code==='partial';
    caption('note','protect',t(live?'realNote':'note'));
    $('exerciseLabel').hidden=live;
    $('exerciseLabel').firstElementChild.textContent=t('exercise');
    $('exercise').replaceChildren(...['normal','fail','change'].map(k=>new Option(t(k),k,false,k===mode)));
    $('exercise').disabled=busy||locked;
  }

  async function refresh() {
    busy=true;render();
    try {
      const left=live?(a?.id??Number(new URLSearchParams(location.search).get('source'))):1;
      if(!live) {transport.reset();history=null;ticket=null;}
      windows=await transport.read();
      choose(left,live?b?.id:2);
      mode='normal';locked=false;code='';marked=[];
      selected=new Set(live?[]:[2,4]);
      if(ticket&&!Lane.same(windows,Lane.layout(ticket,ticket.count)))ticket=null;
    } catch {code='unavailable';locked=true;}
    finally {busy=false;render();}
  }
  async function act(undo){
    if(busy||locked||!a||!b)return;
    const job=undo?ticket:Lane.plan(a,b,[...selected]);
    if(!job)return;
    busy=true;render();
    const run=async()=>{
      if(!live)transport.prepare(undo?'normal':mode,b.id);
      const result=await Lane.run(job,transport,undo);
      code=result.code;
      history={job,code,confirmed:result.count};
      ticket=result.ticket;
      const ws=await transport.read();
      if(!Lane.same(ws,Lane.layout(job,result.count))&&code!=='unavailable')code='changed';
      locked=['changed','unavailable'].includes(code);
      if(locked)ticket=null;
      marked=ticket?ticket.order.slice(0,ticket.count):[];
      windows=ws;choose(a.id,b.id);
      selected.clear();
      if(['failed','restored'].includes(code))selected=new Set(job.order);
      mode='normal';
    };
    try {
      if(live)await navigator.locks.request('LXLaneParcel.move',{ifAvailable:true},async lock=>{
        if(lock)await run();else code='occupied';
      });
      else await run();
    } catch {code='unavailable';locked=true;}
    finally {
      busy=false;render();
      if(marked.length)$('targetList').scrollTop=$('targetList').scrollHeight;
      const focus=$('undo').disabled?'refresh':'undo';
      $(focus).focus({preventScroll:true});
    }
  }

  function save(){
    const [source,dest]=selected.size?[a,b]:history?.job.base||[a,b];
    const ids=selected.size?[...selected]:history?.job.order||[];
    const lines=['LXLaneParcel · '+t('listTitle'), t('logNote'),'',
      t(selected.size||!history?'plan':'result'),name(source)+' → '+name(dest)];
    if(!selected.size&&history)lines.push(t(history.code,{n:history.job.order.length}));
    let i=0;
    source.tabs.forEach((tab,j)=>{
      if(ids.includes(tab.id))lines.push('[ ] '+tab.title+' · '+t('origin')+' '+(j+1)+' → '+t('destination')+' '+(dest.tabs.length+(++i)));
    });
    if(!i)lines.push(t('noItems'));
    const link=node('a');
    link.download='LXLaneParcel.txt';
    link.href=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/plain;charset=utf-8'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500);
    describe('saved',0);
  }
  function help(){
    $('helpTitle').textContent=t(live?'help':'install');$('close').textContent=t('close');
    const content=$('guide');content.replaceChildren();
    for(let i=1;i<=3;i++){
      const key=(live?'use':'guide')+i;
      const block=node('div','step'),sign=node('span','indicator'),copy=node('div');
      sign.append(icon((live?['window','check','undo']:['box','window','folder'])[i-1]));
      copy.append(node('strong','',i+'. '+t(key)),node('p','',t(key+'Text')));
      block.append(sign,copy);content.append(block);
    }
    content.append(node('p','',t('privacy')));document.querySelector('dialog').showModal();
  }
  for(const id of ['en','zh']) $(id).onclick=()=>{
    lang=id==='en'?'en':'zh-CN';
    try {localStorage.setItem(pref,lang);} catch {}
    render();
  };
  for(const id of ['source','target'])$(id).onchange=()=>{
    const next=Number($(id).value);
    if(id==='source') {
      choose(next,b?.id===next?a?.id:b?.id);
      selected.clear();
    } else choose(a.id,next);
    code='';marked=[];render();
    $('sourceList').scrollTop=$('targetList').scrollTop=0;
  };
  $('exercise').onchange=()=>{mode=$('exercise').value;code='';render();};
  $('move').onclick=()=>act(false);$('undo').onclick=()=>act(true);
  $('refresh').onclick=refresh;$('export').onclick=save;
  $('help').onclick=help;$('close').onclick=()=>document.querySelector('dialog').close();
  refresh();
})();
