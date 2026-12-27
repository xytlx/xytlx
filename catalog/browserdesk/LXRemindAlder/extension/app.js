'use strict';
(async function () {
  const C = globalThis.Alder;
  const extension = location.protocol==='chrome-extension:';
  const $ = sel=>document.querySelector(sel);
  const $$ = sel=>[...document.querySelectorAll(sel)];
  const node = (tag,cls,value)=>{
    const el = document.createElement(tag);
    if (cls) el.className=cls;
    if (value !== undefined) el.textContent=value;
    return el;
  };
  function glyph(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','glyph');
    svg.setAttribute('aria-hidden','true');
    const use = document.createElementNS(svg.namespaceURI,'use');
    use.setAttribute('href','#i-'+name);
    svg.append(use);
    return svg;
  }

  let lang='en', volatile=false, personal=[], examples, demo=false, busy=false;
  let section='today', editing=null, tabs=[], multi=false, dirty=false;
  let notice='', amount=0, failed=false, preset='', dialogAction=null;
  const drafts = new Map();
  const list=()=>demo ? examples : personal;
  const t=(key,n=0)=>AlderText[lang][key].replace('{n}',String(n));
  const show=(sel,on)=>{$(sel).hidden=!on;};
  const pressed=(el,state)=>el.setAttribute('aria-pressed',String(state));
  const format=(ms,options)=>new Date(ms).toLocaleDateString(lang==='en'?'en-US':'zh-CN',options);
  function message(key='',error=false,n=0) {
    notice=key; amount=n; failed=error;
    const p=$('#notice');
    p.dataset.key=key;
    p.textContent=key?t(key,n):'';
    p.classList.toggle('error',error);
  }
  function fallback() {
    volatile=true;
    $('#warning').textContent=t('memory');
    show('#warning',true);
  }
  async function read(key) {
    if (extension) return (await chrome.storage.local.get(key))[key];
    const data=localStorage.getItem('alder.'+key);
    return key==='items' && data ? JSON.parse(data) : data;
  }
  async function write(key,value) {
    if (extension) await chrome.storage.local.set({[key]:value});
    else localStorage.setItem('alder.'+key,key==='lang'?value:JSON.stringify(value));
  }
  async function loadList() {
    const values=(await read('items'))??[];
    if (!C.validList(values)) throw Error('storage');
    return values;
  }
  async function mutate(operation) {
    if (demo) { examples=C.change(examples,operation); return; }
    if (volatile) { personal=C.change(personal,operation); return; }
    const apply = async()=>{
      let latest;
      try { latest=await loadList(); }
      catch { fallback(); latest=personal; }
      const next=C.change(latest,operation);
      if (!volatile) {
        try { await write('items',next); }
        catch { fallback(); }
      }
      personal=next;
    };
    if (navigator.locks) await navigator.locks.request('alder-records',apply);
    else await apply();
  }
  async function sync(key) {
    if (volatile) return;
    try {
      if (!key || key==='lang') {
        lang=C.language(await read('lang'));
        translate();
      }
      if (!key || key==='items') {
        personal=await loadList();
        if (!demo) render();
      }
    } catch { fallback(); }
  }
  async function switchLanguage(value) {
    lang=C.language(value);
    translate();
    if (!volatile) {
      try { await write('lang',lang); }
      catch { fallback(); }
    }
  }

  function setTime(ms,key='') {
    const [date,time]=C.local(ms).split('T');
    $('#date').value=date;
    $('#time').value=time;
    preset=key;
    for (const b of $$('[data-quick]')) pressed(b,b.dataset.quick===key);
  }
  function selected() {
    return $$('#choices input:checked').map(box=>tabs[Number(box.value)]);
  }
  function refreshForm() {
    show('#manual',!multi);
    show('#multiple',multi);
    show('#choose',extension && !editing && !multi);
    show('#cancelEdit',!!editing);
    $('#editHead').textContent=t(editing?'edit':'new');
    const n=selected().length;
    $('#selection').textContent=t('selected',n);
    $('#save span').textContent=t(busy?'busy':editing?'update':multi?'saveMany':'save',n);
    $('#save').disabled=busy;
    const urls=multi ? selected().map(page=>page.url) : [$('#url').value];
    const sensitive=urls.some(url=>/[?#]/.test(url));
    $('#privacy').textContent=t(demo?'sampleHint':sensitive?'sensitive':multi?'batchPrivacy':'privacy');
    $('.privacy').classList.toggle('sensitive',sensitive && !demo);
  }
  function translate() {
    document.documentElement.lang=lang;
    for (const el of $$('[data-t]')) el.textContent=t(el.dataset.t);
    pressed($('#en'),lang==='en');
    pressed($('#zh'),lang==='zh-CN');
    $('#mode').textContent=t(extension?'extension':'offline');
    $('#guide span').textContent=t(extension?'help':'guide');
    $('#title').placeholder=t('titleHint');
    $('#summary').textContent=t(extension?'extHint':'offlineHint');
    $('#sample span').textContent=t(demo?'mine':'sample');
    $('#sample use').setAttribute('href',demo?'#i-back':'#i-sample');
    $('#warning').textContent=t('memory');
    message(notice,failed,amount);
    refreshForm();
    render();
    if ($('dialog').open) paintDialog();
  }
  function reset() {
    editing=null; multi=false; dirty=false; tabs=[];
    $('#choices').replaceChildren();
    $('#url').value='';
    $('#title').value='';
    setTime(C.quick('60'));
    refreshForm();
  }
  function showChoices(checked) {
    const holder=$('#choices');
    holder.replaceChildren();
    tabs.forEach((tab,i)=>{
      const label=node('label');
      const box=node('input');
      box.type='checkbox'; box.value=String(i); box.checked=checked.includes(i);
      const detail=node('span','',tab.title);
      detail.dir='auto';
      const url=node('small','',tab.url);
      url.dir='ltr';
      detail.append(url);
      label.append(box,detail);
      holder.append(label);
    });
    refreshForm();
  }
  async function chooseTabs() {
    message('working');
    try {
      const candidates=await chrome.tabs.query({currentWindow:true});
      const rows=candidates.map(C.capture).filter(Boolean);
      if (!rows.length) { message('noTabs',true); return; }
      tabs=rows;
      multi=true;
      const current=tabs.findIndex(tab=>tab.url===$('#url').value);
      showChoices([current]);
      message();
      $('#choices input').focus();
    } catch { message('noTabs',true); }
  }
  async function prefill(id) {
    if (!id) return;
    try {
      const source=await chrome.tabs.get(Number(id));
      const own=await chrome.tabs.getCurrent();
      const page=source.windowId===own.windowId && C.capture(source);
      if (!page) throw Error('restricted');
      $('#title').value=page.title;
      $('#url').value=page.url;
    } catch { message('restricted',true); }
  }
  function buildExamples() {
    const now=Date.now();
    const morning=new Date(now).setHours(0,0,0,0);
    const next=C.quick('tomorrow',now);
    const times=[now-95*60000,now-22*60000,now+75*60000,next,next+6*3600000,next+86400000,now-7200000];
    if (now-morning<2*3600000) {
      times[0]=morning-5*3600000;
      times[1]=morning-3*3600000;
      times[2]=morning+9*3600000;
    }
    return [
      ['A guide to woodland birds','field','birds'],['Sketching the morning light','studio','light'],
      ['Trail map for Alder Lake','walks','alder-lake'],['Planning a weekend hike','walks','packing-list'],
      ['From acorn to oak','field','seeds'],['The quiet side of the river','studio','river'],
      ['Keeping a nature journal','field','journal']
    ].map(([title,site,slug],i)=>({...C.create({title,url:'https://'+site+'.example/'+slug},times[i]),done:i===6}));
  }
  function toggleDemo() {
    drafts.set(demo,{section,editing,dirty,preset,url:$('#url').value,title:$('#title').value,
      date:$('#date').value,time:$('#time').value,notice,amount,failed});
    demo=!demo;
    examples??=buildExamples();
    const d=drafts.get(demo);
    reset();
    section=d?.section||'today';
    if (d) {
      for (const k of ['url','title','date','time']) $('#'+k).value=d[k];
      editing=d.editing; dirty=d.dirty; preset=d.preset;
      for (const b of $$('[data-quick]')) pressed(b,b.dataset.quick===preset);
      message(d.notice,d.failed,d.amount);
    } else message();
    translate();
  }
  function empty() {
    const wrap=node('div','empty');
    const stamp=$('.brand svg').cloneNode(true);
    stamp.removeAttribute('height');
    stamp.removeAttribute('width');
    const key=section==='done'?'emptyDone':section==='later'?'emptyLater':'empty';
    const tip=section==='done'?'doneTip':section==='later'?'laterTip':extension?'emptyTipExt':'emptyTip';
    wrap.append(stamp,node('strong','',t(key)),node('p','',t(tip)));
    return wrap;
  }
  function row(r,now) {
    const due=!r.done && r.due<=now;
    const container=node('article',due?'entry due':'entry');
    container.dataset.id=r.id;
    const when=node('time','',C.local(r.due).slice(11));
    when.dateTime=new Date(r.due).toISOString();
    when.title=C.local(r.due).replace('T',' ');
    const sameDay=C.local(now).slice(0,10)===C.local(r.due).slice(0,10);
    const date=format(r.due,{month:'short',day:'numeric',...(new Date(now).getFullYear()===new Date(r.due).getFullYear()?{}:{year:'numeric'})});
    when.append(node('small','',due ? t('due')+(sameDay?'':' · '+date) : sameDay?t('todayTime'):date));
    const details=node('div','details');
    const link=node(demo?'button':'a','open');
    link.dataset.action='open';
    if (!demo) {
      link.href=r.url; link.target='_blank'; link.rel='noreferrer noopener';
    } else link.onclick=()=>message('exampleOpen');
    link.title=r.url;
    const title=node('span','',r.title);
    title.dir='auto';
    link.append(title,glyph(demo?'help':'open'));
    const address=node('span','address',r.url.replace(/^https?:\/\//i,''));
    address.title=r.url;
    details.append(link,address);
    const tools=node('div','rowtools');
    for (const k of (r.done?['restore','remove']:['postpone','edit','remove','done'])) {
      const b=node('button');
      b.dataset.action=k;
      b.setAttribute('aria-label',t(k==='done'?'mark':k));
      b.append(glyph(k));
      b.onclick=()=>act(k,r);
      tools.append(b);
    }
    container.append(when,details,tools);
    return container;
  }
  function render() {
    const now=Date.now();
    const grouped=C.group(list(),now);
    $('#due').textContent=String(grouped.count);
    $('#dueLabel').textContent=t(grouped.count===1?'pageDue':'pagesDue');
    $('#day').textContent=format(now,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
    for (const key of ['today','later','done']) {
      pressed($('#'+key),key===section);
      $('#'+key+' b').textContent=String(grouped[key].length);
    }
    $('#export').disabled=grouped.today.length+grouped.later.length===0;
    pressed($('#sample'),demo);
    show('#sample',!extension);
    show('#demo',demo);
    const active=document.activeElement;
    const id=active.closest('.entry')?.dataset.id;
    const rows=grouped[section];
    $('#rows').replaceChildren(...(rows.length?rows.map(r=>row(r,now)):[empty()]));
    if (id) {
      const target=$('.entry[data-id="'+id+'"] [data-action="'+active.dataset.action+'"]');
      (target||$('#'+section)).focus({preventScroll:true});
    }
  }

  function paintDialog() {
    const {heading,lines,confirm,n}=dialogAction;
    $('#question').textContent=t(heading);
    $('#explain').replaceChildren(...lines.map(([icon,key,data])=>{
      const p=node('p');
      p.append(glyph(icon),node('span','',data??t(key,n)));
      return p;
    }));
    $('#cancel').textContent=t(confirm?'cancel':'close');
    show('#confirm',!!confirm);
    if (confirm) $('#confirm').textContent=t(confirm);
  }
  function ask(heading,lines,confirm,action,n) {
    dialogAction={heading,lines,confirm,action,n};
    paintDialog();
    $('dialog').showModal();
  }
  function guide() {
    if (extension) ask('help',[['tabs','usage1'],['bell','usage2'],['open','usage3'],['clock','usage4']]);
    else ask('guide',[['file','step1'],['tabs','step2'],['pin','step3'],['bell','step4']]);
  }
  function exportCalendar() {
    const pending=list().filter(r=>!r.done);
    if (!pending.length) return;
    ask('exportQ',[['calendar','exportInfo']],'download',()=>{
      const file=new Blob([C.calendar(pending)],{type:'text/calendar;charset=utf-8'});
      const a=node('a');
      a.href=URL.createObjectURL(file);
      a.download=demo?'LXRemindAlder-example.ics':'LXRemindAlder.ics';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      message('exported');
    },pending.length);
  }
  function report(error) {
    const key=['duplicate','limit','invalid','changed'].includes(error.message)?error.message:'invalid';
    message(key,true);
  }
  function viewFor(r) {
    return r.done ? 'done' : C.group([r]).today.length ? 'today':'later';
  }
  function edit(r) {
    reset();
    editing=r;
    $('#title').value=r.title;
    $('#url').value=r.url;
    setTime(r.due);
    message();
    refreshForm();
    $('#title').focus();
  }
  async function act(key,r,confirmed=false) {
    if (busy) return;
    if (key==='edit') {
      if (dirty) ask('discard',[['edit','discardText']],'proceed',()=>edit(r));
      else edit(r);
      return;
    }
    if (key==='remove' && !confirmed) {
      ask('confirmDelete',[['remove',null,r.title],['link',null,r.url]],'remove',()=>act(key,r,true));
      return;
    }
    let replace;
    if (key==='postpone') replace={...r,due:Math.max(Date.now(),r.due)+3600000};
    if (key==='done' || key==='restore') replace={...r,done:key==='done'};
    busy=true;
    try {
      await mutate({previous:r,replace});
      if (editing?.id===r.id && !dirty) reset();
      if (replace && key!=='done') section=viewFor(replace);
      render();
      message(({done:'completed',restore:'restored',remove:'removed',postpone:'postponed'})[key]);
    } catch (error) {report(error);}
    finally {busy=false;refreshForm();}
  }
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const now=Date.now();
    const due=C.parseLocal($('#date').value,$('#time').value);
    const url=$('#url').value.trim();
    if (!multi && !C.web(url)) {message('invalid',true); $('#url').focus(); return;}
    const pages=multi?selected():[{url,title:$('#title').value.trim()||new URL(url).hostname}];
    if (!pages.length) {message('none',true);return;}
    if (!due || due<=now) {message('future',true); $('#date').focus();return;}
    const add=pages.map(p=>C.create(p,due));
    busy=true;
    refreshForm();
    try {
      await mutate(editing?{previous:editing,replace:{...add[0],id:editing.id}}:{add});
      section=viewFor(add[0]);
      reset();
      render();
      message(add.length===1?'saved':'batchSaved',false,add.length);
    } catch (error) {report(error);}
    finally {busy=false; refreshForm();}
  }
  $('#form').onsubmit=save;
  $('#form').oninput=event=>{
    dirty=true;
    if (['date','time'].includes(event.target.id)) {
      preset='';
      for (const b of $$('[data-quick]')) pressed(b,false);
    }
    if (multi || event.target.id==='url') refreshForm();
    message();
  };
  for (const b of $$('[data-quick]')) b.onclick=()=>{
    const key=b.dataset.quick;
    const now=Date.now();
    const target=key==='15'?Math.ceil(C.quick(key,now)/60000)*60000:C.quick(key,now);
    setTime(target,key);
    dirty=true;
    message();
  };
  for (const k of ['today','later','done']) $('#'+k).onclick=()=>{section=k; render();};
  $('#sample').onclick=()=>{if (!busy && !extension) toggleDemo();};
  $('#en').onclick=()=>switchLanguage('en');
  $('#zh').onclick=()=>switchLanguage('zh-CN');
  $('#guide').onclick=guide;
  $('#cancel').onclick=()=>$('dialog').close();
  $('#confirm').onclick=()=>{$('dialog').close(); dialogAction.action();};
  $('#export').onclick=exportCalendar;
  $('#cancelEdit').onclick=()=>{
    const stop=()=>{reset(); message(); $('#url').focus();};
    if (dirty) ask('discard',[['edit','discardText']],'proceed',stop);
    else stop();
  };
  $('#choose').onclick=chooseTabs;
  $('#single').onclick=()=>{multi=false; refreshForm();message();};
  const sourceId=extension && /^#\d+$/.test(location.hash)?location.hash.slice(1):null;
  if (sourceId) history.replaceState(null,'',location.pathname);
  reset();
  await sync();
  translate();
  if (sourceId) { await prefill(sourceId); refreshForm(); }
  if (extension) {
    chrome.storage.onChanged.addListener((changes,area)=>{
      if (area==='local') void sync(changes.items && changes.lang?null:changes.items?'items':'lang');
    });
  } else {
    window.addEventListener('storage',e=>{
      if (e.key===null || e.key.startsWith('alder.')) void sync(e.key?.slice(6));
    });
  }
  // The page timer is only for an open view. The worker owns the toolbar alarm.
  let last='';
  function tick() {
    const now=Date.now();
    const key=C.local(now)+':'+C.group(list(),now).count;
    if (last!==key) render();
    last=key;
  }
  setInterval(tick,1000);
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) tick(); });
  document.body.hidden=false;
})();
