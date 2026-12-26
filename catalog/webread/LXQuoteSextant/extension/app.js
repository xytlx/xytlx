'use strict';
const $=id=>document.getElementById(id);
const kit=quoteEngine();
const studio=document.body.classList.contains('studio');
const KEY='lxqs.notebook', LANG='lxqs.language';
const icons={
  book:'M4 3h13a2 2 0 0 1 2 2v15H6a2 2 0 0 1-2-2V3Zm0 14h15M9 3v14',
  in:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  out:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  paper:'M5 2h10l4 4v16H5ZM9 10h6m-6 4h6m-6 4h4',
  plus:'M4 12h16M12 4v16',
  pen:'M4 16 17 3l4 4L8 20l-5 1Zm10-10 4 4M13 21h8',
  erase:'m3 14 11-11 7 7L10 21H8l-5-5Zm5-5 7 7m-5 5h11',
  target:'M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0Zm7 0h2',
  link:'M10 13a4.5 4.5 0 0 0 6 0l4-4a4.3 4.3 0 0 0-6-6l-2 2m2 6a4.5 4.5 0 0 0-6 0l-4 4a4.3 4.3 0 0 0 6 6l2-2',
  copy:'M9 8h11v13H9zM5 16H3V3h11v2',
  info:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0ZM12 11v6m0-11v1',
  puzzle:'M4 5h5a3 3 0 1 1 6 0h5v6a3 3 0 1 0 0 6v3h-6a3 3 0 1 0-6 0H4v-5a3 3 0 1 0 0-6z',
  folder:'M2 5h7l2 2h11v13H2zM2 10h20',
  switch:'M8 5h8a7 7 0 1 1 0 14H8A7 7 0 1 1 8 5Zm8 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z'
};
for(const host of document.querySelectorAll('[data-icon]')){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',icons[host.dataset.icon]);
  svg.append(path);
  host.append(svg);
}

