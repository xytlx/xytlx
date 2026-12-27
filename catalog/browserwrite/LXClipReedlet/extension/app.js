'use strict';
const $=id=>document.getElementById(id);
const installed=location.protocol==='chrome-extension:';
const sample=`<nav>Journal · Archive</nav><article>
<h1>Where the coast turns quiet</h1>
<p>At the end of the north trail, the pines give way to salt grass. A white tower keeps watch over a narrow stretch of water, its red stripe just visible through the morning haze.</p>
<h2>The first hour of light</h2>
<p>We reached the headland at <strong>six in the morning</strong>. The last fishing boat was already beyond the point.</p>
<blockquote>Stand still long enough and the sound of the tide separates into a hundred small voices.</blockquote>
<h2>Notes from the trail</h2>
<ul><li>Follow the stone steps to the lookout.<ul><li>Look for a pair of cormorants on the lower ledge.</li></ul></li>
<li>Check the <a href="../tides">tide chart</a> before returning.</li></ul>
<table><tr><th>Stop</th><th>Distance</th></tr><tr><td>Pine gate</td><td>0.8 km</td></tr><tr><td>Light station</td><td>2.1 km</td></tr></table>
<figure><figcaption>North headland, early autumn</figcaption></figure>
<h3>In the field notebook</h3><pre><code class="language-text">Wind   NW
Light  Clear</code></pre>
<div class="related"><p>More trails in this series</p></div>
</article><footer>Site index</footer>`;
let lang='en', state=null,dirty=false,manual=false,preview=false;
let lastStatus='ready',pending,original='',readId=0;
const msg=(key,n)=>messages[lang][key].replace('{n}',String(n));
function count(){
  $('count').textContent=msg('chars',Array.from($('md').value).length);
  $('copy').disabled=$('save').disabled=!$('md').value.trim();
}
function status(key){
  lastStatus=key;
  $('status').textContent=msg(key,state?.extras);
  $('status').classList.toggle('error',['empty','restricted','large','storage','copyError'].includes(key));
}
function translate(value){
  lang=value==='zh-CN'?'zh-CN':'en';
  document.documentElement.lang=lang;
  document.title='LXClipReedlet · '+msg('tag');
  $('guide').querySelector('span').dataset.t=installed?'help':'guide';
  for(const el of document.querySelectorAll('[data-t]'))el.textContent=msg(el.dataset.t);
  for(const el of document.querySelectorAll('[data-label]'))el.setAttribute('aria-label',msg(el.dataset.label));
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  $('input').placeholder=msg('hint');
  $('trim').parentElement.title=msg('trimHelp');
  $('source').parentElement.title=msg('urlHint');
  $('md').placeholder=msg('blank');
  $('preview').title=msg('review');
  if(state)info();
  else $('article').textContent=msg('blank');
  for(const id of ['problem','invalid'])if($(id).dataset.key)problem(id,$(id).dataset.key);
  count();status(lastStatus);
}
function choose(value){
  translate(value);
  try{localStorage.setItem('reedlet.lang',lang);}catch{status('storage');}
}
window.addEventListener('storage',e=>{if(e.key==='reedlet.lang'||e.key===null)translate(e.newValue);});
$('en').onclick=()=>choose('en');
$('zh').onclick=()=>choose('zh-CN');
function problem(id,key=''){
  $(id).dataset.key=key;
  $(id).textContent=key?msg(key):'';
}
function confirmReplace(action,when=dirty){
  if(!when){action();return;}
  pending=action;$('protect').showModal();
}
$('cancel').onclick=()=>$('protect').close();
$('replace').onclick=()=>{$('protect').close();pending();};
window.addEventListener('beforeunload',event=>{
  if(dirty){event.preventDefault();event.returnValue=true;}
});

function info(){
  $('host').textContent=state.base?new URL(state.base).host:msg('noSource');
  $('kind').textContent=msg(state.kind);
}
function draw(){
  paint($('md').value,$('color'));syncScroll();count();
  if(preview)proofread($('md').value,$('proof'));
}
function syncScroll(){
  $('color').scrollTop=$('md').scrollTop;
  $('color').scrollLeft=$('md').scrollLeft;
}
$('md').onscroll=syncScroll;
$('md').oninput=()=>{dirty=manual=true;draw();status($('md').value.trim()?'updated':'noNote');};
function mode(view){
  preview=view;
  $('edit').setAttribute('aria-pressed',!view);
  $('preview').setAttribute('aria-pressed',view);
  $('writing').hidden=view;$('proof').hidden=!view;
  if(view)proofread($('md').value,$('proof'));
  else syncScroll();
}
$('edit').onclick=()=>mode(false);
$('preview').onclick=()=>mode(true);

