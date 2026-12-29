'use strict';
(() => {
  const live = location.protocol === 'chrome-extension:';
  const $ = id => document.getElementById(id);
  const key = 'LXReopenOriole.lang';
  const locale = value => value === 'zh-CN' ? value : 'en';
  let lang = 'en';
  try { lang = locale(localStorage.getItem(key)); } catch {}
  const t = (en,zh) => lang === 'en' ? en : zh;
  const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icons = {
    search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
    help:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2m0 3v.2',
    clock:'M4 6v5h5M4 11a9 9 0 1 1 2 7M13 7v5l3 2',
    in:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
    out:'M12 3v12M7 10l5 5 5-5M4 16v4h16v-4',
    tab:'M3 5h7l2 3h9v11H3Z',
    window:'M6 7h15v13H6ZM3 16V4h14M6 11h15',
    refresh:'M20 4v6h-6M20 10a8.5 8.5 0 1 0-1 7',
    lock:'M6 10h12v11H6ZM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
    go:'M4 12h16m-6-6 6 6-6 6',
    check:'M4 12l5 5L20 6',
    alert:'M12 3 2 21h20ZM12 10v4m0 3v.2',
    list:'M8 6h13M8 12h13M8 18h13M3 6h.6M3 12h.6M3 18h.6',
    close:'M5 5l14 14M5 19 19 5',
    cloud:'M3 3l18 18M6 7a6 6 0 0 0 1 11h10M9 4a7 7 0 0 1 9 5 5 5 0 0 1 3 7',
    star:'M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10Z',
    wave:'M2 9q2-4 5 0t5 0 5 0 5 0M2 15q2-4 5 0t5 0 5 0 5 0',
    hill:'M2 19 10 5l4 7 3-4 5 11ZM7 11l3 2 3-2',
    sun:'M12 2v3M2 12h3M19 12h3M5 5l2 2m10 0 2-2m-7 12a5 5 0 1 1 .01 0M3 21h18',
    book:'M12 7Q7 4 2 6v13q5-2 10 1 5-3 10-1V6q-5-2-10 1v13',
    leaf:'M4 19 16 7M7 16C0 3 15 6 20 3c1 13-5 18-13 13Z'
  };
  const icon = (name,size=18) => '<svg class="icon" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="'+icons[name]+'"/></svg>';
  // A hand-drawn coastal flight above the preview. No page thumbnails or favicons are fetched.
  const coast = '<svg class="coast" aria-hidden="true" viewBox="0 0 430 174" fill="none">'+
    '<circle cx="313" cy="84" r="53" fill="#f7fcff"/><path fill="#c1def8" d="M0 151L66 132 110 136 170 105 184 108 246 81 270 97 314 84 430 106V174H0Z"/>'+
    '<path fill="#8bc2ef" d="M73 160L170 133 191 138 243 114 290 120 334 95 363 88 430 44V174H73Z"/>'+
    '<path fill="#508fd3" d="M70 174Q170 145 216 148L257 131 308 120 382 101 430 84V174Z"/>'+
    '<path fill="#b3e7fa" d="M47 158Q209 145 430 139V174H47Z"/>'+
    '<path stroke="white" stroke-linecap="round" d="M202 153h41m13 9h48m-14-15h67m-174 22h24m-82-7h36m53 2h15"/>'+
    '<path fill="#244b9a" d="M232 174L290 161 313 154 354 145 376 130 411 121 430 103V174Z"/>'+
    '<path fill="#152f69" d="M307 174L390 154 430 128V174Z"/>'+
    '<path stroke="#4580bd" stroke-width="1.3" stroke-dasharray="4 5" d="M-18 118Q62 143 138 69T208 42Q208 82 170 59T266 48"/>'+
    '<g transform="translate(261 20) rotate(-9 30 28)"><path fill="#102e69" d="M0 55L23 30 12 16 45 27Q58 10 73 22L88 25 72 29Q53 53 25 46Z"/><path fill="#2573d2" d="M13 0Q40 5 50 32Q31 34 13 0Z"/><path fill="#11abc6" d="M11 6Q20 29 43 34Q19 36 11 6"/><circle cx="66" cy="23" r="2" fill="white"/></g>'+
    '<path stroke="#33659e" stroke-width="2" d="M353 78q6-1 9 3 2-6 9-7m15-26q5-1 7 2 2-5 8-6"/></svg>';
  const sample = () => {
    const page=(title,host,path,open=false)=>({title,url:'https://'+host+'.example/'+path,open});
    const now=Math.floor(Date.now()/1000);
    const rows=[
      [3,page('Coastal field guide','atlas','coastal-habitats'),page('Tide tables · North Bay','tides','north-bay'),page('Lighthouse trail map','trails','routes/light-house',true),page('Field notes · Week 12','notes','field/week-12')],
      [8,page('Migration routes in spring','birds','journal/migration')],
      [14,page('Blue hour photography','studio','guide/blue-hour')],
      [32,page('Weather station log','climate','stations/east'),page('Wind records','wind','survey')],
      [55,page('Wildflower index','flora','plants',true)],
      [92,page('Birdsong archive','audio','collections/forest')],
      [139,page('Trail distances','trails','planner')],
      [1502,page('North shore itinerary','map','north'),page('Ferry schedules','ferry','departure'),page('Cove sketches','ink','notebook')],
      [1680,page('Notebook · April','notes','april')]
    ];
    return Oriole.parse(JSON.stringify(rows.map(([minutes,...tabs])=>({
      lastModified:now-60*minutes,...(tabs.length===1?{tab:tabs[0]}:{window:{tabs}})
    }))));
  };
  let rows=live?[]:sample(), name='', current=rows[0], type='all', busy=false, message='', modal='';
  let selected=new Set();
  const count=n=>t(n+(n===1?' tab':' tabs'),n+' 个标签页');
  const isSample=()=>!live && !name;
  const picked=()=>Oriole.picked(rows,selected);
  const visible=()=>Oriole.filter(rows,$('search').value,type);
  const unavailable=()=>t('Unavailable','不可用');
  const opened=()=>live?t('Already open','已打开'):t('Open at capture','快照时已打开');
  function date(row,short=false){
    if(!row.time) return t('Time unknown','时间未知');
    const d=new Date(row.time*1000);
    const same = d.toDateString()===new Date().toDateString();
    const opts=short && same ? {} : {month:'short',day:'numeric',...(short?{}:{year:'numeric'})};
    return d.toLocaleString(lang,{...opts,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  }
  function glyph(p,i){
    const k=isSample()?['atlas','tides','trails','notes','birds','studio','climate','flora','audio'].indexOf(p?.host.split('.')[0]):-1;
    const n=k<0?i%6:k;
    return '<span class="glyph tone'+(n%5)+'">'+icon(['hill','wave','leaf','book','star','sun','sun','leaf','wave'][n],21)+'</span>';
  }
  function drawTop(){
    document.documentElement.lang=lang;
    document.title='LXReopenOriole · '+t('Recently closed','最近关闭');
    $('mode').innerHTML=icon(live?'clock':'cloud')+(live?t('Browser sessions','浏览器会话'):t('Offline workspace','离线工作区'));
    $('help').innerHTML=icon('help')+t('Help','帮助');
    $('find').innerHTML=icon('search')+t('Find action','查找操作')+'<kbd>Alt /</kbd>';
    $('languages').setAttribute('aria-label',t('Language','语言'));
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    $('heading').textContent=t('Recently closed','最近关闭');
    $('heading2').textContent=t('Session preview','会话预览');
    $('source').hidden=live;
    $('source').innerHTML=icon(isSample()?'star':'refresh',15)+(isSample()?t('Sample data','示例数据'):t('Load sample','加载示例'));
    $('lens').innerHTML=icon('search',21);
    $('search').placeholder=t('Search titles or URLs','搜索标题或网址');
    $('search').setAttribute('aria-label',$('search').placeholder);
    $('filters').setAttribute('aria-label',t('Session type','会话类型'));
    $('import').hidden=live;
    $('refresh').hidden=!live;
    $('import').innerHTML=icon('in')+t('Import snapshot','导入快照');
    $('refresh').innerHTML=icon('refresh')+t('Refresh','刷新');
    $('snapshot').innerHTML=icon('out')+t('Save snapshot','保存快照');
    $('snapshot').disabled=!rows.length||busy;
    $('refresh').disabled=$('import').disabled=$('source').disabled=busy;
    $('sourceInfo').innerHTML=icon('lock',16)+'<span>'+escape(name || (live?t('Only this browser profile','仅当前浏览器配置'):t('Sample snapshot · No browser access','示例快照 · 不读取浏览器记录')))+'</span>';
    $('sourceInfo').title=name;
  }
  function drawList(){
    for(const [id,value,title] of [['all','all',t('All','全部')],['tabs','tab',t('Tabs','标签页')],['windows','window',t('Windows','窗口')]]){
      const b=$(id);
      b.innerHTML=title+' <small>'+Oriole.filter(rows,$('search').value,value).length+'</small>';
      b.setAttribute('aria-pressed',type===value);
      b.onclick=()=>{type=value; chooseFirst()};
    }
    const filtered=visible();
    let day='';
    $('entries').innerHTML=filtered.map(r=>{
      const i=rows.indexOf(r), first=r.pages[0], win=r.type==='window';
      const n=r.pages.filter(p=>selected.has(p.key)).length;
      const label=win?t('Window','窗口')+' · '+count(r.pages.length):first?.host||unavailable();
      const dateText=r.time?new Date(r.time*1000).toLocaleDateString(lang,{month:'long',day:'numeric'}):t('Time unknown','时间未知');
      const mark=dateText!==day;
      day=dateText;
      const group=mark?'<div class="day">'+(r.time && new Date(r.time*1000).toDateString()===new Date().toDateString()?t('Today','今天'):day)+'</div>':'';
      return group+'<button class="entry" data-i="'+i+'" aria-pressed="'+(current===r)+'" '+(busy?'disabled':'')+'>'+
        (win?'<span class="glyph stack">'+icon('window',21)+'</span>':glyph(first,i))+
        '<span class="titles"><strong dir="auto">'+escape(first?.title||unavailable())+'</strong><span>'+
        (live&&!r.available?unavailable()+' · ':'')+escape(label)+'</span></span>'+
        '<span class="tail"><time>'+date(r,true)+'</time>'+
        (n?'<small>'+icon('check',14)+n+'</small>':first?.open?'<small>'+opened()+'</small>':'')+'</span></button>';
    }).join('') || '<div class="empty">'+icon('search',28)+
      (rows.length? t('No matching sessions','没有匹配的会话')+'<button id="reset">'+t('Clear filters','清除筛选')+'</button>':t('No recent sessions','暂无最近会话'))+'</div>';
    if($('reset')) $('reset').onclick=reset;
    for(const b of document.querySelectorAll('.entry')) b.onclick=()=>{
      current=rows[Number(b.dataset.i)];
      for(const el of document.querySelectorAll('.entry')) el.setAttribute('aria-pressed',el===b);
      $('preview').scrollTop=0;
      tell(''); drawPreview(); drawBottom();
    };
  }
  function chooseFirst(){
    const next=visible();
    if(!next.includes(current)) current=next[0];
    $('entries').scrollTop=$('preview').scrollTop=0;
    drawList(); drawPreview(); drawBottom();
  }
  function reset(){
    type='all'; $('search').value=''; current=rows[0]; chooseFirst();
  }
  function drawPreview(){
    if(!current) {
      $('preview').innerHTML='<div class="empty">'+icon('window',40)+(live && visible().length?t('Select another session to preview it.','请选择下一条会话进行预览。'):rows.length?
        t('Try another title or clear the filters.','请换个标题或清除筛选。'):live?
        t('Close a web page, then refresh here.','关闭网页后在此刷新。'):
        t('Import a snapshot or load the sample.','请导入快照或加载示例。'))+'</div>';
      return;
    }
    const win=current.type==='window', pages=current.pages;
    const every=pages.every(p=>selected.has(p.key));
    const heading=win?t('Closed window','已关闭的窗口'):t('Closed tab','已关闭的标签页');
    $('preview').innerHTML='<div class="scene">'+coast+'<div class="caption">'+
      '<span>'+icon(current.type,19)+heading+'</span><h3>'+count(pages.length)+'</h3>'+
      '<span>'+icon('clock',16)+date(current)+'</span></div></div>'+
      '<div class="line sub"><h3>'+(win?t('Tabs in this window','窗口中的标签页'):t('Page details','页面详情'))+'</h3>'+
      (live?'':'<button id="allPages">'+(every?t('Deselect all','取消本组全选'):t('Select all','全选本组'))+'</button>')+'</div>'+
      '<div class="pages">'+pages.map((p,i)=>{
        const tag=live?'div':'label';
        return '<'+tag+' class="page-row">'+(live?'':'<input type="checkbox" class="pick" data-i="'+i+'" '+(selected.has(p.key)?'checked':'')+' aria-label="'+escape(t('Select ','选择 ')+p.title)+'">')+
        glyph(p,win?i:rows.indexOf(current))+'<span class="titles"><strong dir="auto">'+escape(p.title||unavailable())+'</strong><bdi>'+escape(p.url)+'</bdi></span>'+
        (p.open?'<span class="open">'+icon('check',14)+opened()+'</span>':'')+'</'+tag+'>';
      }).join('')+'</div>'+
      '<p class="note">'+icon(live?'clock':'list',18)+'<span>'+(live?
        (!current.available?t('Incomplete session or unsupported URL. Refresh or try browser history.','会话信息不全或网址不受支持。请刷新或查看浏览器历史。'):
        win?t('Restoring this window will reopen every tab shown above.','恢复窗口会重新打开以上所有标签页。'):t('Only this session will be restored.','仅恢复这个会话。')):
        t('Select pages across sessions to build a list. The offline file never opens tabs.','可跨会话勾选网页生成清单。离线文件不会打开标签页。'))+'</span></p>';
    if(!live){
      $('allPages').onclick=()=>{
        for(const item of pages) every?selected.delete(item.key):selected.add(item.key);
        updateSelection(); $('allPages').focus({preventScroll:true});
      };
      for(const input of document.querySelectorAll('.pick')) input.onchange=()=>{
        const item=pages[input.dataset.i];
        if(input.checked) selected.add(item.key); else selected.delete(item.key);
        updateSelection();
        document.querySelectorAll('.pick')[input.dataset.i].focus({preventScroll:true});
      };
    }
  }
  function updateSelection(){
    const pos=$('preview').scrollTop, left=$('entries').scrollTop;
    drawList(); drawPreview(); drawBottom();
    $('preview').scrollTop=pos; $('entries').scrollTop=left;
  }
  function drawBottom(){
    if(live){
      const n=current?.pages.filter(p=>p.open).length||0;
      $('bottom').innerHTML='<span class="metric">'+(n?icon('alert')+t(n+' already open',n+' 页已打开'):icon('lock')+t('Local sessions only','仅本机会话'))+'</span>'+
        '<button class="primary" id="restore">'+icon('clock')+(current?.type==='window'?t('Restore window','恢复窗口'):t('Restore tab','恢复标签页'))+'</button>';
      $('restore').disabled=busy||!current?.available;
      $('restore').onclick=()=>recover(current);
    } else {
      $('bottom').innerHTML='<span class="metric">'+icon('list',20)+t(selected.size+' selected','已选 '+selected.size+' 页')+'</span>'+
        '<button id="clear">'+t('Clear','清空')+'</button><div class="spacer"></div><button class="primary" id="review">'+t('Review list','查看恢复清单')+icon('go')+'</button>';
      $('review').disabled=$('clear').disabled=!selected.size||busy;
      $('clear').onclick=()=>{selected.clear(); updateSelection()};
      $('review').onclick=()=>show('review');
    }
  }
  function tell(code){
    message=code;
    const text={
      reading:t('Reading sessions…','正在读取会话…'),loading:t('Checking snapshot…','正在检查快照…'),
      loaded:t('Snapshot loaded.','已载入快照。'),invalid:t('Invalid snapshot. Check JSON and HTTP(S) URLs in Help. Your work is unchanged.','快照无效。请参阅帮助，检查 JSON 和网址。原内容已保留。'),
      large:t('Limit exceeded. Use up to 2 MiB, 500 sessions and 1,000 pages.','请限制在 2 MiB、500 个会话和 1000 个页面以内。'),
      saving:t('Download requested. Check your downloads.','已请求下载，请查看浏览器下载列表。'),
      restoring:t('Checking and restoring the selected session…','正在核对并恢复所选会话…'),
      expired:t('Session changed or expired. Nothing was reopened. Refresh the list.','会话已变更或失效。未打开任何页面，请刷新列表。'),
      failed:t('The browser could not confirm restoration. Check open tabs, then refresh.','浏览器未能确认恢复。请检查已打开的页面，再刷新列表。'),
      restored:t('Session restored.','已恢复会话。'),
      readFail:t('Cannot read sessions. Check extension permissions and refresh.','无法读取会话，请检查扩展权限后刷新。'),
      refreshFail:t('Restored. Refresh to update the list.','会话已恢复，请刷新列表。'),
      storage:t('Language changed for this visit only.','仅本次使用期间切换语言。')
    };
    $('status').dataset.key=code;
    $('status').innerHTML=code?icon(['loaded','restored','saving'].includes(code)?'check':busy?'clock':'alert')+'<span>'+text[code]+'</span>':'';
  }
  function paint(){
    drawTop(); updateSelection(); tell(message);
  }
  function setLanguage(value,remember=true){
    lang=locale(value);
    if(remember) try{localStorage.setItem(key,lang)}catch{message='storage'}
    const top=$('preview').scrollTop;
    paint();
    $('preview').scrollTop=top;
    if(modal && $('modal').open) show(modal);
  }
  function lock(code){
    busy=!!code;
    document.querySelector('main').setAttribute('aria-busy',busy);
    $('search').disabled=busy;
    for(const b of $('filters').children)b.disabled=busy;
    $('preview').inert=busy;
    message=code;
    paint();
  }
  async function read(){
    const [closed,tabs]=await Promise.all([chrome.sessions.getRecentlyClosed(),chrome.tabs.query({})]);
    return Oriole.live(closed.filter(r=>r.tab?.url!==location.href),tabs);
  }
  async function refresh(){
    if(busy)return;
    lock('reading');
    try{
      rows=await read();
      current=visible()[0]; lock('');
    }catch{lock('');tell('readFail')}
  }
  async function recover(row,consent=false){
    if(busy||!live||!row?.available)return;
    lock('restoring');
    let result=await Oriole.recover(row,read,id=>chrome.sessions.restore(id),consent);
    if(result==='duplicate'){
      lock('');show('duplicate');return;
    }
    if(result==='restored'){
      rows=rows.filter(r=>r!==row);
      try{rows=await read()}catch{result='refreshFail'}
      // Require another explicit choice before making the next restore available.
      current=undefined;
    }
    if(result==='expired')row.available=false;
    lock('');tell(result);
  }
  function replace(next,fileName){
    rows=next; name=fileName;
    selected.clear(); reset(); lock('');tell('loaded');
  }
  let pendingAction;
  function askReplace(action){
    if(selected.size || name){
      pendingAction=action;show('replace');
    }else action();
  }
  async function importFile(){
    const file=$('file').files[0];
    $('file').value='';
    if(!file||busy||live)return;
    lock('loading');
    try{
      if(file.size>Oriole.MAX)throw Error('large');
      const next=Oriole.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
      lock('');
      askReplace(()=>replace(next,file.name));
    }catch(e){
      lock(''); tell(e.message==='large'?'large':'invalid');
    }
  }
  function download(filename,data){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([data],{type:filename.endsWith('.txt')?'text/plain;charset=utf-8':'application/json'}));
    a.download='LXReopenOriole-'+filename;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    tell('saving');
  }
  const warning=()=>t('Titles and full URLs may contain private information. Keep this file safe.','标题和完整网址可能含有私人信息。请妥善保存文件。');
  function show(kind){
    const dialog=$('modal');
    const wasOpen=dialog.open;
    const previous=wasOpen?$('command')?.value||'':'';
    modal=kind;
    let title,body,action,run;
    if(kind==='review'){
      const items=picked();
      title=t('Restore list','恢复清单')+' · '+items.length;
      body='<p>'+warning()+'</p><ol>'+items.map(p=>'<li><bdi>'+escape(p.title)+'</bdi><br><bdi>'+escape(p.url)+'</bdi></li>').join('')+'</ol>'+
        '<footer><button id="json">'+icon('out')+t('Save JSON','保存 JSON')+'</button><button class="primary" id="text">'+icon('out')+t('Save URLs (.txt)','保存网址 (.txt)')+'</button></footer>';
    }else if(kind==='help'){
      title=t('Using LXReopenOriole','使用指南');
      body=live?'<p>'+t('Search by title or URL. Pick a tab or window and check its pages before restoring. A window reopens in full. Confirm before opening duplicates.','按标题或网址搜索，选中会话并核对内容。窗口会整体恢复。网址已打开时需确认。')+'</p><p>'+
        t('Refresh after closing more tabs. The browser supplies up to 25 recent items. Only complete HTTP(S) sessions can be restored or saved.','关闭更多标签页后请刷新。浏览器最多提供 25 条最近记录，仅支持完整的 HTTP(S) 会话。')+'</p>':
        '<p>'+t('Save a snapshot in the extension, then import it here. Or create a UTF-8 JSON file like this.','在扩展中保存快照，再到此处导入。也可照下面的格式创建 UTF-8 JSON 文件。')+'</p>'+
        '<pre>[{"tab":{"title":"Map","url":"https://map.example/"}}]</pre><p>'+
        t('Use tab or window.tabs for each entry. Only HTTP(S) URLs without credentials. Up to 2 MiB, 500 sessions and 1,000 pages.','每条记录使用 tab 或 window.tabs。仅接受不含账号密码的 HTTP(S) 网址，最多 2 MiB、500 个会话和 1000 个页面。')+'</p><p>'+
        t('Select pages and review the list to download URLs or JSON. Filters keep your selections. Saved open status reflects capture time. Use the extension to restore live sessions.','勾选后查看清单并保存网址或 JSON。筛选不会清除选择。已打开状态取自快照保存时刻。恢复真实会话请使用扩展。')+'</p>';
      body+='<p>'+t('Only the language preference is stored. ','本机仅记住语言偏好。')+warning()+'</p>';
    }else if(kind==='duplicate'){
      title=t('Open another copy?','仍要重复打开吗？');
      body='<p>'+t('One or more of these URLs are already open. Restoring will reopen the entire selected session.','至少一个网址已经打开。继续将重新打开所选会话中的全部页面。')+'</p>';
      action=t('Restore anyway','仍然恢复');
      const target=current; run=()=>recover(target,true);
    }else if(kind==='replace'){
      title=t('Replace this workspace?','替换当前工作区？');
      body='<p>'+t('This clears your current list and selection. Files on disk stay unchanged.','当前列表和选择会清空。磁盘文件保持不变。')+'</p>';
      action=t('Replace','替换'); run=pendingAction;
    }else if(kind==='snapshot'){
      const copy=Oriole.snapshot(rows);
      const n=copy.sessions.length;
      title=t('Save snapshot','保存快照');
      body='<p>'+t('All complete web sessions, including filtered items, will be saved for offline use.','将保存所有完整网页会话，包括筛选隐藏项，供离线使用。')+'</p><p>'+
        t('Sessions included','可保存会话')+' '+n+' / '+rows.length+'</p><p>'+warning()+'</p>';
      if(n){
        action=t('Save JSON','保存 JSON');
        run=()=>{
          const data=JSON.stringify(copy,null,2);
          try{Oriole.parse(data);download('snapshot.json',data)}catch{tell('large')}
        };
      }
    }else{
      title=t('Find action','查找操作');
      body='<input id="command" type="search" autocomplete="off" aria-labelledby="modalTitle"><div id="matches"></div>';
    }
    dialog.innerHTML='<div class="line"><h2 id="modalTitle">'+title+'</h2><button id="dismiss" aria-label="'+t('Close','关闭')+'">'+icon('close')+'</button></div>'+body+
      (action?'<footer><button id="cancel">'+t('Cancel','取消')+'</button><button class="primary" id="confirm">'+action+'</button></footer>':'');
    $('dismiss').onclick=()=>dialog.close();
    if(action){
      $('cancel').onclick=()=>dialog.close();
      $('confirm').onclick=()=>{dialog.close();run()};
    }
    if(kind==='review'){
      const items=picked();
      $('text').onclick=()=>download('urls.txt',items.map(p=>p.url).join('\n')+'\n');
      $('json').onclick=()=>download('list.json',JSON.stringify(items.map(({title,url})=>({title,url})),null,2));
    }
    if(!wasOpen)dialog.showModal();
    if(kind==='find'){
      const input=$('command');
      const draw=()=>{
        const matches=$('matches');
        matches.replaceChildren();
        for(const id of ['search','import','refresh','snapshot','tabs','windows','all','allPages','review','restore','help','en','zh']){
          const el=$(id);
          const label=el?.placeholder||el?.textContent;
          if(!el||el.hidden||el.disabled||!label.toLowerCase().includes(input.value.toLowerCase().trim()))continue;
          const b=document.createElement('button');
          b.textContent=label;
          b.onclick=()=>{dialog.close();el.focus()};
          matches.append(b);
        }
        if(!matches.children.length) matches.textContent=t('No matching action','未找到操作');
      };
      input.value=previous;input.oninput=draw;
      input.onkeydown=e=>{
        if(e.key==='Escape'&&!e.isComposing){e.preventDefault();dialog.close();return}
        if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('matches').firstElementChild?.click()}
      };
      draw();input.focus();
    }
  }
  $('modal').onclose=()=>{modal='';pendingAction=null};
  $('en').onclick=()=>setLanguage('en'); $('zh').onclick=()=>setLanguage('zh-CN');
  window.addEventListener('storage',e=>{if(e.key===key)setLanguage(e.newValue,false)});
  $('import').onclick=()=>$('file').click();
  $('file').onchange=importFile;
  $('refresh').onclick=refresh;
  $('snapshot').onclick=()=>show('snapshot');
  $('help').onclick=()=>show('help');
  $('source').onclick=()=>isSample()?show('help'):askReplace(()=>replace(sample(),''));
  $('search').oninput=chooseFirst;
  $('find').onclick=()=>show('find');
  document.addEventListener('keydown',e=>{
    if(e.altKey && (e.code==='Slash'||e.key==='/') && !$('modal').open){
      e.preventDefault();show('find');
    }
  });
  if(live)refresh();else paint();
})();
