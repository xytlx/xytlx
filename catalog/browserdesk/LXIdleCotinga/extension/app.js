'use strict';
(() => {
  const live = typeof Live !== 'undefined';
  const $ = id => document.getElementById(id);
  const key = 'cotinga.lang';
  let lang = 'en';
  try { if (localStorage.getItem(key) === 'zh-CN') lang = 'zh-CN'; } catch {}
  const tr = k => words[k][lang === 'en' ? 0 : 1];
  const policy = {windowId:0, origin:-1, ...(live ? Live.context : {}),
    min:60, domains:new Set(), excluded:new Set()};
  const selected = new Set();
  let tabs = [], snapshot = 0, imported = false, busy = false, view = 'all';
  let notice = '', modal = '', pending = null, approved = [], results = [];
  const ages = [0,15,60,240,1440];
  const paths = {
    folder:'M2 5h7l3 3h10v11H2zM3 11h18',
    toggle:'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6Zm8 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    help:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',
    sample:'M3 5h18v14H3zM7 9h10M7 13h6',
    importList:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
    refresh:'M20 10a8 8 0 1 0-1 6M20 5v5h-5',
    search:'M10 17a7 7 0 1 0 0-14 7 7 0 1 0 0 14m5-2 6 6',
    blockOne:'M20 12V5H4v14h8M4 9h16M16 15l5 5m0-5-5 5',
    blockSite:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M2 12h20M12 2q-9 10 0 20 9-10 0-20',
    moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
    check:'m4 12 5 5 11-11', lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
    arrow:'M4 12h15m-6-6 6 6-6 6', undo:'M6 6l12 12M6 18 18 6',
    clock:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M12 6v6l4 2',
    fold:'M4 4h16v16H4zM4 9h16M9 9v11'
  };
  function el(tag, cls, value) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value !== undefined) n.textContent = value;
    return n;
  }
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    const path = document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.classList.add('icon');
    path.setAttribute('d',paths[name]);
    svg.append(path);
    return svg;
  }
  function tool(type, value, onClick) {
    const button = el('button',type);
    button.title = tr(type)+' · '+value;
    button.setAttribute('aria-label', button.title);
    button.append(icon(type));
    button.onclick = onClick;
    return button;
  }
  function minutes(t) { return Math.floor((snapshot - t.lastAccessed)/60000); }
  function duration(t) {
    const m = minutes(t);
    if (!Number.isFinite(m) || m < 0 || !t.lastAccessed) return '—';
    if (m < 1) return tr('short');
    if (m < 60) return m+tr('minute');
    const unit = m >= 1440 ? 1440 : 60;
    const part = Math.floor(m%unit/(unit === 1440 ? 60 : 1));
    return Math.floor(m/unit)+tr(unit===60?'hour':'day')+
      (part ? ' '+part+tr(unit===60?'minute':'hour') : '');
  }
  function position(t) { return live && Number.isInteger(t.index) ? '#'+(t.index+1)+' · ' : ''; }
  function title(t) { return t.title || tr('untitled'); }
  function reason(t) { return Cotinga.reason(t,policy,snapshot); }
  function group(r) { return r==='ready'?'eligible':r==='asleep'?'sleeping':'protected'; }
  function focusOn(id) { $(id)?.focus({preventScroll:true}); }
  function rail() {
    $('selected').textContent = selected.size;
    $('review').disabled = !selected.size || busy;
    $('ages').replaceChildren();
    for (const min of ages) {
      const b = el('button','age');
      b.id = 'age'+min;
      b.disabled=busy;
      b.setAttribute('aria-pressed',policy.min===min);
      const moon = el('span','phase phase'+min);
      moon.setAttribute('aria-hidden','true');
      b.append(moon,tr(b.id));
      if (min===policy.min) b.append(icon('check'));
      b.onclick = () => { policy.min=min; render(); focusOn(b.id); };
      $('ages').append(b);
    }
    const box=$('exclusions');
    box.replaceChildren();
    for (const set of [policy.domains,policy.excluded]) for (const item of set) {
      const site=set===policy.domains;
      const label=site?item:title(tabs.find(t=>t.id===item));
      const line=el('div','ex');
      line.append(icon(site?'blockSite':'blockOne'),el('span','',label),
        tool('undo',label,()=>{ set.delete(item); render(); focusOn('age'+policy.min); }));
      box.append(line);
    }
    if (!box.childElementCount) box.append(el('p','hint',tr('exHint')));
  }
  function row(t, r, site) {
    const ready = r==='ready', on=selected.has(t.id);
    const line=el('div','grid row'+(on?' selected':''));
    line.dataset.id=t.id;
    line.dataset.reason=r;
    const label=el('label','page');
    const check=el('input','pick');
    check.type='checkbox';
    check.id='pick'+t.id;
    check.disabled=!ready || busy;
    check.checked=on;
    check.setAttribute('aria-label',tr('select')+' '+title(t)+' · '+site);
    check.onchange=()=>{
      if (check.checked && ready) selected.add(t.id);
      else selected.delete(t.id);
      render(); focusOn(check.id);
    };
    const badge=el('span','badge tone'+([...site].reduce((v,c)=>v+c.charCodeAt(0),0)%7),
      site?site[0].toUpperCase():'');
    if (!site) badge.append(icon('lock'));
    badge.setAttribute('aria-hidden','true');
    const info=el('span','info');
    const name=el('bdi','',title(t));
    name.title=title(t);
    info.append(name,el('small','',position(t)+(site||tr('restricted'))));
    label.append(check,badge,info);
    const idle=el('span','idle',duration(t));
    const status=el('span','status '+(on?'chosen':group(r)));
    status.append(icon(on?'check':ready||r==='asleep'?'moon':r==='recent'?'clock':'lock'),tr(on?'chosen':r));
    const tools=el('div','tools');
    if (ready) {
      for (const [type,set,target] of [['blockOne',policy.excluded,t.id],['blockSite',policy.domains,site]]) {
        const b=tool(type,type==='blockOne'?title(t):site,()=>{
          set.add(target); render();
          const buttons=document.querySelectorAll('.undo');
          buttons[buttons.length-1]?.focus();
        });
        b.disabled=busy;
        tools.append(b);
      }
    }
    line.append(label,idle,status,tools);
    return line;
  }
  function render() {
    if (notice==='saved' && !selected.size) notice='';
    const q=$('query').value.trim().toLowerCase();
    const counts={all:tabs.length,eligible:0,protected:0,sleeping:0};
    const frag=document.createDocumentFragment();
    for (const t of tabs) {
      const r=reason(t), g=group(r), site=Cotinga.host(t.url);
      if (r!=='ready') selected.delete(t.id);
      counts[g]++;
      if ((view==='all'||view===g) && (title(t)+' '+site).toLowerCase().includes(q)) frag.append(row(t,r,site));
    }
    $('rows').replaceChildren(frag);
    $('empty').hidden=!!$('rows').childElementCount || busy || (!!notice && notice!=='saved');
    $('empty').textContent=tr(tabs.length?'empty':live?'noLive':'noData');
    $('views').replaceChildren();
    for(const [k,n] of Object.entries(counts)) {
      const b=el('button','filter',tr(k));
      b.id='v'+k;
      b.setAttribute('aria-pressed', view===k);
      b.append(el('span','num',n));
      b.onclick=()=>{view=k;render();focusOn(b.id);};
      $('views').append(b);
    }
    rail();
    $('notice').textContent=notice?tr(notice):'';
    $('subtitle').textContent=tr(live?'real':imported?'imported':'demo');
    $('refresh').disabled=busy;
    $('results').hidden=!results.length;
    $('results').replaceChildren();
    if (results.length) {
      $('results').append(el('h2','',tr('resultTitle')));
      for (const item of results) {
        const line=el('div','result');
        line.dataset.outcome=item.outcome;
        const name=el('bdi','',title(item.tab));
        name.append(el('small','',Cotinga.host(item.tab.url)));
        const status=el('span');
        const symbol={success:'check',asleep:'moon',failed:'undo',skipped:'lock'};
        status.append(icon(symbol[item.outcome]),tr(item.outcome));
        line.append(name,status);
        if (item.detail!==item.outcome && item.outcome!=='success') line.append(el('small','',tr(item.detail)));
        $('results').append(line);
      }
    }
  }
  function translate(next) {
    lang = next==='zh-CN'?'zh-CN':'en';
    document.documentElement.lang=lang;
    document.title='LXIdleCotinga · '+tr(live?'title':'offline');
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    $('mode').replaceChildren(icon(live?'fold':'moon'),tr(live?'live':'offline'));
    for(const id of ['title','picked','ageTitle','exTitle','pageLabel','idleLabel','stateLabel',
      'excludeLabel','jsonLabel','choose','useList','replace','parseError']) $(id).textContent=tr(id);
    for(const id of ['sample','importList','refresh','help']) {
      $(id).replaceChildren(icon(id),tr(id==='help'&&!live?'install':id));
      $(id).hidden=id!=='help' && ((id==='refresh')!==live);
    }
    $('review').replaceChildren(tr(live?'review':'plan'),icon('arrow'));
    $('query').placeholder=tr('search');
    $('query').setAttribute('aria-label',tr('search'));
    render();
    if ($('modal').open) show(modal);
  }
  function show(type) {
    modal=type;
    const details=$('details');
    details.replaceChildren();
    const help=type==='help';
    $('cancel').textContent=tr(help?'close':'cancel');
    for (const id of ['confirm','replace','useList']) $(id).hidden=id!==type;
    $('entry').hidden=type!=='useList';
    const text=(k,cls)=>details.append(el('p',cls,tr(k)));
    if (type==='confirm') {
      $('dialogTitle').textContent=tr(live?'reviewReal':'reviewSim')+' ('+approved.length+')';
      $('confirm').textContent=tr(live?'sleep':'download');
      text(live?'warn':'privacy','warning');
      const list=el('ol','preview');
      for (const t of approved) {
        const li=el('li');
        li.append(el('bdi','',title(t)),el('small','',position(t)+Cotinga.host(t.url)+' · '+duration(t)));
        list.append(li);
      }
      details.append(list);
      text(live?'check':'warn');
    } else if (help) {
      $('dialogTitle').textContent=tr(live?'help':'install');
      if (!live) {
        const ol=el('ol','steps');
        for(const [i,shape] of ['folder','toggle','importList','check'].entries()) {
          const step=el('li');
          step.append(icon(shape),tr('how'+(i+1)));
          ol.append(step);
        }
        details.append(ol);
      } else text('howLive');
      text('safety'); text('warn','warning');
    } else if (type==='useList') {
      $('dialogTitle').textContent=tr('importList');
      text('importHelp');
    } else {
      $('dialogTitle').textContent=tr('replaceTitle');
      text('replaceText');
    }
    if (!$('modal').open) $('modal').showModal();
    if (type==='useList') focusOn('json'); else focusOn('cancel');
  }
  function reset() {
    view='all'; $('query').value=''; selected.clear(); notice=''; results=[];
  }
  function load(list, user) {
    const now=Date.now();
    pending={tabs:Cotinga.parse(list,now),now,user};
    if (imported||selected.size||policy.excluded.size||policy.domains.size) show('replace');
    else replace();
  }
  function replace() {
    $('modal').close();
    reset();
    imported=pending.user; tabs=pending.tabs; snapshot=pending.now; pending=null;
    policy.domains.clear(); policy.excluded.clear(); render();
  }
  async function scan(keepResults=false) {
    busy=true; notice='scanning'; render();
    try {
      const fresh=await Live.scan();
      tabs=fresh.sort((a,b)=>a.lastAccessed-b.lastAccessed);
      snapshot=Date.now(); notice='';
      for(const id of policy.excluded) if(!tabs.some(t=>t.id===id)) policy.excluded.delete(id);
    } catch { tabs=[]; notice='scanFailed'; policy.excluded.clear(); }
    selected.clear(); busy=false; render();
    if (keepResults) $('results').focus();
  }
  async function confirm() {
    if (busy || !approved.length || modal!=='confirm') return;
    const list=approved; approved=[];
    $('modal').close();
    if (!live) {
      const output={mode:'simulation', minimumIdleMinutes:policy.min,
        tabs:list.map(t=>({title:t.title,host:Cotinga.host(t.url),idleMinutes:minutes(t)}))};
      const a=el('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}));
      a.download='LXIdleCotinga-plan.json'; a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1500);
      notice='saved'; render();
      return;
    }
    busy=true; notice='working'; results=[]; render();
    const frozen={...policy,domains:new Set(policy.domains),excluded:new Set(policy.excluded)};
    const outcome=await Cotinga.run(list,frozen,Live);
    results=outcome.map((r,i)=>({...r,tab:list[i]}));
    selected.clear();
    await scan(true);
  }
  for (const [id,value] of [['en','en'],['zh','zh-CN']]) $(id).onclick=()=>{
    translate(value);
    try { localStorage.setItem(key,value); } catch {}
  };
  addEventListener('storage',e=>{ if(e.key===key || e.key===null) translate(e.newValue); });
  $('glass').append(icon('search'));
  $('help').onclick=()=>show('help');
  $('query').oninput=render;
  $('cancel').onclick=()=>$('modal').close();
  $('review').onclick=()=>{
    approved=tabs.filter(t=>selected.has(t.id)&&reason(t)==='ready');
    if (approved.length) show('confirm');
  };
  $('confirm').onclick=confirm;
  if (live) {
    $('refresh').onclick=()=>{reset(); scan();};
    notice=Live.initial?'scanning':'reopen';
    translate(lang);
    if (Live.initial) scan();
  } else {
    const sample=JSON.stringify(sampleList);
    $('json').placeholder=JSON.stringify([{title:'Notes',url:'https://notes.test/',idleMinutes:90}],null,2);
    $('sample').onclick=()=>load(sample,false);
    $('importList').onclick=()=>{ $('parseError').hidden=true; show('useList'); };
    $('useList').onclick=()=>{
      try { load($('json').value,true); }
      catch { $('parseError').hidden=false; focusOn('json'); }
    };
    $('replace').onclick=replace;
    $('choose').onclick=()=>$('file').click();
    $('file').onchange=async()=>{
      const file=$('file').files[0];
      if (!file) return;
      $('file').value='';
      $('useList').disabled=true;
      try {
        if (file.size>1000000) throw Error('size');
        $('json').value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
        $('parseError').hidden=true;
      } catch { $('parseError').hidden=false; }
      finally { $('useList').disabled=false; }
    };
    load(sample,false);
    translate(lang);
  }
})();
