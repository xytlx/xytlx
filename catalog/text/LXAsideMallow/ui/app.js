(() => {
  const $=id=>document.getElementById(id);
  const el=(tag,cls,content)=>{
    const node=document.createElement(tag);
    if(cls) node.className=cls;
    if(content!==undefined) node.textContent=content;
    return node;
  };
  const paths={
    shield:'M12 3 4 6v6q1 6 8 9 7-3 8-9V6Z M9 12l2 2 4-4',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3l-1 1v1m0 3h.1',
    page:'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h4',
    sample:'M3 6h13v15H3z M8 3h13v13 M7 11h5 M7 15h3',
    clear:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
    open:'M3 17V5h7l2 3h8v3 M3 19l3-8h16l-3 8z',
    eye:'M2 12Q12-4 22 12 12 28 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    code:'m7 6-5 6 5 6 M17 6l5 6-5 6 M14 4l-4 16',
    alert:'M12 3 2 20h20z M12 9v5m0 3h.1',
    copy:'M9 9h12v12H9z M15 6V3H3v12h3',
    check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6',
    list:'M3 4h4v4H3z M3 15h4v4H3z M11 6h10 M11 17h10',
    report:'M5 3h11l3 3v15H5z M9 16v-3 M12 16V8 M15 16v-5',
    download:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
    close:'m6 6 12 12 M6 18 18 6',
    note:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5 M12 7.5h.1',
    tip:'M9 17q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4z M10 21h4 M12 17v-6m-2-1 2 2 2-2'
  };
  function icon(key){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',paths[key]);
    svg.append(path);
    return svg;
  }
  document.querySelectorAll('[data-icon]').forEach(n=>n.prepend(icon(n.dataset.icon)));
  const sample=[
    '# Coastal field notes','',
    '> [!NOTE]','> Survey window: 08:00–10:30 at low tide.','',
    '> [!tip]+ Camera settings','> Use a polarizing filter to cut glare.','',
    '!!! warning "Incoming tide"','    Leave the outer reef by 10:15.'
  ].join('\n');
  const names={github:'GitHub',obsidian:'Obsidian',mkdocs:'MkDocs'};
  const key='LXAsideMallow.lang',src=$('src');
  let lang='en', raw=sample, filename='',isSample=true, target='mkdocs',ids, result,view='preview',timer;
  try{if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'}catch{}
  const t=(k,a,b)=>messages[lang][k].replace('{a}',()=>a).replace('{b}',()=>b);
  const press=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
  const split=s=>s.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
  const display=s=>s.replace(/\r\n?/g,'\n');
  function status(text,hold=false){
    clearTimeout(timer);
    $('status').textContent=text;
    $('status').hidden=!text;
    if(!hold) timer=setTimeout(()=>$('status').hidden=true,4200);
  }
  function translate(){
    document.documentElement.lang=lang;
    document.title='LXAsideMallow · '+t('heading');
    document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
    document.querySelectorAll('[data-label]').forEach(n=>n.setAttribute('aria-label',t(n.dataset.label)));
    press('en',lang==='en');
    press('zh',lang==='zh-CN');
    src.placeholder=t('placeholder');
    $('query').placeholder=t('find');
    status('');
    render();
  }
  function setView(id){
    view=id;
    for(const [tab,panel] of [['preview','proof'],['markdown','output'],['losses','issues']]){
      press(tab,tab===view);
      $(panel).hidden=tab!==view;
    }
    $('viewNote').textContent=t(({preview:'approx',markdown:'exact',losses:'issueNote'})[id]);
  }
  function syntax(b){
    const dest=b.changed?target:b.source;
    const type=b.toType||b.type;
    if(dest==='mkdocs') return (b.fold==='+'?'???+':b.fold==='-'?'???':'!!!')+' '+type;
    return '> [!'+type+']'+(dest==='github'?'':b.fold);
  }
  function tone(type){
    if(/^(tip|success|hint|check)$/i.test(type)) return 'tip';
    if(/^(warning|important|attention|caution|danger|error|bug|failure)$/i.test(type)) return 'warning';
    return 'note';
  }
  function label(b){
    const type=b.type.toLowerCase();
    return b.title || (['note','tip','warning'].includes(type)?t(type):b.type);
  }
  // Only text nodes receive document data. The proof illustrates blocks, not general HTML.
  function proof(){
    const out=$('proof'), lines=split(result.markdown);
    out.replaceChildren();
    if(!raw){out.append(el('p','empty',t('noText')));return}
    let analyzed;
    try{analyzed=AsideMallow.run({markdown:result.markdown,lang})}
    catch{out.append(el('p','muted',t('partial')));return}
    const map=new Map(analyzed.blocks.map(b=>[b.start-1,b]));
    for(let i=0;i<lines.length;){
      if(i>=300){out.append(el('p','muted',t('partial')));break}
      const b=map.get(i);
      if(!b||b.reason){
        const s=lines[i++];
        if(/^#\s+/.test(s)) out.append(el('h3','',s.replace(/^#\s+/,'')));
        else if(s.trim()) out.append(el('p','',s));
        continue;
      }
      const style=tone(b.type);
      const card=el('div','note '+style);
      const indent=lines[i].match(/^[ \t]*/)[0];
      if(b.title!==''){
        const title=el('div','noteTitle');
        title.append(icon(style==='warning'?'alert':style),el('span','',label(b)));
        if(b.fold) title.append(el('small','',t('folder')+' '+b.fold));
        card.append(title);
      }
      const body=lines.slice(i+1,b.end).map(s=>{
        const rest=s.slice(indent.length);
        return b.source==='mkdocs'?rest.replace(/^(    |\t)/,''):rest.replace(/^>[ \t]?/,'');
      }).join('\n');
      if(body) card.append(el('div','noteText',body));
      out.append(card);
      i=b.end;
    }
  }
  function losses(){
    const box=$('issues');
    box.replaceChildren();
    const add=(title,detail,kind)=>{
      const row=el('div','issue'),wrap=el('div');
      wrap.append(el('strong','',title),el('p','',detail));
      row.append(icon(kind),wrap);
      box.append(row);
    };
    if(!result.losses.length) add(t('none'),'','check');
    for(const loss of result.losses){
      const info=[loss.from,loss.fold,loss.title].filter(Boolean).join(' ');
      add(t('line',loss.line)+'  ·  '+info+'  →  '+loss.to,loss.message,'alert');
    }
    for(const b of result.blocks) if(b.reason) add(t('line',b.start)+'  ·  '+b.type,b.notice,'shield');
    for(const f of result.fences) if(!f.closed) add(t('unclosed',f.start),t('unchanged'),'alert');
    if(result.fences.length) add(t('fences',result.fences.length),result.fences.map(f=>f.start+'–'+f.end).join(', '),'shield');
  }
  function jump(b){
    const arr=src.value.split('\n');
    const start=b.start===1?0:arr.slice(0,b.start-1).join('\n').length+1;
    src.focus();
    src.setSelectionRange(start,arr.slice(0,b.end).join('\n').length);
    src.scrollTop=Math.max(0,(b.start-2)*25);
  }
  function rows(){
    const box=$('blocks'), list=result.blocks;
    const eligible=list.filter(b=>!b.reason);
    const checked=eligible.filter(b=>b.selected).length;
    $('chosen').textContent=t('chosen',checked,eligible.length);
    $('all').checked=!!eligible.length&&checked===eligible.length;
    $('all').indeterminate=checked>0&&checked<eligible.length;
    $('all').disabled=!eligible.length;
    box.replaceChildren();
    const counts=new Map();
    for(const item of result.losses) counts.set(item.id,1+(counts.get(item.id)||0));
    for(const b of list){
      const row=el('tr');
      const append=node=>{const cell=el('td');cell.append(node);row.append(cell)};
      const check=el('input');
      check.type='checkbox';
      check.id='block'+b.id;
      check.setAttribute('aria-label',t('selectRow',b.id));
      check.checked=b.selected;
      check.disabled=!!b.reason;
      check.onchange=()=>{
        ids=list.filter(x=>x.id===b.id?check.checked:x.selected).map(x=>x.id);
        render();
        $(check.id).focus({preventScroll:true});
      };
      append(check);
      const range=b.start+(b.end===b.start?'':'–'+b.end);
      const lines=el('button','',range);
      lines.setAttribute('aria-label',t('locate',range));
      lines.onclick=()=>jump(b);
      append(lines);
      const title=el('span','reason '+tone(b.type));
      title.append(icon(tone(b.type)==='warning'?'alert':tone(b.type)),el('span','',label(b)));
      append(title);
      append(names[b.source]);
      append(b.selected?el('code','',syntax(b)):el('span','muted',t('unchanged')));
      const n=counts.get(b.id);
      if(n){
        const button=el('button','review',n===1?t('single'):t('lossCount',n));
        button.prepend(icon('alert'));
        button.onclick=()=>{setView('losses');$('issues').focus()};
        append(button);
      }else if(!b.changed) append(el('span',b.reason?'review':'muted',b.notice||t(b.selected?'same':'skip')));
      else{
        const good=el('span','reason',t('safe'));
        good.prepend(icon('check'));
        append(good);
      }
      box.append(row);
    }
    $('empty').hidden=!!list.length;
    $('empty').textContent=t(raw?'noBlocks':'noText');
  }
  function render(){
    const proofTop=$('proof').scrollTop,issueTop=$('issues').scrollTop;
    for(const id of Object.keys(names)) press(id,id===target);
    $('name').textContent=isSample?t('sampleTag'):filename||t('draft');
    $('name').title=$('name').textContent;
    $('sample').hidden=isSample;
    $('clear').disabled=!raw;
    let message='';
    try{result=AsideMallow.run({markdown:raw,target,ids,lang})}
    catch(e){message=e.message;result={blocks:[],changed:0,fences:[],losses:[],markdown:''}}
    for(const id of ['save','copy','report']) $(id).disabled=!!message||!raw;
    const lines=message||!raw?[]:split(raw);
    const marks=new Set(result.blocks.map(b=>b.start));
    const gutter=$('gutter');
    gutter.replaceChildren();
    const frag=document.createDocumentFragment();
    lines.forEach((s,i)=>frag.append(el('div',marks.has(i+1)?'mark':'',i+1)));
    gutter.append(frag);
    gutter.scrollTop=src.scrollTop;
    $('stats').textContent=message?t('problem'):t('stats',lines.length,result.blocks.length);
    $('fileInfo').textContent=result.fences.length?t('fences',result.fences.length):'UTF-8';
    $('changes').textContent=message?t('problem'):t('change',result.changed);
    $('count').textContent=result.losses.length;
    $('output').value=result.markdown;
    rows();
    proof();
    losses();
    if(message){
      $('empty').textContent=message;
      $('proof').textContent=message;
      $('issues').textContent=message;
      status(message,true);
    }
    $('proof').scrollTop=proofTop;
    $('issues').scrollTop=issueTop;
    setView(view);
  }
  src.onscroll=()=>$('gutter').scrollTop=src.scrollTop;
  src.oninput=()=>{
    raw=src.value;
    isSample=false;
    ids=undefined;
    status('');
    render();
  };
  function load(value,example,file=''){
    if(!isSample&&raw&& !confirm(t('replace')))return;
    raw=value;
    isSample=example;
    filename=file;
    src.value=display(raw);
    ids=undefined;
    src.scrollTop=src.scrollLeft=0;
    $('proof').scrollTop=$('issues').scrollTop=0;
    status('');
    setView('preview');
    render();
  }
  $('clear').onclick=()=>{load('',false);src.focus()};
  $('sample').onclick=()=>load(sample,true);
  $('open').onclick=()=>$('input').click();
  $('input').onchange=async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if(!file) return;
    $('open').disabled=true;
    status(t('busy'),true);
    try{
      if(file.size>262144) throw Error();
      const value=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
      try{AsideMallow.run({markdown:value,lang})}catch(error){status(error.message);return}
      status('');
      load(value,false,file.name);
    }catch{status(t('fail'))}
    finally{$('open').disabled=false}
  };
  $('all').onchange=()=>{ids=$('all').checked?undefined:[];render()};
  for(const id of ['en','zh']) $(id).onclick=()=>{
    lang=id==='en'?'en':'zh-CN';
    translate();
    try{localStorage.setItem(key,lang)}catch{status(t('langFail'))}
  };
  for(const id of Object.keys(names)) $(id).onclick=()=>{target=id;render()};
  for(const id of ['preview','markdown','losses']) $(id).onclick=()=>setView(id);
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(result.markdown);status(t('copied'))}
    catch{setView('markdown');$('output').focus();$('output').select();status(t('manual'))}
  };
  function download(isReport){
    const {markdown,...data}=result;
    const blob=new Blob([isReport?JSON.stringify(data,null,2):markdown],{type:isReport?'application/json':'text/markdown;charset=utf-8'});
    const link=el('a');
    const base=(filename||'callouts').replace(/\.(?:markdown|md|txt)$/i,'').slice(0,80);
    link.href=URL.createObjectURL(blob);
    link.download=base+'-'+target+(isReport?'-report.json':'.md');
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    status(t(isReport?'reported':'saved'));
  }
  $('save').onclick=()=>download(false);
  $('report').onclick=()=>download(true);
  $('guide').onclick=()=>$('help').showModal();
  $('close').onclick=()=>$('help').close();
  const palette=$('palette'),query=$('query');
  let options=[],active=0,origin;
  function focusAction(node){
    origin=null;
    palette.close();
    node.focus();
    node.scrollIntoView({block:'nearest'});
  }
  function search(reset=true){
    if(reset) active=0;
    options=[...document.querySelectorAll('header button,main .strip button,#src,#all')]
      .filter(n=>n.id!=='find'&&!n.disabled&&!n.hidden)
      .map(n=>[n,n.textContent.trim()||n.getAttribute('aria-label')])
      .filter(([,s])=>s.toLowerCase().includes(query.value.toLowerCase().trim()));
    const list=$('commands');
    list.replaceChildren();
    if(!options.length) list.append(el('p','',t('noMatch')));
    options.forEach(([n,title],i)=>{
      const b=el('button',active===i?'active':'',title);
      b.onclick=()=>focusAction(n);
      list.append(b);
    });
    list.children[active]?.scrollIntoView({block:'nearest'});
  }
  $('find').onclick=()=>{
    origin=document.activeElement;
    query.value='';
    palette.showModal();
    query.focus();
    search();
  };
  $('dismiss').onclick=()=>palette.close();
  palette.onclose=()=>origin?.focus();
  query.oninput=()=>search();
  query.onkeydown=e=>{
    if(!options.length||e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();focusAction(options[active][0])}
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();
      active=(active+options.length+(e.key==='ArrowUp'?-1:1))%options.length;
      search(false);
    }
  };
  document.addEventListener('keydown',e=>{
    if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!document.querySelector('dialog[open]')){
      e.preventDefault();$('find').click();
    }
  });
  src.value=raw;
  translate();
})();
