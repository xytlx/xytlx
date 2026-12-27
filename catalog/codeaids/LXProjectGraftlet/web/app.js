'use strict';
const $ = id=>document.getElementById(id);
const paths = {
  shield:'M12 3 4 6v6q0 5 8 9 8-4 8-9V6Z M8 12l3 3 5-6',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9 9a3 3 0 1 1 5 2.2Q12 12 12 14 M12 17h.01',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 11v5 M12 7.5h.01',
  sample:'M8 3h8M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3 M7 14h10',
  plus:'M12 5v14M5 12h14',
  files:'M8 3h8l4 4v11H8z M15 3v5h5 M4 7v14h11 M11 12h5',
  branch:'M5 8V16 M5 12h10q3 0 3-4 M8 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M8 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  target:'M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l8-8 M16 4v4h4',
  skip:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0 M8 12h8',
  arrow:'m9 6 6 6-6 6', braces:'M9 3H7q-2 0-2 3v3q0 3-3 3 3 0 3 3v3q0 3 2 3h2 M15 3h2q2 0 2 3v3q0 3 3 3-3 0-3 3v3q0 3-2 3h-2',
  copy:'M9 9h12v12H9z M15 5V3H3v12h2',
  download:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  location:'m3 7 9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4',
  folder:'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z M3 10h18',
  close:'m6 6 12 12M6 18 18 6', right:'M4 12h16m-6-6 6 6-6 6',
  ready:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M8 12l3 3 5-6'
};
function el(tag,cls='',text='') {
  const node=document.createElement(tag);
  node.className=cls;
  node.textContent=text;
  return node;
}
function icon(key) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const line=document.createElementNS(ns,'path');
  line.setAttribute('d',paths[key]);
  svg.append(line);
  return svg;
}
document.querySelectorAll('[data-icon]').forEach(i=>i.replaceWith(icon(i.dataset.icon)));
const storageKey='LXProjectGraftlet.lang';
let lang='en';
try { if(localStorage.getItem(storageKey)==='zh-CN') lang='zh-CN'; } catch {}
const tr=(key,params={})=>(labels[lang][key] || Notices[lang][key]).replace(/\{(\w+)\}/g,(_,name)=>params[name]);
const sample=[
  'M  src/routes/catalog.ts',
  'A  src/lib/format-price.ts',
  'M  packages/ui/Button.tsx',
  'M  packages/ui/Badge.tsx',
  'D  src/legacy/filters.ts',
  'M  src/routes/catalog.ts',
  'M  docs/changes.md'
].join('\n');
let projects, result, active=0, dirty=false, example=true, timer, revision=0;
// Keep auto-fill provenance with a rule even when its controls are rebuilt.
const automatic = new WeakMap();
const input=$('changes');
const skippedLabel=()=>result?.skipped.length===1 ? tr('skipOne') : tr('skipCount',{n:result?.skipped.length||0});
function ask(message,action,apply) {
  $('warning').textContent=tr(message);
  $('proceed').textContent=tr(action);
  const dialog=$('confirm');
  dialog.returnValue='';
  // The native close event runs later, when the workspace is already usable.
  // Commit the new preview while the modal still blocks copy and download.
  $('proceed').form.onsubmit=event=>{
    if(event.submitter!==$('proceed')) return;
    event.preventDefault();
    if(!dialog.open) return;
    const nextFocus=apply();
    dialog.close('ok');
    nextFocus?.focus();
  };
  dialog.showModal();
}
function reset(useSample) {
  example=useSample;
  dirty=false;
  active=0;
  input.value=useSample?sample:'';
  projects=[{...Graftlet.defaults}];
  if(useSample) projects.push({directory:'packages/ui',base:'packages/ui/tsconfig.json',output:'checks/ui.check.json'});
  renderRules();
  update();
  return useSample ? null : input;
}
function renderRules() {
  const rules=$('rules');
  rules.replaceChildren();
  $('add').disabled=projects.length>=16;
  projects.forEach((p,i)=>{
    const row=el('div','rule'), top=el('div','folder'), pair=el('div','pair');
    function field(key) {
      const label=el('label','field');
      const box=el('input');
      box.value=p[key];
      box.dataset.field=key;
      box.autocomplete='off';
      box.spellcheck=false;
      box.setAttribute('aria-label',tr(key)+' · '+tr('project')+' '+(i+1));
      box.placeholder=key==='directory'?'packages/ui':key==='base'?'tsconfig.json':'checks/ui.json';
      box.oninput=()=>{
        p[key]=box.value;
        if(key==='directory'){
          const path=box.value.trim().replace(/[\\/]+$/,'');
          for(const other of ['base','output']){
            const dest=row.querySelector('[data-field="'+other+'"]');
            if(automatic.get(p)?.has(other)){
              p[other]=(path ? path+'/' : '') + Graftlet.defaults[other];
              dest.value=p[other];
            }
          }
        } else automatic.get(p)?.delete(key);
        changed();
      };
      label.append(el('span',key==='directory'?'sr':'',tr(key)),box);
      return label;
    }
    top.append(icon('folder'));
    if(i===0) top.append(el('strong','',tr('root')),el('span','default',tr('fallback')));
    else {
      const remove=el('button','remove plain');
      remove.setAttribute('aria-label',tr('remove')+' '+(i+1));
      remove.title=tr('remove');
      remove.append(icon('close'));
      remove.onclick=()=>ask('removeAsk','remove',()=>{
        projects.splice(i,1);
        dirty=true;
        example=false;
        renderRules();
        update();
        return $('add');
      });
      top.append(field('directory'),remove);
    }
    pair.append(field('base'),icon('right'),field('output'));
    row.append(top,pair);
    rules.append(row);
  });
}
function lineNumbers() {
  const n=input.value ? input.value.split('\n').length : 0;
  $('lines').textContent=tr(n===1?'oneLine':'lines',{n});
  $('numbers').textContent=Array.from({length:Math.min(n||1,2001)},(_,i)=>i+1).join('\n');
  $('numbers').scrollTop=input.scrollTop;
}
input.onscroll=()=>$('numbers').scrollTop=input.scrollTop;
function changed() {
  dirty=true;
  example=false;
  $('example').hidden=true;
  lineNumbers();
  result=null;
  revision++;
  $('download').disabled=$('copy').disabled=true;
  $('issue').hidden=true;
  $('notice').textContent='';
  $('status').textContent=tr('busy');
  $('output').setAttribute('aria-busy','true');
  $('code').replaceChildren();
  $('groups').replaceChildren();
  $('skipped').hidden=$('omissions').hidden=true;
  $('placement').textContent=$('destination').textContent='';
  clearTimeout(timer);
  timer=setTimeout(update,100);
}
function update() {
  clearTimeout(timer);
  revision++;
  lineNumbers();
  $('example').hidden=!example;
  $('issue').hidden=true;
  $('issue').textContent='';
  $('output').setAttribute('aria-busy','false');
  document.querySelectorAll('[aria-invalid]').forEach(node=>node.removeAttribute('aria-invalid'));
  result=null;
  try {
    result=Graftlet.plan({changes:input.value,projects});
    const n=result.count,g=result.groups.length;
    $('status').textContent=tr(n===1?'one':g===1?'single':'summary',{n,g});
    if(active>=g || (active<0 && !result.skipped.length)) active=0;
  } catch(err) {
    const blank=!input.value.trim() && err.code==='empty';
    $('status').textContent=tr(blank?'waiting':'fix');
    $('placeholder').textContent=tr(blank?'emptyHint':'correct');
    if(!blank){
      $('issue').textContent=explain(err,lang);
      $('issue').hidden=false;
      const at=err.at||{};
      const field=at.project ? $('rules').children[at.project-1].querySelector('[data-field="'+(at.field||'output')+'"]') : input;
      (field||input).setAttribute('aria-invalid','true');
    }
  }
  $('groups').replaceChildren();
  result?.groups.forEach((group,index)=>{
    const button=el('button','group');
    const desc=el('span','groupName');
    const n=group.config.files.length;
    desc.append(el('strong','',group.directory==='.'?tr('root'):group.directory),
      el('span','',tr(n===1?'oneFile':'fileCount',{n})));
    button.append(icon('ready'),desc,icon('arrow'));
    button.onclick=()=>{ active=index; show(); };
    $('groups').append(button);
  });
  $('skipped').hidden=!result?.skipped.length;
  $('skipped').querySelector('span').textContent=skippedLabel();
  $('omissions').setAttribute('aria-label',skippedLabel());
  show();
}
function paint(config) {
  const tokens=Graftlet.json(config).trimEnd().split('\n');
  const frag=document.createDocumentFragment();
  tokens.forEach((str,i)=>{
    const row=el('span','line');
    let pos=0;
    for (const m of str.matchAll(/"(?:\\.|[^"\\])*"|true/g)) {
      row.append(str.slice(pos,m.index));
      pos=m.index+m[0].length;
      row.append(el('span',str[pos]===':'?'key':m[0]==='true'?'bool':'string',m[0]));
    }
    row.append(str.slice(pos));
    frag.append(row);
    if(i<tokens.length-1) frag.append('\n');
  });
  $('code').replaceChildren(frag);
}
function show() {
  revision++;
  const group=result?.groups[active];
  $('code').hidden=!group;
  $('placeholder').hidden=!!result;
  $('omissions').hidden=!result || !!group;
  $('copy').disabled=$('download').disabled=!group;
  $('notice').textContent='';
  $('placement').textContent=group?tr('placement'):result?tr('skippedHint'):'';
  $('bottom').hidden=!result;
  $('destination').textContent=group?group.output:result?skippedLabel():tr('preview');
  [...$('groups').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(active===i)));
  $('skipped').setAttribute('aria-pressed',String(active===-1));
  $('omissions').replaceChildren();
  $('code').replaceChildren();
  if(group) paint(group.config);
  else if(result){
    for(const row of result.skipped){
      const line=el('div','omitted');
      line.append(el('span','',row.line),el('code','',row.path),el('strong','',tr(row.reason)));
      $('omissions').append(line);
    }
  }
  $('code').scrollTop=$('omissions').scrollTop=0;
}
function language(next,save) {
  const scroll=[$('rules'),$('code'),$('omissions'),input].map(n=>[n,n.scrollTop,n.scrollLeft]);
  lang=next;
  document.documentElement.lang=lang;
  document.title='LXProjectGraftlet · '+tr('title');
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=tr(n.dataset.t));
  $('en').setAttribute('aria-pressed',String(lang==='en'));
  $('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
  input.placeholder=tr('placeholder');
  $('code').setAttribute('aria-label',tr('codeLabel'));
  if(projects){renderRules();update();}
  scroll.forEach(([node,y,x])=>{node.scrollTop=y;node.scrollLeft=x;});
  if(save) try {localStorage.setItem(storageKey,lang);} catch {
    $('notice').textContent=tr('unsaved');
    $('bottom').hidden=false;
    $('placement').textContent='';
  }
}
$('copy').onclick=async()=>{
  const group=result.groups[active], ticket=revision;
  try {
    await navigator.clipboard.writeText(Graftlet.json(group.config));
    if(ticket!==revision) return;
    $('notice').textContent=tr('copied',{path:group.output});
  } catch {
    if(ticket!==revision) return;
    const range=document.createRange();
    range.selectNodeContents($('code'));
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $('notice').textContent=tr('manual');
  }
  $('placement').textContent='';
};
$('download').onclick=()=>{
  const group=result.groups[active];
  const a=el('a');
  a.href=URL.createObjectURL(new Blob([Graftlet.json(group.config)],{type:'application/json'}));
  a.download=group.output.split('/').at(-1);
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  $('notice').textContent=tr('saved',{path:group.output});
  $('placement').textContent='';
};
$('add').onclick=()=>{
  const project={directory:'',base:'',output:''};
  automatic.set(project,new Set(['base','output']));
  projects.push(project);
  renderRules();
  changed();
  $('rules').lastElementChild.querySelector('input').focus();
};
$('skipped').onclick=()=>{active=-1;show();};
input.oninput=changed;
$('en').onclick=()=>language('en',true);
$('zh').onclick=()=>language('zh-CN',true);
$('help').onclick=$('format').onclick=()=>$('guide').showModal();
for(const id of ['new','sample']){
  $(id).onclick=()=>{
    const apply=()=>reset(id==='sample');
    if(dirty) ask('replace',id==='new'?'newList':'sample',apply);
    else apply()?.focus();
  };
}
language(lang,false);
reset(true);