let lang='en', items=[], current=null, editing=null, count=0, unique=false;
let message='ready', messageN=0, dirty=false, tabId, stored=null, memory=false;
const t=(key,n=0)=>words[key][lang==='en'?0:1].replace('{n}',String(n));
function warnMemory(){memory=true;$('memory').hidden=false;}
try { if(localStorage.getItem(LANG)==='zh-CN') lang='zh-CN'; } catch {warnMemory();}
try {
  stored=localStorage.getItem(KEY);
  if(stored) items=kit.merge([],stored);
} catch {warnMemory();}
function notify(code,n=0){
  message=code==='ready'||Object.hasOwn(words,code)?code:'restricted';
  messageN=n;
  $('status').dataset.code=message;
  $('status').textContent=message==='ready'?'':t(message,n);
  $('status').classList.toggle('problem',
    ['empty','excluded','restricted','ambiguous','badRange','missing','different','badFile','long','limit','overwrite'].includes(message));
}
function render(){
  $('total').textContent=items.length;
  $('export').disabled=!items.length;
  $('selected').hidden=!current;
  for(const id of ['save','locate','note','copy','context']) $(id).disabled=!current;
  $('save').querySelector('span').textContent=t(editing?'update':'save');
  $('quote').textContent=current?.quote||'';
  $('before').textContent=current?.before?'… '+current.before+' ':'';
  $('after').textContent=current?.after?(/^[,.;:!?。！？、，；：]/.test(current.after)?'':' ')+current.after+' …':'';
  $('sourceName').textContent=current?.url||'';
  $('link').value=current?kit.fragment({...current,context:$('context').checked}):'';
  $('length').textContent=t('chars',Array.from(current?.quote||'').length);
  const repeat=count>1;
  const key=!count?'unknown':!repeat?'single':unique&&$('context').checked?'multiple':'repeat';
  $('count').textContent=t(key,count);
  $('count').classList.toggle('repeat',repeat);
}
function translate(value){
  lang=value==='zh-CN'?'zh-CN':'en';
  document.documentElement.lang=lang;
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
  for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',String(id===lang.slice(0,2)));
  $('note').placeholder=t('placeholder');
  $('export').title=t('backup');
  $('import').title=t('backup');
  if(studio) $('sourceError').textContent=$('sourceError').dataset.key?t($('sourceError').dataset.key):'';
  notify(message,messageN);
  render();
}
for(const [id,code] of [['en','en'],['zh','zh-CN']]) $(id).onclick=()=>{
  translate(code);
  try {localStorage.setItem(LANG,lang);} catch {warnMemory();}
};
window.addEventListener('storage',e=>{if(e.key===LANG)translate(e.newValue)});
function selectItem(item,hits=0,isUnique=false,saved=null){
  current=item;
  editing=saved;
  count=hits;
  unique=isUnique;
  dirty=false;
  $('note').value=item?.note||'';
  $('context').checked=item?.context??true;
  render();
  notify('ready');
}
$('context').onchange=render;
$('note').oninput=()=>{dirty=$('note').value!==(editing?.note||'');notify('ready')};
function commit(list){
  const serialized=kit.pack(list);
  if(!memory){
    try {
      if(localStorage.getItem(KEY)!==stored){notify('overwrite');return false;}
      localStorage.setItem(KEY,serialized);
      stored=serialized;
    }catch{warnMemory();}
  }
  items=list;
  render();
  return true;
}
$('save').onclick=()=>{
  if(!current) return;
  const item={...current,note:$('note').value,context:$('context').checked};
  try {
    const next=kit.merge([],kit.pack(editing?items.map(i=>i===editing?item:i):[item,...items]));
    const match=next.find(i=>i.url===item.url && i.quote===item.quote && i.before===item.before &&
      i.after===item.after && i.note===item.note && i.context===item.context);
    if(commit(next)){
      selectItem(match,count,unique,match);
      notify(memory?'session':'saved');
    }
  } catch {notify('limit');}
};
function fillShelf(){
  const list=$('items');
  list.replaceChildren();
  if(!items.length) list.textContent=t('blank');
  for(const item of items){
    const row=document.createElement('div');
    const open=document.createElement('button');
    open.className='openItem';
    for(const [tag,text] of [['small',item.url],['strong',item.quote],['span',item.note]]){
      const part=document.createElement(tag);
      part.textContent=text;
      open.append(part);
    }
    open.onclick=()=>{
      if(dirty&&!confirm(t('replace')))return;
      $('shelf').close();
      if(studio) draw();
      selectItem(item,0,false,item);
    };
    const remove=document.createElement('button');
    remove.className='remove';
    remove.textContent=t('remove');
    remove.onclick=()=>{
      if(confirm(t('confirm')) && commit(items.filter(i=>i!==item))){
        if(item===editing){editing=null;render();}
        fillShelf();
        notify('removed');
      }
    };
    row.append(open,remove);
    list.append(row);
  }
}
$('library').onclick=()=>{fillShelf();$('shelf').showModal();};
for(const button of document.querySelectorAll('[data-close]')) button.onclick=()=>button.closest('dialog').close();
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];
  if(!file)return;
  $('file').value='';
  notify('importing');
  try {
    if(file.size>2000000)throw Error();
    const text=await file.text();
    const next=kit.merge(items,text);
    const added=next.length-items.length;
    if(commit(next))notify('imported',added);
  }catch{notify('badFile');}
};
$('export').onclick=()=>{
  const a=document.createElement('a');
  a.download='LXQuoteSextant.json';
  a.href=URL.createObjectURL(new Blob([kit.pack(items)],{type:'application/json'}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  notify('exported');
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('link').value);notify('copied');}
  catch{$('link').focus();$('link').select();notify('manual');}
};
async function invoke(action,item){
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(tabId===undefined)tabId=tab.id;
    if(tab.id!==tabId)throw Error();
    const [{result}]=await chrome.scripting.executeScript({
      target:{tabId},func:quoteEngine,args:[action,item?{url:item.url,quote:item.quote,before:item.before,after:item.after}:null]
    });
    return result;
  }catch{return {code:'restricted'};}
}
$('locate').onclick=async()=>{
  if(!current)return;
  if(!studio){
    const result=await invoke('locate',current);
    count=result.count||0;
    unique=result.unique;
    render();
    notify(result.code);
    return;
  }
  if(current.url!==url){notify('different');return;}
  try{
    const hits=kit.matches(text,current), exact=hits.filter(h=>h.exact);
    count=hits.length;
    unique=exact.length===1;
    render();
    if(!count){notify('missing');return;}
    if(count>1&&!unique){notify('ambiguous');return;}
    const {start,end}=unique?exact[0]:hits[0];
    draw(start,end);
    $('paper').querySelector('mark').scrollIntoView({block:'nearest'});
    notify('located');
  }catch{notify('limit');}
};
$('clear').onclick=async()=>{
  if(studio){draw();notify('cleared');}
  else notify((await invoke('clear')).code);
};
// Only the self-contained edition has an editable local source.
let text='',url='';
function draw(a,b){
  const paper=$('paper');
  paper.replaceChildren();
  if(a===undefined){paper.textContent=text;return;}
  const mark=document.createElement('mark');
  mark.textContent=text.slice(a,b);
  paper.append(text.slice(0,a),mark,text.slice(b));
  $('start').value=Array.from(text.slice(0,a)).length+1;
  $('end').value=Array.from(text.slice(0,b)).length;
}
function choose(a,b){
  if(a<0 || b>text.length || b<=a){notify('badRange');return;}
  while(a<b && /\s/.test(text[a])) a++;
  while(b>a && /\s/.test(text[b-1])) b--;
  if(a>=b){notify('badRange');return;}
  try{
    const item={...kit.extract(text,a,b),url,note:'',context:true};
    const hits=kit.matches(text,item);
    if(dirty&&!confirm(t('replace')))return;
    draw(a,b);
    selectItem(item,hits.length,hits.filter(h=>h.exact).length===1);
  } catch(error){notify(error.message==='empty'?'badRange':error.message);}
}
function loadSource(raw,address,sample){
  url=address;
  text=raw;
  $('origin').textContent=url;
  $('feature').hidden=!sample;
  $('sample').disabled=sample;
  $('start').max=$('end').max=Array.from(raw).length;
  $('start').value=1;
  $('end').value=Math.min(42,Number($('end').max));
  if(sample){
    const phrase='the tide had climbed three steps in a single hour';
    const a=text.indexOf(phrase);
    choose(a,a+phrase.length);
  }else{
    draw();
    selectItem(null);
    notify('choose');
  }
}
function sample(){
  if(dirty&&!confirm(t('replace')))return;
  dirty=false;
  loadSource('At first light, the keeper carried a brass ruler down to the landing. The sea was still, and a narrow band of salt traced the edge of the pier.\n\nBy six, the tide had climbed three steps in a single hour. A small blue boat now floated level with the gate.\n\nBack at the tower, she drew the water line in her notebook. Beside it she marked the hour, the wind and the height of the swell.',
    'https://coast.example/field-notes/north-head',true);
}
function setupStudio(){
  $('sample').onclick=sample;
  $('install').onclick=()=>$('guide').showModal();
  $('edit').onclick=()=>{
    $('text').value=text;
    $('address').value=url;
    $('sourceError').dataset.key='';
    $('sourceError').textContent='';
    $('editor').showModal();
  };
  $('apply').onclick=()=>{
    try{
      const address=kit.base($('address').value);
      const raw=$('text').value;
      if(!raw.trim()||raw.length>100000)throw Error('badText');
      if(dirty&&!confirm(t('replace')))return;
      $('editor').close();
      loadSource(raw,address,false);
    }catch(error){
      const code=error.message==='badUrl'?'badUrl':'badText';
      $('sourceError').dataset.key=code;
      $('sourceError').textContent=t(code);
    }
  };
  $('adjust').onclick=()=>{
    const a=$('start').valueAsNumber-1, b=$('end').valueAsNumber;
    const chars=Array.from(text);
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b>chars.length||a>=b){notify('badRange');return;}
    choose(chars.slice(0,a).join('').length,chars.slice(0,b).join('').length);
  };
  for(const id of ['start','end']) $(id).onkeydown=e=>{if(e.key==='Enter')$('adjust').click()};
  $('paper').onmouseup=()=>{
    const selection=getSelection();
    if(!selection.rangeCount || selection.isCollapsed)return;
    const range=selection.getRangeAt(0);
    if(!$('paper').contains(range.commonAncestorContainer))return;
    const leading=new Range();
    leading.selectNodeContents($('paper'));
    leading.setEnd(range.startContainer,range.startOffset);
    const a=leading.toString().length, b=a+range.toString().length;
    selection.removeAllRanges();
    choose(a,b);
  };
  sample();
}
async function init(){
  translate(lang);
  if(studio) setupStudio();
  else{
    notify('loading');
    const result=await invoke('capture');
    if(result.item)selectItem(result.item,result.count,result.unique);
    else notify(result.code);
  }
  document.body.dataset.ready='yes';
}
init();
