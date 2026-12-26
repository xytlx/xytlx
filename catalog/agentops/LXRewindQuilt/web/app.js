'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const key='LXRewindQuilt.lang';
  let lang='en';
  try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
  const t=k=>labels[lang][k];
  const msg=k=>errors[lang][k]||errors[lang].io;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const paths={
    plus:'M12 5v14M5 12h14', cross:'M6 6l12 12M6 18 18 6',
    open:'M3 18V5h7l2 3h9v3M3 19l3-8h16l-3 8Z',
    folder:'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2ZM4 10h16',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9.5 9a2.6 2.6 0 1 1 4 2.2Q12 12 12 14m0 2.8v.2',
    sample:'M12 2l9 5-9 5-9-5Zm-9 10 9 5 9-5M3 17l9 5 9-5',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    arrow:'M4 12h16m-6-6 6 6-6 6', search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    file:'M5 2.5h9L19 8v13.5H5ZM14 3v5h5', code:'M8 8l-5 4 5 4m8-8 5 4-5 4M14 5l-4 14',
    shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
    changed:'m5 15 11-11q1-1 2 0l2 2q1 1 0 2L9 19l-5 1Zm9-9 4 4',
    deleted:'M5 12h14',added:'M5 12h14M12 5v14',unchanged:'M5 9h14M5 15h14',
    excluded:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM6 18 18 6',
    saved:'M4 12l5 5L20 6', history:'M3 10a9 9 0 1 1 2 8M3 5v6h6M12 7v5l4 2',
    report:'M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h4', lock:'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3m-4 4v3',
    reload:'M3 6v5h5m13 7v-5h-5M3 11a9 9 0 0 1 16-5m2 7a9 9 0 0 1-16 5',
    box:'M3 8V4h18v4ZM5 8v12h14V8m-9 4h4'
  };
  const icon=(id,size=18)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>';
  function quilt(){
    const colors=['#52395e','#ec916c','#f9c596','#a85659','#744163','#392842','#d76b54'];
    let svg='<svg viewBox="0 0 160 128" fill="none">';
    for(let i=0;i<20;i++){
      const x=i%5*32, y=Math.floor(i/5)*32;
      if(x<y || (x===y && x>32))continue;
      const c=[0,4,6,1,2,0,0,3,2,6,0,0,4,1,3,0,0,0,5,4][i];
      svg+='<g transform="translate('+x+' '+y+') rotate('+((i%4)*90)+' 16 16)"><path d="M0 0h32L0 32Z" fill="'+colors[c]+'"/><path d="M0 32h32V0Z" fill="'+colors[(c+2)%7]+'"/></g>';
    }
    $('patch').innerHTML=svg+'</svg>';
  }
  const units=n=>n==null?'—':n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(2)+' MiB';
  const total=(arr,get)=>Array.from(arr).reduce((s,p)=>s+get(p),0);
  const button=(id,k,shape)=>{$(id).innerHTML=(shape?icon(shape):'')+esc(t(k))};
  const name=p=>{const i=p.lastIndexOf('/')+1;return '<span class="path"><span>'+esc(p.slice(0,i))+'</span>'+esc(p.slice(i))+'</span>'};
  let data,after=null,afterFiltered=0,rows=[],isSample=false;
  let selected=new Set(),filter='all',notice='',fault='',busy=false,pending=null,captureIssue='';
  const available=p=>data.files.get(p) instanceof Uint8Array;
  function load(dataIn,current=null,filtered=0,sample=false){
    data=dataIn;after=current;afterFiltered=filtered;isSample=sample;
    rows=current?Quilt.compare(dataIn,current):Array.from(dataIn.files,([path,b])=>({
      path,before:b?.length??null,after:null,status:b===null?'excluded':'saved'
    }));
    selected.clear();filter='all';$('search').value='';
    notice='';fault='';$('listing').scrollTop=0;
  }
  function sample(){
    const f=(s,n)=>new TextEncoder().encode(s+'\n'+Array.from({length:n},(_,i)=>'// Panel '+i+' · spacing and ink settings\n').join(''));
    const files=new Map([
      ['src/theme/colors.ts',f('export const ink = "#493855"',34)],
      ['src/ui/Toolbar.tsx',f('export function Toolbar() { return "Canvas" }',68)],
      ['styles/editor.css',f('.canvas { padding: 28px; }',56)],
      ['docs/keymap.md',f('# Shortcut reference\nUndo: Z',12)],
      ['src/lib/grid.ts',f('export const grid = 16;',31)],
      ['README.md',f('# Canvas Kit',65)],['tests/layout.test.ts',f('checkGrid(16)',24)],
      ['drafts/notes.md',null],['package.json',new TextEncoder().encode('{"name":"canvas-kit","private":true}')]
    ]);
    const current=new Map(files);
    current.set('src/theme/colors.ts',f('export const ink = "#311a42"',39));
    current.set('src/ui/Toolbar.tsx',f('export function Toolbar() { return "Tools" }',75));
    current.set('styles/editor.css',f('.canvas { padding: 20px; }',36));
    current.delete('docs/keymap.md');current.delete('src/lib/grid.ts');
    current.set('src/ui/Palette.tsx',812);current.set('drafts/notes.md',326);
    load({root:'canvas-kit',created:Date.UTC(2026,10,12,9,15),files,filtered:3},current,4,true);
    const order=['changed','deleted','added','excluded','unchanged'];
    rows.sort((a,b)=>order.indexOf(a.status)-order.indexOf(b.status));
    selected=new Set(['src/theme/colors.ts','docs/keymap.md','src/lib/grid.ts']);
    render();
  }
  function showStatus(){
    const issue=$('chooser').open?captureIssue:fault;
    const bar=$('chooser').open?$('captureError'):$('error');
    bar.textContent=issue?msg(issue):'';bar.hidden=!issue;
    $('live').textContent=busy?t('busy'):notice?t(notice):'';
    $('live').classList.toggle('progress',busy);
    $('capture').disabled=busy||!pending?.picks.size;
    $('choose').disabled=busy;
  }
  async function task(fn){
    if(busy)return;
    busy=true;notice=fault=captureIssue='';showStatus();
    $('sample').disabled=true;
    document.querySelector('main').inert=true;
    $('pickGroup').inert=true;
    try{await fn()}
    catch(e){
      if($('chooser').open)captureIssue=e.issue||'read';
      else fault=e.issue||'read';
    }finally{
      busy=false;$('sample').disabled=false;
      if($('chooser').open)pickerStats();
      document.querySelector('main').inert=false;
      $('pickGroup').inert=false;showStatus();
    }
  }
  function download(bytes,name,mime){
    const url=URL.createObjectURL(new Blob([bytes],{type:mime}));
    const a=document.createElement('a');a.href=url;a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function render(){
    document.documentElement.lang=lang;
    document.title='LXRewindQuilt · '+t('heading');
    for(const id of ['heading','intro','demo','fileHead','oldHead','newHead','statusHead','recovery','zipNote',
      'chooseInfo','emptyTitle','emptyHint','emptyGo'])$(id).textContent=t(id);
    $('en').setAttribute('aria-pressed',lang==='en');$('zh').setAttribute('aria-pressed',lang==='zh-CN');
    $('demo').hidden=!isSample;
    $('local').innerHTML=icon('shield',16)+t('local');
    for(const [id,shape] of Object.entries({new:'plus',open:'open',sample:'sample',help:'help',report:'report',export:'download',choose:'folder',capture:'download'}))button(id,id,shape);
    $('safe').innerHTML=icon('lock',20)+'<div><strong>'+t('safeHead')+'</strong><p>'+t('safeBody')+'</p></div>';
    $('chooseTitle').textContent=t('new');$('helpTitle').textContent=t('help');
    $('guide').innerHTML=[1,2,3,4].map(i=>'<h3>'+t('guide'+i)+'</h3><p>'+t('guide'+i+'text')+'</p>').join('')+'<p>'+t('bounds')+'</p>';
    for(const b of document.querySelectorAll('.close')){b.innerHTML=icon('cross');b.setAttribute('aria-label',t('close'))}
    for(const b of document.querySelectorAll('.cancel'))b.textContent=t('cancel');
    $('search').placeholder=t('search');$('search').setAttribute('aria-label',t('search'));
    $('searchIcon').innerHTML=icon('search',16);
    $('all').setAttribute('aria-label',t('selectAll'));
    const count=Array.from(data.files.keys()).filter(available).length;
    const summary=(shape,label,workspace,num,control)=>'<div class="snapshot"><span class="symbol">'+icon(shape,23)+'</span><div class="source"><strong>'+t(label)+'</strong><div><bdi>'+esc(workspace)+'</bdi>'+num+'</div></div>'+control+'</div>';
    const number=n=>' <span>· '+n+(lang==='en'?(n===1?' file':' files'):' 项')+'</span>';
    const stamp=new Date(data.created).toISOString().slice(0,16).replace('T',' ')+' UTC';
    $('compare').innerHTML=summary('history','before',data.root,number(count),
      '<button id="save" aria-label="'+t('save')+'" title="'+t('save')+'">'+icon('download')+'</button>')+
      '<span class="bridge">'+icon('arrow',17)+'</span>'+
      summary('folder','after',after?data.root+'/':t('noAfter'),after?number(after.size):'',
        isSample?'':'<button id="afterPick" '+(after?'class="small"':'class="primary"')+'>'+icon(after?'reload':'folder',16)+t(after?'rescan':'scan')+'</button>');
    $('save').onclick=()=>task(async()=>{
      download(await Quilt.encode(data),'LXRewindQuilt-'+Date.now()+'.lxq','application/octet-stream');notice='packed';
    });
    if($('afterPick'))$('afterPick').onclick=()=>$('afterInput').click();
    if(!after){
      $('compare').insertAdjacentHTML('beforeend','<div class="waiting">'+t('waiting')+' <button id="markEmpty">'+t('emptyLink')+'</button></div>');
      $('markEmpty').onclick=()=>$('confirm').showModal();
    }
    const timing=document.createElement('time');
    timing.dateTime=new Date(data.created).toISOString();
    timing.textContent=stamp;
    $('compare').querySelector('.source').append(timing);
    const types=after?['all','changed','deleted','added','excluded','unchanged']:['all','saved','excluded'];
    $('tabs').innerHTML=types.map(k=>'<button id="filter-'+k+'" data-filter="'+k+'">'+t(k)+' <span>'+(k==='all'?rows.length:rows.filter(r=>r.status===k).length)+'</span></button>').join('');
    $('report').disabled=!after;
    drawRows();showStatus();
  }
  let visible=[];
  function drawRows(){
    const text=$('search').value.toLowerCase();
    visible=rows.filter(r=>(filter==='all'||r.status===filter)&&r.path.toLowerCase().includes(text));
    for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.dataset.filter===filter);
    $('rows').innerHTML=visible.map(r=>{
      const p=esc(r.path), can=available(r.path);
      const kind=/\.(tsx?|jsx?|css|py|html|rs|c)$/.test(r.path)?'code':'file';
      return '<tr data-status="'+r.status+'" class="'+(selected.has(r.path)?'picked':'')+'"><td class="tick">'+
       (can?'<input type="checkbox" data-path="'+p+'" aria-label="'+t('select')+' '+p+'" '+(selected.has(r.path)?'checked':'')+'>':'<span title="'+t('noOriginal')+'">—</span>')+
       '</td><td><button class="file" data-path="'+p+'" aria-label="'+t('inspect')+' '+p+'">'+icon(kind,17)+name(r.path)+'</button></td>'+
       '<td>'+units(r.before)+'</td><td>'+units(r.after)+'</td><td><span class="badge">'+icon(r.status,14)+t(r.status)+'</span></td></tr>';
    }).join('');
    $('empty').innerHTML=visible.length?'':'<p id="noResults">'+t('noResults')+'</p>';
    $('counts').textContent=t('shown')+' '+visible.length+' / '+rows.length+'    ·    '+t('filtered')+' '+data.filtered+(after?' → '+afterFiltered:'');
    drawBasket();
  }
  function drawBasket(){
    const keys=visible.filter(r=>available(r.path));
    const n=keys.filter(r=>selected.has(r.path)).length;
    $('all').disabled=!keys.length;$('all').checked=n>0&&n===keys.length;
    $('all').indeterminate=n>0&&n<keys.length;
    $('size').textContent=(lang==='en'?selected.size+' selected':'已选 '+selected.size+' 项')+'  ·  '+units(total(selected,p=>data.files.get(p).length));
    $('basket').innerHTML=selected.size?Array.from(selected,p=>
      '<div class="chosen">'+icon('file',17)+'<div>'+name(p)+'<small>'+units(data.files.get(p).length)+'</small></div><button data-path="'+esc(p)+'" aria-label="'+t('remove')+' '+esc(p)+'">'+icon('cross',16)+'</button></div>').join(''):
      '<p>'+t('unselected')+'</p>';
    $('export').disabled=!selected.size||!after;
  }
  function inspect(path){
    const a=data.files.get(path),b=after?.get(path);
    const row=rows.find(r=>r.path===path);
    let offset=0;
    if(row.status==='changed')while(offset<Math.min(a.length,b.length)&&a[offset]===b[offset])offset++;
    const start=Math.max(0,Math.floor(offset/8)*8-16);
    function bytes(arr,k,size){
      let str='';
      if(arr instanceof Uint8Array){
        for(let i=start;i<Math.min(arr.length,start+96);i+=8){
          str+='<span>'+i.toString(16).padStart(6,'0')+'  </span>';
          for(let j=i;j<Math.min(i+8,arr.length);j++){
            const hex=arr[j].toString(16).padStart(2,'0');
            str+=(row.status==='changed'&&a[j]!==b[j]?'<mark>'+hex+'</mark>':hex)+' ';
          }
          str+='\n';
        }
      }
      return '<div><strong>'+t(k)+' · '+units(size)+'</strong><pre>'+(str||t(arr instanceof Uint8Array?'zero':'missing'))+'</pre></div>';
    }
    $('detailTitle').textContent=path;
    $('inspect').innerHTML='<p>'+t(row.status)+(row.status==='changed'?' · '+t('offset')+' '+offset:'')+'</p><div class="bytes">'+
      bytes(a,'before',row.before)+bytes(b,'after',row.after)+'</div><p>'+t('hex')+'</p>';
    $('detail').showModal();
  }
  $('tabs').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    filter=b.dataset.filter;$('listing').scrollTop=0;drawRows();
  };
  $('search').oninput=()=>{$('listing').scrollTop=0;drawRows()};
  $('all').onchange=e=>{
    for(const r of visible)if(available(r.path))selected[e.target.checked?'add':'delete'](r.path);
    drawRows();
  };
  $('rows').onchange=e=>{
    const box=e.target;
    selected[box.checked?'add':'delete'](box.dataset.path);
    box.closest('tr').classList.toggle('picked',box.checked);drawBasket();
  };
  $('rows').onclick=e=>{const b=e.target.closest('button');if(b)inspect(b.dataset.path)};
  $('basket').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    selected.delete(b.dataset.path);drawRows();
    ($('basket').querySelector('button')||$('search')).focus();
  };
  $('export').onclick=()=>task(async()=>{
    const files=Quilt.recovery(data,rows,[...selected],lang,afterFiltered);
    download(recoveryZip(files),'LXRewindQuilt-recovery-'+Date.now()+'.zip','application/zip');notice='exported';
  });
  $('report').onclick=()=>task(async()=>{
    const report=Quilt.manifest(data,rows,[...selected],lang,afterFiltered);
    download(JSON.stringify(report,null,2)+'\n','LXRewindQuilt-report-'+Date.now()+'.json','application/json');notice='reported';
  });
  for(const id of ['en','zh'])$(id).onclick=()=>{
    lang=id==='zh'?'zh-CN':'en';
    try{localStorage.setItem(key,lang)}catch{}
    const y=$('listing').scrollTop,z=$('basket').scrollTop;
    render();$('listing').scrollTop=y;$('basket').scrollTop=z;
  };
  $('sample').onclick=()=>{if(isSample||window.confirm(t('replace')))sample()};
  $('help').onclick=()=>$('info').showModal();
  $('open').onclick=()=>$('packInput').click();
  $('new').onclick=()=>{pending=null;captureIssue='';drawPicker();$('chooser').showModal();showStatus()};
  $('choose').onclick=()=>$('beforeInput').click();
  for(const dlg of document.querySelectorAll('dialog')){
    dlg.oncancel=e=>{if(busy)e.preventDefault()};
    for(const b of dlg.querySelectorAll('.close,.cancel'))b.onclick=()=>{if(!busy)dlg.close()};
  }
  $('chooser').onclose=()=>{pending=null;$('pickList').textContent=''};
  function collect(input){
    const list=Array.from(input.files);input.value='';
    Quilt.check(list.length<=100000,'limit');
    Quilt.check(list.length,'read');
    const root=Quilt.rootName(list[0].webkitRelativePath.split('/')[0]);
    let filtered=0;const items=new Map();
    for(const file of list){
      const rel=file.webkitRelativePath;
      Quilt.check(rel.startsWith(root+'/'),'root');
      const p=rel.slice(root.length+1);
      if(Quilt.blocked(p)){filtered++;continue}
      Quilt.check(!items.has(p),'collision');
      items.set(p,file);
      Quilt.check(items.size<=Quilt.MAX_COUNT,'limit');
    }
    Quilt.checkPaths(items.keys());
    return {root,filtered,items,picks:new Set()};
  }
  async function read(items,picks,capture){
    const files=new Map();let bytes=0;
    for(const [p,file] of items){
      if(!picks.has(p)){files.set(p,capture?null:file.size);continue}
      Quilt.check(file.size<=Quilt.MAX_FILE&&(bytes+=file.size)<=Quilt.MAX_TOTAL,'limit');
      const content=new Uint8Array(await file.arrayBuffer());
      Quilt.check(content.length===file.size,'read');
      files.set(p,content);
    }
    return files;
  }
  function pickerStats(){
    const p=pending;
    $('capture').disabled=!p?.picks.size;
    if(!p){$('pickStats').textContent=t('bounds');return}
    const n=p.picks.size,eligible=Array.from(p.items.values()).filter(f=>f.size<=Quilt.MAX_FILE).length;
    $('selectBefore').checked=n>0&&n===eligible;
    $('selectBefore').indeterminate=n>0&&n<eligible;
    $('selectBefore').disabled=!eligible;
    $('pickStats').textContent=p.root+' · '+(p.items.size?n+' / '+p.items.size+' · '+units(total(p.picks,path=>p.items.get(path).size)):t('none'))+
      ' · '+t('filtered')+' '+p.filtered;
  }
  function drawPicker(){
    $('pickGroup').hidden=!pending?.items.size;
    $('beforeLabel').textContent=t('selectBefore');
    $('pickList').innerHTML=pending?Array.from(pending.items,([path,file])=>{
      const big=file.size>Quilt.MAX_FILE;
      return '<label><input type="checkbox" data-path="'+esc(path)+'" '+(big?'disabled':'')+(pending.picks.has(path)?' checked':'')+'>'+
        name(path)+'<small>'+(big?t('oversize'):units(file.size))+'</small></label>';
    }).join(''):'';
    pickerStats();
  }
  $('pickList').onchange=e=>{
    pending.picks[e.target.checked?'add':'delete'](e.target.dataset.path);pickerStats();
  };
  $('selectBefore').onchange=e=>{
    pending.picks.clear();
    if(e.target.checked)for(const [p,f] of pending.items)if(f.size<=Quilt.MAX_FILE)pending.picks.add(p);
    drawPicker();
  };
  $('beforeInput').onchange=e=>task(async()=>{
    pending=null;drawPicker();
    pending=collect(e.target);drawPicker();
  });
  $('capture').onclick=()=>task(async()=>{
    const {root,items,picks,filtered}=pending;
    $('pickStats').textContent=t('busy');
    const files=await read(items,picks,true);
    const pack={root,created:Date.now(),files,filtered};
    const bytes=await Quilt.encode(pack);
    download(bytes,'LXRewindQuilt-'+pack.created+'.lxq','application/octet-stream');
    $('chooser').close();load(pack);notice='packed';render();
  });
  $('packInput').onchange=e=>task(async()=>{
    const f=e.target.files[0];e.target.value='';
    Quilt.check(f&&f.size<=Quilt.MAX_PACK,'format');
    const pack=await Quilt.decode(new Uint8Array(await f.arrayBuffer()));
    load(pack);notice='ready';render();
  });
  $('afterInput').onchange=e=>task(async()=>{
    const {root,items,filtered}=collect(e.target);
    Quilt.check(root===data.root,'root');
    const current=await read(items,new Set(Array.from(data.files.keys()).filter(available)),false);
    const next=Quilt.compare(data,current);
    after=current;afterFiltered=filtered;rows=next;
    selected.clear();filter='all';$('search').value='';notice='compared';render();
  });
  $('emptyGo').onclick=()=>{
    $('confirm').close();load(data,new Map());notice='compared';render();
  };
  quilt();sample();
})();
