'use strict';
(() => {
  const vscode = acquireVsCodeApi();
  const root = document.getElementById('app');
  const send = (type, data={}) => vscode.postMessage({type,...data});
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className=cls;
    if (text !== undefined) e.textContent=text;
    return e;
  };
  const box=(cls,...items)=>{const e=el('div',cls);e.append(...items);return e;};
  const text=(s,c)=>el('span',c,s);
  function button(id,label,click,cls='') {
    const e=el('button',cls,label);
    e.id=id;
    e.onclick=click;
    return e;
  }
  function svg(name,attrs) {
    const e=document.createElementNS('http://www.w3.org/2000/svg',name);
    for(const key in attrs) e.setAttribute(key,attrs[key]);
    return e;
  }
  function select(id,label,options,value,onchange) {
    const e=el('select');
    e.id=id;
    e.setAttribute('aria-label',label);
    for (const [v,l] of options) e.add(new Option(l,String(v)));
    e.value=String(value);
    e.onchange=()=>onchange(e.value);
    return e;
  }
  const fmt=(s,values)=>s.replace(/\{(\w+)\}/g,(_,k)=>values[k]);
  const digits=id=>String(id).padStart(2,'0');
  const num=id=>'#'+digits(id);
  const eol=n=>n.eol===2?'CRLF':'LF';
  let state, focusNode=false, confirming=null;

  // Each lane reserves all rows crossed by an edge. Overflow keeps explicit
  // parent numbers rather than drawing ambiguous overlapping lines.
  function rail(s) {
    const rows=s.nodes, pos=new Map(), ends=[], edges=[];
    for (const [i,n] of rows.entries()) {
      const p=pos.get(n.parent);
      let lane=p?.lane ?? 0;
      if (lane<0 || (p && ends[lane]!==p.i)) {
        lane=ends.findIndex(last=>last<p.i);
        if(lane<0) lane=ends.length;
      }
      if(lane>=6) lane=-1;
      if(lane>=0) ends[lane]=i;
      if (p && p.lane>=0 && lane>=0) edges.push([p.i,p.lane,i,lane]);
      pos.set(n.id,{i,lane});
    }
    const width=34+Math.max(0,ends.length-1)*18;
    const g=svg('svg',{width,height:rows.length*38,'aria-hidden':true,class:'rail'});
    const x=i=>17+18*i, y=i=>19+38*i;
    for(const [a,l,b,r] of edges) {
      const d='M'+x(l)+' '+y(a)+(l===r?'':' C'+x(l)+' '+(y(a)+16)+' '+x(r)+' '+(y(a)+10)+' '+x(r)+' '+(y(a)+26))+' V'+y(b);
      g.append(svg('path',{d,class:'track c'+(r%3)}));
    }
    for(const n of rows) {
      const {i,lane}=pos.get(n.id);
      if(lane<0) continue;
      const attrs={cx:x(lane),cy:y(i)};
      if(n.id===s.selected) g.append(svg('circle',{...attrs,r:9,class:'ring'}));
      g.append(svg('circle',{...attrs,r:5,class:n.id===s.current?'here':'dot c'+(lane%3)}));
    }
    return g;
  }

  function historyView(s) {
    const {t,nodes}=s;
    const list=el('div','scroll list');
    list.id='list';
    const graph=rail(s);
    const links=el('div','links');
    const jump=id=>{if(id){focusNode=true;send('pick',{id});}};
    const listTitle=el('h2',null,t.nodes);
    const count=text(nodes.length+' / 256','count');
    const toolbar=box('bar',listTitle,count);
    for (const [i,n] of nodes.entries()) {
      const row=button('v'+n.id,'',()=>jump(n.id),'row');
      row.tabIndex=n.id===s.selected?0:-1;
      row.setAttribute('aria-pressed',String(n.id===s.selected));
      const label=n.id===1?t.start:n.preview||t.blank;
      const stamp=new Date(n.time).toTimeString().slice(0,8);
      row.title=[label,n.parent?fmt(t.parent,{id:digits(n.parent)}):'',stamp,eol(n),t.key].filter(Boolean).join('\n');
      row.append(text(num(n.id),'no'),text(label,'snippet'));
      if(n.id===s.current) row.append(text(t.now,'current'));
      if(n.parent && n.parent!==nodes[i-1]?.id) row.append(text('↖ '+num(n.parent),'fork'));
      row.append(text(stamp,'time'));
      row.onkeydown=e=>{
        const next={ArrowUp:nodes[i-1]?.id,ArrowDown:nodes[i+1]?.id,Home:nodes[0].id,
          End:nodes.at(-1).id,ArrowLeft:n.parent,ArrowRight:nodes.find(c=>c.parent===n.id)?.id};
        if(Object.hasOwn(next,e.key)){e.preventDefault();jump(next[e.key]);}
      };
      links.append(row);
    }
    list.append(box('tracks',graph,links));
    return box('history',toolbar,list);
  }

  function compare(s) {
    const {t,nodes,diff}=s;
    const left=nodes.find(n=>n.id===(s.base||s.current));
    const target=nodes.find(n=>n.id===s.selected);
    const baseline=select('base',t.base,[[0,t.now+' '+num(s.current)],...nodes.map(n=>[n.id,num(n.id)])],
      s.base,id=>send('base',{id:Number(id)}));
    const heading=el('label','label',t.source);
    heading.htmlFor='base';
    const arrow=text('→','arrow');
    arrow.setAttribute('aria-label',t.arrow);
    const destination=text(num(target.id),'target');
    destination.title=t.pick;
    const bar=box('bar compare',heading,baseline,arrow,destination);
    const plus=text('+'+diff.add,'plus'), minus=text('−'+diff.del,'minus');
    plus.title=t.add; minus.title=t.del;
    bar.append(box('stats',minus,plus),text(eol(left)+(left.eol===target.eol?'':' → '+eol(target)),'eol'));
    const code=el('div','scroll code');
    code.id='diff';
    code.tabIndex=0;
    code.setAttribute('role','region');
    code.setAttribute('aria-label',t.changes);
    if (!diff.rows.length) code.append(el('p','empty',nodes.length===1?t.empty:t.equal));
    for (const r of diff.rows) {
      const [a,b,c]=r.parts;
      const content=el('code');
      content.append(text(a),el(r.kind===' '?'span':'mark','',b||(!a&&!c?'↵':'')),text(c));
      code.append(box('line '+(r.kind==='+'?'add':r.kind==='-'?'del':'context'),
        text(r.left??'','ln'),text(r.right??'','ln'),text(r.kind,'sign'),content));
    }
    return box('comparison',bar,code);
  }

  function confirm(type) {
    const s=state, t=s.t;
    confirming=type;
    const dialog=el('dialog');
    const body=el('p',null,type==='stop'?t.stopAsk:fmt(t.warn,{file:s.name,id:digits(s.selected)}));
    body.id='question';
    dialog.setAttribute('aria-labelledby','question');
    const cancel=button('cancel',t.cancel,()=>dialog.close());
    const yes=button('accept',type==='stop'?t.clear:t.apply,()=>{
      dialog.close();
      send(type,{version:s.version,current:s.current,selected:s.selected,base:s.base});
    },'primary');
    dialog.onclose=()=>{confirming=null;dialog.remove();};
    dialog.append(body);
    if(type==='restore' && s.diff.limited) dialog.append(el('p','notice',t.limited));
    dialog.append(box('actions',cancel,yes));
    root.append(dialog);
    dialog.showModal();
    cancel.focus();
  }

  function render(s) {
    const {t}=s;
    const moved=confirming==='restore' && s.version!==state?.version;
    if(confirming && !moved && s.version===state?.version) return;
    confirming=null;
    const active=document.activeElement?.id;
    const listY=document.getElementById('list')?.scrollTop || 0;
    const oldDiff=document.getElementById('diff');
    const oldPosition=oldDiff ? [oldDiff.scrollLeft,oldDiff.scrollTop] : [0,0];
    const sameDiff=state && state.selected===s.selected && state.base===s.base && state.current===s.current;
    const reveal=state?.selected!==s.selected || focusNode;
    state=s;
    document.documentElement.lang=s.lang;
    document.title=t.title;
    const language=select('language',t.lang,[['en','English'],['zh-CN','简体中文']],s.lang,lang=>send('locale',{lang}));
    const title=el('h1','filename',s.name);
    title.title=s.name;
    const top=box('top',title,language,button('stop',t.stop,()=>confirm('stop')));
    const middle=box('workspace',historyView(s),compare(s));
    const notices=box('notices');
    notices.setAttribute('role','status');
    if(s.dropped) notices.append(text(fmt(t.trim,{n:s.dropped})));
    if(s.diff.limited) notices.append(text(t.limited));
    if(s.storageError) notices.append(text(t.fail));
    if(s.issue) {
      notices.append(text(fmt(t[s.issue],{file:s.name})));
      if(s.issue==='baseHint') notices.append(button('live',t.live,()=>send('base',{id:0})));
    }
    if(moved || s.problem || s.success) {
      const msg=moved?t.moved:s.problem?t[s.problem]:fmt(t.done,{id:digits(s.success)});
      const close=button('dismiss','×',()=>send('dismiss'));
      close.setAttribute('aria-label',t.close);
      notices.append(box('notice',text(msg),close));
    }
    const restore=button('restore',s.busy?t.busy:fmt(t.restore,{id:digits(s.selected)}),()=>confirm('restore'),'primary');
    restore.disabled=!s.restore;
    const footer=box('footer',text(t.memory,'memory'),restore);
    root.replaceChildren(top,middle,notices,footer);
    const list=document.getElementById('list');
    list.scrollTop=listY;
    const selected=document.getElementById('v'+s.selected);
    if(reveal) selected.scrollIntoView({block:'nearest'});
    if(sameDiff && oldDiff) document.getElementById('diff').scrollTo(...oldPosition);
    if(focusNode) selected.focus({preventScroll:true});
    else if(active) document.getElementById(active)?.focus({preventScroll:true});
    focusNode=false;
  }
  window.addEventListener('message',event=>render(event.data));
  send('ready');
})();
