'use strict';
(()=>{
  const $=id=>document.getElementById(id), C=globalThis.finchCore;
  const words={
    title:['Keyboard hover practice','键盘悬停练习'],
    subtitle:['Reveal a menu or tooltip without opening a link.','用按键查看菜单或提示，无需打开链接。'],
    guide:['Install extension','安装扩展'],sample:['Try sample','载入示例'],custom:['Use my text','使用我的文本'],
    preview:['Hover preview','悬停预览'],set:['Trail guide','徒步指南'],mine:['My hints','我的提示'],
    select:['Type a letter to preview','按字母键预览'],switch:['Change group','切换分组'],stop:['End practice','结束练习'],
    local:['Offline practice only','仅在本地练习'],live:['Practice active','练习中'],paused:['Practice paused','练习已暂停'],
    again:['Resume practice','继续练习'],off:['Keys are paused','按键练习已暂停'],
    first:['Press ','按 '],last:[' to preview',' 键预览'],
    prompt:['Or choose any yellow key on the left.','也可以选择任意一个黄色键帽。'],
    own:['These hints come from your text.','这些提示来自你输入的文本。'],
    prev:['Previous group','上一组'],next:['Next group','下一组'],close:['Close','关闭'],
    format:['Enter one label | tip per line. A text file adds more lines.','每行输入一条“名称 | 提示”。导入文本文件会追加内容。'],
    example:['Trail map | Show nearby walks','路线图 | 显示附近的徒步路线'],
    limits:['Up to 100 pairs. Use at most 80 characters per label and 600 per tip. Drafts last until you close or reload the page.','最多 100 条，每个名称最多 80 个字符，提示最多 600 个字符。关闭或刷新页面后草稿会消失。'],
    load:['Add .txt file','添加 .txt 文件'],apply:['Use these hints','开始练习'],reading:['Reading…','正在读取…'],
    size:['Use up to 100 pairs and a UTF-8 file under 200 KB.','最多 100 条，请使用不超过 200 KB 的 UTF-8 文件。'],
    failed:['Could not read this file. Choose a UTF-8 text file or paste the text.','无法读取。请选择 UTF-8 文本文件，或直接粘贴。'],
    empty:['Add a label and tip separated by | to begin.','请先输入名称和提示，用 | 隔开。'],
    error:['Check the separator and lengths on line ','请检查分隔符和长度，出错行号为 '],
    memory:['Language changed for this tab only.','语言仅在本标签页中切换。'],
    one:['Extract the extension','解压扩展包'],
    step1:['Unzip LXHoverFinchlet-Extension.zip into a folder you can keep.','将 LXHoverFinchlet-Extension.zip 解压到一个长期保留的文件夹。'],
    two:['Open the extensions page','打开扩展管理页'],
    step2:['Enter the address for Chrome or Edge in the address bar.','在 Chrome 或 Edge 地址栏中输入对应地址。'],
    three:['Turn on Developer mode','打开开发者模式'],
    step3:['Choose Load unpacked and select the folder containing manifest.json.','选择“加载已解压的扩展程序”，选中包含 manifest.json 的文件夹。'],
    four:['Try it on a regular web page','在普通网页试用'],
    step4:['Click the finch in Extensions, then type a yellow letter. Press it again to leave or Esc to exit. Use ← → for more groups.','在扩展菜单中点击小鸟图标，再按黄色字母键。再按一次移开，Esc 退出，← → 翻组。'],
    limitsExt:['The page can respond to simulated hover. CSS-only menus may stay closed. On restricted pages, try a regular website instead.','网页可以响应模拟悬停。纯 CSS 菜单可能不会展开。如果页面受限，请换到普通网页。']
  };
  const data=[
    ['map',['Trail map','路线图'],['Choose a route to see its distance and elevation.','选择路线，查看距离和海拔。'],['Ridge loop · Lake path · Pine pass','山脊环线 · 湖畔小径 · 松林山口']],
    ['sun',['Weather','天气'],['Clear until noon. Expect a light shower near the pass.','中午前晴朗，山口附近可能有小阵雨。']],
    ['book',['Field notes','野外笔记'],['Browse sightings from the latest walk.','浏览上次徒步时的观察记录。'],['Plants · Birds · Tracks','植物 · 鸟类 · 足迹']],
    ['camera',['Photo spots','拍摄地点'],['The eastern overlook gets soft light just after sunrise.','日出后不久，东侧观景台的光线最柔和。']],
    ['flag',['Waypoints','路标'],['Three stops mark the route back to the trailhead.','回到登山口的途中设有三处路标。'],['Creek · Cairn · Lookout','小溪 · 石堆 · 观景台']],
    ['book',['Reading list','阅读清单'],['Your sample shelf has two short guides.','示例书架上有两份简短指南。'],['Clouds · Forests','云层 · 森林']],
    ['flag',['Bookmarks','书签'],['Jump back to a marked passage.','返回做过标记的段落。']],
    ['sun',['Display','显示'],['Select a reading theme.','选择阅读主题。'],['Paper · Dusk · Night','纸张 · 黄昏 · 深夜']],
    ['file',['Annotations','批注'],['View notes in the order they appear in the text.','按正文顺序查看批注。']],
    ['map',['Chapters','章节'],['Browse the field guide by habitat.','按栖息地浏览野外指南。'],['Coast · Marsh · Hills','海岸 · 湿地 · 山丘']]
  ];
  const paths={
    box:'M4 4h6a2.5 2.5 0 1 1 5 0h5v6a2.5 2.5 0 1 1 0 5v5h-6a2.5 2.5 0 1 0-5 0H4v-6a2.5 2.5 0 1 0 0-5z',
    map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
    spark:'M10 4Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 4ZM19 2v6m-3-3h6',
    add:'M12 4v16M4 12h16',left:'M19 12H5m7 7-7-7 7-7',right:'M5 12h14m-7-7 7 7-7 7',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M20 4l-2 2M6 18l-2 2',
    book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15',
    camera:'M4 7h3l2-3h6l2 3h3q2 0 2 2v10q0 1-2 1H4q-2 0-2-2V9q0-2 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    flag:'M5 22V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
    keyboard:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Zm2 4h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
    close:'M5 5l14 14M19 5 5 19',file:'M5 2h10l5 5v15H5zM14 2v6h6M9 13h7m-7 4h5',
    toggle:'M8 5h8a7 7 0 0 1 0 14H8A7 7 0 0 1 8 5ZM19 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
  };
  function icon(n,id){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))svg.setAttribute(k,v);
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',paths[id]);svg.append(path);n.append(svg);
  }
  document.querySelectorAll('[data-i]').forEach(n=>icon(n,n.dataset.i));
  const storageKey='LXHoverFinchlet.lang';
  let lang='en',user=null,selected='',index=0,active=true,groups=[];
  try{lang=C.language(localStorage.getItem(storageKey))}catch{}
  const tr=pair=>pair[lang==='en'?0:1],t=id=>tr(words[id]);
  const add=(node,tag,txt='')=>{const e=document.createElement(tag);e.textContent=txt;node.append(e);return e};
  const name=item=>user?item[0]:tr(item[1]);
  function preview(){
    const target=groups[index].find(t=>t.key===selected);
    const result=$('result');result.replaceChildren();
    const head=add(result,'h2');
    const stage=document.querySelector('.stage');
    stage.classList.toggle('reading',!!target);stage.classList.toggle('paused',!active);
    $('live').textContent=t(active?'live':'paused');
    $('start').hidden=active;$('start').textContent=t('again');
    for(const b of $('items').children)b.dataset.selected=String(selected===b.dataset.key);
    if(!active){head.textContent=t('off');return}
    if(!target){
      head.append(t('first'));add(head,'kbd','A');head.append(t('last'));
      add(result,'p',t(user?'own':'prompt'));return;
    }
    const {item,key}=target;
    add(head,'kbd',key);head.append(' '+name(item));
    add(result,'p',user?item[1]:tr(item[2]));
    if(!user&&item[3]){
      const menu=add(result,'div');menu.className='menu';
      tr(item[3]).split(' · ').forEach(v=>add(menu,'span',v));
    }
  }
  function select(key){
    active=true;selected=selected===key?'':key;preview();
    if(innerWidth<=670)$('result').scrollIntoView({block:'nearest'});
  }
  function render(){
    document.documentElement.lang=lang;document.title='LXHoverFinchlet · '+t('title');
    document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
    document.querySelectorAll('[data-label]').forEach(n=>n.setAttribute('aria-label',t(n.dataset.label)));
    $('draft').placeholder=t('example');
    for(const id of ['en','zh'])$(id).setAttribute('aria-pressed',String(lang.startsWith(id)));
    $('sample').setAttribute('aria-pressed',String(!user));
    $('setName').textContent=user?t('mine'):index===0?t('set'):tr(['Reading room','阅览室']);
    groups=C.pages(user||data,5);
    $('counter').textContent=groups[index].length+tr([' hints',' 个提示']);
    $('group').textContent=tr(['Group ','第 '])+(index+1)+' / '+groups.length+tr(['',' 组']);
    for(const id of ['prev','next']){$(id).disabled=groups.length===1;$(id).setAttribute('aria-label',t(id))}
    $('items').replaceChildren();
    for(const {item,key} of groups[index]){
      const b=add($('items'),'button');b.dataset.key=key;b.onclick=()=>select(key);
      icon(add(b,'i'),user?'file':item[0]);add(b,'span',name(item));add(b,'b');add(b,'kbd',key);
    }
    preview();
  }
  function language(value){
    lang=value;render();$('notice').textContent='';
    try{localStorage.setItem(storageKey,lang)}catch{$('notice').textContent=t('memory')}
  }
  window.addEventListener('storage',e=>{if(e.key===storageKey){lang=C.language(e.newValue);render()}});
  $('en').onclick=()=>language('en');$('zh').onclick=()=>language('zh-CN');
  function group(step){index=(index+step+groups.length)%groups.length;active=true;selected='';render()}
  $('prev').onclick=()=>group(-1);$('next').onclick=()=>group(1);
  $('start').onclick=()=>{active=true;preview();$('items').firstChild.focus()};
  $('sample').onclick=()=>{user=null;index=0;group(0)};
  window.addEventListener('keydown',e=>{
    if(!active||document.querySelector('dialog[open]'))return;
    const cmd=C.command(e,e.target.matches('textarea,input,select')||e.target.isContentEditable);
    if(!cmd)return;
    if(cmd==='Escape'){active=false;selected='';preview()}
    else if(cmd.startsWith('Arrow')&&groups.length>1)group(cmd==='ArrowLeft'?-1:1);
    else if(groups[index].some(t=>t.key===cmd))select(cmd);
    else return;
    e.preventDefault();
  });
  $('custom').onclick=()=>{clearError();$('editor').showModal()};
  $('guide').onclick=()=>$('install').showModal();
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  function error(key,line){
    $('error').textContent=key==='format'?t('error')+line:t(key);
    $('error').hidden=false;
    if(['empty','format'].includes(key))$('draft').setAttribute('aria-invalid','true');
  }
  function clearError(){$('error').hidden=true;$('error').textContent='';$('draft').removeAttribute('aria-invalid')}
  $('draft').oninput=clearError;
  $('load').onclick=()=>$('file').showPicker();
  $('file').onchange=async()=>{
    const f=$('file').files[0];if(!f)return;
    $('file').value='';clearError();
    if(f.size>200000)return error('size');
    $('load').disabled=$('apply').disabled=true;
    $('load').querySelector('span').textContent=t('reading');
    try{
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      if(!text.trim())return error('empty');
      const combined=[$('draft').value,text].filter(Boolean).join('\n');
      if(combined.length>72000)return error('size');
      $('draft').value=combined;
    }catch{error('failed')}
    finally{$('load').disabled=$('apply').disabled=false;$('load').querySelector('span').textContent=t('load')}
  };
  $('apply').onclick=()=>{
    const result=C.parse($('draft').value);
    if(result.error){error(result.error,result.line);$('draft').focus();return}
    user=result.items;index=0;$('editor').close();group(0);
  };
  render();
})();
