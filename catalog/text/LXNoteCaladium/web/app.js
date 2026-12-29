const $=id=>document.getElementById(id);
const paths={
  shield:'M12 3 4 6v6q0 6 8 9 8-3 8-9V6z M8 12l3 3 5-6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.3L12 13v1 M12 17h.01',
  plus:'M12 4v16M4 12h16',folder:'M2 17V5h7l2 2h9v3 M2 19l3-9h17l-3 9z',
  file:'M5 2h9l5 5v15H5z M14 2v6h5M9 12h6M9 16h5',
  pen:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1z M14 6l4 4',
  check:'M4 12l5 5 11-11',back:'M20 12H4m7-7-7 7 7 7',
  reset:'M3 4v6h6 M3 10a9 9 0 1 1 1 7',
  join:'M4 4v3q0 5 5 5h11m-5-5 5 5-5 5 M4 20v-3q0-5 5-5',
  alert:'M10 5q2-3 4 0l8 14q1 2-1 2H3q-2 0-1-2z M12 10v4 M12 17h.01',
  done:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M7 12l3 3 7-7',
  arrow:'M4 12h16m-7-7 7 7-7 7',map:'M3 4h18v16H3zM3 10h18M3 15h18M10 4v16',
  download:'M12 2v13m-5-5 5 5 5-5M4 15v6h16v-6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3 M12 14v3'
};
for (const i of document.querySelectorAll('[data-i]')) {
  i.setAttribute('aria-hidden','true');
  i.innerHTML='<svg viewBox="0 0 24 24"><path d="'+paths[i.dataset.i]+'"/></svg>';
}
const example=[
  '# Field notes from the tidal flats',
  '',
  'At dawn, the tide had left a silver edge along the sand.[^tide]',
  'We followed a narrow channel to the outer bank.[^map]',
  '',
  'By noon, the water had reached the lower stakes.[^12]',
  'A flock of plovers settled near the old survey point.[^B]',
  'We marked the last exposed ridge before turning back.[^map]',
  '',
  '[^tide]: Low water recorded at 06:14, east pier.',
  '[^map]: Shoreline survey, sheet 7, north inlet.',
  '[^12]: Low water recorded at 06:14, east pier.',
  '[^B]: Shoreline survey, sheet 7, north inlet.',
  '[^wind]: Light wind from the northeast.'
].join('\n');
const pref='LXNoteCaladium.language';
let lang='en';
try { if (localStorage.getItem(pref)==='zh-CN') lang='zh-CN'; } catch {}
function t(key,params={}) {
  return messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>String(params[k]));
}
const el=(tag,cls='',str='')=>{
  const x=document.createElement(tag);
  x.className=cls; x.textContent=str;
  return x;
};
const tag=label=>el('code','label','[^'+label+']');
const visible=(id,show)=>{$(id).hidden=!show;};
let original=example, filename='tidal-flats.md', sample=true, mode='read', tab='matches';
let parsed, result, chosen, lastLine=0, shown=50, noticeKey='', timer, busy=false;
function announce(key) {
  noticeKey=key; clearTimeout(timer);
  $('status').textContent=key?t(key):'';visible('notice',!!key);
  if (key==='saved') timer=setTimeout(()=>announce(''),3500);
}
$('noticeClose').onclick=()=>announce('');
function language(value) {
  lang=value;
  try { localStorage.setItem(pref,value); } catch {}
  render(true);
}
$('zh').onclick=()=>language('zh-CN');
$('en').onclick=()=>language('en');
function localize() {
  document.documentElement.lang=lang;
  document.title='LXNoteCaladium · '+t('heading');
  document.querySelectorAll('[data-t]').forEach(x=>{x.textContent=t(x.dataset.t);});
  $('example').lastElementChild.textContent=t(sample?'example':'restore');
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  for (const id of ['source','revised','paper']) $(id).setAttribute('aria-label',t(id));
  $('source').placeholder=t('placeholder');
  document.querySelector('.changes').setAttribute('aria-label',t('side'));
  $('manual').replaceChildren(...[1,2,3,4,5].map(n=>el('p','',t('help'+n))));
  if (noticeKey) $('status').textContent=t(noticeKey);
}
function pageText() {
  const paper=$('paper');
  paper.replaceChildren();paper.scrollTop=0;
  lastLine=0;
  const lines=original.split(/\r\n?|\n/);
  const byLine=new Map();
  for (const m of parsed.marks) {
    if (!byLine.has(m.line)) byLine.set(m.line,[]);
    byLine.get(m.line).push(m);
  }
  // Large drafts get a single plain-text view; line jumps switch to source.
  if (lines.length>3000 || original.length>250000) {
    paper.append(el('pre','large',original));
    return;
  }
  for (let i=0;i<lines.length;i++) {
    const line=lines[i], row=el('div','line'), marks=byLine.get(i+1)||[];
    row.id='line'+(i+1);
    const gutter=el('span','ln',i+1);gutter.setAttribute('aria-hidden','true');
    const content=el('div','prose');
    let pos=0;
    if (/^#{1,6} /.test(line)) {
      row.classList.add('title');pos=line.indexOf(' ')+1;
    } else if (marks[0]?.def) row.classList.add('note');
    if (!line) row.classList.add('blank');
    for (const m of marks) {
      const at=m.start-lineStarts[i];
      content.append(line.slice(pos,at),tag(m.label));pos=at+3+m.label.length;
    }
    content.append(line.slice(pos));row.append(gutter,content);paper.append(row);
  }
}
let lineStarts=[];
function jump(line) {
  if (lastLine) $('line'+lastLine)?.classList.remove('focus');
  lastLine=line;
  const row=$('line'+line);
  if (!row) { edit();return; }
  row.classList.add('focus');row.scrollIntoView({block:'nearest'});
}
function linkLine(n) {
  const x=el('button','lineLink','L'+n);
  x.setAttribute('aria-label',t('jump',{n}));x.onclick=()=>jump(n);
  return x;
}
function links(lines) {
  const xs=el('div','links');
  const unique=Array.from(new Set(lines));
  for(const n of unique.slice(0,6)) xs.append(linkLine(n));
  if (unique.length>6) {
    const rest=el('span','', '+'+(unique.length-6));
    rest.title=t('moreLines');xs.append(rest);
  }
  return xs;
}
function emptyState(title,hint) {
  const box=el('div','empty');
  box.append(el('h3','',t(title)),el('p','',t(hint)));
  $('list').append(box);
}
function paginate(items,fn) {
  items.slice(0,shown).forEach(fn);
  if (items.length<=shown) return;
  const more=el('button','more',t('more'));
  more.onclick=()=>{shown+=50;render(true);};
  $('list').append(more);
}
function diagram(group,to) {
  const row=el('div','diagram');
  const sources=el('div','inputs');
  for (const label of group.labels.slice(0,2)) sources.append(tag(label));
  if (group.labels.length===1) sources.append(tag(group.labels[0]));
  if (group.labels.length>2) sources.append(el('small','', '+'+(group.labels.length-2)));
  const stream=el('span','stream');
  stream.setAttribute('aria-hidden','true');
  stream.innerHTML='<svg viewBox="0 0 78 48"><path d="M1 5C36 5 23 24 48 24H75M1 43C36 43 23 24 48 24 M68 17l7 7-7 7"/></svg>';
  row.append(sources,stream,tag(to));
  return row;
}
function matchList(groups) {
  if (!groups.length) {
    if (!parsed.marks.length) emptyState('noNotes','hint');
    else emptyState('noMatches','unique');
    return;
  }
  const header=el('div','selection');
  const all=el('button','quiet',t(chosen.size===groups.length?'clear':'all'));
  all.onclick=()=>{
    chosen=chosen.size===groups.length ? new Set() : new Set(groups.map(g=>g.id));
    render(true);$('all').focus({preventScroll:true});
  };
  all.id='all';
  header.append(el('span','',t('selected',{a:chosen.size,b:groups.length})),all);
  $('list').append(header);
  const targets=new Map(result.mapping.map(x=>[x.from,x.to]));
  paginate(groups,g=>{
    const box=el('div','group'), top=el('div','top');
    const pick=el('input','pick');pick.type='checkbox';pick.checked=chosen.has(g.id);pick.id='pick'+g.id;
    pick.setAttribute('aria-label',t('selectedGroup',{n:g.lines.slice(0,6).join(', ')}));
    pick.onchange=()=>{
      if (pick.checked) chosen.add(g.id); else chosen.delete(g.id);
      render(true);$(pick.id).focus({preventScroll:true});
    };
    const name=el('label','bodyText',g.body);name.htmlFor=pick.id;
    top.append(pick,name);
    box.append(top);
    const detail=el('div','detail');
    if (pick.checked) detail.append(diagram(g,targets.get(g.labels[0])));
    else detail.append(el('span','separate',t('plain')));
    detail.append(links(g.lines));box.append(detail);
    $('list').append(box);
  });
}
function issueList(issues) {
  if (!issues.length) { emptyState('noIssues','clean');return; }
  $('list').append(el('p','hint',t('kept')));
  paginate(issues,item=>{
    const row=el('div','issue');
    row.append(tag(item.label),el('strong','',t(item.kind)),links(item.lines));
    $('list').append(row);
  });
}
function mapList() {
  const info=el('p','hint',t('summary',{n:result.removed,i:result.issues.length}));
  $('list').append(info);
  const table=el('table'),head=table.createTHead().insertRow();
  for(const key of ['old','target','refs']) head.append(el('th','',t(key)));
  const body=table.createTBody();
  $('list').append(table);
  paginate(result.mapping,r=>{
    const row=body.insertRow();
    row.insertCell().append(tag(r.from));
    const cell=row.insertCell();cell.append(tag(r.to));
    if (r.merged || r.protected) cell.append(el('small',r.merged?'yes':'',t(r.merged?'merged':'protected')));
    row.insertCell().textContent=r.referenceLines.length;
  });
}
function render(keep=false) {
  localize();
  const editing=mode==='edit', done=mode==='done', read=mode==='read';
  for (const id of ['paper','edit','tabs','actions']) visible(id,read);
  for (const id of ['source','review']) visible(id,editing);
  for (const id of ['revised','summary','back','proof','downloads']) visible(id,done);
  visible('sample',sample && !done);
  $('filename').textContent=done?stem()+'.md':filename||t('draft');
  $('filename').title=$('filename').textContent;
  const list=$('list'), scroll=keep?list.scrollTop:0;
  list.replaceChildren();
  const {references,definitions,groups,issues}=parsed.report;
  $('counts').textContent=editing?'Markdown · UTF-8':t('counts',{r:references,d:definitions-(done?result.removed:0)});
  if (editing) emptyState('editing','actionHint');
  if (read) {
    result=apply(original,{merge:[...chosen],renumber:$('renumber').checked});
    for(const id of ['matches','issues']) {
      $(id).setAttribute('aria-pressed',tab===id);
      $(id).querySelector('b').textContent=(id==='matches'?groups:issues).length;
    }
    if (tab==='issues') issueList(issues); else matchList(groups);
    $('preview').disabled=!parsed.marks.length;
  }
  if (done) mapList();
  list.scrollTop=scroll;
}
function stem() {
  return (filename||'draft').replace(/\.[^.]+$/,'').slice(0,90)+'.reviewed';
}
function edit() {
  mode='edit';$('source').value=original;render();
  $('source').focus();
  if(lastLine) {
    const start=original.slice(0,lineStarts[lastLine-1]).replace(/\r\n?/g,'\n').length;
    const end=$('source').value.indexOf('\n',start);
    $('source').setSelectionRange(start,end<0?$('source').value.length:end);
    $('source').scrollTop=Math.max(0,(lastLine-3)*25);
  }
}
function accept(text,name,isExample=false) {
  const data=parse(text);
  parsed=data; original=text; filename=name; sample=isExample;
  lineStarts=[0,...Array.from(text.matchAll(/\r\n?|\n/g),m=>m.index+m[0].length)];
  chosen=new Set(sample?data.report.groups.map(g=>g.id):[]);
  mode='read';tab=data.report.groups.length || !data.report.issues.length?'matches':'issues';
  shown=50;announce('');pageText();render();
}
function problem(e) { announce(e.message==='limit'?'limit':'noticeFile'); }
let replacement;
function replaceWith(fn) {
  if ((sample && (mode!=='edit' || $('source').value===original)) ||
      (!original && !$('source').value)) {fn();return;}
  replacement=fn;$('confirm').showModal();$('cancel').focus();
}
$('cancel').onclick=()=>$('confirm').close();
$('replace').onclick=()=>{$('confirm').close();replacement();};
$('edit').onclick=edit;
$('new').onclick=()=>replaceWith(()=>{accept('','');edit();});
$('example').onclick=()=>replaceWith(()=>{ $('renumber').checked=true;accept(example,'tidal-flats.md',true); });
$('open').onclick=()=>$('file').click();
async function work(task) {
  if (busy) return;
  busy=true;
  document.querySelector('main').inert=true;
  announce('checking');
  try {
    await new Promise(resolve=>setTimeout(resolve,25));
    await task();
    if (noticeKey==='checking') announce('');
  } catch (e) {problem(e);}
  finally {busy=false;document.querySelector('main').inert=false;}
}
$('file').onchange=async()=>{
  const file=$('file').files[0];
  $('file').value='';
  if (!file) return;
  await work(async()=>{
    if (file.size>4*LIMIT) fail('limit');
    const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
    parse(text);
    replaceWith(()=>accept(text,file.name));
  });
};
$('review').onclick=async()=>{
  await work(()=>{
    let value=$('source').value;
    if (value===original.replace(/\r\n?/g,'\n')) {mode='read';render();return;}
    if (original.includes('\r\n') && !original.replace(/\r\n/g,'').includes('\n'))
      value=value.replace(/\n/g,'\r\n');
    accept(value,sample?'':filename);
  });
  if(mode==='read') $('matches').focus({preventScroll:true});
};
$('preview').onclick=()=>{
  mode='done';shown=50;
  $('revised').value=result.markdown;
  render();$('save').focus({preventScroll:true});
};
$('back').onclick=()=>{mode='read';render();$('preview').focus({preventScroll:true});};
for (const id of ['matches','issues']) $(id).onclick=()=>{tab=id;shown=50;render();};
$('renumber').onchange=()=>render(true);
function download(file,body,mime) {
  const url=URL.createObjectURL(new Blob([body],{type:mime+';charset=utf-8'}));
  const a=el('a');a.href=url;a.download=file;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);announce('saved');
}
$('save').onclick=()=>download(stem()+'.md',result.markdown,'text/markdown');
$('map').onclick=()=>download(stem()+'.json',JSON.stringify({
  removed:result.removed,mapping:result.mapping,issues:result.issues
},null,2)+'\n','application/json');
$('help').onclick=()=>$('info').showModal();
$('close').onclick=()=>$('info').close();

