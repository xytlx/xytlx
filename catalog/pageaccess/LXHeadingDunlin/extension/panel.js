(() => {
  'use strict';
  const {icon,element:el,ui}=DunlinUI;
  const {tree,view,output}=DunlinCore;

  globalThis.DunlinPanel=function(root,opts){
    const {t,button:btn,translate}=ui(opts.language);
    const live=!!opts.scan;
    let rows=[],current=-1,folded=new Set(),matches=[],visible=[],format='md',status='',limited=false;
    const box=el('section','panel');
    const top=el('div','cap'), label=el('div','caption'), count=el('span','count');
    label.dataset.t='contents';
    const expand=btn('expand','all','fold',false,()=>{
      folded=folded.size?new Set():new Set(rows.flatMap((r,i)=>r.branch?[i]:[]));render();
    });
    const help=btn('help','help','keyboard',false,()=>{keys.hidden=!keys.hidden;help.setAttribute('aria-expanded',String(!keys.hidden))});
    const keys=el('div','tip'); keys.dataset.t='keys';keys.hidden=true;
    top.append(label,count,help,expand);
    if(live)top.append(btn('refresh','refresh','reload',false,opts.scan));
    else top.append(btn('minimize','hide','hide',false,opts.hide));
    const filter=el('div','search');
    const q=el('input');q.id='query';q.type='text';q.maxLength=500;q.autocomplete='off';q.spellcheck=false;q.dataset.label='search';
    const clear=btn('clear','clear','x',false,()=>{q.value='';render();q.focus()});
    q.addEventListener('input',render);
    filter.append(icon('lens'),q,clear);
    const list=el('nav','rows');list.dataset.label='contents';
    const empty=el('p','message');empty.id='empty';empty.setAttribute('role','status');
    const feedback=el('div','feedback');feedback.setAttribute('role','status');
    const footer=el('div','foot'), controls=el('div','moves');
    const prev=btn('prev','prev','up',true,()=>step(-1)),next=btn('next','next','down',true,()=>step(1));
    const take=btn('export','export','export',true,()=>show(true));take.classList.add('primary');
    controls.append(prev,next);footer.append(controls,take);
    const normal=el('div','normal');normal.append(top,keys,filter,list,empty,feedback,footer);

    const sheet=el('div','sheet'),header=el('div','cap'),caption=el('div','caption');
    caption.dataset.t='export';const back=btn('back','back','left',false,()=>show(false));
    header.append(back,caption);
    const switches=el('div','moves');
    const md=btn('md',null,null,false,()=>{format='md';preview()});md.className='';md.textContent='Markdown';
    const txt=btn('txt','txt',null,true,()=>{format='txt';preview()});
    switches.append(md,txt);
    const result=el('textarea');result.id='result';result.readOnly=true;result.dataset.label='preview';
    const opt=el('label','option'),check=el('input'),checkText=el('span');
    check.id='links';check.type='checkbox';checkText.dataset.t='links';opt.append(check,checkText);opt.hidden=!live;
    check.addEventListener('change',preview);
    const note=el('div','tip'), info=el('div');info.dataset.t='full';
    const detail=el('div');detail.dataset.t=live?'risk':'local';note.append(info,detail);
    const receipt=el('div','feedback');receipt.setAttribute('role','status');
    const actions=el('div','moves');
    const copy=btn('copy','copy','copy',true,async()=>{
      preview();
      try{await navigator.clipboard.writeText(result.value);receipt.textContent=t('copied')}
      catch{result.focus();result.select();receipt.textContent=t('manual')}
    });
    const save=btn('save','save','save',true,()=>{
      preview();
      const a=el('a');a.download='outline.'+format;
      const url=URL.createObjectURL(new Blob([result.value+'\n'],{type:'text/plain;charset=utf-8'}));
      a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
      receipt.textContent=t('saved');
    });
    save.classList.add('primary');actions.append(copy,save);
    sheet.append(header,switches,note,opt,result,receipt,actions);
    box.append(normal,sheet);root.append(box);sheet.hidden=true;
    function preview(){
      const urls=check.checked?opts.links(rows):[];
      result.value=output(rows,format,i=>urls[i]||'');
      md.setAttribute('aria-pressed',String(format==='md'));
      txt.setAttribute('aria-pressed',String(format==='txt'));
      receipt.textContent='';
    }
    function show(on){
      normal.hidden=on;sheet.hidden=!on;
      if(on){preview();back.focus()}else take.focus();
    }
    function tell(key){
      status=key;
      feedback.textContent=[status?t(status):'',limited?t('limited'):''].filter(Boolean).join(' ');
    }
    function mark(index,follow=false){
      if(index<0||!rows[index])return;
      current=index;
      const seq=q.value.trim()?matches:rows.map((r,i)=>i);
      prev.disabled=!seq.some(i=>i<current);next.disabled=!seq.some(i=>i>current);
      for(const b of list.querySelectorAll('[aria-current]'))b.removeAttribute('aria-current');
      let k=current;
      while(k>=0&&!visible.includes(k))k=rows[k].parent;
      const b=list.querySelector('[data-index="'+k+'"]');
      if(b){
        b.setAttribute('aria-current','location');
        if(follow){
          const a=b.getBoundingClientRect(),r=list.getBoundingClientRect();
          if(a.top<r.top||a.bottom>r.bottom)list.scrollTop+=a.top-r.top-r.height/3;
        }
      }
      opts.position?.(current,rows.length);
    }
    function jump(i){
      if(!rows[i])return;
      if(!opts.jump(rows[i]))return tell('changed');
      tell('');
      if(!visible.includes(i)&&!q.value.trim()){
        for(let k=rows[i].parent;k>=0;k=rows[k].parent)folded.delete(k);
        render();
      }
      mark(i,true);
    }
    function step(delta){
      const seq=q.value.trim()?matches:rows.map((r,i)=>i);
      jump(delta>0?seq.find(i=>i>current):seq.findLast(i=>i<current));
    }
    function render(){
      const query=q.value.trim().toLowerCase();
      visible=view(rows,folded,query);
      matches=visible.filter(i=>rows[i].title.toLowerCase().includes(query));
      clear.hidden=!q.value;
      count.textContent=query?matches.length+' / '+rows.length:String(rows.length);
      expand.disabled=!!query||!rows.some(r=>r.branch);
      expand.dataset.label=folded.size?'expand':'all';
      expand.setAttribute('aria-label',expand.title=t(expand.dataset.label));
      expand.replaceChildren(icon(folded.size?'unfold':'fold'));
      empty.hidden=visible.length>0;empty.textContent=t(rows.length?'none':'empty');
      list.hidden=!visible.length;
      prev.disabled=next.disabled=take.disabled=!rows.length;
      const group=document.createDocumentFragment();
      for(const i of visible){
        const r=rows[i], row=el('div','row level'+r.depth);
        const space=el('span','tick');
        if(r.branch){
          const closed=!query&&folded.has(i);
          const fold=btn('',null,closed?'right':'down',false,()=>{
            if(closed)folded.delete(i);else folded.add(i);
            render();list.querySelector('[data-fold="'+i+'"]')?.focus({preventScroll:true});
          });
          fold.classList.add('fold');fold.dataset.fold=i;fold.disabled=!!query;
          fold.setAttribute('aria-expanded',String(!closed));
          fold.setAttribute('aria-label',t(closed?'open':'collapse')+' '+r.title);
          row.append(fold);
        }else{space.append(icon('dash'));row.append(space)}
        const b=btn('',null,null,false,()=>jump(i));
        b.className='jump';b.dataset.index=i;b.textContent=r.title;b.title=r.title;b.dir='auto';
        const num=el('span','number',String(i+1).padStart(2,'0'));num.setAttribute('aria-hidden','true');
        row.append(b,num);group.append(row);
      }
      const offset=list.scrollTop;list.replaceChildren(group);list.scrollTop=offset;
      if(rows.length)mark(current);
    }
    function language(value){
      translate(box,value);q.placeholder=t('search');render();tell(status);
      if(!sheet.hidden)receipt.textContent='';
    }
    function set(items,at=0,keep=false,truncated=false){
      limited=truncated;
      const was=new Set([...folded].map(i=>rows[i]?.node));folded=new Set();
      rows=tree(items);current=at;
      if(keep)rows.forEach((r,i)=>{if(was.has(r.node)&&r.branch)folded.add(i)});
      else{q.value='';list.scrollTop=0}
      if(!sheet.hidden){if(keep)preview();else show(false)}
      render();mark(at,true);tell(keep?'scanned':'');
    }
    box.addEventListener('keydown',e=>{
      const key=e.key;
      if(key==='Escape'){
        if(!sheet.hidden)show(false);
        else if(q.value){q.value='';render();q.focus()}
        else if(!keys.hidden){keys.hidden=true;help.setAttribute('aria-expanded','false')}
        else opts.hide();
      }else if(sheet.hidden&&e.altKey&&['ArrowDown','ArrowUp'].includes(key))step(key==='ArrowDown'?1:-1);
      else if(e.target===q&&key==='Enter'){
        const pick=matches.includes(current)?matches[(matches.indexOf(current)+(e.shiftKey?-1:1)+matches.length)%matches.length]:matches[0];
        jump(pick);
      }else return;
      e.preventDefault();e.stopPropagation();
    });
    language(opts.language);
    return {mark,set,language,tell,get current(){return current},focus:()=>q.focus({preventScroll:true})};
  };
})();
