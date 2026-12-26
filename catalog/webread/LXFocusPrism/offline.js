'use strict';
const inputDialog=byId('inputDialog');
let previous,problemKey,token=0;
function example(){
  previous=null;
  present({mode:'sample',blocks:Prism.parse(sampleText[lang])});
  offlineState();
}
function offlineState(){
  byId('sample').hidden=doc.mode==='sample';
  byId('back').hidden=!previous;
  byId('isolate').closest('section').hidden=!!previous;
}
function translateOffline(){
  if(problemKey) byId('problem').textContent=t(problemKey);
}
function problem(k){
  problemKey=k;
  byId('problem').hidden=!k;
  byId('problem').textContent=k?t(k):'';
}
function accept(text,filename){
  try {
    const blocks=Prism.parse(text);
    previous=null;
    inputDialog.close();
    present({mode:filename?'file':'pasted',filename,blocks});
    offlineState();
  }catch(e){problem(Prism.messages.en[e.message]?e.message:'invalid');}
}
function busy(state){
  for(const id of ['read','pick','draft']) byId(id).disabled=state;
  byId('read').querySelector('span').textContent=t(state?'working':'read');
}
byId('open').onclick=()=>{problem();inputDialog.showModal();byId('draft').focus();};
byId('setup').onclick=()=>byId('guide').showModal();
for(const el of document.querySelectorAll('[data-close]')) el.onclick=()=>el.closest('dialog').close();
byId('read').onclick=()=>accept(byId('draft').value);
byId('pick').onclick=()=>byId('file').click();
inputDialog.addEventListener('close',()=>{++token;busy(false);});
byId('file').onchange=async e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(!file) return;
  if(!/\.txt$/i.test(file.name)) return problem('invalid');
  if(file.size>1048576) return problem('limit');
  const id=++token;
  problem();busy(true);
  try{
    const bytes=await file.arrayBuffer();
    if(id!==token) return;
    let raw;
    try{raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return problem('invalid');}
    accept(raw,file.name);
  }catch{if(id===token) problem('unreadable');}
  finally{if(id===token) busy(false);}
};
function selectionBlocks(){
  const s=getSelection();
  if(!s.rangeCount || s.isCollapsed) return [];
  const range=s.getRangeAt(0),slice=[];
  for(const el of paper.querySelectorAll('[data-index]')){
    const node=el.localName==='pre'?el.firstElementChild.firstChild:el.firstChild;
    if(!node || node.nodeType!==3 || !range.intersectsNode(node)) continue;
    const start=range.startContainer===node?range.startOffset:0;
    const end=range.endContainer===node?range.endOffset:node.length;
    const text=node.data.slice(start,end);
    if(text.trim()) slice.push({...doc.blocks[el.dataset.index],text,index:el.dataset.index,start,end});
  }
  return slice;
}
function selectAgain(items){
  const first=items[0],last=items.at(-1);
  const node=b=>paper.querySelector('[data-index="'+b.index+'"]')?.firstChild;
  const a=node(first),b=node(last);
  if(a && b) getSelection().setBaseAndExtent(a,Math.min(a.length,first.start),b,Math.min(b.length,last.end));
}
for(const id of ['isolate','en','zh']) byId(id).addEventListener('mousedown',e=>{
  if(!getSelection().isCollapsed) e.preventDefault();
});
byId('isolate').onclick=()=>{
  const blocks=selectionBlocks();
  if(!blocks.length){notify('selectFirst');return;}
  previous={doc,scroll:scrollY};
  present({mode:'selection',blocks});
  offlineState();
};
byId('back').onclick=()=>{
  if(!previous) return;
  const {doc:original,scroll}=previous;
  previous=null;
  if(original.mode==='sample') original.blocks=Prism.parse(sampleText[lang]);
  present(original);offlineState();scrollTo(0,scroll);
};
byId('sample').onclick=example;
example();