let focusBefore, commands=[], current=0;
function choose(index) {
  if (!commands.length) return;
  current=(index+commands.length)%commands.length;
  Array.from($('results').children).forEach((x,i)=>x.classList.toggle('current',i===current));
  $('results').children[current].scrollIntoView({block:'nearest'});
}
function go(index) {
  $('palette').close();
  commands[index]?.focus();
}
function search() {
  const term=$('query').value.toLowerCase().trim();
  const label=x=>x.getAttribute('aria-label') || x.labels?.[0]?.innerText || x.innerText;
  commands=Array.from(document.querySelectorAll('header button, main button, main input, main textarea'))
    .filter(x=>!x.disabled && x.getClientRects().length && x.id!=='find' &&
      label(x).toLowerCase().includes(term));
  $('results').replaceChildren(...commands.map((x,i)=>{
    const btn=el('button','quiet',label(x));btn.onclick=()=>go(i);return btn;
  }));
  if (!commands.length) $('results').textContent=t('noResult');
  choose(0);
}
function palette() {
  if (busy || document.querySelector('dialog[open]')) return;
  focusBefore=document.activeElement;$('query').value='';
  $('palette').showModal();$('query').focus();search();
}
$('find').onclick=palette;
$('query').oninput=search;
$('palette').oncancel=()=>{setTimeout(()=>focusBefore?.focus(),0);};
$('query').onkeydown=e=>{
  if (e.isComposing) return;
  if (e.key==='Enter' && commands.length) { e.preventDefault();go(current); }
  if (['ArrowUp','ArrowDown'].includes(e.key)) {
    e.preventDefault(); choose(current+(e.key==='ArrowUp'?-1:1));
  }
};
document.addEventListener('keydown',e=>{
  if (e.altKey && (e.code==='Slash'||e.key==='/')) {e.preventDefault();palette();}
});
accept(example,filename,true);
