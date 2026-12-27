'use strict';
const sampleText = [
  'import { send } from "./transport";',
  '',
  'export const client = {',
  '  mode: "online",',
  '<<<<<<< main',
  '  timeoutMs: 8000,',
  '  retries: 3,',
  '  backoff: "linear",',
  '  cache: true,',
  '||||||| common',
  '  timeoutMs: 5000,',
  '  retries: 1,',
  '  cache: true,',
  '=======',
  '  timeoutMs: 12000,',
  '  retries: 5,',
  '  backoff: "exponential",',
  '  cache: false,',
  '>>>>>>> feature/resilience',
  '  format: "json",',
  '};',
  '',
  'export async function request(path: string) {',
  '<<<<<<< main',
  '  const headers = { "X-Mode": "standard" };',
  '||||||| common',
  '  const headers = {};',
  '=======',
  '  const headers = { "X-Mode": "retry" };',
  '>>>>>>> feature/resilience',
  '  const response = await send(path, headers);',
  '',
  '<<<<<<< main',
  '  return response.text();',
  '=======',
  '  return response.json();',
  '>>>>>>> feature/resilience',
  '}',''
].join('\n');

const $=id=>document.getElementById(id);
const K=Kestrel;
const paths={
  folder:'M2 7V5h7l3 3h10v12H2z M2 11h20',
  paste:'M9 5H5v16h14V5h-4 M9 3h6v5H9z M9 12h6M9 16h4',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2l-2 2v1 M12 17v.2',
  sample:'M6 4h12M9 4v6l-6 9q-1 2 2 2h14q3 0 2-2l-6-9V4 M7 14h10',
  code:'M5 2h9l5 5v15H5z M14 2v6h5 M10 12l-2 2 2 2 M14 12l2 2-2 2',
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6',
  download:'M12 3v13m-5-5 5 5 5-5M4 15v6h16v-6',
  save:'M4 3h13l4 4v14H3V3z M8 3v6h8V3 M8 20v-6h8v6',
  prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
  branch:'M6 3v14 M6 17Q6 11 12 11T18 7 M6 17a2 2 0 1 1 0 4 2 2 0 1 1 0-4 M18 3a2 2 0 1 1 0 4 2 2 0 1 1 0-4',
  layers:'M2 8l10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5',
  down:'M12 4v15m-6-6 6 6 6-6',
  undo:'M9 5L3 11l6 6 M3 11h11q7 0 7 8',
  tick:'M4 12l5 5L20 6',
  merge:'M5 3v3q0 4 4 6l3 2v7 M19 3v3q0 4-4 6l-3 2 M8 17l4 4 4-4',
  expand:'M4 10V4h6M14 4h6v6M4 14v6h6M14 20h6v-6',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3'
};
function icon(name){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  const path=document.createElementNS(ns,'path');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linejoin':'round','stroke-linecap':'round'})) svg.setAttribute(k,v);
  path.setAttribute('d',paths[name]);svg.append(path);return svg;
}
function span(value,cls){
  const el=document.createElement('span');el.className=cls;el.textContent=value;return el;
}
const languageKey='LXMergeKestrel.lang';
let lang='en';
try{if(localStorage.getItem(languageKey)==='zh-CN') lang='zh-CN';}catch{}
const t=k=>locales[lang][k];
const cn=()=>lang==='zh-CN';
const actions={ours:'ours',theirs:'theirs',oursFirst:'ours-first',theirsFirst:'theirs-first'};
let doc,filename,origin,meta,at=0,chosen=new Map(),drafts=new Map(),historyStack=[],preview=false,dirty=false;
const block=()=>doc.blocks[at];
const currentPlan=()=>K.plan(doc,[...chosen.values()].sort((a,b)=>a.id-b.id));
const complete=()=>chosen.size===doc.blocks.length&&!drafts.size;
const label=n=>String(n).padStart(2,'0');
function status(text='',bad=false){
  $('status').classList.toggle('error',bad);
  $('status').textContent=text;
}
function translate(){
  document.documentElement.lang=lang;
  for(const el of document.querySelectorAll('[data-t],[data-icon]')){
    el.replaceChildren();
    if(el.dataset.icon) el.append(icon(el.dataset.icon));
    if(el.dataset.t) el.append(t(el.dataset.t));
  }
  for(const el of document.querySelectorAll('[data-label]')){
    el.setAttribute('aria-label',t(el.dataset.label));el.title=t(el.dataset.label);
  }
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',cn());
  $('instructions').replaceChildren(...[1,2,3,4,5].map(n=>{
    const p=document.createElement('p');p.textContent=t('guide'+n);return p;
  }));
  status();
}
function language(value){
  const pos=[$('grid').scrollTop,$('edit').scrollTop,$('edit').scrollLeft,$('edit').selectionStart,$('edit').selectionEnd];
  lang=value;
  try{localStorage.setItem(languageKey,lang);}catch{}
  translate();
  if(!doc)return;
  render();
  $('grid').scrollTop=pos[0];$('edit').setSelectionRange(pos[3],pos[4]);
  $('edit').scrollTop=pos[1];$('edit').scrollLeft=pos[2];
}
function tokens(parent,text){
  const pattern=/"[^"\n]*"|'[^'\n]*'|\b(?:const|let|export|async|function|return|await|from|import|true|false|\d+)\b/g;
  let start=0;
  for(const m of text.matchAll(pattern)){
    parent.append(text.slice(start,m.index),span(m[0],/^["']/.test(m[0])?'str':/^(true|false|\d)/.test(m[0])?'lit':'kw'));
    start=m.index+m[0].length;
  }
  parent.append(text.slice(start));
}
function highlight(parent,text,other){
  if(other==null || text===other) return tokens(parent,text);
  let l=0,r=0;
  while(l<text.length&&text[l]===other[l]) l++;
  while(r<Math.min(text.length,other.length)-l&&text.at(-1-r)===other.at(-1-r)) r++;
  if(l===0&&r===0) return tokens(parent,text);
  if(/[\uD800-\uDBFF]/.test(text[l-1])) l--;
  if(/[\uDC00-\uDFFF]/.test(text[text.length-r])) r--;
  const mark=document.createElement('mark');
  mark.textContent=text.slice(l,text.length-r);
  parent.append(text.slice(0,l),mark,text.slice(text.length-r));
}
function compare(){
  const b=block(),missing=b.base===null;
  ['left','center','right'].forEach((k,i)=>{
    $(k).textContent=i===1&&missing?'—':b.labels[i]||t('nofile');
    $(k).title=$(k).textContent;
  });
  const left=b.line+1,middle=left+K.split(b.ours).length+1;
  const offsets=[left,middle,missing?middle:middle+K.split(b.base).length+1];
  const cells=document.createDocumentFragment();
  function cell(i,number,sign,cls){
    const el=span('','cell '+cls);
    const content=span('','source');
    el.append(span(number,'num'),span(sign,'sign'),content);
    cells.append(el);
    return content;
  }
  const context=(line,n)=>{
    for(let i=0;i<3;i++) tokens(cell(i,n,'','context'),K.strip(line));
  };
  const before=K.split(doc.gaps[at]).slice(-3),after=K.split(doc.gaps[at+1]).slice(0,3);
  before.forEach((v,i)=>context(v,b.line-before.length+i));
  const aligned=K.align(b);
  if(!aligned.length)aligned.push([null,null,null]);
  aligned.forEach((row,r)=>{
    for(let i=0;i<3;i++){
      const own=row[i];
      const ref=row[missing?2-i:1];
      const diff=i===1?(!missing&&(own?.text!==row[0]?.text||own?.text!==row[2]?.text)):own?.text!==ref?.text;
      const el=cell(i,own?offsets[i]+own.i:'',own&&diff?(i===1?'−':'+'):'',!own?'ghost':diff?'changed':'');
      if(!own){
        if(r===0&&![b.ours,b.base,b.theirs][i]){
          el.className='empty';
          if(i===1&&missing){el.id='missing';el.textContent=t('missing');}
          else el.textContent=t('empty');
        }
      } else highlight(el,own.text,i===1?null:ref?.text);
    }
  });
  after.forEach((v,i)=>context(v,b.end+i+1));
  $('grid').replaceChildren(cells);$('grid').scrollTop=0;
}
function tabTitle(b){
  return t('line')+' '+b.line+'–'+b.end+' · '+t(drafts.has(b.id)?'draft':chosen.has(b.id)?'done':'waiting');
}
function update(){
  const b=block(),decision=chosen.get(b.id),draft=drafts.has(b.id),done=complete();
  let resolved=0;
  for(const [i,btn] of [...$('blocks').children].entries()){
    const entry=doc.blocks[i],yes=chosen.has(entry.id)&&!drafts.has(entry.id);
    if(yes)resolved++;
    btn.replaceChildren(yes?icon('tick'):span('','dot'),label(i+1));
    btn.title=tabTitle(entry);
    btn.setAttribute('aria-label',label(i+1)+' · '+btn.title);
    btn.setAttribute('aria-current',i===at);
  }
  $('meter').max=doc.blocks.length;$('meter').value=resolved;
  $('count').textContent=(cn()?'已解决 ':'')+resolved+' / '+doc.blocks.length+(cn()?'':' resolved');
  $('prev').disabled=at===0;$('next').disabled=at===doc.blocks.length-1;
  for(const [id,key] of Object.entries(actions)){
    $(id).setAttribute('aria-pressed',!draft&&decision?.choice===key);
  }
  $('undo').disabled=!historyStack.length&&!draft;
  $('save').disabled=!chosen.size||!!drafts.size;
  $('save').title=t(drafts.size?'noDraft':'saveHint');
  $('export').disabled=!done;
  $('export').title=t(done?'ready':'locked');
  $('apply').disabled=!draft;
  $('apply').hidden=preview;
  $('discard').hidden=!draft;
  $('preview').disabled=!done;
  $('preview').replaceChildren(icon('expand'),t(preview?'back':'preview'));
  $('preview').title=t(done?(preview?'back':'preview'):'locked');
  $('drawerTitle').textContent=preview?t('full'):t('result')+' '+label(b.id);
  $('state').textContent=t(preview?'finished':draft?'draft':decision?'done':'waiting');
  $('state').className=decision&&!draft?'done':'';
  $('hint').textContent=t(draft?'change':done?'ready':decision?'more':'hint');
  $('edit').setAttribute('aria-label',t(preview?'full':'edit'));
}
function syncNumbers(){
  $('numbers').textContent=Array.from({length:$('edit').value.split('\n').length},(_,i)=>i+1).join('\n');
  $('numbers').scrollTop=$('edit').scrollTop;
}
function editor(){
  const b=block(),c=chosen.get(b.id);
  const el=$('edit');el.readOnly=preview;
  $('compare').hidden=preview;
  document.querySelector('.choices').hidden=preview;
  document.querySelector('.drawer').classList.toggle('preview',preview);
  el.value=preview?K.merge(doc,currentPlan()):drafts.get(b.id)??(c?K.resolve(b,c):b.ours);
  el.scrollTop=0;el.scrollLeft=0;
  syncNumbers();
  update();
}
function render(){
  $('filename').textContent=filename||t('pasted');$('filename').title=$('filename').textContent;
  $('origin').textContent=t(origin);$('origin').className=origin==='demo'?'sample':'';
  $('meta').textContent='UTF-8'+(doc.bom?' BOM':'')+'   ·   '+(meta||t('mixed'))+'   ·   '+
    (cn()?doc.blocks.length+' 处冲突':doc.blocks.length+(doc.blocks.length===1?' conflict':' conflicts'));
  $('blocks').replaceChildren(...doc.blocks.map((b,i)=>{
    const btn=document.createElement('button');btn.onclick=()=>go(i);return btn;
  }));
  compare();editor();
  $('blocks').children[at].scrollIntoView({block:'nearest',inline:'nearest'});
}

function go(i){
  if(!doc||i<0||i>=doc.blocks.length)return;
  status();at=i;preview=false;
  compare();editor();
  $('blocks').children[at].scrollIntoView({block:'nearest',inline:'nearest'});
}
function decide(choice){
  const b=block(),c={id:b.id,choice};
  if(choice==='manual') c.text=$('edit').value;
  else if(drafts.has(b.id)&&!confirm(t('draftConfirm')))return;
  const next=new Map(chosen);next.set(b.id,c);
  try{K.validate(doc,K.plan(doc,[...next.values()]));}
  catch(e){status(K.explain(e,cn()),true);return;}
  historyStack.push({at,previous:chosen.get(b.id)});
  if(historyStack.length>100)historyStack.shift();
  chosen=next;dirty=true;drafts.delete(b.id);preview=false;status();editor();
}
function undo(){
  if(drafts.has(block().id)){drafts.delete(block().id);status();editor();return;}
  const item=historyStack.pop();
  if(!item)return;
  if(item.previous) chosen.set(item.at+1,item.previous);
  else chosen.delete(item.at+1);
  dirty=true;go(item.at);
}
function allowChange(){return !(dirty||drafts.size)||confirm(t('confirm'));}
let busy=false;
async function load(read,name,kind){
  if(busy)return;
  busy=true;
  $('pasteError').textContent='';status(t('read'));
  document.querySelector('main').inert=true;
  try{
    const text=await read(),next=await K.parse(text);
    if(!allowChange()){status();return;}
    const endings=new Set(text.match(/\r\n|\r|\n/g));
    meta=endings.size===1?({'\n':'LF','\r':'CR','\r\n':'CRLF'})[[...endings][0]]:null;
    doc=next;filename=name;origin=kind;dirty=false;
    at=0;preview=false;chosen.clear();drafts.clear();historyStack=[];
    if($('pasteDlg').open)$('pasteDlg').close();
    $('input').value='';
    render();status();
  }catch(e){
    if(kind==='clipboard'){$('pasteError').textContent=K.explain(e,cn());status();}
    else status(K.explain(e,cn()),true);
  }finally{busy=false;document.querySelector('main').inert=false;}
}
async function readFile(file,max){
  if(file.size>max)throw {code:'size'};
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
}
async function restore(file){
  if(!file||busy)return;
  busy=true;
  try{
    const p=JSON.parse(await readFile(file,8*1024*1024));
    K.validate(doc,p);
    if(!allowChange())return;
    chosen=new Map(p.choices.map(c=>[c.id,c]));
    preview=false;dirty=false;historyStack=[];drafts.clear();
    go(0);status(t('loaded'));
  }catch(e){status(e instanceof SyntaxError?t('badPlan'):K.explain(e,cn()),true);}
  finally{busy=false;}
}
function download(choices){
  if(drafts.size||(!choices&&!complete()))return;
  const content=choices?JSON.stringify(currentPlan(),null,2)+'\n':K.merge(doc,currentPlan());
  const link=document.createElement('a');
  const stem=(filename||'text').replace(/[^\p{L}\p{N}._-]+/gu,'_').slice(0,90);
  link.download=stem+(choices?'.choices.json':'.merged.txt');
  link.href=URL.createObjectURL(new Blob([content],{type:choices?'application/json':'text/plain;charset=utf-8'}));
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  dirty=false;
  status(t(choices?'saveHint':'downloaded'));
}
$('en').onclick=()=>language('en');
$('zh').onclick=()=>language('zh-CN');
$('open').onclick=()=>$('sourceFile').click();
$('sourceFile').onchange=e=>{
  const file=e.target.files[0];e.target.value='';
  if(file)load(()=>readFile(file,4*K.limit),file.name,'own');
};
$('restore').onclick=()=>$('choicesFile').click();
$('choicesFile').onchange=e=>{const file=e.target.files[0];e.target.value='';restore(file);};
$('sample').onclick=()=>load(()=>sampleText,'client.ts','demo');
$('paste').onclick=()=>{$('pasteError').textContent='';$('pasteDlg').showModal();};
$('parse').onclick=()=>load(()=>$('input').value,'','clipboard');
$('cancel').onclick=()=>$('pasteDlg').close();
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
$('prev').onclick=()=>go(at-1);
$('next').onclick=()=>go(at+1);
for(const [id,key] of Object.entries(actions)) $(id).onclick=()=>decide(key);
$('apply').onclick=()=>decide('manual');
$('edit').oninput=()=>{
  if(preview)return;
  drafts.set(block().id,$('edit').value);
  syncNumbers();update();status();
};
$('edit').onscroll=()=>{$('numbers').scrollTop=$('edit').scrollTop;};
$('discard').onclick=undo;
$('undo').onclick=undo;
$('preview').onclick=()=>{preview=!preview;editor();status();};
$('export').onclick=()=>download(false);
$('save').onclick=()=>download(true);
document.addEventListener('keydown',e=>{
  if(!doc||busy||document.querySelector('dialog[open]')||e.isComposing)return;
  if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();go(at+(e.key==='ArrowLeft'?-1:1));
  }
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&e.target===$('edit')){
    e.preventDefault();$('apply').click();
  }
});
window.addEventListener('beforeunload',e=>{
  if((dirty||drafts.size)&&origin!=='demo'){e.preventDefault();e.returnValue=true;}
});
translate();
$('sample').click();
