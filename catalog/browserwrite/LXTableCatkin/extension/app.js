'use strict';
(() => {
  const $=s=>document.querySelector(s);
  const id=name=>document.getElementById(name);
  const offline=document.body.dataset.mode==='offline';
  const key='LXTableCatkin.language';
  let lang='en';
  try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN' } catch {}
  const t=(key,vars={})=>words[key][lang==='en'?0:1].replace(/\{(\w+)\}/g,(_,k)=>vars[k]);
  let tables=[],g,source='example',skipped=false,issue='loading';
  let lo=0,hi=0,anchor=[0,0],cursor=[0,0],cols=[],repeat=true,safe=true;
  let status='',data=[],drag=false,version=0;
  const preview=id('preview'),viewport=id('viewport'),grid=id('grid');
  const toggle=(k,on)=>id(k).setAttribute('aria-pressed',String(on));
  const option=(label,value)=>new Option(label,String(value));
  const rows=()=>g.grid.length-g.depth;
  const numbers=n=>Array.from({length:n},(_,i)=>i);
  const sample={
    title:'Greenhouse orders',depth:1,
    rows:[
      ['Order ID','Plant','Variety','Zone','Pots','Unit price','Ship date'],
      ['00421','Fern','Maidenhair','North','48','$6.40','Apr 08'],
      ['00422','Basil','Genovese','East','36','$4.25','Apr 09'],
      ['00423','Sage','Tricolor','West','24','$5.10','Apr 09'],
      ['00424','Mint','Spearmint','North','72','$3.80','Apr 10'],
      ['00425','Thyme','Lemon','South','56','$4.60','Apr 11'],
      ['00426','Ivy','Glacier','East','32','$7.20','Apr 12'],
      ['00427','Rosemary','Tuscan Blue','West','60','$6.75','Apr 14'],
      ['00428','Lavender','Hidcote','South','28','$8.40','Apr 15'],
      ['00429','Oregano','Greek','East','40','$3.95','Apr 16'],
      ['00430','Dill','Bouquet','North','18','$4.20','Apr 17']
    ].map(row=>row.map(text=>({text})))
  };
  function translate(next,remember=true){
    if(next){
      lang=next;
      if(remember)try{localStorage.setItem(key,next)}catch{}
    }
    document.documentElement.lang=lang;
    document.title='LXTableCatkin · '+t('heading');
    toggle('en',lang==='en');toggle('zh',lang==='zh-CN');
    document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
    document.querySelectorAll('[data-label]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.label)));
    id('mode').textContent=t(offline?'offline':'page');
    id('scope').textContent=t(offline?'static':'live');
    id('input').placeholder=t('input');
    if(issue) id('empty').textContent=t(issue);
    if(problem.dataset.error) problem.textContent=t(problem.dataset.error);
    if(g){
      meta();
      document.querySelectorAll('#cols input').forEach((el,c)=>labelColumn(el,c));
      feedback(status);
      summary();
    }
  }
  function meta(){
    id('badge').textContent=t(source);
    id('size').textContent=t('size',{r:rows(),c:g.width})+(skipped?' · '+t('skip'):'');
    Array.from(id('source').options).forEach((o,i)=>o.textContent=tables[i].title||t('table',{n:i+1}));
  }
  function labelColumn(box,c){
    box.setAttribute('aria-label',t('col',{c:TC.column(c)})+' '+g.labels[c]);
  }
  function load(bundle,kind){
    if(bundle.error)throw Error(bundle.error);
    if(!bundle.tables?.length)throw Error(offline?'empty':'missing');
    let budget=0;
    const ready=bundle.tables.map(table=>{
      const expanded=TC.expand(table);
      budget+=expanded.width*expanded.grid.length;
      if(budget>20000)throw Error('large');
      return {...expanded,title:table.title};
    });
    if(g && source==='local'&&!confirm(t('replace')))return false;
    tables=ready;source=kind;skipped=!!bundle.skipped;issue='';
    id('source').replaceChildren(...tables.map((_,i)=>option('',i)));
    id('source').disabled=tables.length===1;
    id('empty').hidden=true;id('workspace').hidden=false;$('footer').hidden=false;
    switchTable();
    return true;
  }
  function switchTable(){
    g=tables[+id('source').value];
    id('depth').replaceChildren(...numbers(g.grid.length).map(n=>option(n,n)));
    id('depth').value=String(g.depth);
    repeat=true;safe=true;id('headers').checked=g.depth>0;
    redraw(source==='example');
  }
  function select(a,b){
    anchor=a;cursor=b;
    lo=Math.min(a[0],b[0]);hi=Math.max(a[0],b[0]);
    const left=Math.min(a[1],b[1]);
    cols=numbers(Math.abs(a[1]-b[1])+1).map(i=>left+i);
    paint();
  }
  function redraw(demo=false){
    meta();
    id('headers').disabled=!g.depth;
    const corner=document.createElement('th');
    corner.textContent='#';corner.scope='col';
    id('cols').replaceChildren(corner);
    for(let c=0;c<g.width;c++){
      const th=document.createElement('th'),label=document.createElement('label');
      const box=document.createElement('input'),text=document.createElement('span');
      th.scope='col';box.type='checkbox';labelColumn(box,c);
      text.textContent=g.labels[c]||TC.column(c);label.title=text.textContent;
      box.onchange=()=>{
        cols=numbers(g.width).filter(i=>id('cols').cells[i+1].querySelector('input').checked);
        paint();
      };
      label.append(box,text);th.append(label);id('cols').append(th);
    }
    const body=document.createElement('tbody');
    for(let r=0;r<rows();r++){
      const tr=body.insertRow();
      const index=document.createElement('th');
      index.scope='row';index.textContent=r+1;tr.append(index);
      for(let c=0;c<g.width;c++){
        const td=tr.insertCell();
        td.dataset.r=r;td.dataset.c=c;td.tabIndex=-1;
        td.textContent=TC.cell(g,r,c,repeat);td.title=td.textContent;
      }
    }
    grid.tBodies[0].replaceWith(body);
    viewport.scrollTo(0,0);
    if(demo)select([1,1],[5,4]);
    else select([0,0],[rows()-1,g.width-1]);
  }
  function paint(){
    const set=new Set(cols);
    const checks=id('cols').querySelectorAll('input');
    checks.forEach((el,i)=>{el.checked=set.has(i);el.closest('th').classList.toggle('on',el.checked)});
    const body=grid.tBodies[0];
    for(let r=0;r<rows();r++){
      const active=r>=lo&&r<=hi,tr=body.rows[r];
      tr.cells[0].classList.toggle('on',active&&cols.length>0);
      for(let c=0;c<g.width;c++){
        const el=tr.cells[c+1],on=active&&set.has(c);
        el.tabIndex=(cursor[0]===r&&cursor[1]===c)?0:-1;
        el.setAttribute('aria-selected',String(on));
        el.className=on?['chosen',r===lo?'top':'',r===hi?'bottom':'',!set.has(c-1)?'left':'',!set.has(c+1)?'right':''].join(' '):'';
      }
    }
    render();
  }
  function coords(el){return [+el.dataset.r,+el.dataset.c]}
  const current=()=>grid.tBodies[0].rows[cursor[0]].cells[cursor[1]+1];
  grid.onpointerdown=e=>{
    const td=e.target.closest('td');
    if(!td||e.button!==0)return;
    e.preventDefault();drag=true;
    const xy=coords(td);
    select(e.shiftKey?anchor:xy,xy);
    td.focus({preventScroll:true});
  };
  grid.onpointerover=e=>{
    if(!drag || !(e.buttons&1) || !e.target.matches('td'))return;
    select(anchor,coords(e.target));
  };
  function endDrag(){
    if(drag){drag=false;current().focus({preventScroll:true})}
  }
  window.addEventListener('pointerup',endDrag);
  window.addEventListener('pointercancel',endDrag);
  window.addEventListener('blur',()=>drag=false);
  grid.onkeydown=e=>{
    if(!e.target.matches('td'))return;
    const [r,c]=coords(e.target);
    const delta={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0],' ':[0,0],Enter:[0,0]}[e.key];
    if(!delta)return;
    e.preventDefault();
    const xy=[Math.min(rows()-1,Math.max(0,r+delta[0])),Math.min(g.width-1,Math.max(0,c+delta[1]))];
    select(e.shiftKey?anchor:xy,xy);
    current().focus({preventScroll:true});
    current().scrollIntoView({block:'nearest',inline:'nearest'});
  };
  function summary(){
    const rect=cols.length&&cols.at(-1)-cols[0]+1===cols.length;
    const start=TC.column(cols[0]||0)+(lo+1),end=TC.column(cols.at(-1)||0)+(hi+1);
    id('address').textContent=rect?(start===end?start:start+':'+end):cols.length?t('rows',{lo:lo+1,hi:hi+1}):t('none');
    id('selected').textContent=t('count',{n:(hi-lo+1)*cols.length});
    id('dimensions').textContent=t('size',{r:data.length,c:cols.length});
    id('warning').textContent=t(safe?'protection':'risk');
    id('warning').classList.toggle('risk',!safe);
  }
  function feedback(state){
    status=state;
    id('status').dataset.state=state;
    id('status').textContent=state?t(state):'';
  }
  function render(){
    version++;
    toggle('repeat',repeat);toggle('blank',!repeat);toggle('safe',safe);toggle('raw',!safe);
    data=cols.length?TC.pick(g,lo,hi,cols,id('headers').checked,repeat):[];
    preview.value=TC.encode(data,'\t',safe);
    let longest=10;
    for(const row of data) for(const s of row){
      if(longest>=32)break;
      const width=s.slice(0,32).replace(/[^\x00-\x7f]/g,'xx').length;
      longest=Math.max(longest,Math.min(32,width+4));
    }
    preview.style.tabSize=String(longest);
    preview.scrollTop=preview.scrollLeft=0;
    id('copy').disabled=id('csv').disabled=!data.length;
    feedback(cols.length?'':'select');summary();
  }
  id('all').onclick=()=>select([0,0],[rows()-1,g.width-1]);
  id('headers').onchange=render;
  id('source').onchange=switchTable;
  id('depth').onchange=e=>{
    TC.headers(g,+e.target.value);
    id('headers').checked=g.depth>0;redraw();
  };
  for(const key of ['repeat','blank'])id(key).onclick=()=>{
    repeat=key==='repeat';
    grid.querySelectorAll('td').forEach(td=>{
      td.textContent=TC.cell(g,...coords(td),repeat);td.title=td.textContent;
    });
    render();
  };
  for(const key of ['safe','raw'])id(key).onclick=()=>{safe=key==='safe';render()};
  id('copy').onclick=async()=>{
    const before=version;
    try{
      await navigator.clipboard.writeText(TC.encode(data,'\t',safe));
      if(before===version)feedback('copied');
    }catch{
      if(before!==version)return;
      preview.focus();preview.select();feedback('denied');
    }
  };
  id('csv').onclick=()=>{
    const file=new Blob(['\uFEFF',TC.encode(data,',',safe)],{type:'text/csv;charset=utf-8'});
    const a=document.createElement('a');a.href=URL.createObjectURL(file);
    a.download='LXTableCatkin.csv';a.click();feedback('downloaded');
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  window.addEventListener('storage',e=>{
    if(e.key===key||e.key===null)translate(e.newValue==='zh-CN'?'zh-CN':'en',false);
  });
  id('zh').onclick=()=>translate('zh-CN');
  id('en').onclick=()=>translate('en');
  for(const [name,target] of [['install','guide'],['help','instructions'],['import','importer']]){
    id(name).onclick=()=>id(target).showModal();
  }
  document.querySelectorAll('.close').forEach(el=>el.onclick=()=>el.closest('dialog').close());
  const input=id('input'),problem=id('problem'),format=id('format');
  function errorKey(e){return Object.hasOwn(words,e.message)?e.message:'empty'}
  function parseInput(text,kind){
    if(!text.trim())throw Error('empty');
    if(text.length>2000000)throw Error('large');
    if(kind==='auto')kind=/<table[\s>]/i.test(text)?'html':text.includes('\t')?'tsv':'csv';
    if(kind==='html'){
      // Template contents stay in their inert owner document, never in the page.
      const template=document.createElement('template');
      template.innerHTML=text;
      return scanTables(template.content);
    }
    const lines=TC.parse(text,kind==='tsv'?'\t':',');
    return {tables:[{depth:lines.length>1?1:0,rows:lines.map(row=>row.map(text=>({text})))}]};
  }
  function setProblem(name=''){
    problem.dataset.error=name;
    problem.textContent=name?t(name):'';
  }
  input.oninput=format.onchange=()=>setProblem();
  id('sample').onclick=()=>load({tables:[sample]},'example');
  id('apply').onclick=()=>{
    try{
      if(load(parseInput(input.value,format.value),'local')){
        input.value='';setProblem();format.value='auto';id('importer').close();
      }
    }catch(e){setProblem(errorKey(e))}
  };
  id('browse').onclick=()=>id('file').click();
  id('file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    if(input.value&&!confirm(t('draft')))return;
    setProblem('loading');id('apply').disabled=true;input.readOnly=true;
    try{
      if(file.size>2000000)throw Error();
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(text.includes('\0'))throw Error();
      input.value=text;
      format.value=({html:'html',htm:'html',csv:'csv',tsv:'tsv'})[file.name.split('.').pop().toLowerCase()]||'auto';
      setProblem();
    }catch{setProblem('fileError')}
    finally{id('apply').disabled=false;input.readOnly=false}
  };
  async function init(){
    translate();
    if(offline)load({tables:[sample]},'example');
    else{
      try{
        const hash=location.hash.slice(1);
        history.replaceState(null,'',location.pathname);
        if(!/^\d+$/.test(hash))throw Error('restricted');
        const [frame]=await chrome.scripting.executeScript({target:{tabId:Number(hash)},func:scanTables});
        if(!frame?.result)throw Error('restricted');
        load(frame.result,'snapshot');
      }catch(e){
        issue=Object.hasOwn(words,e.message)?e.message:'restricted';
        id('top').hidden=true;id('empty').textContent=t(issue);
      }
    }
    document.body.dataset.ready='true';
  }
  init();
})();
