'use strict';
(() => {
  const $=id=>document.getElementById(id),all=sel=>document.querySelectorAll(sel);
  const paths={
    shield:'M12 3 4 6v5c0 5 4 8 8 10 4-2 8-5 8-10V6L12 3Zm-4 9 3 3 5-6',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',
    save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    import:'M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5',
    doc:'M5 3h9l5 5v13H5Zm9 0v6h5M9 13h6m-6 4h4',
    rows:'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
    tune:'M4 7h5m4 0h7M4 17h9m4 0h3M9 5h4v4H9Zm4 10h4v4h-4Z',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6Zm0 0v14',
    code:'m7 7-5 5 5 5m10-10 5 5-5 5m-3-13-4 16',
    minus:'M5 12h14',plus:'M5 12h14M12 5v14',
    print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6Zm11-2h1',
    folder:'M3 6h7l2 2h9v12H3Zm0 5h18',x:'M6 6l12 12M6 18 18 6'
  };
  all('[data-i]').forEach(el=>{
    el.setAttribute('aria-hidden','true');
    el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[el.dataset.i]+'"/></svg>';
  });
  const words={
    offline:['Offline','离线使用'],find:['Find action','查找操作'],help:['Help','帮助'],language:['Language','语言'],export:['Export','导出'],
    source:['Source conversation','对话来源'],import:['Import conversation','导入对话'],sample:['Sample','示例'],pasted:['Pasted conversation','粘贴的对话'],
    options:['Editing options','编辑选项'],turns:['Turns','轮次'],layout:['Formatting','排版'],query:['Search turns','搜索轮次'],
    count:['{n} of {m} selected','已选 {n} / {m} 条'],all:['Select all','全选'],none:['Clear','全不选'],
    title:['Document title','文稿标题'],untitled:['Conversation','对话记录'],roles:['Role labels','角色显示名'],fold:['Start collapsed','默认收起'],
    codes:['Code blocks','代码块'],tools:['Tool records','工具记录'],foldNote:['Folded text is still exported. Deselect a turn to exclude it.','折叠内容仍会导出。如需移除，请取消勾选对应轮次。'],reset:['Reset formatting','重置排版'],
    preview:['Preview','预览'],smaller:['Zoom out','缩小'],larger:['Zoom in','放大'],scale:['Reset zoom','重置缩放'],print:['Print','打印'],
    empty:['No turns selected','未选择轮次'],emptyNote:['Check the turns you want to include in your document.','勾选要收录到文稿中的消息。'],restore:['Select all turns','选中全部轮次'],
    close:['Close','关闭'],formats:['Open a UTF-8 JSON, JSONL or TXT file, or paste text below. Up to 2 MiB and 2,000 messages.','打开 UTF-8 编码的 JSON、JSONL 或 TXT，或在下方粘贴。最多 2 MiB、2000 条消息。'],
    choose:['Choose file','选择文件'],example:['Load sample','载入示例'],paste:['Conversation text','对话文本'],
    exampleText:['User: How does an echo form?\nAssistant: Sound reflects off a surface.','用户：回声是怎样形成的？\n助手：声音遇到表面后发生反射。'],
    replace:['Importing replaces this draft. Export it first if you want to keep it.','导入后会替换当前草稿。如需保留，请先导出。'],
    cancel:['Cancel','取消'],apply:['Import','确认导入'],html:['Printable HTML','可打印 HTML'],htmlNote:['Standalone page with folding sections. Print to save as PDF.','含可折叠内容的独立网页。打印时可另存为 PDF。'],
    mdNote:['Text file for editors. Folding depends on the reader.','可编辑的文本文件。折叠效果取决于阅读器。'],
    share:['Check every selected turn before sharing. Labels only rename speakers. Folded content and model names remain in the file.','分享前请检查所选轮次。替名仅修改角色标签，文件仍含折叠内容和模型名。'],
    guide:['Working with transcripts','对话稿使用说明'],
    step1:['1. Import a JSON array, a messages object, one record per JSONL line, or plain text with Speaker: prefixes. Each message is one turn.','1. 可导入 JSON 数组、含 messages 的对象、每行一条记录的 JSONL，或按“角色：内容”分行的文本。每条消息算一个轮次。'],
    step2:['2. Check turns to include them. Click a selected row to find it in the preview. When searching, bulk actions affect matches only. Formatting changes the title, labels and initial folds.','2. 勾选要收录的消息。点击已选行可定位到预览。搜索时批量操作仅作用于匹配项。排版可设置标题、角色显示名和默认折叠方式。'],
    step3:['3. Export a file or print the transcript. Use Alt + / to find a control, Enter to focus and Esc to return.','3. 导出文件或打印对话稿。按 Alt + / 查找操作，回车定位，Esc 返回。'],
    privacy:['Only your language choice is saved here. Reloading discards the draft. Images and HTML in messages are displayed as text.','仅在本机记住语言选择。刷新将丢弃草稿。消息中的图片和 HTML 均按文本显示。'],
    noMatch:['No matches. Try a shorter search.','没有匹配结果，请缩短搜索词。'],reading:['Reading…','正在读取…'],processing:['Importing…','正在导入…'],
    readError:['Check that the file uses UTF-8 and is no larger than 2 MiB.','请检查文件是否为 UTF-8，且不超过 2 MiB。'],
    saved:['Download requested. Check your browser’s downloads.','已请求下载，请在浏览器下载列表中查看。'],
    sampleTitle:['The shape of sound','声音的形状'],select:['Include turn {n}','收录第 {n} 条'],jump:['Go to turn {n}','定位到第 {n} 条'],show:['Inspect excluded turn {n}','查看已排除的第 {n} 条'],
    matchAll:['Add matches','全选结果'],matchNone:['Remove matches','排除结果'],
    excluded:['Excluded turn','已排除的轮次'],excludedNote:['This turn will stay out of the export. Use its checkbox to include it.','这条消息不会导出。如需收录，请勾选对应的复选框。'],
    edit:['Edit labels and title','编辑角色与标题'],noStorage:['Language changed for this session only.','仅在本次使用中切换语言。']
  };
  const key='LXChatLobelia.lang';
  let lang='en';
  try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
  const t=(k,n,m)=>words[k][lang==='en'?0:1].replace('{n}',n).replace('{m}',m);
  const str=(en,zh)=>lang==='en'?en:zh;
  const {parse,esc,settings,paper,markdown,output,isTool}=Lobelia;
  function demo(){
    const code='```python\nimport numpy as np\n\nt = np.arange(44100) / 44100\nwave = np.sin(2 * np.pi * 440 * t)\n```';
    const items=[
      ['user','If we could see a musical note, what would it look like?','如果能看见一个音符，它会是什么形状？'],
      ['assistant','Imagine a line of ink moving across paper. A pure tone draws a smooth, repeating curve called a sine wave. Its height tells us about amplitude, and the spacing between peaks tells us about frequency.','想象一支笔在移动的纸带上画线。纯音画出的是平滑、重复的正弦波。曲线的高度反映振幅，相邻波峰之间的间距反映频率。'],
      ['user','Can we draw a single A note in Python?','能用 Python 画出一个 A 音吗？'],
      ['assistant','Yes. For A at 440 Hz, the curve repeats 440 times in one second. Here are the samples for that first second.','可以。频率为 440 Hz 的 A 音，其曲线每秒重复 440 次。下面生成第一秒的采样值。'],
      ['tool','Sample count: 44,100\nPeak amplitude: 1.00','采样数：44,100\n峰值振幅：1.00'],
      ['user','What changes when we go up an octave?','如果升高一个八度，波形会怎么变？'],
      ['assistant','The frequency doubles. Over the same stretch of time, twice as many peaks fit on the page.\n\nNote | Frequency (Hz)\n--- | ---\nA4 | 440\nA5 | 880','频率翻倍。相同时间内，纸面上的波峰数量也会翻倍。\n\n音名 | 频率 (Hz)\n--- | ---\nA4 | 440\nA5 | 880'],
      ['user','So the outline can change even at the same pitch?','音高相同，波形也可能不同吗？'],
      ['assistant','Exactly. A flute and a violin add different overtones to that same fundamental frequency. That mix gives each instrument its distinct timbre.','是的。长笛与小提琴在同一个基频上叠加的泛音不同，因此各有独特的音色。']
    ];
    return items.map(([role,en,zh],i)=>({role,content:str(en,zh)+(i===3?'\n'+code:'')}));
  }
  let rows=[],selected=new Set(),aliases=new Map(),example=true,filename='',tab='turns',mode='read',zoom=100,active=0;
  const names=role=>aliases.get(role)?.trim()||(example?({user:str('Interviewer','采访者'),assistant:str('Researcher','研究员'),tool:str('Analysis tool','分析工具')})[role]:role);
  const title=()=>$('title').value.trim()||(example?t('sampleTitle'):t('untitled'));
  const roles=()=>[...new Set(rows.map(r=>r.role))];
  const opts=()=>({title:title(),lang,aliases:Object.fromEntries(roles().map(role=>[role,names(role)])),selected:[...selected],foldCode:$('foldCode').checked,foldTools:$('foldTools').checked});
  const on=(id,fn)=>$(id).addEventListener('click',fn);
  const pressed=(id,state)=>$(id).setAttribute('aria-pressed',String(state));
  function setTab(id){
    tab=id;pressed('turns',id==='turns');pressed('layout',id==='layout');
    $('index').hidden=id!=='turns';$('settings').hidden=id!=='layout';
  }
  function list(){
    const query=$('query').value.trim().toLowerCase();
    $('all').textContent=t(query?'matchAll':'all');$('none').textContent=t(query?'matchNone':'none');
    const shown=rows.map((r,i)=>{
      const n=i+1,name=names(r.role),yes=selected.has(n);
      if(query&&![r.content,r.calls,name,r.role,r.model].some(v=>v.toLowerCase().includes(query)))return '';
      const tone=isTool(r.role)?'purple':/^(assistant|ai|助手)$/i.test(r.role)?'green':'blue';
      return '<div class="item'+(n===active?' current':'')+'"><input type="checkbox" aria-label="'+t('select',n)+'" value="'+n+'" '+(yes?'checked':'')+'>'+
        '<button class="jump" data-id="'+n+'" title="'+t(yes?'jump':'show',n)+'"><b>'+String(n).padStart(2,'0')+'</b><span class="'+tone+'">'+esc(name)+'</span><small>'+esc((r.content||r.calls).slice(0,140))+'</small></button></div>';
    }).join('');
    $('rows').innerHTML=shown||'<p>'+t('noMatch')+'</p>';
    $('all').disabled=$('none').disabled=!shown;
  }
  function labels(){
    $('title').placeholder=example?t('sampleTitle'):t('untitled');
    $('aliases').replaceChildren();
    for(const role of roles()){
      const label=document.createElement('label'),input=document.createElement('input');
      label.textContent=role;input.placeholder=example?({user:str('Interviewer','采访者'),assistant:str('Researcher','研究员'),tool:str('Analysis tool','分析工具')})[role]:role;
      input.value=aliases.get(role)||'';input.maxLength=80;
      input.oninput=()=>{aliases.set(role,input.value);list();render()};
      label.append(input);$('aliases').append(label);
    }
  }
  function render(keep=true){
    const empty=!selected.size;
    $('count').textContent=t('count',selected.size,rows.length);
    $('export').disabled=$('print').disabled=empty;
    $('empty').hidden=!empty;$('markdown').hidden=empty||mode==='read';$('paper').hidden=empty||mode==='md';
    const folds=new Map();
    if(keep)all('#paper article').forEach(el=>folds.set(el.id,[...el.querySelectorAll('details')].map(d=>d.open)));
    $('paper').replaceChildren();$('markdown').textContent='';
    if(empty)return;
    const o=settings(rows,opts());
    $('paper').innerHTML=paper(o);
    if(keep)all('#paper article').forEach(el=>{
      const state=folds.get(el.id);
      if(state)el.querySelectorAll('details').forEach((d,i)=>d.open=state[i]);
    });
    if(mode==='md')$('markdown').textContent=markdown(o);
  }
  function showMode(id){
    mode=id;pressed('read',id==='read');pressed('md',id==='md');render();
  }
  function translate(keep=true){
    document.documentElement.lang=lang;
    document.title='LXChatLobelia — '+str('Transcript editor','离线对话出版助手');
    all('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
    all('[data-a]').forEach(el=>{el.setAttribute('aria-label',t(el.dataset.a));if(el.tagName==='BUTTON')el.title=t(el.dataset.a)});
    all('[data-p]').forEach(el=>el.placeholder=t(el.dataset.p));
    pressed('en',lang==='en');pressed('zh',lang==='zh-CN');
    $('sample').hidden=!example;
    $('origin').textContent=example?t('sampleTitle'):filename||t('pasted');
    $('origin').title=$('origin').textContent;
    labels();list();render(keep);
  }
  function language(next){
    const offsets=['canvas','rows','settings'].map(id=>[id,$(id).scrollTop]);
    lang=next;
    if(example)rows=parse(JSON.stringify(demo()),lang);
    translate();
    for(const [id,y] of offsets)$(id).scrollTop=y;
    try{localStorage.setItem(key,lang)}catch{$(lang==='en'?'en':'zh').title=t('noStorage')}
  }
  function reset(){
    aliases.clear();$('title').value='';$('foldCode').checked=false;$('foldTools').checked=true;
  }
  function load(items,file,sample){
    rows=items;filename=file;example=sample;selected=new Set(rows.map((_,i)=>i+1));
    active=0;$('query').value='';reset();setTab('turns');mode='read';pressed('read',true);pressed('md',false);
    translate(false);$('canvas').scrollTop=$('rows').scrollTop=0;
  }

  on('zh',()=>language('zh-CN'));on('en',()=>language('en'));
  for(const id of ['turns','layout'])on(id,()=>setTab(id));
  for(const id of ['read','md'])on(id,()=>showMode(id));
  $('query').oninput=list;
  $('title').oninput=()=>render();
  for(const id of ['foldCode','foldTools'])$(id).onchange=()=>render(false);
  on('reset',()=>{reset();labels();list();render(false)});
  for(const id of ['all','none','restore'])on(id,()=>{
    if(id==='restore')selected=new Set(rows.map((_,i)=>i+1));
    else for(const box of all('#rows input')){
      if(id==='all')selected.add(Number(box.value));else selected.delete(Number(box.value));
    }
    list();render();
  });
  $('rows').onchange=e=>{
    const box=e.target,n=Number(box.value);
    if(box.checked)selected.add(n);else selected.delete(n);
    box.nextElementSibling.title=t(box.checked?'jump':'show',n);
    render();
  };
  $('rows').onclick=e=>{
    const button=e.target.closest('.jump');if(!button)return;
    const n=Number(button.dataset.id);
    if(!selected.has(n)){
      const row=rows[n-1];
      $('excludedText').textContent=[names(row.role),row.model,row.content,row.calls].filter(Boolean).join('\n\n');
      $('excluded').showModal();return;
    }
    active=n;
    all('.item.current').forEach(x=>x.classList.remove('current'));button.parentElement.classList.add('current');
    showMode('read');$('turn-'+n).scrollIntoView({block:'start'});
  };
  function resize(delta){
    zoom=delta?Math.max(80,Math.min(150,zoom+delta)):100;
    $('scale').textContent=zoom+'%';$('smaller').disabled=zoom===80;$('larger').disabled=zoom===150;
    $('paper').style.fontSize=16*zoom/100+'px';$('markdown').style.fontSize=15*zoom/100+'px';
  }
  on('smaller',()=>resize(-10));on('larger',()=>resize(10));on('scale',()=>resize(0));
  on('help',()=>$('helpDlg').showModal());
  all('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  on('start',()=>{$('helpDlg').close();$('import').click()});
  let draftFile='',draftSample=false,sequence=0;
  function busy(what){
    for(const id of ['choose','example','apply','paste'])$(id).disabled=!!what;
    $('apply').textContent=t(what||'apply');$('inputDlg').setAttribute('aria-busy',String(!!what));
  }
  function draft(file,sample){
    draftFile=file;draftSample=sample;$('problem').textContent='';
    $('sourceLabel').textContent=file||(sample?t('sample'):t('paste'));
  }
  on('import',()=>{
    busy('');draft('',false);$('paste').value='';$('inputDlg').showModal();$('paste').focus();
  });
  $('inputDlg').onclose=()=>{sequence++;$('paste').value='';$('file').value=''};
  $('paste').oninput=()=>draft('',false);
  on('example',()=>{draft('',true);$('paste').value=JSON.stringify(demo(),null,2)});
  on('choose',()=>{$('file').value='';$('file').click()});
  $('file').onchange=async()=>{
    const f=$('file').files[0];if(!f)return;
    const seq=++sequence;busy('reading');
    try{
      if(f.size>Lobelia.MAX)throw Error();
      const data=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      if(seq!==sequence)return;
      draft(f.name,false);$('paste').value=data;
    }catch{if(seq===sequence)$('problem').textContent=t('readError')}
    finally{if(seq===sequence)busy('')}
  };
  on('apply',async()=>{
    const seq=++sequence;busy('processing');
    await new Promise(resolve=>setTimeout(resolve,35));
    if(seq!==sequence)return;
    try{
      const items=parse($('paste').value,lang);
      load(items,draftFile,draftSample);$('inputDlg').close();$('import').focus();
    }catch(e){$('problem').textContent=e.message}
    finally{busy('')}
  });
  on('export',()=>{
    $('saved').textContent='';$('outInfo').textContent=title()+' · '+t('count',selected.size,rows.length);
    $('exportDlg').showModal();
  });
  function save(format){
    const html=format==='html',link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([output(rows,{...opts(),format})],{type:(html?'text/html':'text/markdown')+';charset=utf-8'}));
    link.download='Transcript - '+title().replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,80)+(html?'.html':'.md');
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);$('saved').textContent=t('saved');
  }
  on('htmlSave',()=>save('html'));on('mdSave',()=>save('markdown'));
  let closed=[];
  window.addEventListener('beforeprint',()=>{
    closed=[...all('#paper details:not([open])')];closed.forEach(d=>d.open=true);
  });
  window.addEventListener('afterprint',()=>closed.forEach(d=>d.open=false));
  on('print',()=>window.print());
  let matches=[],focusIndex=0,prior;
  function commands(){
    focusIndex=0;
    const term=$('command').value.toLowerCase().trim();
    matches=['import','turns','layout','title','query','foldCode','foldTools','read','md','export','print','help','en','zh'].map(id=>{
      const item=$(id);
      const name=({title:t('title'),query:t('query'),foldCode:t('codes'),foldTools:t('tools'),help:t('help')})[id]||item.textContent.trim();
      return {id,name};
    }).filter(({id,name})=>!$(id).disabled&&name.toLowerCase().includes(term));
    $('results').innerHTML=matches.map(({name},i)=>'<button class="'+(i===0?'active':'')+'">'+esc(name)+'</button>').join('')||'<p>'+t('noMatch')+'</p>';
    all('#results button').forEach((el,i)=>el.onclick=()=>go(i));
  }
  function go(i){
    if(!matches[i])return;
    const {id}=matches[i];
    $('commands').close();
    if(['title','foldCode','foldTools'].includes(id))setTab('layout');
    if(id==='query')setTab('turns');
    $(id).focus();
  }
  function find(){
    prior=document.activeElement;$('command').value='';commands();$('commands').showModal();$('command').focus();
  }
  $('commands').oncancel=()=>setTimeout(()=>prior?.focus(),0);
  on('find',find);
  document.addEventListener('keydown',e=>{
    if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!document.querySelector('dialog[open]')){
      e.preventDefault();find();
    }
  });
  $('command').oninput=commands;
  $('command').onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();$('commands').close();prior?.focus()}
    if(e.key==='Enter'){e.preventDefault();go(focusIndex)}
    if(matches.length&&['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();focusIndex=(focusIndex+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length;
      all('#results button').forEach((el,i)=>{el.classList.toggle('active',i===focusIndex);if(i===focusIndex)el.scrollIntoView({block:'nearest'})});
    }
  };
  load(parse(JSON.stringify(demo()),lang),'',true);
})();
