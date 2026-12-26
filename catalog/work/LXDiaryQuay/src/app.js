(() => {
  'use strict';
  const $ = id=>document.getElementById(id);
  const pref = 'LXDiaryQuay.language';
  let lang='en';
  try {
    if (localStorage.getItem(pref)==='zh-CN') lang='zh-CN';
  } catch { $('storage').hidden=false; }

  let rows=[], filtered=[], months=[], current=null, month='', day='', source=0;
  let demo=false, ascending=false, busy=false, visible=60;
  let issues=[], kept=false, status='', statusCount=0;
  const t = (key,values={})=>messages[lang][key].replace(/\{(\w+)\}/g,(_,name)=>values[name]);
  const count = n=>t(n===1?'one':'many',{n});
  const make = (tag,text,cls)=>{
    const el=document.createElement(tag);
    if (text!==undefined) el.textContent=text;
    if (cls) el.className=cls;
    return el;
  };
  function label(el,text) {
    el.setAttribute('aria-label',text);
    el.title=text;
  }
  function pressed(el,active) {
    el.setAttribute('aria-pressed',String(active));
  }
  const formatters=new Map();
  function dateText(date,options) {
    const key=lang+JSON.stringify(options);
    if (!formatters.has(key)) formatters.set(key,new Intl.DateTimeFormat(lang,{...options,timeZone:'UTC'}));
    return formatters.get(key).format(new Date(date+'T00:00:00Z'));
  }
  const monthText = value=>dateText(value+'-01',{month:'short',year:'numeric'});
  const dayText = value=>dateText(value,{year:'numeric',month:'long',day:'numeric'});
  function alerts() {
    $('status').hidden=!status;
    $('status').textContent=status?t(status,{n:statusCount}):'';
    $('issues').hidden=!issues.length;
    $('issues').replaceChildren();
    if (issues.length) {
      const box=make('details');
      box.open=issues.length===1;
      box.append(make('summary',t(kept?'kept':'skipped')+' ('+issues.length+')'));
      for (const {file,reason} of issues) box.append(make('div',(file?file+' · ':'')+t(reason)));
      $('issues').append(box);
    }
  }
  function notify(key,n) {
    status=key;
    statusCount=n;
    alerts();
  }
  function lock(key) {
    busy=!!key;
    $('open').disabled=busy;
    $('files').disabled=busy;
    $('zip').disabled=busy||!filtered.length;
    $('md').disabled=busy||!current;
    $('sample').disabled=$('clear').disabled=busy;
    document.querySelector('main').setAttribute('aria-busy',String(busy));
    notify(key);
  }
  let lastMonths, lastLang;
  function calendar() {
    $('calendar').hidden=!months.length;
    if (!months.length) {
      $('days').replaceChildren();
      $('month').replaceChildren();
      $('monthName').textContent='';
      lastMonths=null;
      return;
    }
    const i=months.indexOf(month);
    $('monthName').textContent=monthText(month);
    if (months!==lastMonths || lang!==lastLang) {
      $('month').replaceChildren(...months.map(v=>new Option(monthText(v),v)));
      lastMonths=months;
      lastLang=lang;
    }
    $('month').value=month;
    $('back').disabled=i<=0;
    $('forward').disabled=i>=months.length-1;
    const days=$('days');
    days.replaceChildren();
    for(let n=1;n<=7;n++) {
      days.append(make('span',dateText('2024-01-0'+n,{weekday:lang==='en'?'short':'narrow'}),'weekday'));
    }
    const start=new Date(month+'-01T00:00:00Z');
    const pad=(start.getUTCDay()+6)%7;
    start.setUTCMonth(start.getUTCMonth()+1,0);
    const totals=new Map();
    for (const row of rows) {
      if (row.date.startsWith(month)) totals.set(row.date,(totals.get(row.date)||0)+1);
    }
    for (let n=1;n<=start.getUTCDate();n++) {
      const date=month+'-'+String(n).padStart(2,'0');
      const total=totals.get(date);
      const btn=make(total?'button':'span',n,'day');
      if (n===1) btn.style.gridColumnStart=pad+1;
      if (total) {
        btn.dataset.day=date;
        btn.classList.toggle('multiple',total>1);
        btn.classList.toggle('reading',current?.date===date);
        pressed(btn,day===date);
        label(btn,t(total===1?'dayOne':'dayCount',{day:dayText(date),n:total}));
        btn.onclick=()=>{
          setScope(day===date?'':date);
          document.querySelector('[data-day="'+date+'"]')?.focus({preventScroll:true});
        };
      }
      days.append(btn);
    }
  }

  function sidebar() {
    calendar();
    const undated=rows.filter(r=>!r.date).length;
    $('all').querySelector('b').textContent=rows.length;
    $('undated').querySelector('b').textContent=undated;
    $('undated').disabled=!undated;
    $('undated').title=undated?t('countMissing',{n:undated}):'';
    pressed($('all'),!day&&!source);
    pressed($('undated'),day==='?');
    $('example').hidden=$('demo').hidden=!demo;
    $('example').title=t('sampleHint');
    $('sample').hidden=demo;
    $('clear').hidden=!rows.length;
    const sources=new Map();
    for(const row of rows) {
      const s=sources.get(row.slot)||{name:row.file,count:0};
      s.count++;
      sources.set(row.slot,s);
    }
    const names=new Map();
    for(const {name} of sources.values()) names.set(name,(names.get(name)||0)+1);
    $('sources').replaceChildren();
    for(const [slot,s] of sources) {
      const button=make('button');
      const name=make('span',names.get(s.name)>1?slot+' · '+s.name:s.name);
      name.dir='auto';
      button.append(document.querySelector('summary .glyph').cloneNode(true),name,make('b',s.count));
      button.dataset.slot=slot;
      pressed(button,slot===source);
      label(button,slot+' · '+s.name+' · '+count(s.count));
      button.onclick=()=>{
        setScope('',source===slot?0:slot);
        document.querySelector('[data-slot="'+slot+'"]')?.focus({preventScroll:true});
      };
      $('sources').append(button);
    }
  }

  function index() {
    const list=$('list');
    list.replaceChildren();
    $('count').textContent=filtered.length;
    $('total').textContent=filtered.length;
    $('zip').disabled=busy||!filtered.length;
    $('zip').title=t('scope');
    $('sort').disabled=filtered.length<2;
    $('sort').querySelector('span').textContent=t(ascending?'oldest':'newest');
    pressed($('sort'),ascending);
    $('filterBar').hidden=!(day||source||$('search').value);
    $('scope').textContent=source ? rows.find(r=>r.slot===source).file :
      day==='?' ? t('undated') : day ? dayText(day) : count(filtered.length);
    const formatter=new Intl.DateTimeFormat(lang,{month:'short',timeZone:'UTC'});
    for(const [i,row] of filtered.slice(0,visible).entries()) {
      const button=make('button',undefined,'entry');
      const date=make('span',undefined,'stamp');
      if (row.date) {
        date.append(make('strong',row.date.slice(-2)),make('span',formatter.format(new Date(row.date))));
      } else date.append(make('strong','—'));
      const copy=make('span',undefined,'itemText');
      const name=row.title.trim()||t('emptyTitle');
      const preview=row.body.trim()||t('emptyText');
      const head=make('strong',name.slice(0,180));
      const snippet=make('span',preview.slice(0,180));
      head.dir=snippet.dir='auto';
      copy.append(head,snippet);
      button.append(date,copy);
      button.dataset.index=i;
      label(button,(row.date||t('undated'))+' '+row.time+' · '+name.slice(0,200)+' · '+row.file);
      if(row===current) button.setAttribute('aria-current','true');
      button.onclick=()=>select(i,true);
      button.onkeydown=ev=>{
        if(!['ArrowDown','ArrowUp'].includes(ev.key)) return;
        ev.preventDefault();
        select(i+(ev.key==='ArrowUp'?-1:1),false);
      };
      list.append(button);
    }
    if (filtered.length>visible) {
      const more=make('button',t('more'),'more');
      more.onclick=()=>{
        const next=visible;
        visible+=60;
        index();
        list.children[next].focus();
      };
      list.append(more);
    }
    if (!filtered.length) list.append(make('p',t(rows.length?'nothing':'blank'),'noMatches'));
  }

  function reader() {
    const r=current;
    $('reading').hidden=!r;
    $('empty').hidden=!!r;
    document.querySelector('footer').hidden=!r;
    $('md').disabled=busy||!r;
    $('title').textContent='';
    $('body').textContent='';
    $('origin').textContent='';
    document.querySelector('dl').replaceChildren();
    if (!r) {
      $('date').textContent=$('position').textContent='';
      label($('metadata').querySelector('summary'),t('details'));
      $('empty').querySelector('h2').textContent=t(rows.length?'nothing':'blank');
      $('empty').querySelector('p').textContent=t(rows.length?'again':'blankText');
      $('recover').textContent=t(rows.length?'reset':'open');
      document.querySelector('article').setAttribute('aria-labelledby','empty');
      return;
    }
    document.querySelector('article').setAttribute('aria-labelledby','title');
    const pos=filtered.indexOf(r);
    $('position').textContent=t('record')+' '+(pos+1)+' / '+filtered.length;
    $('previous').disabled=pos===0;
    $('next').disabled=pos===filtered.length-1;
    $('date').textContent=r.date?[dayText(r.date),r.time.slice(0,5),r.time && (r.zone||t('noTime'))].filter(Boolean).join(' · '):
      t('undated')+' · '+t(r.raw?'dateBad':'dateMissing');
    $('title').textContent=r.title.trim()||t('emptyTitle');
    $('body').textContent=r.body||t('emptyText');
    $('origin').textContent=t('src')+' · '+r.file;
    label($('metadata').querySelector('summary'),t('details')+' · '+r.file);
    for (const [key,value] of [
      [t('record'),t('ordinal',{file:r.slot,entry:r.ordinal})],['UID',r.uid||t('missing')],
      ['DTSTART',r.raw||t('missing')],['TZID',r.zone],['DTSTAMP',r.stamp||t('missing')],
      ['CREATED',r.created],['LAST-MODIFIED',r.modified],['RECURRENCE-ID',r.recurrence]
    ]) {
      if (value) document.querySelector('dl').append(make('dt',key),make('dd',value));
    }
  }

  function render() {
    filtered=Diary.ordered(rows.filter(r=>(!source||r.slot===source) &&
      (!day||(day==='?'?!r.date:r.date===day)) && Diary.matches(r,$('search').value)),ascending);
    if (!filtered.includes(current)) current=filtered[0]||null;
    visible=Math.max(visible,filtered.indexOf(current)+1);
    sidebar();
    index();
    reader();
  }
  function select(i,open) {
    if (!filtered[i]) return;
    current=filtered[i];
    if (current.date) month=current.date.slice(0,7);
    if (i>=visible) {
      visible+=60;
      index();
    }
    calendar();
    reader();
    $('list').querySelector('[aria-current]')?.removeAttribute('aria-current');
    const button=$('list').children[i];
    button.setAttribute('aria-current','true');
    const small=matchMedia('(max-width: 900px)').matches;
    if (!small) button.scrollIntoView({block:'nearest'});
    if(!open) button.focus();
    document.querySelector('article').scrollTop=0;
    if (small&&open) {
      document.querySelector('article').focus();
      document.querySelector('article').scrollIntoView();
    }
    if (!busy) notify('');
  }
  function revise() {
    visible=60;
    current=null;
    if(!busy) notify('');
    render();
    $('list').scrollTop=0;
    document.querySelector('article').scrollTop=0;
    if(current?.date) {
      month=current.date.slice(0,7);
      calendar();
    }
  }
  function setScope(value='',slot=0) {
    source=slot;
    day=value;
    if (!slot&&!day) $('search').value='';
    revise();
  }
  function install(data,isSample) {
    rows=data;
    demo=isSample;
    months=[...new Set(rows.filter(r=>r.date).map(r=>r.date.slice(0,7)))].sort();
    month=months.at(-1)||'';
    ascending=false;
    $('metadata').open=false;
    setScope();
  }
  function sample() {
    issues=[];
    install(Diary.parse(new TextEncoder().encode(sampleText),'Fieldbook.ics'),true);
  }
  async function load(files) {
    if (busy||!files.length) return;
    issues=[];
    kept=true;
    lock('reading');
    const data=[];
    try {
      if (files.length>100||files.reduce((n,f)=>n+f.size,0)>Diary.maxBytes) throw Error('limit');
      for (const [i,file] of files.entries()) {
        try {
          const part=Diary.parse(new Uint8Array(await file.arrayBuffer()),file.name,i+1);
          if (data.length+part.length>Diary.maxEntries) throw Error('limit');
          if (!part.length) issues.push({file:file.name,reason:'noData'});
          data.push(...part);
        } catch (error) {
          if (error.message==='limit') throw error;
          const reason=['format','encoding'].includes(error.message)?error.message:'readError';
          issues.push({file:file.name,reason});
        }
      }
      if (data.length) {
        kept=false;
        install(data,false);
      }
    } catch {
      issues=[{reason:'limit'}];
      data.length=0;
    } finally {
      lock('');
      if (data.length) notify('loaded',data.length);
    }
  }
  function save(bytes,type,name) {
    const link=make('a');
    link.href=URL.createObjectURL(new Blob([bytes],{type}));
    link.download=name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  function switchLanguage(code,remember=true) {
    lang=code;
    if (remember) {
      try { localStorage.setItem(pref,lang); }
      catch { $('storage').hidden=false; }
    }
    document.documentElement.lang=lang;
    document.title='LXDiaryQuay · '+t('app');
    pressed($('en'),lang==='en');
    pressed($('zh'),lang==='zh-CN');
    for (const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
    for (const el of document.querySelectorAll('[data-label]')) label(el,t(el.dataset.label));
    $('search').placeholder=t('search');
    const scroll=$('list').scrollTop;
    render();
    $('list').scrollTop=scroll;
    alerts();
  }
  $('zh').onclick=()=>switchLanguage('zh-CN');
  $('en').onclick=()=>switchLanguage('en');
  $('open').onclick=()=>$('files').click();
  $('files').onchange=()=>{
    const files=Array.from($('files').files);
    $('files').value='';
    load(files);
  };
  document.ondragover=e=>{
    e.preventDefault();
    if(!busy&&e.dataTransfer.types.includes('Files')) $('drop').hidden=false;
  };
  document.ondragleave=e=>{ if (!e.relatedTarget) $('drop').hidden=true; };
  document.ondrop=e=>{
    e.preventDefault();
    $('drop').hidden=true;
    load(Array.from(e.dataTransfer.files));
  };
  $('help').onclick=()=>document.querySelector('dialog').showModal();
  $('close').onclick=()=>document.querySelector('dialog').close();
  $('sample').onclick=sample;
  $('clear').onclick=()=>{
    issues=[];
    install([],false);
    $('open').focus();
  };
  $('reset').onclick=()=>{setScope();$('search').focus();};
  $('recover').onclick=()=>rows.length?$('reset').click():$('open').click();
  $('all').onclick=()=>setScope();
  $('undated').onclick=()=>setScope('?');
  $('month').onchange=()=>{month=$('month').value;calendar();};
  $('back').onclick=()=>{month=months[months.indexOf(month)-1];calendar();};
  $('forward').onclick=()=>{month=months[months.indexOf(month)+1];calendar();};
  $('sort').onclick=()=>{ascending=!ascending;revise();};
  $('search').oninput=revise;
  $('previous').onclick=()=>select(filtered.indexOf(current)-1,true);
  $('next').onclick=()=>select(filtered.indexOf(current)+1,true);
  $('md').onclick=()=>{
    try {
      save(Diary.markdown(current),'text/markdown;charset=utf-8',Diary.filename(current));
      notify('mdSaved');
    } catch { notify('downloadError'); }
  };
  $('zip').onclick=async()=>{
    const batch=filtered.slice();
    lock('packing');
    await new Promise(resolve=>setTimeout(resolve,30));
    try {
      save(Diary.zip(batch),'application/zip','LXDiaryQuay-'+batch.length+'.zip');
      lock('');
      notify('zipSaved',batch.length);
    } catch {
      lock('');
      notify('downloadError');
    }
  };
  switchLanguage(lang,false);
  sample();
})();
