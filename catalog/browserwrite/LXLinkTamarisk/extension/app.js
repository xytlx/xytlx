'use strict';
const $=id=>document.getElementById(id);
const key='tamarisk.lang';
let lang='en';
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
const t=(k,args={})=>messages[lang][k].replace(/\{(\w+)\}/g,(_,v)=>args[v]);
const elem=(name,cls,txt)=>{
  const el=document.createElement(name);
  if (cls) el.className=cls;
  if (txt!==undefined) el.textContent=txt;
  return el;
};
const sample={
  title:'Coastal field atlas', source:'https://atlas.example/field-guide', base:'https://atlas.example/field-guide',
  kind:'demo', regions:[{id:1,tag:'article',name:'Field guide'},{id:2,tag:'aside',name:'Appendix'}],
  events:[
    [1,'Survey planning'],['Fieldwork handbook','/handbook.pdf'],['Coastal survey map','https://maps.example/coast'],
    ['Station coordinates','https://data.example/stations.csv'],
    [2,'Tides & currents'],['Tidal prediction tables','https://data.example/tides.csv'],
    ['Current observation guide','/currents'],['Tide station map','https://maps.example/tides'],
    [2,'Equipment'],['Instrument checklist','/equipment.pdf'],['Calibration notes','https://lab.example/calibration'],
    [1,'Habitat records'],['Intertidal species index','https://lab.example/species'],['Sampling stations','https://data.example/stations.csv'],
    [2,'Salt marshes'],['Marsh transects','https://maps.example/marsh'],['Sediment profiles','https://data.example/profiles.csv'],
    [2,'Rocky shores'],['Shoreline photo guide','/shore-guide'],['Quadrat protocol','https://lab.example/quadrat'],
    [1,'Maps & references'],['Regional basemap','https://maps.example/coast'],['Survey methods','/handbook.pdf'],['Data dictionary','https://data.example/terms']
  ].map(([a,b],i)=>typeof a==='number'?{level:a,text:b}:{text:a,href:b,regions:[i>=21?2:1]})
};
let page, groups=[], section=0, shown=100, error='', timer, busy=false, lastFile='', version=0;
const heading=h=>h.text||t('unnamed');
const entryText=x=>x.text||t('noText');
const trail=x=>x.path.map(heading).join(' › ')||t('inPage');
const num=(many,one,n)=>n===1?t(one):t(many,{n});
function pageInfo(){
  return {source:page.source,kind:t(page.kind),filename:page.filename,
    title:page.title||page.filename||t('untitled')};
}
function notify(msg) {
  clearTimeout(timer);$('toast').textContent=msg;
  timer=setTimeout(()=>$('toast').textContent='',3800);
}
function language(next,save=false) {
  lang=next==='zh-CN'?'zh-CN':'en';
  document.documentElement.lang=lang;
  document.title=t('list')+' · LXLinkTamarisk';
  $('toast').textContent='';
  for (const n of document.querySelectorAll('[data-t]')) n.textContent=t(n.dataset.t);
  for (const n of document.querySelectorAll('[data-aria]')) n.setAttribute('aria-label',t(n.dataset.aria));
  for (const n of document.querySelectorAll('[data-ph]')) n.placeholder=t(n.dataset.ph);
  $('en').setAttribute('aria-pressed',lang==='en');$('zh').setAttribute('aria-pressed',lang!=='en');
  if (page) {
    const y=window.scrollY, pos=$('outline').scrollTop;
    const open=new Set([...document.querySelectorAll('details[open]')].map(d=>d.dataset.no));
    describe(); draw(open); $('outline').scrollTop=pos;window.scrollTo(0,y);
  }
  if (error) $('problem').textContent=t(error);
  if (busy) $('apply').textContent=t('busy');
  if ($('commands').open) find();
  if (save) {
    try {localStorage.setItem(key,lang)} catch {notify(t('noStorage'))}
  }
}
function describe(){
  const info=pageInfo();
  $('source').textContent=info.source||page.filename||t('list');
  $('kind').textContent=info.kind;
  $('title').textContent=info.title;
  const hosts=[...new Set(page.rows.map(x=>x.host))].sort();
  const stats=$('stats');stats.replaceChildren();
  for (const [k,s] of [['link',num('total','onePlace',page.rows.length)],
       ['layers',num('entries','one',new Set(page.rows.map(x=>x.url)).size)],
       ['globe',num('unique','oneDomain',hosts.length)]]) {
    const item=elem('span');item.append(icon(k),s);stats.append(item);
  }
  const region=$('region').value,host=$('host').value;
  $('region').replaceChildren(new Option(t('whole'),'0'));
  if (page.selection) $('region').add(new Option(t('selected'),'-1'));
  const used=new Set(page.rows.flatMap(r=>r.regions));
  for (const r of page.regions) if (used.has(r.id))
    $('region').add(new Option(t(r.tag)+' '+r.id+(r.name?' · '+r.name:''),r.id));
  $('region').value=region||'0';
  $('host').replaceChildren(new Option(t('domains'),''));
  for (const h of hosts) $('host').add(new Option(h,h));
  $('host').value=host;
  $('outline').replaceChildren();
  for (const h of [{id:0,depth:0,text:t('entire'),count:page.rows.length},...page.headings]) {
    const button=elem('button',h.id?'section':'');
    button.dataset.index=h.id;
    if (h.depth) button.classList.add('sub');
    button.style.setProperty('--depth',h.depth);
    button.title=heading(h);
    button.append(h.id?elem('i','node'):icon('list'),elem('span','',heading(h)),elem('b','',h.count));
    button.onclick=()=>{
      section=h.id;refresh();
      if (innerWidth<850) $('intro').scrollIntoView();
      else window.scrollTo(0,0);
    };
    $('outline').append(button);
  }
}
function reset(){
  section=0;$('host').value='';$('query').value='';$('region').value='0';refresh();
}
function refresh(){
  shown=100;draw();
}
function draw(open=new Set()) {
  const filter={section,region:Number($('region').value),host:$('host').value,query:$('query').value,merge:$('merge').checked};
  groups=Directory.pick(page.rows,filter);
  for(const btn of $('outline').children)btn.setAttribute('aria-pressed',Number(btn.dataset.index)===section);
  const scopeCount=groups.reduce((c,g)=>c+g.length,0);
  const status=num('entries','one',groups.length)+'  ·  '+num('total','onePlace',scopeCount);
  $('summary').textContent=status;
  $('info').textContent=status+(page.skipped?'   /   '+t('skipped',{n:page.skipped}):'');
  $('reset').hidden=!(section||filter.region||filter.host||filter.query);
  $('export').disabled=!groups.length;
  const results=$('results'); results.replaceChildren();
  if (!groups.length){
    const notice=elem('div','notice');
    notice.append(icon('search'),elem('h2','',t(page.error||'none')));
    if (!page.error) notice.append(elem('p','',t('empty')));
    results.append(notice);
  }
  let last=null,block;
  for(const group of groups.slice(0,shown)){
    const first=group[0],id=first.path.at(-1)?.id||0;
    if (id!==last){
      block=elem('section','chapter');
      const header=elem('h2');
      if(first.path.length>1)header.append(elem('span','parents',first.path.slice(0,-1).map(heading).join(' › ')+' › '));
      header.append(first.path.length?heading(first.path.at(-1)):(page.headings.length?t('general'):t('inPage')));
      block.append(header);results.append(block);last=id;
    }
    block.append(entry(group,open));
  }
  $('more').hidden=shown>=groups.length;
}
function entry(group,open){
  const item=group[0],multi=group.length>1;
  const row=elem('div','entry'+(multi?' multi':''));
  const details=elem('details'), summary=elem('summary');
  details.dataset.no=item.no;
  const kind=/\.(csv|tsv|json)([?#]|$)/i.test(item.url)?'database':
    /\.pdf([?#]|$)/i.test(item.url)?'text':/map/i.test(item.url)?'map':'link';
  const tile=elem('span','tile '+kind);tile.append(icon(kind));
  const label=elem('span','label');label.append(elem('b','',entryText(item)),elem('span','url',item.url));
  const pos=elem('span','pos',multi?t('locations',{n:group.length}):'#'+String(item.no).padStart(2,'0'));
  const arrow=icon('arrow');arrow.classList.add('arrow');
  summary.append(tile,label,pos,arrow);details.append(summary);
  const trace=elem('div','trace');
  details.append(trace);
  function showTrace(){
    if(trace.childElementCount) return;
    trace.append(elem('span','',item.url));
    for (const x of group) {
      const line=elem('div');line.append(elem('b','','#'+x.no),elem('span','',trail(x)+' — '+entryText(x)));trace.append(line);
    }
  }
  details.ontoggle=()=>{if(details.open)showTrace()};
  if (open.has(String(item.no))) {showTrace();details.open=true}
  const copy=elem('button','copy');
  copy.title=t('copy');copy.setAttribute('aria-label',t('copy')+' · '+entryText(item));copy.append(icon('copy'));
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(item.url);notify(t('copied'))}
    catch{$('toCopy').value=item.url;$('copyBox').showModal();$('toCopy').select()}
  };
  row.append(details,copy);return row;
}
function accept(data){
  if(data.error)throw Error(data.error);
  const catalog=Directory.catalog(data);
  if(!catalog.rows.length) throw Error('noLinks');
  page={...catalog,source:Directory.safe(data.source),selection:data.selection,title:data.title,
    filename:data.filename,kind:data.kind,regions:data.regions};
  section=0;shown=100;$('query').value='';$('host').value='';$('region').value='0';
  describe();if (page.selection) $('region').value='-1';
  draw();window.scrollTo(0,0);
}
function problem(k=''){
  error=k;$('problem').textContent=k?t(k):'';
  if (k) $('problem').focus();
}
function pending(on){
  busy=on;
  for (const id of ['apply','choose','markup','base'])$(id).disabled=on;
  $('apply').textContent=t(on?'busy':'apply');
}
const limit=2*1024*1024;
$('choose').onclick=()=>{$('file').value='';$('file').click()};
$('file').onchange=async()=>{
  const f=$('file').files[0];if(!f)return;
  const current=++version;
  problem();if(f.size>limit)return problem('limit');
  pending(true);
  try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
    if(current!==version)return;
    $('markup').value=text;$('filename').textContent=lastFile=f.name;
    $('base').value='';
  }catch{problem('readError')}finally{pending(false)}
};
$('markup').oninput=()=>{$('filename').textContent=lastFile='';problem()};
$('inputBox').onclose=()=>{version++;pending(false)};
$('apply').onclick=async()=>{
  const current=++version;
  problem();pending(true);
  await new Promise(resolve=>setTimeout(resolve,40));
  if(current!==version||!$('inputBox').open)return;
  try{
    const html=$('markup').value,raw=$('base').value.trim(),source=Directory.safe(raw);
    if(raw&&!source)throw Error('badBase');
    if(html.length>limit || new Blob([html]).size>limit)throw Error('limit');
    // Inert template contents have a separate owner document. Never attach or clone them.
    const tmpl=document.createElement('template');
    tmpl.innerHTML=html;
    const data=readLinks(tmpl.content);
    data.base=data.base?Directory.safe(data.base,source):source;
    accept({...data,source,kind:lastFile?'file':'paste',filename:lastFile});
    $('inputBox').close();notify(t('loaded'));
  }catch(e){problem(['limit','badBase','noLinks'].includes(e.message)?e.message:'invalid')}
  finally{pending(false)}
};
function save(format){
  if (!groups.length)return;
  try {
    const text=serialize(groups,pageInfo(),t,lang,format);
    const url=URL.createObjectURL(new Blob([text],{type:(format==='html'?'text/html':'text/plain')+';charset=utf-8'}));
    const a=elem('a');a.href=url;a.download='Link-directory.'+format;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    $('exportBox').close();notify(t('saved'));
  }catch{$('exportBox').close();notify(t('failed'))}
}
function find(){
  const q=$('command').value.toLowerCase().trim(), out=$('matches');
  out.replaceChildren();
  for (const [id,label] of Object.entries({query:'search',import:'import',region:'scope',host:'domains',
    merge:'merge',export:'export',reset:'reset',help:'help',demo:'sample'})) {
    const target=$(id);
    if(target.disabled||target.hidden||!t(label).toLowerCase().includes(q))continue;
    const btn=elem('button','quiet',t(label));
    btn.onclick=()=>{$('commands').close();target.focus()};
    out.append(btn);
  }
  if (!out.children.length) out.append(elem('p','',t('noAction')));
}
$('find').onclick=()=>{$('command').value='';find();$('commands').showModal()};
$('command').oninput=find;
$('command').onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();$('matches').querySelector('button')?.click()}
  if(e.key==='Escape'){e.preventDefault();$('commands').close()}
};
document.addEventListener('keydown',e=>{
  if (e.altKey&&(e.code==='Slash'||e.key==='/')&&!document.querySelector('dialog[open]')){
    e.preventDefault();$('find').onclick();
  }
});
for (const node of document.querySelectorAll('[data-icon]'))node.replaceWith(icon(node.dataset.icon));
for (const node of document.querySelectorAll('[data-close]'))node.onclick=()=>node.closest('dialog').close();
$('coast').innerHTML=drawCoast();
$('help').onclick=()=>$('guide').showModal();
$('import').onclick=()=>{problem();$('inputBox').showModal()};
$('demo').onclick=()=>{if(page.kind==='demo'||page.error)accept(sample);else $('replace').showModal()};
$('yes').onclick=()=>{accept(sample);$('replace').close()};
$('export').onclick=()=>$('exportBox').showModal();
$('html').onclick=()=>save('html');$('txt').onclick=()=>save('txt');
$('reset').onclick=reset;
$('query').oninput=refresh;
for(const id of ['host','merge','region'])$(id).onchange=refresh;
$('more').onclick=()=>{
  const old=shown;shown+=100;
  draw(new Set([...document.querySelectorAll('details[open]')].map(d=>d.dataset.no)));
  document.querySelectorAll('.entry summary')[old]?.focus();
};
$('en').onclick=()=>language('en',true);$('zh').onclick=()=>language('zh-CN',true);
window.addEventListener('storage',e=>{if(e.key===key||e.key===null)language(e.newValue)});
async function init(){
  language(lang);
  if(location.protocol==='chrome-extension:'){
    const tabId=Number(location.hash.slice(1));
    history.replaceState(null,'',location.pathname);
    $('info').textContent=t('busy');$('export').disabled=true;
    try {
      if(!tabId)throw Error('restricted');
      const [record]=await chrome.scripting.executeScript({target:{tabId},func:readLinks});
      if(!record.result)throw Error('restricted');
      accept({...record.result,kind:'capture'});
    }catch(e){
      page={kind:'capture',rows:[],regions:[],headings:[],skipped:0,
        error:['noLinks','limit','invalid'].includes(e.message)?e.message:'restricted'};
      describe();draw();
    }
  }else accept(sample);
  document.body.dataset.ready='true';
}
init();
