(() => {
  'use strict';
  if (globalThis.PloverReader) return;
  const exclude = 'a,button,input,form,label,select,option,textarea,output,datalist,fieldset,summary,script,style,noscript,template,iframe,object,embed,canvas,svg,video,audio,code,pre,[contenteditable],[inert],[hidden],[aria-hidden="true"],[role="textbox"],[role="searchbox"],[role="combobox"],[role="button"],[role="link"],[onclick],[tabindex]';
  // Bound the walk before touching the document. Never read form values or HTML.
  function plan(root, rules) {
    const match = Plover.matcher(rules);
    const jobs = [];
    let nodes=0, size=0, total=0, pieces=[], text='';
    function flush() {
      if (text.trim()) {
        const hits=match(text);
        if ((total+=hits.length)>400) throw Error('limit');
        if (hits.length) jobs.push({pieces,hits});
      }
      pieces=[]; text='';
    }
    function walk(el, depth) {
      if (++nodes>16000 || depth>160) throw Error('limit');
      if (el.nodeType===3) {
        if ((size+=el.length)>300000) throw Error('limit');
        pieces.push({node:el, offset:text.length});
        text+=el.data;
        return;
      }
      if (el.nodeType!==1) return;
      if (el.matches(exclude) || el.isContentEditable || el.shadowRoot ||
          (el.localName==='details' && !el.open)) return flush();
      const style=getComputedStyle(el);
      if (style.display==='none' || style.visibility!=='visible' || style.opacity==='0' ||
          style.contentVisibility==='hidden' || style.webkitTextSecurity && style.webkitTextSecurity!=='none') return flush();
      if (el.localName==='br') {
        if (text.endsWith('\n')) flush();
        else text+='\n';
        return;
      }
      const block=!['inline','contents'].includes(style.display);
      if (block) flush();
      for(const child of el.childNodes) walk(child,depth+1);
      if (block) flush();
    }
    if (document.designMode!=='on') walk(root,0);
    flush();
    return jobs;
  }
  const style = (node,props) => {
    for(const [k,v] of Object.entries(props)) node.style.setProperty(k,v,'important');
  };
  function hitButton() {
    const button=document.createElement('button');
    button.type='button';
    button.dataset.ploverHit='';
    style(button,{all:'revert',display:'inline-flex','align-items':'center',gap:'7px',
      'vertical-align':'middle',margin:'2px 4px',padding:'4px 13px',border:'1px solid #9b7cba',
      'border-radius':'7px',font:'600 14px/20px system-ui, sans-serif',cursor:'pointer',
      'min-height':'30px','white-space':'nowrap','box-sizing':'border-box','outline-offset':'3px'});
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    style(svg,{width:'17px',height:'17px',display:'block'});
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d','M3 3l18 18M9 5.6Q15 3 22 12l-3 3.5M5 7Q3 9 2 12q6 9 14 6M9 10a3 3 0 0 0 4 5');
    path.setAttribute('fill','none');
    path.setAttribute('stroke','currentColor');
    path.setAttribute('stroke-width','2');
    path.setAttribute('stroke-linecap','round');
    svg.append(path);
    button.append(svg,document.createTextNode(''));
    return button;
  }
  function create(root, rules, words, update) {
    const jobs=plan(root,rules);
    const entries=[], originals=[];
    let paused=false;
    function report() {
      const hidden=paused?0:entries.filter(item=>!item.open).length;
      update({hidden,total:entries.length,paused});
    }
    function paint(item) {
      const show=paused||item.open;
      for(const part of item.parts) part.cell.data=show?part.text:'';
      const b=item.button;
      b.lang=words.lang;
      b.lastChild.data=show?words.hide:words.reveal;
      b.setAttribute('aria-label',b.lastChild.data+' · '+item.index);
      b.setAttribute('aria-expanded',String(show));
      style(b,{display:paused?'none':'inline-flex',background:show?'#f1e8f7':'linear-gradient(112deg,#492c61,#684787 55%,#4a2a60)',
        color:show?'#49285e':'#fff'});
    }
    function repaint() {entries.forEach(paint);report();}
    function detach() {
      for(const [holder,node] of originals) {
        if(holder.parentNode) holder.replaceWith(node);
      }
    }
    function attach() {
      for(const [holder,node] of originals) {
        if(node.parentNode) node.replaceWith(holder);
      }
    }
    function restore() {
      detach();
      originals.length=0; entries.length=0; paused=false;
    }
    // Each text node is replaced separately. Inline element identity and listeners survive.
    try {
      for(const {pieces,hits} of jobs) {
        const records=hits.map(([a,b])=>{
          const item={a,b,button:hitButton(),parts:[],index:entries.length+1,open:false};
          item.button.addEventListener('click',event=>{
            event.stopPropagation();
            if(paused) return;
            item.open=!item.open; paint(item); report();
          });
          entries.push(item);
          return item;
        });
        for(const {node,offset} of pieces) {
          let cursor=0,holder;
          for(const item of records) {
            if(item.a>=offset+node.length) break;
            if(item.b<=offset || !node.length) continue;
            holder ||= document.createElement('span');
            const a=Math.max(0,item.a-offset), b=Math.min(node.length,item.b-offset);
            if(cursor<a) holder.append(node.data.slice(cursor,a));
            if(!item.parts.length) holder.append(item.button);
            const cell=document.createTextNode('');
            item.parts.push({cell,text:node.data.slice(a,b)});
            holder.append(cell);
            cursor=b;
          }
          if(holder) {
            style(holder,{display:'contents'});
            holder.append(node.data.slice(cursor));
            originals.push([holder,node]);
            node.replaceWith(holder);
          }
        }
      }
      repaint();
    } catch(e) { restore(); throw e; }
    return {
      rules, restore, detach, attach,
      translate(dict){ words=dict; repaint(); },
      pause(){paused=!paused;repaint();},
      cover(){paused=false;entries.forEach(item=>item.open=false);repaint();}
    };
  }
  let session, dock, state, labels;
  function clear() {
    session?.restore(); dock?.remove();
    session=dock=state=undefined;
  }
  function toolbar() {
    dock=document.createElement('div');
    style(dock,{all:'initial',position:'fixed',display:'block',bottom:'24px',left:'50%',
      transform:'translateX(-50%)','z-index':'2147483647',width:'max-content','max-width':'94vw'});
    const shadow=dock.attachShadow({mode:'open'});
    const sheet=new CSSStyleSheet();
    sheet.replaceSync('section{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;background:#2d203c;color:#fff;font:15px/1.4 system-ui,sans-serif;padding:12px 15px;border-radius:16px;box-shadow:0 9px 30px #20052e33}strong{padding:0 12px 0 4px}output{color:#ead7ff;margin-right:14px}button{border:1px solid #826896;background:#453556;color:white;border-radius:7px;font:600 14px system-ui;padding:9px 13px;cursor:pointer}button:last-child{background:#ebd7ff;color:#2d1b3c}button:focus-visible{outline:3px solid #cbdbfa}button:hover{border-color:white}');
    shadow.adoptedStyleSheets=[sheet];
    const bar=document.createElement('section');
    const brand=document.createElement('strong');
    brand.textContent='LXMaskPlover';
    bar.append(brand,document.createElement('output'));
    for(const [name,act] of [['pause',()=>session.pause()],['all',()=>session.cover()],['restore',clear]]) {
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('data-plover-'+name,'');
      button.addEventListener('click',act);
      bar.append(button);
    }
    shadow.append(bar);
    document.body.append(dock);
  }
  function refresh(stats) {
    state=stats;
    if (!stats.total) return;
    if (!dock) toolbar();
    dock.lang=labels.lang;
    const root=dock.shadowRoot;
    root.querySelector('output').textContent=stats.paused?labels.paused:labels.count.replace('{h}',stats.hidden).replace('{n}',stats.total);
    const buttons=root.querySelectorAll('button');
    buttons[0].textContent=stats.paused?labels.resume:labels.pause;
    buttons[1].textContent=labels.all;
    buttons[2].textContent=labels.restore;
  }
  function command(action, rules, dict) {
    if(!/^https?:$/.test(location.protocol)||!document.body) return {error:'restricted'};
    try {
      if(action==='restore') clear();
      if(action==='apply') {
        // Work synchronously before the next paint. If the new scan fails, reinstate
        // the actual old nodes, including each individual reveal and pause choice.
        const previous={labels,state,session};
        session?.detach();
        labels=dict;
        try {
          session=create(document.body,rules,dict,refresh);
        } catch(e) {
          ({labels,state,session}=previous);
          session?.attach();
          if(state) refresh(state);
          return {error:e.message==='limit'?'limit':'failed',state};
        }
        if(!state.total) clear();
      }
      if(action==='translate' && session) { labels=dict; session.translate(dict); }
      return {state,rules:session?.rules};
    } catch(e) {clear();return {error:e.message==='limit'?'limit':'failed'};}
  }
  globalThis.PloverReader={create,command};
})();
