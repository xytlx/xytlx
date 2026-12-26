'use strict';
const Core = (() => {
  const colors = ['grey','blue','red','yellow','green','pink','purple','cyan','orange'];
  const fail = message => { throw Error(message) };
  const textOK = t => typeof t==='string' && t.trim() && t.length<=80 && !/[\x00-\x1f\x7f]/.test(t);
  const filter = (f,q) => f.groups.filter(g=>g.title.toLowerCase().includes(q.trim().toLowerCase()));
  const members = (f,id) => f.tabs.filter(t=>t.group===id);
  function ordered(f){
    const byId=new Map(f.groups.map(g=>[g.id,g]));
    f.groups=[...new Set(f.tabs.map(t=>t.group))].filter(id=>id!==-1).map(id=>byId.get(id));
    return f;
  }
  function parse(text){
    if(typeof text!=='string'||text.length>100000)fail('invalid');
    const f=JSON.parse(text);
    const schema=(o,keys)=>o && typeof o==='object' && Object.keys(o).sort().join(' ')===keys;
    const validId=n=>Number.isInteger(n)&&n>0&&n<10000000;
    if(!schema(f,'groups tabs version')||f.version!==1||!Array.isArray(f.groups)||!Array.isArray(f.tabs)||
       !f.tabs.length||f.tabs.length>200||f.groups.length>100)fail('invalid');
    const groups=new Set(),tabs=new Set(),seen=new Set();
    for(const g of f.groups){
      if(!schema(g,'collapsed color id title')||!validId(g.id)||groups.has(g.id)||!textOK(g.title)||
         !colors.includes(g.color)||typeof g.collapsed!=='boolean')fail('invalid');
      groups.add(g.id);
    }
    let prev,unpinned=false;
    for(const t of f.tabs){
      if(!schema(t,'group id pinned selected')||!validId(t.id)||tabs.has(t.id)||typeof t.pinned!=='boolean'||
         typeof t.selected!=='boolean'||(t.pinned&&(unpinned||t.group!==-1||t.selected)))fail('invalid');
      if(!t.pinned)unpinned=true;
      if(t.group!==-1){
        if(!groups.has(t.group)||(prev!==t.group&&seen.has(t.group)))fail('invalid');
        seen.add(t.group);
      }
      tabs.add(t.id);prev=t.group;
    }
    if(seen.size!==groups.size)fail('invalid');
    return ordered(f);
  }
  // Selection matters before executing a command, but is free to change before undo.
  function same(a,b,undo=false){
    const sig=f=>JSON.stringify([f.window,f.groups.map(g=>[g.id,g.title,g.color,g.collapsed,!!g.shared]),
      f.tabs.map(t=>[t.id,t.group,t.pinned,undo?null:t.selected])]);
    return sig(a)===sig(b);
  }
  function guard(f,c){
    const g=f.groups.find(g=>g.id===c.id);
    if(!['add','new','edit','fold','jump'].includes(c.op)||(!g&&c.op!=='new'))fail('stale');
    if(g?.shared&&c.op!=='jump')fail('shared');
    if(['new','edit'].includes(c.op)&&(!textOK(c.title)||!colors.includes(c.color)))fail('name');
    if(c.op==='fold'&&typeof c.collapsed!=='boolean')fail('stale');
    if(c.op==='add'||c.op==='new'){
      const pick=f.tabs.filter(t=>t.selected);
      if(!pick.length)fail('pick');
      if(pick.some(t=>t.pinned))fail('pinned');
      if(pick.some(t=>f.groups.some(h=>h.id===t.group&&h.shared)))fail('shared');
      if(c.op==='add'&&pick.every(t=>t.group===g.id))fail('already');
      if(c.op==='new'&&f.version===1&&f.groups.length>=100)fail('limit');
    }
    return g;
  }
  function change(input,c){
    const f=structuredClone(input);
    let g=guard(f,c);
    if(c.op==='edit')Object.assign(g,{title:c.title,color:c.color});
    else if(c.op==='fold')g.collapsed=c.collapsed;
    else if(c.op==='jump')g.collapsed=false;
    else {
      if(c.op==='new'){
        let id=1;while(f.groups.some(h=>h.id===id))id++;
        g={id,title:c.title,color:c.color,collapsed:false};f.groups.push(g);
      }
      g.collapsed=false;
      const moved=f.tabs.filter(t=>t.selected&&t.group!==g.id);
      f.tabs=f.tabs.filter(t=>!moved.includes(t));
      const index=c.op==='new'?f.tabs.length:f.tabs.findLastIndex(t=>t.group===g.id)+1;
      f.tabs.splice(index,0,...moved.map(t=>({...t,group:g.id})));
    }
    return ordered(f);
  }
  return {colors,parse,filter,guard,change,same,ordered,fail,members};
})();
if(typeof module!=='undefined')module.exports=Core;
