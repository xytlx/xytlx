(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const field=$('draft');
  const strings={
    offline:['Offline editor','离线编辑器'], install:['Set up extension','安装扩展'],desk:['Writing desk','写作台'],
    open:['Open .txt','打开 .txt'], loading:['Reading text…','正在读取文件…'],
    badFile:['Choose a UTF-8 .txt file up to 256 KiB.','请选择不超过 256 KiB 的 UTF-8 .txt 文件。'],
    imported:['File loaded. The original stays unchanged.','文件已读入，原件保持不变。'],
    clear:['New draft','新建草稿'],sample:['Load sample','载入示例'],save:['Export .txt','导出 .txt'],
    example:['Sample draft','示例草稿'],own:['Your draft','我的草稿'],tools:['Keyboard controls','键盘操作'],
    move:['Navigate','移动光标'],edit:['Edit','编辑文本'], piece:['Cut fragment','暂存片段'],
    emptyPiece:['Cut a word or a line to keep it here.','向前剪词或剪至行末，片段会出现在这里。'],
    privacy:['Local only. No draft is saved automatically.','仅在本机编辑，不会自动保存草稿。'],
    remind:['Export before closing this window.','关闭窗口前请先导出。'],
    point:['Line {n}  ·  Column {m}','第 {n} 行  ·  第 {m} 列'],
    count:['{n} characters  /  {m} lines','{n} 字符  /  {m} 行'],
    title:['Type or paste your text here…','在这里输入或粘贴文本…'],
    intro:['Click an action or enable letter keys.','直接点击下方操作，或先启用命令键。'],
    explain:['Use the letters below. Esc returns to typing.','按下方字母操作。Esc 返回打字。'],
    on:['Enable command keys','启用命令键'],off:['Back to typing  ·  Esc','返回打字  ·  Esc'],
    typingHint:['Click the page to type.','点击稿纸即可打字。'],
    nothing:['Enter text before exporting.','请先输入要导出的文本。'],
    saved:['Download requested. Check your downloads.','已请求下载，请查看下载记录。'],
    failed:['Download failed. Select and copy the text instead.','下载失败。请全选并手动复制文本。'],
    replaceTitle:['Replace this draft?','要替换当前草稿吗？'],
    warning:['This clears the text, cut fragment and undo history. Cancel to export a copy first.','当前文本、暂存片段与撤销记录都会被清除。可以取消并先导出副本。'],
    replace:['Replace draft','替换草稿'], cancel:['Cancel','取消'], close:['Got it','知道了'],
    step1:['Unzip LXChordPansy-Extension.zip. Keep the folder with manifest.json in place.','解压 LXChordPansy-Extension.zip，保留含 manifest.json 的文件夹。'],
    step2:['Open chrome://extensions or edge://extensions. Enable Developer mode, click Load unpacked and select that folder.','打开 chrome://extensions 或 edge://extensions，开启开发者模式，选择“加载已解压的扩展程序”，选中该文件夹。'],
    step3:['Click a plain text field on a regular web page. Open LXChordPansy from the toolbar and enable command keys. Press Esc to type, then Esc again to exit.','在普通网页点击文本框，从工具栏打开 LXChordPansy 并启用命令键。按 Esc 打字，再按 Esc 退出。'],
    allow:['Only use non-sensitive text. The extension works in the selected field. This offline desk edits its own draft.','请只编辑非敏感文本。扩展作用于选中的网页输入框。离线写作台只编辑本页草稿。'],
    loaded:['Sample loaded','示例已载入'], fresh:['New draft ready','已新建草稿'],
    editing:['Editing locally','正在本机编辑'], newLine:['Line break','换行符']
  };
  const samples={
    en:`Notes from the night train

The last train leaves at 8:40.
I take the window seat and open my notebook.
Beyond the glass, the harbor lights drift east.

Things to remember
01   The soft click of the carriage door
02   A paper cup, still warm at midnight
03   The first blue hills before dawn`,
    'zh-CN':`夜行列车手记

末班车在八点四十分开出。
我坐在靠窗的位置，翻开随身的笔记本。
玻璃窗外，港口的灯火缓缓向东移去。

想要记下的细节
01   车厢门轻轻合上的咔哒声
02   午夜依然温热的纸杯
03   黎明前，远处刚显出轮廓的青山`
  };
  const shapes={
    folder:'M3 6h7l2 2h9v12H3zM3 11h18',
    window:'M3 4h18v16H3zM3 9h18M8 9v11',
    new:'M5 3h10l4 4v14H5zM12 10v7M8.5 13.5h7',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    sheet:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
    keyboard:'M2 5h20v14H2zM6 9h.6m3 0h.6m3 0h.6m3 0h.6M6 12h.6m3 0h.6m3 0h.6m3 0h.6M8 15h8',
    undo:'M4 5v6h6M4 11a8 8 0 1 1 2 8',
    restore:'M4 6h10a6 6 0 0 1 0 12H5m5-5-5 5 5 5',
    cut:'M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM8 8l13 12M8 16 21 4',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3'
  };
  function icon(el,id){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
      'stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) svg.setAttribute(k,v);
    path.setAttribute('d',shapes[id]);svg.append(path);el.prepend(svg);
  }
  const pref='LXChordPansy.language';
  let lang='en', temp=false;
  try{if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN'}catch{temp=true}
  let armed=false;
  let t=lxWords(lang,strings),sample='', example=true, state={}, change, currentRow, cache, lineData, count;
  const session=lxChord.attach(field,()=>true,s=>{
    state=s;
    if(s.last) example=false;
    render();
  },new AbortController().signal);
  const fill=(text,n,m)=>text.replace('{n}',n).replace('{m}',m);
  function layout(){
    const v=field.value, ruler=$('ruling');
    const pos=field.selectionDirection==='backward'?field.selectionStart:field.selectionEnd;
    if(v!==cache){
      cache=v;
      lineData=v.split('\n');
      count=lxChord.count(v);
      const rows=document.createDocumentFragment();
      // Very large files keep a status readout without thousands of mirror nodes.
      if(lineData.length<=2000 && v.length<=160000){
        lineData.forEach((text,i)=>{
          const line=document.createElement('div');
          line.textContent=text || '\u200b';
          line.dataset.num=String(i+1).padStart(2,'0');
          rows.append(line);
        });
      }
      ruler.replaceChildren(rows);
    }
    ruler.style.width=field.clientWidth+'px';
    ruler.style.transform='translateY('+(-field.scrollTop)+'px)';
    const lead=v.slice(0,pos);
    const row=lead.split('\n').length;
    const col=lxChord.count(lead.slice(lead.lastIndexOf('\n')+1))+1;
    currentRow?.classList.remove('current');
    currentRow=ruler.children[row-1];
    currentRow?.classList.add('current');
    const cursor=$('caret');
    cursor.hidden=!currentRow || field.selectionStart!==field.selectionEnd || document.activeElement===field;
    if(!cursor.hidden){
      const range=document.createRange();
      range.setStart(currentRow.firstChild,lead.length-lead.lastIndexOf('\n')-1);
      range.collapse(true);
      const rect=range.getBoundingClientRect(), area=field.getBoundingClientRect();
      cursor.style.left=(rect.left-area.left)+'px';
      cursor.style.top=(rect.top-area.top+(rect.height-22)/2)+'px';
    }
    $('point').textContent=fill(t.point,row,col);
    $('size').textContent=fill(t.count,count,lineData.length);
    for(const b of document.querySelectorAll('[data-op=k],[data-op=w]'))
      b.firstChild.textContent=field.selectionStart===field.selectionEnd?t[b.dataset.op]:t.selected;
  }
  function setMode(){
    const active=armed;
    $('commands').textContent=active?t.off:t.on;
    $('commands').setAttribute('aria-pressed',String(active));
    $('hint').textContent=active?t.explain:t.intro;
  }
  function render(){
    $('document').textContent=example?t.example:t.own;
    icon($('document'),'sheet');
    const clip=state.hasClip?state.clip:'';
    $('snippet').classList.toggle('blank',!clip);
    $('snippet').textContent=clip?clip.replaceAll('\n',' ↵ '):t.emptyPiece;
    $('last').textContent=state.last?t.last+' · '+t[state.last]:t.empty;
    icon($('last'),'undo');
    $('collapse').textContent=$('rack').hidden?t.expand:t.collapse;
    $('collapse').setAttribute('aria-expanded',String(!$('rack').hidden));
    $('notice').textContent=t[state.message==='u'?'done':state.message==='typing'?'editing':state.message]||t.typingHint;
    setMode();layout();
  }
  function translate(){
    document.documentElement.lang=lang;
    t=lxWords(lang,strings);
    document.title='LXChordPansy · '+t.desk;
    for(const el of document.querySelectorAll('[data-t]')) el.textContent=t[el.dataset.t];
    for(const el of document.querySelectorAll('[data-icon]')){
      if(el.id==='document'||el.id==='last'||el.querySelector('svg'))continue;
      icon(el,el.dataset.icon);
    }
    for(const k of ['en','zh']) $(k).setAttribute('aria-pressed',String(lang.startsWith(k)));
    field.placeholder=t.title;
    render();
    if(temp)$('notice').textContent=t.unavailable;
  }
  function load(asExample, imported){
    session.reset();
    example=asExample;
    sample=asExample?samples[lang]:'';
    field.value=imported??sample;
    const at=sample.indexOf('\n\n')+1;
    field.setSelectionRange(at?at+1:0,at?at+1:0);
    field.scrollTop=0;
    state={message:imported!==undefined?'imported':asExample?'loaded':'fresh'};
    render();
  }
  function replace(asExample, imported){
    if((field.value && (!example || field.value!==sample)) || state.hasClip || state.last){
      change=[asExample,imported];
      $('confirm').showModal();
    }else load(asExample,imported);
  }
  for(const k of 'aebfkwyu'){
    const btn=document.createElement('button');
    const label=document.createElement('span');
    label.dataset.t=k;
    btn.dataset.op=k;
    const key=document.createElement('kbd');
    key.textContent=k.toUpperCase();
    btn.append(label,key);
    btn.onclick=()=>session.act(k);
    $('aebf'.includes(k)?'moves':'edits').append(btn);
  }
  for(const k of ['en','zh']) $(k).onclick=()=>{
    lang=k==='zh'?'zh-CN':'en';
    try{localStorage.setItem(pref,lang)}catch{temp=true}
    translate();
  };
  window.addEventListener('storage',e=>{
    if(e.key===pref){lang=e.newValue==='zh-CN'?'zh-CN':'en';translate()}
  });
  $('guide').onclick=()=>$('instructions').showModal();
  $('close').onclick=()=>$('instructions').close();
  $('sample').onclick=()=>replace(true);
  $('clear').onclick=()=>replace(false);
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    if(!file)return;
    $('file').value='';
    $('open').disabled=true;
    state.message='loading';render();
    try{
      if(file.size>262144 || !/\.txt$/i.test(file.name))throw Error();
      const source=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(source.includes('\0'))throw Error();
      state.message='ready';render();
      replace(false,source);
    }catch{state.message='badFile';render()}
    finally{$('open').disabled=false}
  };
  $('cancel').onclick=()=>$('confirm').close();
  $('confirm').onclose=()=>{change=undefined};
  $('replace').onclick=()=>{load(...change);$('confirm').close()};
  $('bring').onclick=()=>session.act('y');
  $('collapse').onclick=()=>{
    $('rack').hidden=!$('rack').hidden;
    document.querySelector('.layout').classList.toggle('fold',$('rack').hidden);
    render();
  };
  const cmd=$('commands');
  cmd.onmousedown=e=>e.preventDefault();
  cmd.onclick=()=>{
    if(armed) field.focus();
    else{armed=true;cmd.focus();setMode();layout()}
  };
  cmd.onblur=()=>{armed=false;setMode()};
  cmd.onkeydown=e=>{if(armed) lxChord.commands(e,session.act,()=>field.focus())};
  field.addEventListener('blur',layout);
  field.addEventListener('focus',layout);
  field.addEventListener('selectionchange',layout);
  field.addEventListener('scroll',layout);
  new ResizeObserver(layout).observe(field);
  $('save').onclick=()=>{
    if(!field.value){state.message='nothing';render();return}
    try{
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([field.value],{type:'text/plain;charset=utf-8'}));
      link.download='LXChordPansy.txt';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),15000);
      state.message='saved';
    }catch{state.message='failed'}
    render();
  };
  load(true);state.message='typingHint';translate();
})();
