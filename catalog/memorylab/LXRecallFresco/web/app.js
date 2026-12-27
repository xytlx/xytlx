'use strict';
const $=id=>document.getElementById(id);
const key='LXRecallFresco.lang';
let lang='en';
try {if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'} catch {}
const t=(k,n)=>messages[lang][k].replace('{n}',String(n));
const icons={
  folder:'M3 19h16l3-11H7L3 19V5h6l2 2h8',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3v.2',
  plus:'M5 12h14M12 5v14',bin:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  check:'M4 13l5 5L20 6',page:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h6',
  quote:'M4 6h6v7l-4 5H4l3-6H4zM14 6h6v7l-4 5h-2l3-6h-3z',
  select:'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4M9 8h6m-3 0v8m-2 0h4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  close:'M6 6l12 12M18 6 6 18',edit:'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
  link:'M9 15l6-6m-4-2 3-3a4.3 4.3 0 0 1 6 6l-3 3M7 11l-3 3a4.3 4.3 0 0 0 6 6l3-3',
  copy:'M9 9h11v12H9zM15 6V3H4v12h2',cursor:'M5 3l14 10-7 1-3 7z'
};
function node(tag,cls,text){
  const e=document.createElement(tag);
  if(cls)e.className=cls;
  if(text!==undefined)e.textContent=text;
  return e;
}
function svg(tag,attrs,parent){
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  if(parent)parent.append(e);
  return e;
}
function icon(name){
  const el=svg('svg',{viewBox:'0 0 24 24',class:'ico','aria-hidden':'true'});
  svg('path',{d:icons[name]},el);
  return el;
}
function label(el,text){
  el.replaceChildren();
  if(el.dataset.i)el.append(icon(el.dataset.i));
  if(text)el.append(text);
}
function tool(cls,name,title,action){
  const el=node('button',cls);
  el.append(icon(name));el.title=title;el.setAttribute('aria-label',title);
  el.onclick=action;
  return el;
}
const letter=i=>String.fromCharCode(i+65);
const count=n=>n===1?t('single'):t('count',n);
const state={source:'',notes:[]};
let active=0,draft=null,selection=null,example=true,dirty=false,view='full',loading=false;
const current=()=>state.notes[active];
const tell=k=>{$('status').textContent=k?t(k):''};
const ref=(start,end)=>({start,end,quote:state.source.slice(start,end)});
const supported=r=>r && Number.isSafeInteger(r.start) && Number.isSafeInteger(r.end) &&
  r.start>=0 && r.end>r.start && r.end<=state.source.length && r.quote.length<=4096 &&
  r.quote.trim() && !/[\uD800-\uDFFF]/u.test(r.quote);

function loadSample(){
  const cn=lang==='zh-CN';
  const paragraphs=cn?[
    '傍晚六点，我们沿木栈道走向北栈桥。风刚停，岸边还听得见咖啡馆收椅子的声音。潮水一点点漫过最低的一级石阶。',
    '我在西侧支起话筒，耳机里一直有缆绳敲击旗杆的脆响。东侧的石墙挡住了风，也隔开了码头的杂音。',
    '六点四十分，最后一班渡轮离港。我们又等了十分钟，直到发动机的低鸣完全消失。此时只能听见水从桥板下退去。',
    '我把录音机移到东侧，离水面一米高。连续三分钟的录音里没有人声，只剩下潮声和远处的鸟鸣。',
    '回程时，灯塔亮了。我们把两个声道分开保存，左声道收近处的水声，右声道留给更远的环境音。下次来时，记得带一副备用耳机。'
  ]:[
    'At dusk we followed the boardwalk to North Pier. The wind had dropped, and the café was stacking chairs on the quay. Water covered the lowest of the stone steps.',
    'I set up on the west side first. A loose halyard kept tapping against the flagpole. On the east side, the sea wall cut out both the wind and the noise from the marina.',
    'The last ferry left at 6:40 pm. We waited another ten minutes for the engine hum to fade. Then we could hear water drawing back under the boards.',
    'I moved the recorder east, one metre above the water. For three minutes we heard only the tide and a few distant gulls. No voices made it onto the track.',
    'The lighthouse came on as we packed up. We kept the channels separate, with close water on the left and the wider soundscape on the right. Next time, bring spare headphones.'
  ];
  const rows=cn?[
    ['东侧有石墙遮挡，适合录制干净的潮声。','东侧的石墙挡住了风，也隔开了码头的杂音。','连续三分钟的录音里没有人声，只剩下潮声和远处的鸟鸣。'],
    ['末班渡轮离港后再等十分钟。','六点四十分，最后一班渡轮离港。我们又等了十分钟，直到发动机的低鸣完全消失。'],
    ['录音机架在水面上一米。','我把录音机移到东侧，离水面一米高。'],
    ['左声道录水声，右声道录环境音。','左声道收近处的水声，右声道留给更远的环境音。']
  ]:[
    ['The east wall sheltered the quietest recording spot.','On the east side, the sea wall cut out both the wind and the noise from the marina.','For three minutes we heard only the tide and a few distant gulls.'],
    ['Wait ten minutes after the last ferry.','The last ferry left at 6:40 pm. We waited another ten minutes for the engine hum to fade.'],
    ['Set the recorder one metre above the water.','I moved the recorder east, one metre above the water.'],
    ['Keep close water and ambient sound on separate channels.','We kept the channels separate, with close water on the left and the wider soundscape on the right.']
  ];
  const source=paragraphs.join('\n\n');
  const notes=rows.map(([text,...quotes],i)=>({id:'n'+(i+1),text,refs:quotes.map(quote=>{
    const start=source.indexOf(quote);
    return {start,end:start+quote.length,quote};
  })}));
  Recall.validate(source,notes);
  replace(source,notes,true);
}
function replace(source,notes,sample=false){
  if((dirty||draft) && !confirm(t('replace')))return false;
  Object.assign(state,{source,notes});
  example=sample;active=0;draft=selection=null;dirty=false;view='full';
  $('shelf').scrollTop=$('reading').scrollTop=0;
  localize();
  tell(sample?null:'loaded');
  return true;
}
function localize(){
  document.documentElement.lang=lang;
  for(const el of document.querySelectorAll('[data-t]'))label(el,t(el.dataset.t));
  for(const el of document.querySelectorAll('[data-label]')){
    el.setAttribute('aria-label',t(el.dataset.label));
    if(el.matches('button')){label(el);el.title=t(el.dataset.label)}
  }
  for(const el of document.querySelectorAll('[data-hint]'))el.placeholder=t(el.dataset.hint);
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  for(const el of $('context').options)el.textContent=+el.value?t('units',el.value):t('zero');
  $('docTitle').textContent=t(example?'title':'imported');
  $('tag').hidden=!example;
  tell(null);
  render();
}
function change(next){
  lang=next;localize();
  try{localStorage.setItem(key,lang)}catch{tell('blocked')}
}
function render(jump=false){
  $('shelf').hidden=!!draft;$('editor').hidden=!draft;
  $('new').hidden=!!draft;
  $('export').disabled=!!draft || !state.notes.length;
  $('editError').textContent='';
  if(draft){
    $('editTitle').textContent=t(draft.id?'edit':'new');
    $('remove').hidden=!draft.id;
    $('refCount').textContent=count(draft.refs.length);
    $('counter').textContent=draft.text.length+' / 500';
    $('draftRefs').replaceChildren();
    draft.refs.forEach((r,i)=>{
      const item=node('div','chip');
      item.append(node('b','',letter(i)),node('span','',r.quote.length>110?r.quote.slice(0,107)+'…':r.quote),
        tool('icon','close',t('unlink')+' '+letter(i),()=>{draft.refs.splice(i,1);render()}));
      $('draftRefs').append(item);
    });
  }else{
    const list=$('shelf');
    list.replaceChildren();
    if(!state.notes.length){
      const e=node('p','',t('empty'));e.id='empty';list.append(e);
    }
    state.notes.forEach((note,i)=>{
      const item=node('div',i===active?'entry active':'entry');
      const btn=node('button','note');
      btn.setAttribute('aria-pressed',i===active);
      const body=node('span','noteBody',note.text);
      const details=node('span','meta');
      details.append(icon('link'),count(note.refs.length));
      body.append(details);
      btn.append(node('span','num',note.id.slice(1).padStart(2,'0')),body);
      btn.onclick=()=>{
        active=i;selection=null;view='full';tell(null);render(true);
        list.querySelector('.active .note').focus({preventScroll:true});
      };
      item.append(btn,tool('edit icon','edit',t('edit')+' '+note.id,()=>{active=i;begin(true)}));
      list.append(item);
    });
    const {sourceBytes,summaryBytes}=Recall.list(state);
    const pct=Math.round(100*summaryBytes/sourceBytes);
    $('fill').style.width=Math.min(pct,100)+'%';
    $('percent').textContent=summaryBytes && pct<100?t('smaller',100-pct):t('ratio',pct);
    $('compact').textContent=t('compact',summaryBytes.toLocaleString(lang));
    $('original').textContent=t('original',sourceBytes.toLocaleString(lang));
  }
  const refs=(draft||current())?.refs||[];
  label($('full'),t('full'));
  label($('excerpts'),t('excerpts')+' ('+refs.length+')');
  $('excerpts').disabled=!refs.length||!!draft;
  for(const key of ['full','excerpts'])$(key).setAttribute('aria-pressed',view===key);
  $('reading').hidden=view!=='full';$('results').hidden=view==='full';
  $('range').hidden=view!=='full';
  if(view==='full')highlight(refs,jump);
  else showExcerpts();
  actions();queueWires();
}
function actions(){
  const has=!!selection;
  $('append').hidden=!has||!!draft||!current();
  $('use').hidden=!has;
  label($('use'),t(draft?'take':'new'));
  $('tip').replaceChildren(icon(view==='full'?'cursor':'copy'),has?t('selected',selection.quote.length):t(view!=='full'?'clipTip':draft?'draftTip':'tip'));
}
function highlight(refs,jump){
  const area=$('source'),scroll=$('reading');
  const old=scroll.scrollTop;
  area.replaceChildren();
  const edges=[...new Set([0,state.source.length,...refs.flatMap(r=>[r.start,r.end])])].sort((a,b)=>a-b);
  for(let i=1;i<edges.length;i++){
    const start=edges[i-1],end=edges[i],text=state.source.slice(start,end);
    if(refs.some(r=>r.start<=start&&end<=r.end)){
      const mark=node('mark','',text);
      mark.dataset.offset=start;
      area.append(mark);
    }else area.append(text);
  }
  scroll.scrollTop=old;
  if(jump){
    const mark=area.querySelector('mark');
    if(!mark)return;
    const b=mark.getBoundingClientRect(),outer=scroll.getBoundingClientRect();
    if(b.top<outer.top+12||b.bottom>outer.bottom-12)scroll.scrollTop+=b.top-outer.top-46;
  }
}
let scheduled=false;
function queueWires(){
  if(scheduled)return;
  scheduled=true;
  requestAnimationFrame(()=>{
    scheduled=false;
    const canvas=$('wires');
    canvas.replaceChildren();
    if(view!=='full'||!canvas.clientWidth)return;
    const bounds=canvas.getBoundingClientRect(),source=$('source').getBoundingClientRect();
    const scale=canvas.clientWidth/bounds.width;
    const anchor=document.querySelector(draft?'#refCount':'.entry.active');
    if(!anchor)return;
    const row=anchor.getBoundingClientRect(),clip=$(draft?'editor':'shelf').getBoundingClientRect();
    const inside=$('reading').getBoundingClientRect();
    const x=(row.right-bounds.left)*scale;
    const y=((row.top+row.bottom)/2-bounds.top)*scale;
    const target=(source.left-bounds.left)*scale-26;
    const linked=row.top<clip.bottom && row.bottom>clip.top && x<target-16;
    let previous=-100;
    const refs=(draft||current()).refs;
    refs.map((r,i)=>({i,start:r.start})).sort((a,b)=>a.start-b.start).forEach(({i,start})=>{
      const mark=document.querySelector('mark[data-offset="'+start+'"]');
      const b=mark?.getClientRects()[0];if(!b)return;
      const center=(b.top+b.bottom)/2;
      const top=Math.max(previous+28,(center-bounds.top)*scale);
      if(center<inside.top+9||top>(inside.bottom-bounds.top)*scale-12)return;
      previous=top;
      if(linked){
        const mid=(x+target)/2;
        svg('path',{d:'M'+x+' '+y+' C'+mid+' '+y+' '+mid+' '+top+' '+target+' '+top},canvas);
        svg('circle',{cx:x,cy:y,r:4},canvas);
      }
      svg('circle',{cx:target,cy:top,r:11},canvas);
      svg('text',{x:target,y:top+4},canvas).textContent=letter(i);
    });
  });
}
function showExcerpts(){
  $('clips').replaceChildren();
  const data=Recall.recall(state,current().id,undefined,+$('context').value);
  data.passages.forEach((p,i)=>{
    const clip=node('div','excerpt'),head=node('div','row'),quote=node('blockquote');
    const locate=tool('locate','select',t('locate'),()=>{
      view='full';render();
      const mark=document.querySelector('mark[data-offset="'+p.start+'"]');
      const panel=$('reading');
      panel.scrollTop+=mark.getBoundingClientRect().top-panel.getBoundingClientRect().top-42;
      panel.focus({preventScroll:true});
    });
    locate.append(t('locate'));
    const copy=tool('copy','copy',t('copy'),async()=>{
      try{await navigator.clipboard.writeText(p.quote);tell('copied')}catch{tell('copyFail')}
    });
    copy.append(t('copy'));
    head.append(node('b','letter',letter(i)),node('span','',p.start+' – '+p.end+' · UTF-16'),locate,copy);
    let {before,after}=p;
    // Trim only clipped English word fragments in the preview. Never change the quote.
    if(before && before.length<p.start){
      if(/[a-z]/i.test(state.source[p.start-before.length-1]))before=before.replace(/^[a-z]+\b\s*/i,'');
      before='… '+before;
    }
    if(after && p.end+after.length<state.source.length){
      if(/[a-z]/i.test(state.source[p.end+after.length]))after=after.replace(/\s*\b[a-z]+$/i,'');
      after+=' …';
    }
    quote.append(before,node('mark','',p.quote),after);
    clip.append(head,quote);$('clips').append(clip);
  });
}

function begin(editing,add){
  draft=editing?structuredClone(current()):{text:'',refs:[]};
  $('summary').value=draft.text;
  selection=null;view='full';tell(null);
  if(add)link(add);else render();
  $('editor').scrollTop=0;
  $('summary').focus();
}
function link(r){
  if(!draft){begin(false,r);return}
  if(!supported(r))return tell('bounds');
  if(draft.refs.length>=12)return tell('limit');
  if(draft.refs.some(a=>a.start===r.start&&a.end===r.end)){
    render();$('editError').textContent=t('duplicate');return;
  }
  draft.refs.push(r);selection=null;
  tell(null);render();
}
function finish(message){
  draft=selection=null;view='full';dirty=true;render(true);tell(message);
  const btn=document.querySelector('.active .note');
  if(btn)btn.focus();else $('new').focus();
}
function save(){
  const notes=state.notes.slice();
  const next=draft.id?active:notes.length;
  const number=1+Math.max(0,...notes.map(n=>Number(n.id.slice(1))));
  notes[next]={...draft,id:draft.id||'n'+number};
  try{
    if(!draft.text.trim()||!draft.refs.length)throw Error('invalid');
    Recall.validate(state.source,notes);
  }catch(e){$('editError').textContent=t(e.message in messages.en?e.message:'invalid');return}
  active=next;state.notes=notes;finish('saved');
}
$('source').parentElement.addEventListener('mouseup',()=>{
  const s=window.getSelection(),area=$('source');
  selection=null;
  if(s.rangeCount && !s.isCollapsed && area.contains(s.anchorNode)&&area.contains(s.focusNode)){
    const r=s.getRangeAt(0),prefix=r.cloneRange();
    prefix.selectNodeContents(area);prefix.setEnd(r.startContainer,r.startOffset);
    const start=prefix.toString().length;
    const item=ref(start,start+r.toString().length);
    if(supported(item)){selection=item;tell(null)}else tell('bounds');
  }
  actions();
});
$('range').onclick=()=>{
  $('posHint').textContent=t('posHint',state.source.length);
  $('start').value=selection?.start??0;$('end').value=selection?.end??'';
  $('posError').textContent='';
  const input=$('passageText');
  input.value=state.source;
  input.setSelectionRange(0,0);
  preview();$('position').showModal();input.focus();
};
$('passageText').onkeydown=e=>{
  // Some desktop browsers route Ctrl+Home/End to the document in a read-only field.
  if((e.ctrlKey||e.metaKey) && !e.shiftKey && ['Home','End'].includes(e.key)){
    e.preventDefault();
    const pos=e.key==='Home'?0:e.target.value.length;
    e.target.setSelectionRange(pos,pos);
    e.target.scrollTop=pos?e.target.scrollHeight:0;
  }
};
$('passageText').onkeyup=$('passageText').onselect=()=>{
  const input=$('passageText');
  if(input.selectionStart===input.selectionEnd)return;
  // A textarea collapses CRLF to LF. Map its offsets back into the untouched source.
  let raw=0,visible=0;
  while(visible<input.selectionEnd){
    if(visible===input.selectionStart)$('start').value=raw;
    raw+=state.source.startsWith('\r\n',raw)?2:1;
    visible++;
  }
  $('end').value=raw;preview();
};
const rangeInput=()=>ref($('start').valueAsNumber,$('end').valueAsNumber);
function preview(){
  $('posError').textContent='';
  const r=rangeInput();
  $('posPreview').textContent=supported(r)?r.quote:'';
}
$('start').oninput=$('end').oninput=preview;
$('take').onclick=()=>{
  const r=rangeInput();
  if(!supported(r)){$('posError').textContent=t('bounds');return}
  $('position').close();link(r);
};
$('use').onclick=()=>link(selection);
$('append').onclick=()=>begin(true,selection);
$('new').onclick=()=>begin(false,selection);
$('summary').oninput=()=>{
  draft.text=$('summary').value;
  $('counter').textContent=draft.text.length+' / 500';
};
$('save').onclick=save;
$('cancel').onclick=()=>{
  const changed=draft.id?JSON.stringify(draft)!==JSON.stringify(current()):draft.text||draft.refs.length;
  if(changed&&!confirm(t('discard')))return;
  draft=selection=null;render();$('new').focus();
};
$('remove').onclick=()=>{
  if(!confirm(t('delete')))return;
  state.notes.splice(active,1);active=Math.max(0,active-1);finish('deleted');
};
for(const name of ['full','excerpts'])$(name).onclick=()=>{
  view=name;selection=null;render(true);
  if(name==='excerpts')$('results').scrollTop=0;
};
$('context').onchange=showExcerpts;
$('en').onclick=()=>change('en');
$('zh').onclick=()=>change('zh-CN');
$('sample').onclick=loadSample;
$('help').onclick=()=>$('guide').showModal();
for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close();
$('open').onclick=()=>{
  $('inputError').textContent='';
  $('input').showModal();
};
async function accept(raw,format){
  if(format==='json'){
    let obj;
    try{obj=JSON.parse(raw)}catch{throw Error('chat')}
    if(obj && !Array.isArray(obj) && ('format' in Object(obj)||'digest' in Object(obj)||'notes' in Object(obj))){
      const a=await Recall.verify(obj);
      return replace(a.source,a.notes);
    }
  }
  return replace(Recall.readText(raw,format),[]);
}
async function importData(file){
  if(loading)return;
  loading=true;
  $('inputError').textContent=t('busy');
  $('apply').disabled=true;
  document.querySelector('.fileButton').disabled=true;
  try{
    let raw=$('raw').value,format=$('format').value;
    if(file){
      if(file.size>Recall.maxBytes)throw Error('size');
      raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      const ext=file.name.split('.').pop().toLowerCase();
      format=['json','jsonl'].includes(ext)?ext:'text';
    }
    if(Recall.bytes(raw)>Recall.maxBytes)throw Error('size');
    if(!$('input').open)return;
    if(await accept(raw,format)){
      $('input').close();$('raw').value='';$('format').value='text';
    }
    $('inputError').textContent='';
  }catch(e){
    const key=['source','chat','size','archive','mismatch','duplicate','limit'].includes(e.message)?e.message:'archive';
    $('inputError').textContent=t(key);
  }finally{
    loading=false;$('file').value='';$('apply').disabled=false;
    document.querySelector('.fileButton').disabled=false;
  }
}
document.querySelector('.fileButton').onclick=()=>$('file').click();
$('file').onchange=()=>{if($('file').files.length)importData($('file').files[0])};
$('apply').onclick=()=>importData();
$('export').onclick=()=>{$('outError').textContent='';$('output').showModal()};
async function download(full){
  try{
    const data=full?JSON.stringify(await Recall.seal(state.source,state.notes)):Recall.share(state);
    const type=full?'application/json':'text/plain';
    const url=URL.createObjectURL(new Blob([data],{type:type+';charset=utf-8'}));
    const a=node('a');
    a.href=url;a.download='LXRecallFresco-'+(full?'private.json':'summary.txt');
    a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    $('output').close();tell('done');
    if(full)dirty=false;
  }catch{$('outError').textContent=t('archive')}
}
$('private').onclick=()=>download(true);
$('share').onclick=()=>download(false);
for(const id of ['reading','shelf','editor'])$(id).addEventListener('scroll',queueWires);
new ResizeObserver(queueWires).observe($('paper'));
window.addEventListener('beforeunload',event=>{
  if(dirty||draft){event.preventDefault();event.returnValue=true}
});
loadSample();
