(() => {
  'use strict';
  const paths={
    preview:'M3 5h18v14H3z M7 10l2 2-2 2m5 0h4',
    source:'M5 3h10l4 4v14H5z M14 3v5h5M9 12h6m-6 4h4',
    copy:'M9 9h11v12H9zM15 6V3H4v12h2',
    focus:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    shrink:'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
    close:'M6 6l12 12M6 18 18 6',bigger:'M5 12h14M12 5v14',smaller:'M5 12h14',
    switchSide:'M3 4h18v16H3zM12 4v16M6 12h3m6 0h3',
    save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    sample:'M5 5v5h5M5 10a8 8 0 1 1 1 7',
    clear:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
    open:'M3 18V5h7l2 3h8v3M3 19l3-8h16l-3 8Z',
    setup:'M4 4h6a2.6 2.6 0 1 1 5 0h5v6a2.6 2.6 0 1 1 0 5v5h-6a2.6 2.6 0 1 0-5 0H4v-6a2.6 2.6 0 1 0 0-5Z',
    numbers:'M5 8l1-1v4m-1 4 2-1v1l-2 2h2M11 8h9m-9 8h9',
    wrap:'M3 6h17M3 11h14a3 3 0 0 1 0 6h-5m3-3-3 3 3 3M3 17h4',
    contrast:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 3v18M15 5v14M18 7v10',
    local:'M12 2l8 4v6q0 6-8 10-8-4-8-10V6zM8 12l3 3 5-6',
    copied:'m4 12 5 5L20 6', step3:'M3 5h18v14H3zM3 9h18m-6 5h3m-12 0h3',step2:'M6 8h12a4 4 0 0 1 0 8H6a4 4 0 0 1 0-8M16 12h2',
    step4:'M4 3l6 17 3-7 7-3Z M14 14l6 6'
  };
  function el(tag,cls='',text=''){
    const e=document.createElement(tag);if(cls)e.className=cls;
    if(text)e.textContent=text;
    return e;
  }
  function icon(name) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    p.setAttribute('d',paths[name]);svg.append(p);return svg;
  }
  const {lex,language}=LXCC;
  function ui(languageCode,write){
    let lang=languageCode==='zh-CN'?'zh-CN':'en';
    const t=(key,n)=>LXStrings[lang][key].replace('{n}',n);
    const labels=new Set();
    function bind(e,key,attr){
      const apply=()=>{if(attr)e.setAttribute(attr,t(key));else e.textContent=t(key);};
      labels.add(apply);apply();return e;
    }
    const sync=next=>{lang=next==='zh-CN'?'zh-CN':'en';for(const fn of labels)fn();};
    function button(id,name=id,small=false,cls=''){
      const e=el('button',cls);e.type='button';e.id=id;
      if(paths[name])e.append(icon(name));
      if(!small)e.append(bind(el('span'),name));
      else {bind(e,name,'aria-label');bind(e,name,'title');}
      return e;
    }
    function locales(){
      const box=bind(el('div','langs'),'lang','aria-label');box.setAttribute('role','group');
      for(const [id,code,label] of [['en','en','English'],['zh','zh-CN','简体中文']]){
        const b=el('button','',label);b.id=id;b.lang=code;b.type='button';
        labels.add(()=>b.setAttribute('aria-pressed',String(code===lang)));
        b.onclick=async event=>{if(event.isTrusted){sync(code);await write(code);}};
        box.append(b);
      }
      return box;
    }
    return {t,labels,bind,button,locales,sync,get lang(){return lang;}};
  }
  function listing(b,options){
    const pre=el('pre','listing'+(options.numbers?' numbered':'')+(options.wrap?' wrapped':''));
    pre.style.fontSize=options.size+'px';
    let row=el('span','row');
    pre.append(row);
    let count=1;
    for(const [kind,token] of lex(b.text,language(b))){
      const pieces=token.split('\n');
      for(let i=0;i<pieces.length;i++){
        if(i){row=el('span','row');pre.append('\n',row);count++;}
        if(pieces[i])row.append(kind?el('span',kind,pieces[i]):pieces[i]);
      }
    }
    pre.style.setProperty('--digits',Math.max(2,String(count).length)+'ch');
    return pre;
  }
  function reader(u,mount,opts={}){
    const {labels,t,bind,button}=u;
    const panel=el('section','reader'+(opts.close?' page':''));
    const state={numbers:true,wrap:true,contrast:false,size:17};
    const head=el('div','rhead'),title=el('h2');
    title.append(icon('preview'),opts.close?'LXColorChanter':bind(el('span'),'preview'));
    head.append(title);
    if(opts.close)head.append(u.locales());
    const copy=button('copy'),expand=button('focus','focus',true);
    head.append(copy);
    let full=false;
    function maximize(on){
      full=on;panel.classList.toggle('full',on);opts.expand?.(on);
      expand.replaceChildren(icon(on?'shrink':'focus'));
      expand.title=t(on?'shrink':'focus');expand.setAttribute('aria-label',expand.title);
    }
    expand.onclick=()=>maximize(!full);head.append(expand);
    if(opts.close){
      const side=button('side','switchSide',true),close=button('close','close',true);
      side.onclick=()=>panel.classList.toggle('left');close.onclick=opts.close;
      head.append(side,close);
    }
    const tabs=bind(el('div','tabs'),'blocks','aria-label');tabs.setAttribute('role','group');
    const stage=bind(el('div','stage'),'preview','aria-label');stage.tabIndex=0;stage.setAttribute('role','region');
    const controls=el('div','controls');
    const select=bind(el('select'),'syntax','aria-label');select.id='syntax';
    function name(k){return ({js:'JavaScript',py:'Python',sql:'SQL'})[k]||t('plain');}
    for(const key of ['auto','js','py','sql','plain']){
      const o=el('option');o.value=key;select.append(o);
    }
    const scale=el('div','scale'),num=el('span');
    const less=button('smaller','smaller',true),more=button('bigger','bigger',true);
    scale.append(less,num,more);
    controls.append(select,scale);
    const toggles={};
    for(const id of ['numbers','wrap','contrast']){
      const b=button(id);toggles[id]=b;controls.append(b);
      b.onclick=()=>{state[id]=!state[id];redraw(false);};
    }
    less.onclick=()=>{state.size=Math.max(12,state.size-1);redraw(false);};
    more.onclick=()=>{state.size=Math.min(28,state.size+1);redraw(false);};
    const foot=el('div','rfoot'),legend=el('div','legend'),count=el('span');
    for(const id of ['keyword','string','number','comment','call'])legend.append(bind(el('span',id),id));
    foot.append(legend,count);
    const toast=el('div','notice');toast.setAttribute('role','status');
    panel.append(head,tabs,controls,stage,foot,toast);mount.append(panel);
    let blocks=[],index=0,message='empty',timer,warning='';
    function notify(key){
      clearTimeout(timer);warning=key;toast.textContent=t(key);
      timer=setTimeout(()=>{toast.textContent='';warning='';},3200);
    }
    copy.onclick=async event=>{
      if(!event.isTrusted||!blocks.length)return;
      try {await navigator.clipboard.writeText(blocks[index].text);notify('copied');}
      catch {notify('copyFail');}
    };
    select.onchange=()=>{blocks[index].choice=select.value;redraw();};
    function redraw(rebuild=true){
      const b=blocks[index];
      panel.lang=u.lang;
      panel.classList.toggle('high',state.contrast);
      num.textContent=state.size+' px';less.disabled=state.size<=12;more.disabled=state.size>=28;
      for(const id in toggles)toggles[id].setAttribute('aria-pressed',String(state[id]));
      copy.disabled=!b; controls.hidden=foot.hidden=tabs.hidden=!b;
      maximize(full);
      if(warning)toast.textContent=t(warning);
      if(!b){stage.replaceChildren(el('p','empty',t(message)));return;}
      for(let i=0;i<blocks.length;i++){
        const k=language(blocks[i]),tab=tabs.children[i];
        tab.setAttribute('aria-pressed',String(i===index));
        tab.setAttribute('aria-label',t('part',i+1)+' · '+name(k));
        tab.replaceChildren(el('span','ordinal',String(i+1).padStart(2,'0')),name(k));
      }
      for(const o of select.options)o.textContent=o.value==='auto'?t('auto')+' · '+name(b.lang):name(o.value);
      select.value=b.choice||'auto';
      if(rebuild){stage.replaceChildren(listing(b,state));stage.scrollTo(0,0);}
      else{
        const pre=stage.firstChild;
        pre.classList.toggle('wrapped',state.wrap);pre.classList.toggle('numbered',state.numbers);
        pre.style.fontSize=state.size+'px';
      }
      const lines=stage.firstChild.childElementCount;
      count.textContent=t(lines===1?'single':'lines',lines);
    }
    labels.add(()=>redraw(false));
    function set(next,reason='empty',keep=false){
      const prev=blocks;
      if(keep)next.forEach((b,i)=>{if(prev[i])b.choice=prev[i].choice;});
      index=keep?Math.max(0,Math.min(index,next.length-1)):0;
      blocks=next;message=reason;
      tabs.replaceChildren();
      next.forEach((b,i)=>{
        const tab=el('button','blockTab');tab.type='button';
        tab.onclick=()=>{index=i;redraw();opts.jump?.(b);};
        tabs.append(tab);
      });
      redraw();
      if(index)tabs.scrollLeft=tabs.children[index].offsetLeft-tabs.children[0].offsetLeft;
    }
    function escape(e){
      if(e.key!=='Escape')return;
      if(full){maximize(false);expand.focus();}
      else if(opts.close)opts.close();
    }
    panel.addEventListener('keydown',escape);
    return {panel,set,state,notify,name,escape,get blocks(){return blocks;}};
  }
  Object.assign(LXCC,{ui,icon,el,reader,listing});
})();
