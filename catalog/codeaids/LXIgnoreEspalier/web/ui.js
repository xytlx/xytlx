'use strict';
const $=id=>document.getElementById(id);
const storageKey='LXIgnoreEspalier.language';
let language='en';
try{if(localStorage.getItem(storageKey)==='zh-CN')language='zh-CN';}catch{}
const t=(key,values={})=>messages[language][key].replace(/\{(\w+)\}/g,(_,name)=>values[name]);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z M8 12l3 3 5-6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2q-2 1-2 3 M12 17h.1',
  refresh:'M4 11a8 8 0 1 1 2 7 M4 5v6h6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  edit:'M15 5l4 4M4 20l5-1L21 7l-4-4L5 15Z M14 20h7',tree:'M3 3h6v6H3ZM6 9v10h8M6 12h8M14 9h7v6h-7ZM14 17h7v5h-7Z',
  layers:'m12 2 10 5-10 5L2 7ZM2 12l10 5 10-5M2 17l10 5 10-5',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  undo:'M3 10h11a6 6 0 0 1 0 12h-4M8 5l-5 5 5 5',arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6 6-6-6 6-6',
  bulb:'M9 18q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4ZM10 22h4',plus:'M4 12h16M12 4v16',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2ZM2 10h20',
  file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h4',
  hidden:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M5 19 19 5',
  visible:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7.5 12l3 3 6-6',
  rules:'M6 3h12v18H6ZM3 7h5M3 12h5M3 17h5M11 8h4m-4 4h4m-4 4h3',
  fork:'M5 5v9q0 4 4 4h5M5 11h9M4 3h2v2H4Zm10 6h6v4h-6Zm0 7h6v4h-6Z',
  copy:'M9 8h12v13H9ZM5 16H3V3h12v2',x:'M5 5l14 14M5 19 19 5',
  warn:'M12 3 2 21h20ZM12 9v5m0 3h.1',branch:'M6 3v18m0-8q12 0 12-8M14 5h7M18 2v7',
  next:'M9 5l7 7-7 7',check:'M4 12l5 5 11-11'
};
function icon(name,size=18){
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>';
}
// A trained fruit tree with paired tiers. Geometric linework stays clear at small sizes.
function orchard(){
  const leaves=[[91,33,-33],[97,24,210],[102,13,-56],[119,41,-62],[133,39,3],[146,33,-76],[145,64,11],[160,60,-39],[109,65,-45],[120,69,46],[68,65,134],[78,51,205],[42,72,188],[31,63,224],[37,49,164],[57,40,-123],[75,38,200],[129,63,-103],[52,63,-78]];
  const fruit=[[38,58],[123,39],[72,33],[157,52],[103,62]];
  return '<svg class="orchard" aria-hidden="true" viewBox="0 0 190 112"><g fill="none" stroke="#bdcbba" stroke-width="1"><path d="M6 45H184M6 72H184M18 28V96M173 28V96M1 96H189M20 100H72M112 100H167"/></g>'+
    '<g stroke="#47694f" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M94 95Q93 63 97 13M94 84Q92 69 71 69H49Q31 69 34 49M95 82Q97 68 115 68H139Q160 68 160 48M95 54Q94 42 78 42H65Q50 42 50 30M96 57Q98 42 116 42H128Q143 42 146 29M86 96Q95 95 94 86Q95 96 104 96"/></g>'+
    leaves.map(([x,y,r],i)=>'<g transform="translate('+x+' '+y+') rotate('+r+')"><path d="M0 0Q3-11 19-4Q13 7 0 0" fill="'+['#537c58','#285942','#7a985a'][i%3]+'"/><path d="M0 0L13-3" stroke="#dae6c8" stroke-width=".8"/></g>').join('')+
    fruit.map(([x,y])=>'<g transform="translate('+x+' '+y+')"><path d="M0 0l-2-10" stroke="#5b6940" stroke-width="1.5"/><circle r="6.2" fill="#bb5838"/><circle cx="-2" cy="-2" r="1.6" fill="#f6be85"/></g>').join('')+'</svg>';
}
const sample={
  paths:['build/reports/harvest.csv','build/reports/totals.csv','build/run.log','plots/seed.csv','plots/drafts/map.svg','plots/field.csv','src/grow.js','.env.example','README.md'],
  files:[{file:'.gitignore',text:'# Generated files\n*.csv\n/build/\n!build/reports/harvest.csv\n\n# Local settings\n*.log\n.env*\n!.env.example'},
    {file:'plots/.gitignore',text:'# Field records\n/drafts/\n!seed.csv'}]
};
const muted=new Map();
let inputs=sample, edits=[], selected=inputs.paths[0], previewing=false, report, draft='', activeLine;
const address=(f,n)=>f+':'+n;
const stateKey=b=>b?'hidden':'visible';
const linesOf=f=>f.text.replace(/^\uFEFF/,'').split(/\r?\n/);
function effective(f,n){
  return edits.find(e=>e.file===f.file&&e.line===n)?.text??linesOf(f)[n-1];
}
const resultOf=()=>report.results.find(r=>r.path===selected);
function translate(){
  document.documentElement.lang=language;
  document.title='LXIgnoreEspalier · '+t('title');
  document.querySelectorAll('[data-t]').forEach(el=>{
    el.innerHTML=(el.dataset.icon?icon(el.dataset.icon):'')+esc(t(el.dataset.t));
  });
  $('filter').placeholder=t('search');
  $('filter').setAttribute('aria-label',t('search'));
  $('searchIcon').innerHTML=icon('search',17);
  $('en').setAttribute('aria-pressed',language==='en');
  $('zh').setAttribute('aria-pressed',language==='zh-CN');
}
function showTree(){
  const value=$('filter').value.toLowerCase();
  const root=new Map();
  let count=0;
  for(const r of report.results){
    if(!r.path.toLowerCase().includes(value))continue;
    let group=root;
    count++;
    const parts=r.path.replace(/\/$/,'').split('/');
    parts.forEach((part,i)=>{
      if(!group.has(part))group.set(part,{name:part,children:new Map()});
      const node=group.get(part);
      if(i===parts.length-1)node.result=r;
      group=node.children;
    });
  }
  function branch(nodes){
    return '<ul>'+Array.from(nodes.values()).map(({name,children,result:r})=>{
      const dir=children.size||r?.path.endsWith('/');
      const body=icon(dir?'folder':'file',17)+'<span>'+esc(name)+'</span>';
      return '<li>'+(r?'<button class="leaf" data-path="'+esc(r.path)+'" aria-pressed="'+(r.path===selected)+'" title="'+esc(r.path)+'" aria-label="'+esc(r.path)+' · '+t(stateKey(r.ignored))+'">'+body+
        '<span class="mark '+stateKey(r.ignored)+'">'+icon(stateKey(r.ignored),16)+'</span></button>':'<div class="folder">'+body+'</div>')+
        (children.size?branch(children):'')+'</li>';
    }).join('')+'</ul>';
  }
  $('pathCount').textContent=value?count+' / '+report.results.length:count;
  $('tree').innerHTML=count?branch(root):'<p>'+t('empty')+'</p><button id="clearFilter">'+t('clear')+'</button>';
  const ignored=report.results.filter(r=>r.ignored).length;
  $('legend').innerHTML=['hidden','visible'].map((k,i)=>'<span class="'+k+'">'+icon(k,16)+(i?report.results.length-ignored:ignored)+' '+t(k)+'</span>').join('');
}
function showRules(){
  const winner=resultOf().winner;
  $('ruleList').innerHTML=inputs.files.map(f=>{
    const lines=linesOf(f);
    if(lines.at(-1)==='')lines.pop();
    return '<div class="group"><h3>'+icon('rules',17)+esc(f.file)+'</h3>'+
      (lines.map((raw,i)=>{
        const line=i+1, key=address(f.file,line),value=effective(f,line),changed=value!==raw;
        if(!raw && !changed)return '<div class="spacer"></div>';
        const decisive=winner?.file===f.file && winner.line===line;
        const comment=value.startsWith('#')||!value;
        return '<div class="rule'+(decisive?' decisive':'')+(changed?' edited':'')+(comment?' comment':'')+'">'+
          '<button class="pattern" data-line="'+esc(key)+'" title="'+t('replace')+' · '+esc(key)+'"><span class="ln">'+line+'</span><code'+(!value?' class="struck"':'')+'>'+esc(value||muted.get(key)||raw)+'</code></button>'+
          (comment&&(!changed||value||raw.startsWith('#')&&!muted.has(key))?'':'<button class="toggle" data-switch="'+esc(key)+'" role="switch" aria-label="'+t('toggle')+' '+esc(key)+'" aria-checked="'+!comment+'"><span></span></button>')+'</div>';
      }).join('')||'<p>'+t('emptyRules')+'</p>')+'</div>';
  }).join('');
  $('undo').disabled=!edits.length;
  $('changes').hidden=!edits.length;
  $('changes').innerHTML='<strong>'+t('active',{n:edits.length})+'</strong><p>'+t(report.changes.length?'changed':'unchanged')+'</p>'+differencesHtml(report.changes);
}
function differencesHtml(changes){
  return changes.map(c=>'<div class="diff"><code>'+esc(c.path)+'</code><span>'+t(stateKey(c.before))+icon('arrow',15)+'<b class="'+stateKey(c.ignored)+'">'+t(stateKey(c.ignored))+'</b></span></div>').join('');
}
function heading(r){
  const segments=r.path.replace(/\/$/,'').split('/');
  const name=segments.pop()+(r.path.endsWith('/')?'/':'');
  const state=stateKey(r.ignored);
  return '<div class="resultHead"><div><div class="crumb">'+icon('folder',16)+esc(segments.length?segments.join(' / ')+' /':t('root'))+'</div><h2>'+esc(name)+'</h2><span class="badge '+state+'">'+icon(state,15)+t(state)+'</span></div>'+orchard()+'</div>';
}
function tracePanel(r){
  const summary=r.blockedBy?'blocked':r.ignored?'direct':r.winner?'negative':'none';
  const chain=r.chain.map(hit=>{
    const decisive=hit===r.winner;
    const state=decisive?'decision':hit.skipped?'skipped':'earlier';
    return '<li class="'+state+'"><div class="node">'+icon(decisive?(r.ignored?'hidden':'visible'):hit.skipped?'x':'check',14)+'</div>'+
      '<div class="match"><div class="meta"><code>'+esc(hit.file)+'<b>:'+hit.line+'</b></code><span>'+t(state)+'</span></div>'+
      '<code class="raw">'+esc(hit.pattern)+'</code><div class="at">'+t('on',{path:esc(hit.at)})+'</div></div></li>';
  }).join('');
  return '<div class="body"><div class="summary '+stateKey(r.ignored)+'">'+icon(r.ignored?'hidden':'visible',21)+
    '<div><h3>'+t(summary)+'</h3><p>'+(r.blockedBy?t('blockedDesc',{path:'<code>'+esc(r.blockedBy)+'</code>'}):esc(r.reason))+'</p></div></div>'+
    '<div class="subhead"><h3>'+t('trace')+'</h3><span class="count">'+r.chain.length+'</span></div>'+
    (chain?'<ol class="chain">'+chain+'</ol>':'<p>'+t('emptyTrace')+'</p>')+'</div>'+
    (r.ignored?'<div class="detailFoot"><button id="preview" class="primary">'+icon('branch')+t('preview')+icon('arrow')+'</button></div>':'');
}
function previewPanel(){
  const p=report.proposal;
  return '<div class="body"><button class="quiet mini" id="back">'+icon('back',16)+t('back')+'</button>'+
    '<h3 class="previewTitle">'+t('exception')+'</h3><p>'+(edits.length?t('edited')+' ':'')+t(p.additions.some(a=>a.lines.length>1)?'guard':'literal')+'</p>'+
    p.additions.map((a,i)=>'<div class="patch"><div><span>'+t('append',{file:esc(a.file)})+'</span><button class="mini" data-copy="'+i+'">'+icon('copy',15)+t('copy')+'</button></div>'+
      '<pre tabindex="0">'+a.lines.map(s=>'<code>'+esc(s)+'</code>').join('\n')+'</pre></div>').join('')+
    '<h3>'+t('impact',{n:p.changes.length,total:report.results.length})+'</h3>'+differencesHtml(p.changes)+'<p class="note">'+t('warning')+'</p></div>';
}
function render(){
  const r=resultOf();
  $('source').textContent=t(inputs===sample?'demo':'custom');
  $('detail').setAttribute('aria-label',t('results'));
  $('detail').innerHTML=heading(r)+(previewing && report.proposal?previewPanel():tracePanel(r));
  showTree();showRules();
  $('status').textContent=r.path+' · '+t(stateKey(r.ignored))+' · '+r.reason+(edits.length?' '+t('active',{n:edits.length}):'');
}
function refresh(data=inputs,temp=edits,path=selected){
  const next=trace({...data,edits:temp,target:path},language);
  inputs=data;edits=temp;selected=path;report=next;
  if(!report.proposal)previewing=false;
  render();
}

