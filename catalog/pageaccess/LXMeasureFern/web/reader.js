(() => {
  'use strict';
  const F=FernLayout, $=id=>document.getElementById(id);
  const dict={
    follows:['Width set by ','当前宽度取决于'],room:['available space','可用空间'],revertSource:['Restore original input','恢复上次读入的原文'],
    local:['Offline reader','离线阅读器'],find:['Find action','查找操作'],help:['Reading guide','阅读帮助'],
    dark:['Toggle dark mode','切换深浅模式'],sample:['Show sample','查看示例'],open:['Open transcript','打开对话'],
    layout:['Reading layout','阅读排版'],protect:['Code & tables protected','代码与表格已保护'],
    safe:['Long lines scroll sideways. Line height stays fixed inside these blocks.','较宽的内容可横向滚动，块内行距保持不变。'],
    export:['Export settings','导出排版参数'],load:['Load settings','载入排版参数'],privacy:['JSON includes layout settings only.','JSON 只包含排版参数。'],
    close:['Close','关闭'],instructions:['Open a UTF-8 text, Markdown or JSON file, or paste your conversation below. Up to 2 MB.','打开 UTF-8 文本、Markdown 或 JSON 文件，或在下方粘贴对话。上限 2 MB。'],
    choose:['Choose file','选择文件'],paste:['Conversation text','对话原文'],read:['Start reading','开始阅读'],
    text:['Text / Markdown','文本 / Markdown'],format:['Input format','输入格式'],
    help1:['Open a transcript or try the sample. For separate messages, start a line with User: or Assistant: (also 用户： or 助手：). Other text reads as a single passage.','打开对话或先试读示例。将“用户：”和“助手：”放在行首即可区分发言，也支持 User: 和 Assistant:。其他文本按段落阅读。'],
    help2:['The narrower of line length, maximum width and available space wins. One ch is the width of the digit 0, so character counts vary. Drag a handle or use the arrow keys on it to adjust both limits.','目标行长、最大宽度、可用空间三者取最小值。1 ch 为数字 0 的宽度，并非一个汉字。拖动边界或聚焦后按左右键会同时调整两个上限。'],
    help3:['Use triple backticks for code and pipe tables with a dashed header separator. JSON accepts a message array or this structure.','代码用三个反引号围住，表格使用竖线分列并以连字符分隔表头。JSON 可使用消息数组或以下结构。'],
    help4:['Your text stays in this tab. Close or reload to clear it. Settings files contain only length (ch), cap (px) and spacing (line height).','原文仅保留在本页内存中。关闭或刷新即可清除。参数文件只包含 length（行长）、cap（宽度上限）和 spacing（行高倍数）。'],
    keys:['↑ ↓ to choose · Enter to focus · Esc to return','↑ ↓ 选择 · 回车聚焦 · Esc 返回'],
    drag:['Drag either edge to resize the column','拖动任一侧边界调整栏宽'],demo:['Sample','示例'],own:['Your transcript','你的对话'],
    plain:['Pasted conversation','粘贴的对话'],title:['A morning in the fern garden','蕨园的清晨'],
    messages:['messages','条消息'],single:['message','条消息'],position:['Read','阅读进度'],
    empty:['Paste text or choose a UTF-8 file first.','请先粘贴文字或选择 UTF-8 文件。'],
    badJSON:['Use a JSON array of objects with role and content strings. See the reading guide.','请使用包含 role 和 content 字符串的消息数组，格式见阅读帮助。'],
    large:['Use a smaller excerpt (2 MB, 2,000 messages, 30,000 lines).','请缩短原文（上限 2 MB、2,000 条消息、30,000 行）。'],
    reading:['Opening file…','正在读取文件…'],fileError:['Check the file and use UTF-8 text.','请检查文件并使用 UTF-8 文本。'],
    profile:['Choose a valid LXMeasureFern settings JSON. Your layout is unchanged.','请选择有效的 LXMeasureFern 排版 JSON。当前参数未变。'],
    loaded:['Layout settings applied.','已套用排版参数。'],saved:['Settings download requested. No transcript included.','已请求下载排版参数，不含对话。'],
    noMatch:['No matches. Try a shorter word.','无匹配操作，请缩短关键词。'],many:['Too many blocks. Please open a smaller excerpt.','内容块过多，请分段打开。']
  };
  const sample=[
    ['Mira','Mira','What should we look for on the garden walk tomorrow? I want to photograph the ferns while there’s still dew on the leaves.','明天去蕨园散步时，有哪些地方值得留意？我想趁叶片上的露水还没干，拍一组蕨类植物的照片。'],
    ['Rowan','Rowan','Start at the shaded end of the boardwalk. The light comes through the canopy from the east, so the first bend is a good place to catch the edges of the fronds.\n\nHere’s a short route that leaves time to set up the tripod.\n\n| Stop | Subject | Best light |\n|---|---|---|\n| North gate | Unfurling fronds | 07:15 |\n| Stone bridge | Dew on leaflets | 07:40 |\n| Creek bend | Reflections | 08:10 |\n\nAt the bridge, try a low angle. A dark patch of water behind the leaves will help the droplets stand out.','从木栈道背阴的一端出发。晨光从东侧穿过树冠，走到第一个转弯处，正好可以拍到蕨叶边缘透出的光。\n\n下面这条短路线给架设三脚架留出了时间。\n\n| 停靠点 | 拍摄对象 | 光线较好的时间 |\n|---|---|---|\n| 北门 | 卷曲的新叶 | 07:15 |\n| 石桥 | 小叶上的露珠 | 07:40 |\n| 溪流转弯处 | 水中倒影 | 08:10 |\n\n在石桥旁可以试试低角度拍摄。让叶片背后水面较暗的部分进入画面，露珠会更清晰。'],
    ['Mira','Mira','Can we group the photos by stop when we get back?','回来后可以按停靠点整理照片吗？'],
    ['Rowan','Rowan','Yes. Save the stop name with each photo. If your notes are in a table, this query gives you a count for each location.','可以。给每张照片记录停靠点。如果记录存放在数据表中，可以用下面的查询统计各处的照片数量。'],
    ['Mira','Mira','I’ll pack the tripod and a small cloth for the lens.','我会带上三脚架，再准备一块镜头布。']
  ];
  const key='LXMeasureFern.lang';
  let lang='en',t,own=null,shown=null,filename='',timer,revision=0,lastError='';
  try{lang=F.locale(localStorage.getItem(key))}catch{}
  const make=(tag,value)=>{const a=document.createElement(tag);if(value!==undefined)a.textContent=value;return a};
  function notice(s){
    clearTimeout(timer);$('status').textContent=t(s);
    timer=setTimeout(()=>{$('status').textContent=''},4200);
  }
  function problem(code){lastError=code;$('problem').textContent=code?t(code):''}
  function report(){
    const el=$('scroll'),total=el.scrollHeight-el.clientHeight;
    $('progress').textContent=t('position')+' '+(total?Math.min(100,Math.round(100*el.scrollTop/total)):100)+'%';
  }
  const width=()=>$('paper').getBoundingClientRect().width;
  function measure(){
    const w=Math.round(width());
    $('measure').textContent=w+' px';
    $('measure').title=t('actual');
    const settings=ctl.get(),goal=settings.length*unit.getBoundingClientRect().width;
    const factor=w+1<Math.min(settings.cap,goal)?'room':goal<=settings.cap?'length':'cap';
    $('limit').textContent=t('follows')+t(factor)+' · '+w+' px';
    for(const id of ['left','right']){
      $(id).setAttribute('aria-valuenow',w);
      $(id).setAttribute('aria-valuetext',w+' px');
    }
    report();
  }
  function style(s){
    $('sheet').style.width='min(100%, '+s.length+'ch, '+s.cap+'px)';
    $('paper').style.lineHeight=s.spacing;
    measure();
  }
  const ctl=F.setup(document,style);
  const unit=make('i');
  unit.style.cssText='position:absolute;width:1ch;visibility:hidden';
  $('sheet').append(unit);
  F.bindEdges(document,ctl,width,()=>unit.getBoundingClientRect().width);
  function demo(){
    const i=Number(lang==='zh-CN');
    return sample.map((r,j)=>({role:r[i],content:r[i+2]+(j===3?'\n\n```sql\nSELECT stop, COUNT(*) AS frames FROM photos GROUP BY stop ORDER BY frames DESC;\n```':'')}));
  }
  function render(turns){
    const fragment=document.createDocumentFragment();
    let capacity=30000;
    for(const {role,content} of turns){
      const article=make('article');
      if(role){
        const name=make('div'),avatar=make('span',Array.from(role)[0]||'');
        name.className='speaker';avatar.className='avatar';avatar.setAttribute('aria-hidden','true');
        name.append(avatar,make('bdi',role));article.append(name);
      }
      for(const part of FernParse.blocks(content)){
        if(--capacity<0)throw Error('many');
        if(part.type==='text')article.append(make('p',part.value));
        else if(part.type==='code'){
          const pre=make('pre');pre.tabIndex=0;pre.append(make('code',part.value));article.append(pre);
        }else{
          const box=make('div'),table=make('table');
          box.className='table';box.tabIndex=0;
          part.value.forEach((row,i)=>{
            const tr=make('tr');
            if((capacity-=row.length)<0)throw Error('many');
            for(const cell of row)tr.append(make(i?'td':'th',cell));
            table.append(tr);
          });
          box.append(table);article.append(box);
        }
      }
      fragment.append(article);
    }
    $('paper').replaceChildren(fragment);
  }
  function heading(){
    const n=shown?own.turns.length:sample.length;
    $('title').textContent=shown?(own.name||t('plain')):t('title');
    $('title').title=$('title').textContent;
    $('tag').textContent=t(shown?'own':'demo');
    $('count').textContent=n+' '+t(n===1?'single':'messages');
    $('sample').hidden=!shown;
  }
  function translate(next){
    lang=F.locale(next);t=F.translator(dict,lang);document.documentElement.lang=lang;
    document.title='LXMeasureFern · '+t('local');
    $('status').textContent='';
    for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t);
    for(const el of document.querySelectorAll('[data-label]')){
      el.title=t(el.dataset.label);el.setAttribute('aria-label',el.title);
    }
    $('en').setAttribute('aria-pressed',lang==='en');$('zh').setAttribute('aria-pressed',lang==='zh-CN');
    if(!shown)render(demo());
    heading();problem(lastError);measure();
    if($('palette').open)results();
  }
  translate(lang);style(ctl.get());
  for(const id of ['en','zh'])$(id).onclick=()=>{
    translate(id==='en'?'en':'zh-CN');
    try{localStorage.setItem(key,lang)}catch{notice('blocked')}
  };
  window.addEventListener('storage',e=>{if(e.key===key)translate(e.newValue)});
  $('dark').onclick=()=>$('dark').setAttribute('aria-pressed',document.documentElement.classList.toggle('night'));
  $('scroll').onscroll=report;
  new ResizeObserver(measure).observe($('paper'));
  window.onresize=measure;
  document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  $('help').onclick=()=>$('guide').showModal();
  $('open').onclick=()=>{
    $('revertSource').hidden=!own;
    problem('');$('importer').showModal();$('source').focus();
  };
  $('sample').onclick=()=>{
    shown=false;render(demo());heading();$('scroll').scrollTop=0;$('open').focus();measure();
  };
  $('choose').onclick=()=>$('file').click();
  $('source').oninput=()=>{filename='';$('filename').textContent='';problem('')};
  $('revertSource').onclick=()=>{
    if(!own)return;
    $('source').value=own.source;$('format').value=own.format;
    filename=own.name;$('filename').textContent=filename;problem('');
  };
  function busy(on){
    for(const id of ['read','choose','source','format','revertSource'])$(id).disabled=on;
    $('importer').setAttribute('aria-busy',on);
  }
  $('importer').onclose=()=>{revision++;busy(false)};
  $('file').onchange=async()=>{
    const file=$('file').files[0];if(!file)return;
    $('file').value='';
    const current=++revision;busy(true);problem('reading');
    try{
      if(file.size>2000000)throw Error('large');
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(current!==revision)return;
      const mode=/\.json$/i.test(file.name)?'json':'text';
      FernParse.read(raw,mode);
      $('source').value=raw;$('format').value=mode;
      filename=file.name;$('filename').textContent=filename;problem('');
    }catch(e){if(current===revision)problem(dict[e.message]?e.message:'fileError')}
    finally{if(current===revision)busy(false)}
  };
  $('read').onclick=()=>{
    try{
      const turns=FernParse.read($('source').value,$('format').value);
      render(turns);own={name:filename,turns,source:$('source').value,format:$('format').value};shown=true;
      heading();$('importer').close();$('scroll').scrollTop=0;measure();$('scroll').focus();
    }catch(e){problem(dict[e.message]?e.message:'fileError')}
  };
  $('export').onclick=()=>{
    const a=make('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(ctl.get(),null,2)+'\n'],{type:'application/json'}));
    a.download='LXMeasureFern-settings.json';a.click();notice('saved');
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  $('load').onclick=()=>$('settings').click();
  $('settings').onchange=async()=>{
    const f=$('settings').files[0];if(!f)return;$('settings').value='';
    try{
      if(f.size>4096)throw Error();
      ctl.set(JSON.parse(await f.text()));notice('loaded');
    }catch{notice('profile')}
  };
  let previous,index,items=[];
  function focusAction(id){$('palette').close();$(id).focus()}
  function results(){
    const q=$('search').value.toLowerCase().trim();
    items=['open','sample','focus','balanced','wide','length','cap','spacing','reset','export','load','dark','help','en','zh']
      .filter(id=>!$(id).hidden&&t(id).toLowerCase().includes(q));
    const box=$('results');box.replaceChildren();index=0;
    if(!items.length)box.append(make('p',t('noMatch')));
    items.forEach((id,i)=>{
      const b=make('button',t(id));b.onclick=()=>focusAction(id);
      if(i===0)b.className='active';box.append(b);
    });
  }
  $('find').onclick=()=>{
    previous=document.activeElement;$('search').value='';results();$('palette').showModal();$('search').focus();
  };
  $('search').oninput=results;
  $('search').onkeydown=e=>{
    if(e.isComposing||!items.length)return;
    if(e.key==='Enter'){e.preventDefault();focusAction(items[index])}
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();const list=$('results').children;
      list[index].className='';index=(index+(e.key==='ArrowUp'?-1:1)+items.length)%items.length;
      list[index].className='active';list[index].scrollIntoView({block:'nearest'});
    }
  };
  $('palette').oncancel=e=>{e.preventDefault();$('palette').close();previous?.focus()};
  window.addEventListener('keydown',e=>{
    if(e.altKey&&(e.key==='/'||e.code==='Slash')&&!document.querySelector('dialog[open]')){
      e.preventDefault();$('find').onclick();
    }
  });
})();
