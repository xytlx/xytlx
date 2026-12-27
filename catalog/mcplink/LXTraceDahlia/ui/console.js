'use strict';
const $=id=>document.getElementById(id);
const icons={
 lock:'M6 10h12v10H6z M8 10V7a4 4 0 1 1 8 0v3 M12 14v2',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4 M12 17v-.2',
 reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6', save:'M4 15v5h16v-5 M12 3v12 M7 10l5 5 5-5',
 clear:'M4 6h16 M6 6l1 14h10l1-14 M9 6V3h6v3 M10 10v6m4-6v6',plus:'M5 12h14M12 5v14',
 play:'M6 4l13 8-13 8z',pause:'M6 5h3v14H6zM15 5h3v14h-3z', step:'M5 5l10 7-10 7zM19 5v14',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l4 2',
 bars:'M3 8v8 M8 4v16 M13 7v10 M18 3v18 M22 10v4',
 pulse:'M2 12h5l3-8 4 16 3-8h5',close:'M5 5l14 14M5 19L19 5',
 folder:'M3 5h7l2 3h9v11H3z',list:'M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10',
 warn:'M12 3L2 20h20zM12 9v4m0 3v.3',check:'M4 12l5 5L20 6',arrow:'M9 5l7 7-7 7'
};
const svg=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" class="ico"><path d="${icons[name]}"/></svg>`;
const langKey='lx-trace-dahlia-lang';
let zh=false, demo=true, selected=1, issues=false, timer=null, filter='';
try { zh=localStorage.getItem(langKey)==='zh-CN'; } catch {}
const t=k=>words[k][zh?1:0];
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=x=>x==null?'—':esc(JSON.stringify(x));
const ms=n=>n==null?'—':n<1000?n+' ms':+(n/1000).toFixed(3)+' s';
const number=n=>n==null?'—':esc(n);
const pad=n=>String(n).padStart(2,'0');
const color=i=>['#b7a3ff','#ffbe72','#54ddc1','#81c7ff','#ee97c6'][i%5];
const flagText=flags=>flags.map(t).join(' · ');
const badEvent=e=>e.flags.length || ['orphan','duplicate','ambiguous','invalid','failed'].includes(e.type);
function sample() {
  const lines=[];
  const names=['build_index','scan_assets','sync_catalog','parse_stream','extract_notes'];
  const tokens=['idx-42','asset-16','sync-08','pipe-71','note-35'];
  function add(ts,x){ lines.push(JSON.stringify({ts,jsonrpc:'2.0',...x})); }
  const start=(ts,i)=>add(ts,{id:101+i,method:'tools/call',params:{name:names[i],_meta:{progressToken:tokens[i]}}});
  const update=(ts,i,progress,total,message)=>add(ts,{method:'notifications/progress',params:{progressToken:tokens[i],progress,total,message}});
  start(0,0);start(450,1);start(1200,2);
  update(1600,0,5,100,'Reading source files');
  update(2200,1,6,50,'Listing folders');
  update(3200,2,3,12,'Fetching manifests');
  update(4900,0,18,100,'Extracting metadata');
  start(5400,3);start(6800,4);
  update(7500,1,20,50,'Checking image assets');
  update(8600,2,8,12,'Merging records');
  update(9000,4,3,10,'Opening notebooks');
  update(9600,0,32,100,'Tokenizing documents');
  update(10400,3,4,undefined,'Decoding stream');
  update(12300,2,12,12,'Catalog synchronized');
  add(12700,{id:103,result:{content:[]}});
  add(13800,{method:'notifications/cancelled',params:{requestId:105}});
  update(14100,0,45,100,'Building vocabulary');
  update(16500,3,9,undefined,'Reading next block');
  update(17700,0,48,100,'Sorting terms');
  update(18200,3,8,undefined,'Retrying block');
  update(19500,0,64,100,'Merging index segments');
  update(20700,3,14,undefined,'Parsing incoming chunks');
  update(22400,0,72,100,'Writing index blocks');
  return lines;
}
let lines=sample(), pos=lines.length, r, full, page=0, origin=null;
const relative=at=>origin===null || at===null?'—':(at<origin?'T−':'T+')+ms(Math.abs(at-origin));
function stat(c) {
  const s=c.status;
  const mark={stalled:'warn',complete:'check',failed:'close',cancelled:'close',running:'pulse',waiting:'clock'}[s];
  return `<span class="state ${s}">${svg(mark)}${t(s)}</span>`;
}
function value(c) {
  if (c.progress===null) return '—';
  if (!(c.total>0)) return number(c.progress);
  const pc=c.progress/c.total*100;
  return Number.isFinite(pc)?+(pc.toFixed(1))+'%':'—';
}
function lane(c,i) {
  const ratio=c.total>0 && c.progress!==null?Math.max(0,Math.min(1,c.progress/c.total)):null;
  const bar=ratio===null?'indeterminate':'';
  const hint=c.token===null?t('noToken')+' · '+t('noProgress'):c.message??(c.count?t('noStage'):t('noProgress'));
  return `<button class="lane" data-line="${c.line}" aria-pressed="${selected===c.line}" style="--ink:${color(i)}">
    <span class="num mono">${pad(i+1)}</span>
    <span class="tool" title="${esc(c.name)} · #${fmt(c.id)}"><b>${esc(c.name)}</b><small class="mono">#${fmt(c.id)}</small></span>
    <span class="meter"><span class="band ${bar}" aria-hidden="true"><i style="width:${100*(ratio??0)}%"></i></span><span class="message">${esc(hint)}</span></span>
    <span class="amount mono">${value(c)}<small>${c.total===null?t('unknown'):number(c.progress)+' / '+number(c.total)}</small></span>
    <span>${stat(c)}</span>${svg('arrow')}</button>`;
}
function chart(events,ink) {
  const data=events.filter(e=>e.type==='progress');
  if (!data.length) return `<p class="empty">${t('noProgress')}</p>`;
  const peak=Math.max(1,...data.map(x=>Math.max(x.progress,x.total||0)));
  const points=data.map((x,i)=>[8+294*i/Math.max(1,data.length-1),105-92*Math.max(0,x.progress/peak)]);
  const path=points.map(p=>p.join(',')).join(' ');
  return `<div class="graph"><svg viewBox="0 0 310 114" aria-hidden="true" style="color:${ink}">
  <defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".35"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>
  <path d="M8 13H302M8 36H302M8 59H302M8 82H302M8 105H302" stroke="#383950" stroke-dasharray="4 4"/>
  <polygon points="8,105 ${path} ${points.at(-1)[0]},105" fill="url(#shade)"/>
  <polyline points="${path}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>
  ${points.map(([x,y],i)=>points.length<40 || i===points.length-1?`<circle cx="${x}" cy="${y}" r="3.6" stroke="currentColor" stroke-width="2" fill="#191a30"/>`:'').join('')}
  </svg><div class="flex muted"><span>01</span><span>${t('chart')}</span><span>${pad(data.length)}</span></div></div>`;
}
function detail(c) {
  $('selected').textContent=c?'#'+JSON.stringify(c.id):'';
  if(!c) { $('detail').innerHTML=`<p class="empty">${t('select')}</p>`;return; }
  const ev=r.events.filter(e=>e.call===c.line);
  const ink=color(r.calls.indexOf(c));
  const findings=[...c.flags];
  if(c.status==='stalled') findings.push('stalled');
  const cells=[['token',fmt(c.token)],['updates',c.count],['elapsed',ms(c.elapsedMs)],[c.end===null && c.idleMs!==null?'idle':'last',c.idleMs===null?relative(c.last):ms(c.idleMs)]];
  $('detail').innerHTML=`<div class="focus" style="--ink:${ink}">
   <div class="flex"><h3>${esc(c.name)}</h3><div class="grow"></div>${stat(c)}</div>
   <div class="reading flex"><strong>${value(c)}</strong><span>${c.total===null?t('unknown'):number(c.progress)+' / '+number(c.total)}</span></div>
   ${chart(ev,ink)}
   <dl>${cells.map(([label,x])=>`<div><dt>${t(label)}</dt><dd>${x}</dd></div>`).join('')}</dl>
   ${findings.length?`<p class="notice">${svg('warn')} ${flagText(findings)}${c.status==='stalled'?' · '+ms(c.idleMs):''}</p>`:''}</div>
   <h3 class="sub">${t('history')} <span class="count">${ev.length}</span></h3>
   <div class="stages" style="--ink:${ink}">${ev.reverse().map(e=>
    `<button data-event="${e.line}"><i></i><span>${esc(e.message||t(e.type))}<small>${t('line')} ${e.line} · ${relative(e.at)}</small></span>
    <span class="mono">${e.progress==null?'':number(e.progress)}<small>${e.deltaMs===null?'':'+'+ms(e.deltaMs)}</small></span></button>`).join('')}</div>`;
}
function log() {
  const list=r.events.filter(e=>!filter||String(e.call)===filter);
  const stuck=new Set(r.calls.filter(c=>c.status==='stalled').map(c=>c.line));
  const flags=list.filter(e=>badEvent(e)||stuck.has(e.line));
  $('issues').innerHTML=svg('warn')+t('issues')+' <span class="count">'+flags.length+'</span>';
  $('logTab').innerHTML=svg('list')+t('log')+' <span class="count">'+list.length+'</span>';
  $('issues').setAttribute('aria-pressed',issues);$('logTab').setAttribute('aria-pressed',!issues);
  const show=(issues?flags:list).slice().reverse(), byLine=new Map(r.calls.map(c=>[c.line,c]));
  const per=80;
  if(page*per>=show.length) page=0;
  const rows=show.slice(page*per,(page+1)*per).map(e=>{
    const c=byLine.get(e.call);
    const msg=issues&&c?.status==='stalled'&&c.line===e.line?t('stalled')+' · '+ms(c.idleMs):
      flagText(e.flags)||esc(e.message||'')||(e.token!=null?fmt(e.token):c?fmt(c.token):fmt(e.id));
    return `<button class="row" data-event="${e.line}">
    <span class="mono muted">${pad(e.line)}</span><span class="mono">${relative(e.at)}</span>
    <span class="kind ${e.type}">${t(e.type)}</span><span>${c?esc(c.name):'—'}</span>
    <span class="msg">${e.progress==null?'':number(e.progress)+(e.total==null?'':' / '+number(e.total))+' · '}${msg}</span>${svg('arrow')}</button>`;
  }).join('');
  $('logRows').innerHTML=rows?`<div class="row labels">${['line','time','event','call','info'].map(k=>'<span>'+t(k)+'</span>').join('')}</div>`+rows+
  (show.length>per?`<div class="pager flex"><button id="prev" ${page?'':'disabled'} aria-label="${t('prev')}">‹</button>${page+1} / ${Math.ceil(show.length/per)}<button id="next" ${(page+1)*per<show.length?'':'disabled'} aria-label="${t('next')}">›</button></div>`:''):
  `<p class="empty">${t('noRows')}</p>`;
}
function transport() {
  const name=timer?'pause':'play';
  $('play').innerHTML=svg(name)+t(name);
  $('seek').max=lines.length;$('seek').value=pos;
  $('position').textContent=pad(pos)+' / '+pad(lines.length);
  $('play').disabled=$('seek').disabled=$('clear').disabled=!lines.length;
  $('step').disabled=pos>=lines.length;$('export').disabled=!pos;
  const n=lines.length;
  $('ticks').innerHTML=full.events.filter((_,i)=>i%Math.ceil(n/200)===0).map(e=>
    `<b style="left:${100*e.line/n}%;height:${e.type==='progress'?50:92}%;background:${e.line>pos?'#43455e':badEvent(e)?'#ffbe72':'#b7a3ff'}"></b>`).join('');
}
function render() {
  const threshold=parseInt($('threshold').value)*1000;
  full=Dahlia.analyze(lines.join('\n'),threshold);
  r=pos===lines.length?full:Dahlia.analyze(lines.slice(0,pos).join('\n'),threshold);
  origin=r.events.find(e=>e.type!=='invalid' && e.at!==null)?.at??null;
  const calls=r.calls;
  const c=calls.find(x=>x.line===selected)??calls[0];
  selected=c?.line;
  $('calls').textContent=calls.length;
  $('source').textContent=demo?t('demo'):lines.length?t('own'):t('none');
  $('source').className=demo?'demo':'';
  $('summary').innerHTML=['active','alert','finished'].map((k,i)=>`<span class="s${i}">${[calls.filter(c=>['waiting','running'].includes(c.status)),calls.filter(c=>c.status==='stalled'),calls.filter(c=>['complete','failed','cancelled'].includes(c.status))][i].length} ${t(k)}</span>`).join('');
  $('lanes').innerHTML=calls.length?calls.map(lane).join(''):`<p class="empty">${t('empty')}</p>`;
  $('filter').innerHTML=`<option value="">${t('all')}</option>`+calls.map(c=>`<option value="${c.line}">#${fmt(c.id)} · ${esc(c.name)} (${c.line})</option>`).join('');
  if(!calls.some(c=>String(c.line)===filter)) filter='';
  $('filter').value=filter;
  transport();detail(c);log();
}
function language(save) {
  const code=zh?'zh-CN':'en';
  document.documentElement.lang=code;
  document.title='LXTraceDahlia · '+t('title');
  $('en').setAttribute('aria-pressed',!zh);$('zh').setAttribute('aria-pressed',zh);
  document.querySelectorAll('[data-i],[data-t]').forEach(el=>{
    el.innerHTML=(el.dataset.i?svg(el.dataset.i):'')+(el.dataset.t?t(el.dataset.t):'');
  });
  document.querySelectorAll('[data-label]').forEach(el=>{
    el.setAttribute('aria-label',t(el.dataset.label));el.title=t(el.dataset.label);
  });
  $('helpText').innerHTML=[1,2,3].map(i=>`<h3>${t('guide'+i)}</h3><p>${t('body'+i)}</p>`).join('');
  $('status').textContent=t('tip');
  if (save) try{localStorage.setItem(langKey,code);}catch{$('status').textContent=t('blocked');}
  const offsets=['lanes','logRows'].map(id=>$(id).scrollTop);
  const stages=document.querySelector('.stages')?.scrollTop;
  render();
  ['lanes','logRows'].forEach((id,i)=>$(id).scrollTop=offsets[i]);
  if(stages) document.querySelector('.stages').scrollTop=stages;
}
function pause() {clearInterval(timer);timer=null;transport();}
function jump(n) {pos=n;page=0;render();}
function update(next,isDemo=false) {
  pause();lines=next;demo=isDemo;selected=null;issues=false;filter='';jump(lines.length);
  $('status').textContent=t('loaded');
}
const discard=()=>demo||!lines.length||confirm(t('confirm'));
$('zh').onclick=()=>{zh=true;language(true);};
$('en').onclick=()=>{zh=false;language(true);};
$('play').onclick=()=>{
  if(timer) return pause();
  if(pos>=lines.length) jump(0);
  timer=setInterval(()=>{jump(pos+1);if(pos>=lines.length) pause();},450);
  transport();
};
$('step').onclick=()=>{pause();jump(Math.min(lines.length,pos+1));};
$('seek').oninput=e=>{const target=+e.target.value;pause();jump(target);};
$('threshold').onchange=render;
$('filter').onchange=e=>{filter=e.target.value;page=0;log();};
$('logTab').onclick=()=>{issues=false;page=0;log();};
$('issues').onclick=()=>{issues=true;page=0;log();};
$('lanes').onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  selected=+b.dataset.line;
  document.querySelectorAll('.lane').forEach(el=>el.setAttribute('aria-pressed',el===b));
  detail(r.calls.find(c=>c.line===selected));
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-close')) b.closest('dialog').close();
  if(b.dataset.event) {
    pause();
    const ev=r.events[+b.dataset.event-1];
    $('recordTitle').textContent=t('line')+' '+ev.line+' · '+t(ev.type)+' · '+t('delta')+' '+ms(ev.deltaMs);
    $('json').textContent=lines[ev.line-1];
    $('record').showModal();
  }
  if(['prev','next'].includes(b.id)) {page+=b.id==='next'?1:-1;log();$('logRows').scrollTop=0;$('logTab').focus();}
});
$('help').onclick=()=>{pause();$('guide').showModal();};
$('sample').onclick=()=>{if(discard())update(sample(),true);};
$('clear').onclick=()=>{if(discard())update([]);};
$('add').onclick=()=>{
  pause();$('problem').textContent='';
  $('mode').value=demo||!lines.length?'replace':'append';
  $('mode').disabled=demo||!lines.length;
  $('entry').showModal();$('input').focus();
};
$('load').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];if(!file)return;
  $('file').value='';
  if($('input').value&&!confirm(t('draft')))return;
  $('apply').disabled=$('input').disabled=$('load').disabled=true;
  $('problem').textContent=t('loading');
  try {
    if(file.size>Dahlia.MAX)throw Error();
    $('input').value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    $('problem').textContent='';
  }catch{$('problem').textContent=t('limit');}
  finally{$('apply').disabled=$('input').disabled=$('load').disabled=false;}
};
$('input').onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){$('apply').click();e.preventDefault();}};
$('apply').onclick=()=>{
  try {
    const incoming=Dahlia.split($('input').value);
    if(!incoming.length||Dahlia.analyze(incoming.join('\n')).events.every(e=>e.type==='invalid')){
      $('problem').textContent=t('error');return;
    }
    const append=$('mode').value==='append';
    const next=append?lines.concat(incoming):incoming;
    if(next.length>Dahlia.ROWS || new TextEncoder().encode(next.join('\n')).length>Dahlia.MAX)throw Error();
    if(!append&&!discard())return;
    const old=selected;
    update(next);
    if(append && old){selected=old;render();}
    $('input').value='';$('entry').close();
  }catch{$('problem').textContent=t('limit');}
};
$('export').onclick=()=>{
  pause();
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({source:demo?'sample':'input',throughLine:pos,...r},null,2)],{type:'application/json'}));
  a.download='LXTraceDahlia-'+(demo?'sample':'report')+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  $('status').textContent=t('saved');
};
language(false);