function changeLanguage(value,persist=true){
  language=value;
  if(persist)try{localStorage.setItem(storageKey,value);}catch{}
  const scroll=['tree','detail','ruleList'].map(id=>$(id).scrollTop);
  translate();refresh();
  ['tree','detail','ruleList'].forEach((id,i)=>{$(id).scrollTop=scroll[i];});
}
$('en').onclick=()=>changeLanguage('en');
$('zh').onclick=()=>changeLanguage('zh-CN');
window.addEventListener('storage',e=>{
  if(e.key===storageKey && !document.querySelector('dialog[open]'))changeLanguage(e.newValue==='zh-CN'?'zh-CN':'en',false);
});
$('filter').oninput=showTree;
function refocus(key,value){
  Array.from(document.querySelectorAll('[data-'+key+']')).find(el=>el.dataset[key]===value)?.focus({preventScroll:true});
}
$('tree').onclick=e=>{
  if(e.target.id==='clearFilter'){$('filter').value='';showTree();$('filter').focus();return;}
  const leaf=e.target.closest('[data-path]');
  if(!leaf)return;
  previewing=false;
  refresh(inputs,edits,leaf.dataset.path);
  $('detail').scrollTop=0;
  refocus('path',selected);
};
$('detail').onclick=async e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.dataset.copy!==undefined){
    const value=report.proposal.additions[+button.dataset.copy].lines.join('\n');
    try{
      await navigator.clipboard.writeText(value);
      button.textContent=t('copied');
      setTimeout(()=>{button.innerHTML=icon('copy',15)+t('copy');},1800);
    }catch{
      const range=document.createRange();
      range.selectNodeContents(button.closest('.patch').querySelector('pre'));
      const selection=getSelection();
      selection.removeAllRanges();selection.addRange(range);alert(t('select'));
    }
    return;
  }
  previewing=button.id==='preview';
  render();
  $('detail').scrollTop=0;
  $(previewing?'back':'preview').focus({preventScroll:true});
};
function modify(text){
  const {file,line,raw}=activeLine;
  const changes=edits.filter(e=>e.file!==file || e.line!==line);
  if(text!==raw)changes.push({file,line,text});
  previewing=false;
  refresh(inputs,changes);
}
$('ruleList').onclick=e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const key=button.dataset.line||button.dataset.switch;
  const [file,n]=key.split(':'),line=Number(n);
  const source=inputs.files.find(f=>f.file===file);
  const raw=linesOf(source)[line-1],value=effective(source,line);
  activeLine={file,line,raw};
  if(button.dataset.switch){
    try{
      if(value && !value.startsWith('#')){
        muted.set(key,value);
        modify('');
      }else{
        modify(muted.get(key)??raw);
        muted.delete(key);
      }
      refocus('switch',key);
    }catch(err){alert(err.message);}
  }else{
    $('lineIssue').textContent='';
    $('lineAddress').textContent=key;
    $('replacement').value=value;
    $('lineEditor').showModal();
    $('replacement').focus();
  }
};
$('applyLine').onclick=()=>{
  try{modify($('replacement').value);muted.delete(address(activeLine.file,activeLine.line));$('lineEditor').close();refocus('line',address(activeLine.file,activeLine.line));}
  catch(err){$('lineIssue').textContent=err.message;}
};
$('replacement').onkeydown=e=>{if(e.key==='Enter')$('applyLine').click();};
$('cancelLine').onclick=()=>$('lineEditor').close();
$('undo').onclick=()=>{if(!confirm(t('restore')))return;muted.clear();previewing=false;refresh(inputs,[]);$('edit').focus({preventScroll:true});};
$('sample').onclick=()=>{
  if((inputs!==sample||edits.length)&&!confirm(t('confirm')))return;
  $('filter').value='';previewing=false;
  muted.clear();refresh(sample,[],sample.paths[0]);
  $('detail').scrollTop=$('tree').scrollTop=$('ruleList').scrollTop=0;
};
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
$('export').onclick=()=>{
  const data={...report,inputs,edits,selected,language};
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
  a.download='LXIgnoreEspalier.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
function addLayer(file='',text=''){
  const group=document.createElement('div');
  group.className='sourceInput';
  group.innerHTML='<div><input class="sourceName" spellcheck="false" autocomplete="off" aria-label="'+t('file')+'" placeholder="src/.gitignore" maxlength="240"><button aria-label="'+t('remove')+'" title="'+t('remove')+'" class="mini">'+icon('x',16)+'</button></div>'+
    '<textarea spellcheck="false" class="sourceText" aria-label="'+t('text')+'" rows="5" maxlength="48000" placeholder="*.log"></textarea>';
  group.querySelector('input').value=file;
  group.querySelector('textarea').value=text;
  group.querySelector('button').onclick=()=>{
    if(group.querySelector('textarea').value && !confirm(t('discardLayer')))return;
    group.remove();$('add').disabled=false;$('add').focus();
  };
  $('sources').appendChild(group);
  $('add').disabled=$('sources').children.length>=16;
  return group;
}
function readDraft(){
  return {paths:$('paths').value.split('\n').filter(p=>p!==''),
    files:Array.from($('sources').children,g=>({file:g.querySelector('input').value,text:g.querySelector('textarea').value}))};
}
$('edit').onclick=()=>{
  $('problem').textContent='';
  $('paths').value=inputs.paths.join('\n');
  $('sources').replaceChildren();
  for(const f of inputs.files)addLayer(f.file,linesOf(f).map((_,i)=>effective(f,i+1)).join('\n'));
  draft=JSON.stringify(readDraft());
  $('editor').showModal();$('paths').focus();$('paths').select();
};
$('new').onclick=()=>{
  if(JSON.stringify(readDraft())!==draft && !confirm(t('blankConfirm')))return;
  $('paths').value='';$('sources').replaceChildren();addLayer('.gitignore','');
  $('problem').textContent='';$('paths').focus();
};
$('add').onclick=()=>addLayer().querySelector('input').focus();
$('cancel').onclick=()=>{if(JSON.stringify(readDraft())===draft || confirm(t('discard')))$('editor').close();};
$('editor').oncancel=e=>{
  if(JSON.stringify(readDraft())!==draft && !confirm(t('discard')))e.preventDefault();
};
$('analyze').onclick=()=>{
  const data=readDraft();
  $('analyze').disabled=true;$('analyze').textContent=t('loading');
  $('problem').textContent='';
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    try{
      if(!$('editor').open)return;
      const focus=data.paths.includes(selected)?selected:data.paths[0];
      const next=trace({...data,target:focus},language);
      $('filter').value='';previewing=false;
      muted.clear();inputs=data;edits=[];selected=focus;report=next;
      render();$('editor').close();
      $('detail').scrollTop=$('tree').scrollTop=$('ruleList').scrollTop=0;
    }catch(err){$('problem').textContent=err.message;}
    finally{$('analyze').disabled=false;$('analyze').innerHTML=icon('arrow')+t('analyze');}
  }));
};
translate();refresh();
