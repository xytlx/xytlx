(() => {
  const $=id=>document.getElementById(id);
  const sides=['left','right'], langs=['en','zh-CN'], storeKey='LXOrderSorrel.lang';
  const tabs=['changes','ignored','normalized'];
  const sample=[
'{\n  "project": "Atlas",\n  "access": {\n    "roles": ["read", "write", "read"],\n    "limit": 9007199254740993,\n    "region": "eu-west"\n  },\n  "active": true,\n  "note": null\n}',
'{\n  "project": "Atlas",\n  "access": {\n    "region": "eu-west",\n    "roles": ["write", "read", "read"],\n    "limit": 9007199254740994\n  },\n  "active": "true"\n}'];
  const icons={
    search:'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14m5 12 6 6',
    plus:'M12 4v16M4 12h16',close:'M6 6l12 12M18 6 6 18',
    help:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M9 9a3 3 0 1 1 5 2.2c-1.3 1-2 1.3-2 2.6m0 3h.01',
    moon:'M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z',
    sun:'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    folder:'M3 18V6a1 1 0 0 1 1-1h6l2 2h7a1 1 0 0 1 1 1v2M3 19l3-8h16l-3 8Z',
    rules:'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    shuffle:'M3 6h3c5 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 2-1 4-3m4-6c2-2 2-3 4-3h3m-3 3 3-3-3-3',
    shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM8.8 11.5l2 2 4.5-5',
    braces:'M9 3H7q-2 0-2 2v5l-2 2 2 2v5q0 2 2 2h2m6-18h2q2 0 2 2v5l2 2-2 2v5q0 2-2 2h-2',
    sample:'M4 3h12l4 4v14H4ZM15 3v5h5M8 12h8m-8 4h5',
    compare:'M3 7h17m-5-5 5 5-5 5m6 5H4m5-5-5 5 5 5',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    down:'M6 9l6 6 6-6',check:'M4 12l5 5L20 6',
    pass:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M7 12l3 3 6-6',
    diff:'M6 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4m0 4v9m0 0a2 2 0 1 0 0 4 2 2 0 1 0 0-4M18 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4m0 4v9m0 0a2 2 0 1 0 0 4 2 2 0 1 0 0-4M6 11h12',
    warning:'M12 3 2 21h20ZM12 9v5m0 3h.01'
  };
  const icon=name=>{
    const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true})) s.setAttribute(k,v);
    p.setAttribute('d',icons[name]);s.append(p);return s;
  };
  function el(tag,cls='',txt=''){
    const n=document.createElement(tag); n.className=cls;n.textContent=txt;return n;
  }
  function button(text,fn,cls=''){
    const b=el('button',cls,text); b.onclick=fn;return b;
  }
  let lang='en', rules=[], report, problem, state='start', source=[false,false], pending, version=0;
  let tab='changes',page=0,expanded=-1;
  try{if(localStorage.getItem(storeKey)==='zh-CN')lang='zh-CN';}catch{}
  const t=k=>labels[lang][k];
  const root=p=>p===''?t('root')+' ""':p;
  document.querySelectorAll('[data-symbol]').forEach(e=>e.append(icon(e.dataset.symbol)));
  document.querySelectorAll('[data-close]').forEach(e=>e.onclick=()=>e.closest('dialog').close());
  function language(next,save=false){
    lang=langs.includes(next)?next:'en';
    if(save)try{localStorage.setItem(storeKey,lang);}catch{}
    document.documentElement.lang=lang;
    document.title='LXOrderSorrel · '+t('title');
    for(const e of document.querySelectorAll('[data-i]')) e.textContent=t(e.dataset.i);
    for(const e of document.querySelectorAll('[data-title]')){
      e.title=t(e.dataset.title); e.setAttribute('aria-label',e.title);
    }
    for(const e of document.querySelectorAll('[data-ph]')) e.placeholder=t(e.dataset.ph);
    for(const e of document.querySelectorAll('[data-icon]')){
      e.querySelector(':scope > svg')?.remove(); e.prepend(icon(e.dataset.icon));
    }
    sides.forEach((s,i)=>{
      $(s+'Open').setAttribute('aria-label',t('open')+' '+(i?'B':'A'));
      $(i?'zh':'en').setAttribute('aria-pressed',String(lang===langs[i]));
    });
    render();
    if($('rules').open) showChoices();
    if($('picker').open) matches();
  }
  $('en').onclick=()=>language('en',true);
  $('zh').onclick=()=>language('zh-CN',true);
  window.addEventListener('storage',e=>{if(e.key===storeKey)language(e.newValue);});
  $('theme').onclick=()=>{
    const theme=document.body.classList.toggle('dark')?'sun':'moon';
    $('theme').dataset.icon=theme; $('theme').replaceChildren(icon(theme));
  };
  $('help').onclick=()=>$('guide').showModal();

  // Layer plain text spans behind native textareas. Large inputs use the plain editor.
  function sync(side){
    const data=$(side),paper=$(side+'Paper');
    paper.scrollTop=data.scrollTop;paper.scrollLeft=data.scrollLeft;
  }
  function position(text,offset){
    const rows=text.slice(0,offset).split('\n');
    return [rows.length,rows.at(-1).length+1];
  }
  function paint(side){
    const text=$(side).value,paper=$(side+'Paper'),lines=text.split('\n');
    const plain=text.length>32000||lines.length>800||lines.some(l=>l.length>2500);
    paper.parentElement.classList.toggle('large',plain);
    paper.replaceChildren();
    if(plain)return;
    const offsets=new Set((report?.differences||[]).map(d=>d[side+'Offset']));
    let start=0;
    const token=/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/g;
    lines.forEach((line,i)=>{
      const row=el('span','ln');
      row.dataset.line=i+1;
      let end=0;
      for(const m of line.matchAll(token)){
        const pos=m.index+m[0].length;
        const cls=m[0][0]!=='"'?'lit':/^\s*:/.test(line.slice(pos))?'key':'str';
        row.append(line.slice(end,m.index),el('span',cls,m[0]));
        end=pos;
      }
      row.append(line.slice(end));
      for(let j=start;j<start+line.length;j++)if(offsets.has(j)){row.classList.add('mark');break;}
      start+=line.length+1;
      paper.append(row);
    });
    sync(side);
  }
  function describe(e){
    let prefix='';
    if(e.side){
      const [l,c]=position($(e.side).value,e.at||0);
      prefix=t(e.side)+' · '+t('line')+' '+l+' · '+t('column')+' '+c+' — ';
    }else if(e.rule>=0) prefix=t('rule')+' '+(e.rule+1)+' — ';
    return prefix+(t(e.code)||t('invalid'));
  }
  function render(){
    const both=source.every(Boolean), mixed=!both&&source.some(Boolean);
    $('source').textContent=t(both?'sample':mixed?'mixed':'custom');
    $('source').classList.toggle('own',!both&&!mixed);
    $('sample').hidden=both;
    $('scope').textContent=t(rules.length?'bags':'strict');
    $('chips').replaceChildren();
    for(const p of rules.slice(0,2)){
      const tag=el('code','',root(p));tag.title=tag.textContent;$('chips').append(tag);
    }
    if(rules.length>2)$('chips').append(el('b','','+'+(rules.length-2)));
    $('error').hidden=!problem;
    if(problem)$('error').replaceChildren(icon('warning'),describe(problem));
    $('notice').hidden=!!(problem||report);
    $('notice').textContent=t(state);
    $('compare').setAttribute('aria-busy',String(state==='busy'));
    $('report').hidden=!report;
    $('hint').textContent=t(report?'inspectHint':'ruleNotes');
    if(report) showReport();
  }
  function invalidate(next='pending'){
    version++;report=null;problem=null;state=next;
    expanded=-1;page=0;tab='changes';
    sides.forEach(paint);render();
  }
  function locate(side,offset){
    const input=$(side);
    input.focus();
    input.setSelectionRange(offset,offset);
    const [line,col]=position(input.value,offset);
    input.scrollTop=Math.max(0,(line-4)*parseFloat(getComputedStyle(input).lineHeight));
    input.scrollLeft=Math.max(0,(col-12)*9);
    sync(side);
  }
  function run(){
    invalidate('busy');
    const ticket=version;
    requestAnimationFrame(()=>setTimeout(()=>{
      if(ticket!==version)return;
      state='pending';
      try{report=OrderSorrel.compare($('left').value,$('right').value,rules);}
      catch(e){problem=e;if(e.side)locate(e.side,e.at);}
      sides.forEach(paint);render();
    },16));
  }
  $('compare').onclick=run;

  function protect(needsConfirm,action){
    if(!needsConfirm)return action();
    pending=action; $('replaceBox').showModal();
  }
  $('confirm').onclick=()=>{$('replaceBox').close();pending?.();pending=null;};
  function reset(useSample){
    source=[useSample,useSample];rules=useSample?['/access/roles']:[];
    sides.forEach((s,i)=>{
      $(s).value=useSample?sample[i]:'';
      $(s+'Name').textContent='';$(s+'Name').title='';
    });
    if(useSample)run();else{invalidate('start');$('left').focus();}
  }
  const ownInput=()=>sides.some((s,i)=>!source[i]&&$(s).value!=='');
  $('sample').onclick=()=>protect(ownInput(),()=>reset(true));
  $('newPair').onclick=()=>protect(ownInput(),()=>reset(false));
  sides.forEach((s,i)=>{
    const input=$(s), file=$(i?'fileRight':'fileLeft');
    function edit(name=''){
      if(source[i])rules=[];
      source[i]=false;
      $(s+'Name').textContent=name;$(s+'Name').title=name;
      invalidate();
    }
    input.oninput=()=>edit();input.onscroll=()=>sync(s);
    $(s+'Open').onclick=()=>file.click();
    file.onchange=async()=>{
      const f=file.files[0];file.value='';if(!f)return;
      const ticket=++version;
      $('notice').hidden=false;$('notice').textContent=t('loading');
      try{
        if(f.size>1048576)throw {code:'fileTooLarge'};
        const value=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
        if(value.length>OrderSorrel.limit)throw {code:'size'};
        if(version!==ticket)return;
        render();
        protect(!source[i]&&!!input.value,()=>{input.value=value;edit(f.name);});
      }catch(e){
        if(version!==ticket)return;
        invalidate();problem={code:typeof e.code==='string'?e.code:'fileError'};render();
      }
    };
  });

  function save(name,value){
    const a=el('a');
    a.download='LXOrderSorrel-'+name+'.json';
    a.href=URL.createObjectURL(new Blob([value+'\n'],{type:'application/json'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  $('export').onclick=()=>{
    if(report)save('report',JSON.stringify({...report,summary:t(report.equivalent?'equal':'different')},null,2));
  };
  function pretty(json){
    let depth=0;
    const line=()=>'\n'+'  '.repeat(depth);
    return json.replace(/"(?:[^"\\]|\\.)*"|\{\}|\[\]|[[\]{},:]/g,v=>{
      if(v==='['||v==='{'){depth++;return v+line();}
      if(v===']'||v==='}'){depth--;return line()+v;}
      return v===','?','+line():v===':'?': ':v;
    });
  }
  function showNorm(){
    const area=$('norm').querySelector('.normCols');area.replaceChildren();
    sides.forEach((s,i)=>{
      const box=el('div'),heading=el('div','subheading');
      const text=report.normalized[s];
      heading.append(el('strong','',(i?'B · ':'A · ')+t(i?'next':'base')),
        button(t('download'),()=>save(s,text)));
      const pre=el('pre','',pretty(text));pre.tabIndex=0;
      box.append(heading,pre);area.append(box);
    });
  }
  function showDetail(d){
    const area=el('div','detail'),cols=el('div','normCols');
    if(d.kind==='keys'||d.kind==='order') area.append(el('p','',t(d.kind==='keys'?'keysNote':'arrayNote')));
    for(const [i,s] of sides.entries()){
      const box=el('div'),heading=el('div','subheading');
      const path=d[s+'Pointer'],v=d[s]??t('missing');
      heading.append(el('code','',(i?'B':'A')+' · '+(path===null?t('missing'):JSON.stringify(path))));
      if(path!==null) heading.append(button(t('toSource'),()=>locate(s,d[s+'Offset'])));
      const pre=el('pre','',v);pre.tabIndex=0;
      box.append(heading,pre);cols.append(box);
    }
    area.append(cols);return area;
  }
  const perPage=40;
  function showReport(){
    const pass=report.equivalent;
    $('verdict').replaceChildren(icon(pass?'pass':'diff'),t(pass?'equal':'different'));
    $('verdict').classList.toggle('pass',pass);
    for(const key of tabs) $(key).setAttribute('aria-pressed',String(tab===key));
    $('changes').querySelector('b').textContent=report.differences.length;
    $('ignored').querySelector('b').textContent=report.ignored.length;
    $('tree').hidden=tab==='normalized';$('norm').hidden=!$('tree').hidden;
    if(tab==='normalized')return showNorm();
    const ignored=tab==='ignored', data=ignored?report.ignored:report.differences;
    $('rows').replaceChildren();
    const start=page*perPage,end=Math.min(start+perPage,data.length);
    $('pages').hidden=data.length<=perPage;
    $('range').textContent=(start+1)+'–'+end+' / '+data.length;
    $('prev').disabled=!page;$('more').disabled=end===data.length;
    if(!data.length)$('rows').append(el('div','empty',t(ignored?'noIgnored':'none')));
    for(let i=start;i<end;i++){
      const d=data[i],container=el('div','entry'),row=el('button','grid row');
      const pointer=root(d.pointer);
      const label=el('code','path',pointer);label.title=pointer;
      row.append(label);
      for(const [n,s] of sides.entries()){
        const val=d[s]??t('missing');
        row.append(el('code','val'+(n?' b':''),val.slice(0,220)+(val.length>220?'…':'')));
      }
      const reason=el('div','reason');
      reason.append(el('span',ignored?'ignored':d.kind,t(d.kind)),icon('down'));
      row.append(reason);row.setAttribute('aria-expanded',String(expanded===i));
      row.title=t('detail');row.onclick=()=>{
        expanded=expanded===i?-1:i;showReport();
        $('rows').children[i-start].firstChild.focus({preventScroll:true});
      };
      container.append(row);
      if(expanded===i)container.append(showDetail(d));
      $('rows').append(container);
    }
  }
  tabs.forEach(key=>$(key).onclick=()=>{tab=key;page=0;expanded=-1;showReport();});
  function pageBy(n){page+=n;expanded=-1;showReport();$('rows').querySelector('button')?.focus();}
  $('prev').onclick=()=>pageBy(-1);$('more').onclick=()=>pageBy(1);

  let available=[],draft=new Set(),paths=[];
  function showChoices(){
    const term=$('filter').value.toLowerCase();
    const filtered=paths.filter(p=>root(p).toLowerCase().includes(term));
    const choices=$('choices');choices.replaceChildren();
    if(!filtered.length)choices.append(el('p','',t(term?'noMatch':'noArrays')));
    const count=()=>{$('picked').textContent=t('picked')+' · '+draft.size;};
    count();
    let pageEnd=0;
    function fill(){
      const until=Math.min(filtered.length,pageEnd+100);
      for(;pageEnd<until;pageEnd++){
        const p=filtered[pageEnd], label=el('label'),check=el('input');
        check.type='checkbox';check.checked=draft.has(p);
        check.onchange=()=>{
          if(check.checked)draft.add(p);else draft.delete(p);
          $('ruleError').hidden=true;count();
        };
        label.append(check,el('code','',root(p)));
        if(!available.includes(p)) label.append(el('small','',t('stale')));
        choices.append(label);
      }
      if(pageEnd<filtered.length){
        const more=button(t('nextPage'),()=>{more.remove();fill();});choices.append(more);
      }
    }
    fill();
  }
  $('editRules').onclick=()=>{
    try{
      available=OrderSorrel.arrays($('left').value,$('right').value);
    }catch(e){
      problem=e;render();if(e.side)locate(e.side,e.at);return;
    }
    draft=new Set(rules);
    paths=[...new Set([...rules,...available])];
    $('filter').value='';$('ruleError').hidden=true;
    showChoices();$('rules').showModal();
  };
  $('filter').oninput=showChoices;
  $('apply').onclick=()=>{
    const next=[...draft];
    try{
      OrderSorrel.compare($('left').value,$('right').value,next);
    }catch(e){
      $('ruleError').hidden=false;
      $('ruleError').textContent=describe(e);$('ruleError').scrollIntoView({block:'nearest'});return;
    }
    rules=next;$('rules').close();run();
  };

  const shortcuts=['compare','left','right','leftOpen','rightOpen','editRules','newPair','sample',
    'changes','ignored','normalized','export','help','theme','en','zh'];
  let active=0;
  function matches(){
    const area=$('matches'),term=$('query').value.trim().toLowerCase();
    active=0;area.replaceChildren();
    for(const key of shortcuts){
      const node=$(key);
      if(!node.getClientRects().length)continue;
      const label=sides.includes(key)?t(key):node.getAttribute('aria-label')||node.textContent;
      if(!label.toLowerCase().includes(term))continue;
      area.append(button(label,()=>{$('picker').close();node.focus();}));
    }
    if(!area.firstChild)area.append(el('p','',t('noAction')));
    else area.firstChild.classList.add('current');
  }
  $('query').oninput=matches;
  $('query').onkeydown=e=>{
    const list=$('matches').querySelectorAll('button');
    if(!list.length)return;
    if(e.key==='Enter'){e.preventDefault();list[active].click();}
    else if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();list[active].classList.remove('current');
      active=(active+list.length+(e.key==='ArrowDown'?1:-1))%list.length;
      list[active].classList.add('current');list[active].scrollIntoView({block:'nearest'});
    }
  };
  $('find').onclick=()=>{$('query').value='';matches();$('picker').showModal();$('query').focus();};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&$('picker').open){e.preventDefault();$('picker').close();return;}
    if(document.querySelector('dialog[open]'))return;
    if(e.altKey&&(e.code==='Slash'||e.key==='/')){e.preventDefault();$('find').onclick();}
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run();}
  });
  language(lang);reset(true);
})();
