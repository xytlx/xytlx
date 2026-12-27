// The same evidence model runs in the isolated world, offline reader and Node tests.
(() => {
  'use strict';
  const fields=['alt','role','title','aria-hidden','aria-label','aria-labelledby','aria-description','aria-describedby'];
  const nonempty=s=>!!s?.trim();
  function read(data, lookup=()=>null) {
    const alt=data.alt??null, notes=[];
    let unresolved=false;
    for(const key of fields.slice(4)){
      let value=data[key];
      if(!nonempty(value))continue;
      if(key.endsWith('by')){
        const parts=value.trim().split(/\s+/).map(lookup);
        if(!parts.every(nonempty))unresolved=true;
        value=parts.filter(nonempty).join(' ');
      }
      if(nonempty(value))notes.push([key,value]);
    }
    const decor=/^(none|presentation)$/i.test(data.role?.trim())||/^true$/i.test(data['aria-hidden']?.trim());
    const kind=decor?'decor':nonempty(alt)||notes.length?'text':
      unresolved||nonempty(data.title)?'unknown':alt===null?'missing':'empty';
    if(nonempty(data.title))notes.push(['title',data.title]);
    return {kind,alt,notes,unresolved,gap:kind==='missing'||kind==='empty'};
  }
  function fold(items,mode){
    const seen=items.filter(i=>i.kind!=='decor');
    return mode==='any'?seen.some(x=>x.gap):mode==='all'&&seen.length>0&&seen.every(x=>x.gap);
  }
  function list(input){
    if(!Array.isArray(input)||input.length>500)throw Error('list');
    const groups=new Map();
    for(const row of input){
      if(!row||typeof row!=='object'||Array.isArray(row)||
        Object.entries(row).some(([k,v])=>!(fields.includes(k)||k==='entry')||typeof v!=='string'))throw Error('list');
      const id=row.entry||Symbol();
      if(!groups.has(id))groups.set(id,{name:row.entry,items:[]});
      groups.get(id).items.push(read(row));
    }
    return [...groups.values()];
  }
  // Read only explicitly referenced text. Do not touch controls, scripts, URLs or form values.
  function textOf(node){
    if(!node||node.closest('script,style,template,noscript,input,select,textarea,option,[contenteditable],form,[data-lx-reader],[data-lx-gap]'))return '';
    const walker=node.ownerDocument.createTreeWalker(node,5,{
      acceptNode(n){
        if(n.nodeType===3)return 1;
        return n.matches('script,style,template,noscript,input,select,textarea,option,[contenteditable],form,[data-lx-reader],[data-lx-gap]')?2:3;
      }
    });
    const parts=[];
    while(walker.nextNode())parts.push(walker.currentNode.data);
    return parts.join('').trim();
  }
  function collect(root,selector,live=false){
    const entries=new Map(), refs=new Map();
    const lookup=id=>{
      if(!refs.has(id))refs.set(id,textOf(root.getElementById(id)));
      return refs.get(id);
    };
    const images=root.querySelectorAll('img,[role="img" i]');
    if(images.length>500)throw Error('limit');
    for(const image of images){
      if(image.closest('template,noscript,script,style,[data-lx-reader],[data-lx-gap]'))continue;
      const entry=image.closest(selector);
      const key=entry||image;
      if(!entries.has(key))entries.set(key,{node:entry,items:[]});
      const raw={};
      for(const f of fields)if(image.hasAttribute(f))raw[f]=image.getAttribute(f);
      const row=read(raw,lookup);
      if(image.localName!=='img'&&row.gap){
        row.kind='unknown';
        row.gap=false;
      }
      if(live)row.image=image;
      entries.get(key).items.push(row);
    }
    return [...entries.values()];
  }
  const api={read,fold,list,collect};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else globalThis.AltBracken=api;
})();