function parse(raw,base,kind){
  if(new TextEncoder().encode(raw).length>2000000)throw Error('large');
  const template=document.createElement('template');
  if(/<\/?[a-z][^<>]*>/i.test(raw)){
    // Template contents belong to an inert document. Never attach or clone them into the page.
    template.innerHTML=raw;
  }else{
    const lines=raw.split(/\r?\n/);
    if(lines.length>14000)throw Error('large');
    for(const line of lines)template.content.append(element('p',line));
  }
  const data=readArticle(template.content);
  if(data.error)throw Error(data.error);
  data.base=base;data.kind=kind;
  return sanitizeArticle(data);
}
function prepare(data){
  if(data.error)throw Error(data.error);
  const heading=(node)=>{
    if(typeof node==='string'||node.extra)return;
    if(node.tag==='h1')return node;
    for(const child of node.kids){
      const h=heading(child);
      if(h)return h;
    }
  };
  const first=heading(data.tree);
  data.heading=first;
  data.title=(first?Reedlet.plain(first):data.title).replace(/\s+/g,' ').trim().slice(0,250);
  if(!Reedlet.markdown(data.tree,data.base,true))throw Error('empty');
  return data;
}
function compose(changed=false){
  const {tree,title,base,heading,kind,extras}=state;
  const body=Reedlet.markdown(tree,base,$('trim').checked,heading);
  const address=base&&$('source').checked?'['+new URL(base).host+']('+base+')':'';
  const note=[title?'# '+Reedlet.escape(title):'',address,body].filter(Boolean).join('\n\n');
  $('md').value=note?note+'\n':'';
  $('scenery').hidden=kind!=='example';
  $('raw').hidden=kind!=='local';
  $('trim').disabled=!extras;
  $('source').disabled=!base;
  $('details').disabled=false;
  showArticle(tree,$('trim').checked,$('article'),base);
  $('md').scrollTop=$('proof').scrollTop=document.querySelector('.reader').scrollTop=0;
  info();draw();manual=false;dirty=changed||kind!=='example';
  status(changed?'updated':extras&&$('trim').checked?'record':'ready');
}
function load(data,raw=''){
  state=data;original=raw;
  $('source').checked=$('trim').checked=true;
  mode(false);compose();
}
function showSample(){
  confirmReplace(()=>load(prepare(parse(sample,'https://fieldnotes.example/coast/north-point','example'))));
}
$('sample').onclick=showSample;
for(const id of ['source','trim']){
  $(id).onchange=()=>{
    const next=$(id).checked;$(id).checked=!next;
    confirmReplace(()=>{$(id).checked=next;compose(true);},manual);
  };
}
$('details').onclick=()=>{
  $('title').value=state.title;$('address').value=state.base;problem('invalid');
  $('settings').showModal();
};
$('dismissSettings').onclick=()=>$('settings').close();
$('apply').onclick=()=>{
  const base=Reedlet.url($('address').value);
  if(!base && $('address').value.trim())return problem('invalid','invalid');
  const title=$('title').value.trim();
  if(base===state.base && title===state.title)return $('settings').close();
  confirmReplace(()=>{
    state.title=title;
    if(base!==state.base)$('source').checked=!!base;
    state.base=base;$('settings').close();compose(true);
  },manual);
};
$('guide').onclick=()=>$('instructions').showModal();
$('close').onclick=()=>$('instructions').close();
function openInput(edit){
  readId++;$('convert').disabled=false;
  $('input').value=edit?original:'';
  $('base').value=edit?state.base:'';
  $('file').value='';problem('problem');$('importer').showModal();
}
$('import').onclick=()=>openInput(false);
$('raw').onclick=()=>openInput(true);
$('dismiss').onclick=()=>$('importer').close();
$('browse').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];
  if(!file)return;
  const id=++readId;
  $('file').value='';
  problem('problem','busy');$('convert').disabled=true;
  try{
    if(file.size>2000000 || !/\.(html?|txt)$/i.test(file.name))throw Error();
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(text.includes('\0'))throw Error();
    if(id===readId){$('input').value=text;problem('problem');}
  }catch{if(id===readId)problem('problem','format');}
  finally{if(id===readId)$('convert').disabled=false;}
};
$('input').onpaste=event=>{
  const html=event.clipboardData?.getData('text/html');
  if(html){
    event.preventDefault();
    if(html.length>2000000)return problem('problem','large');
    $('input').setRangeText(html,$('input').selectionStart,$('input').selectionEnd,'end');
  }
};
$('convert').onclick=async()=>{
  const base=Reedlet.url($('base').value);
  if(!base && $('base').value.trim())return problem('problem','invalid');
  const raw=$('input').value;
  const id=++readId;
  problem('problem','busy');$('convert').disabled=true;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(id!==readId||!$('importer').open)return;
  try{
    const data=prepare(parse(raw,base,'local'));
    problem('problem');
    confirmReplace(()=>{$('importer').close();load(data,raw);$('md').focus();});
  }catch(e){problem('problem',e.message==='large'?'large':'empty');}
  finally{$('convert').disabled=false;}
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('md').value);status('copied');}
  catch{mode(false);$('md').focus();$('md').select();status('copyError');}
};
$('save').onclick=()=>{
  const text=$('md').value;
  if(!text.trim())return status('noNote');
  const handle=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=handle;
  link.download=Reedlet.filename((text.match(/^# (.+)$/m)||[])[1]||state?.title||'note');
  link.click();setTimeout(()=>URL.revokeObjectURL(handle),30000);
  dirty=false;status('saved');
};

async function start(){
  let choice;
  try{choice=localStorage.getItem('reedlet.lang');}catch{}
  $('raw').hidden=true;
  $('source').disabled=$('trim').disabled=$('details').disabled=true;
  translate(choice);mode(false);
  if(!installed)showSample();
  else{
    const key=location.hash.slice(1);
    history.replaceState(null,'',location.pathname);
    try{
      if(!/^[a-f0-9-]{36}$/.test(key))throw Error('empty');
      const result=await chrome.storage.session.get(key);
      await chrome.storage.session.remove(key);
      load(prepare(result[key]||{error:'empty'}));
    }catch(e){status(['empty','restricted','large'].includes(e.message)?e.message:'restricted');}
  }
  document.body.dataset.ready='true';
}
start();
