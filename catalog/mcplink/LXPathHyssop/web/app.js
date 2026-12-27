'use strict';
(() => {
  const $ = id=>document.getElementById(id);
  const pref='LXPathHyssop.lang';
  let lang='en';
  try { if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN'; } catch {}
  const t=(en,zh)=>lang==='zh-CN'?zh:en;
  const words={
    privacy:['Offline only','仅本地运行'],help:['Guide','使用指南'],inputTitle:['Search inputs','查找条件'],
    title:['Command lookup','命令查找对照'],export:['Export','导出'],import:['Import JSON','导入 JSON'],
    sample:['Load an example','载入示例'],user:['Your inputs','自填数据'],posix:['Sample · Different order','示例 · 查找顺序不同'],
    windows:['Sample · Missing folder','示例 · 缺少目录'],session:['Sample · Session path','示例 · 会话临时目录'],
    command:['Command','命令名'],platform:['Platform','平台'],terminalPath:['Terminal PATH','终端 PATH'],
    assistantPath:['Assistant PATH','助手 PATH'],files:['Known executables','已知可执行文件'],
    hint:['One full path per line. No disk scan.','每行一个完整路径。不会扫描磁盘。'],
    compare:['Compare paths','对照路径'],clear:['Clear','清空'],close:['Close','关闭'],
    terminal:['Terminal','终端'],assistant:['Assistant','助手'],same:['Same launcher','同一启动器'],
    different:['Different launchers','不同启动器'],terminalOnly:['Terminal only','仅终端命中'],
    assistantOnly:['Assistant only','仅助手命中'],neither:['No listed match','清单内未命中'],
    insufficient:['Need file paths','需要文件清单'],undo:['Undo step','撤销一步'],trial:['Preview','预演'],
    unknown:['Unresolved','未解析'],duplicate:['Repeat','重复'],temporary:['Session?','疑似临时'],
    shadowed:['Hidden','被遮挡'],hit:['First hit','首个命中'],missing:['Only here','此侧独有'],
    uncertain:['Tentative','证据不足'],badJSON:['Choose valid UTF-8 case JSON up to 256 KiB.','请选择有效的 UTF-8 案例 JSON，最大 256 KiB。'],
    waiting:['Reading case…','正在读取案例…'],dirty:['Inputs changed. Compare paths to update the trace.','输入已变更。请点“对照路径”更新结果。'],
    blank:['Enter a command and two PATH values or load a sample.','填写命令名和两份 PATH，或载入示例。'],
    warn:['Replace your current inputs and preview? Export them first if you need a copy.','要替换当前输入和预演吗？如需留存，请先取消并导出。'],
    adjust:['Edit preview','手动预演'],move:['Move to the front of the assistant preview','移至助手预演首位']
  };
  const msg=key=>t(...words[key]);
  const shapes={
    shield:'M12 3 4 6v6q0 6 8 9 8-3 8-9V6z M8.5 12l2.5 2.5 5-5',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 4 2.8q-1 .3-1 2 M12 17h.01',
    upload:'M12 15V3m-5 5 5-5 5 5 M4 14v6h16v-6',
    download:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
    case:'M3 7h7l2 2h9v11H3z M4 7V4h7l2 2h7v3',
    terminal:'M3 4h18v16H3z M7 9l3 3-3 3m6 0h4',
    assistant:'M3 8h18v12H3z M12 8V4m-2 0h4 M8 13v2m8-2v2 M1 12v4m22-4v4',
    file:'M5 3h9l5 5v13H5z M14 3v6h5M9 13h6m-6 4h4',
    compare:'M3 7h17l-4-4m5 14H4l4 4M20 7l-4 4M4 17l4-4',
    close:'M5 5l14 14M5 19 19 5',up:'M5 5h14M12 21V9m-5 5 5-5 5 5',
    check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
    hidden:'M4 4l16 16M4 9l-2 3q6 9 14 6M8 6q8-4 14 6l-2 3M10 10a3 3 0 0 0 4 4',
    wire:'M2 18C13 18 11 6 22 6M2 6C13 6 11 18 22 18',
    dot:'M5 5h14v14H5zM9 9h6v6H9z',
    undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
    edit:'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5m0-9h.01',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
    flag:'M5 21V4h14l-3 5 3 5H5'
  };
  function svg(key) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+shapes[key]+'"/></svg>';
  }
  const icon=k=>'<i>'+svg(k)+'</i>';
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=svg(el.dataset.icon));
  const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const examples={
    posix:{platform:'posix',command:'npx',terminal:'/opt/node/bin:/usr/local/bin:/usr/bin:/bin:/opt/shims',
      assistant:'/usr/local/bin:/opt/shims:/usr/bin:/opt/node/bin:/bin',files:['/opt/node/bin/npx','/opt/shims/npx']},
    windows:{platform:'windows',command:'npx',terminal:'C:\\Node Tools;C:\\Apps\\bin;C:\\Tools;D:\\CLI',
      assistant:'C:\\Tools;D:\\CLI;C:\\Apps\\bin',files:['C:\\Node Tools\\npx.cmd','C:\\Node Tools\\node.exe'],pathext:'.EXE;.CMD;.BAT'},
    session:{platform:'posix',command:'npx',terminal:'/tmp/fnm/7/bin:/opt/node/bin:/usr/bin:/bin',
      assistant:'$NODE_HOME/bin:/usr/bin:/bin:/usr/bin',files:['/tmp/fnm/7/bin/npx','/opt/node/bin/npx']}
  };
  let steps=[],current=null,mode='paths',errorCode='',invalid=null,dirty=false,privateCase=false,source='posix',loading=false;
  const sep=()=>$('platform').value==='windows'?';':':';
  function data() {
    const windows=$('platform').value==='windows';
    const c={platform:$('platform').value,command:$('command').value,
      terminal:$('terminal').value,assistant:$('assistant').value,
      files:$('files').value.split(/\r?\n/).filter(Boolean)};
    if(windows) c.pathext=$('ext').value;
    if(steps.length) c.trial=steps.at(-1).path;
    return c;
  }
  function localize() {
    $('root').lang=lang;
    document.title='LXPathHyssop · '+msg('title');
    document.querySelectorAll('[data-text]').forEach(el=>el.textContent=msg(el.dataset.text));
    document.querySelectorAll('[data-label]').forEach(el=>el.setAttribute('aria-label',msg(el.dataset.label)));
    for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',String((id==='en')===(lang==='en')));
    const win=sep()===';';
    $('extBox').hidden=!win;
    $('terminal').placeholder=win?'C:\\Tools;C:\\Apps':'/opt/bin:/usr/bin';
    $('assistant').placeholder=win?'C:\\Apps':'/usr/bin';
    $('files').placeholder=win?'C:\\Tools\\npx.cmd':'/opt/bin/npx';
    if(errorCode) showError(errorCode,invalid);
  }
  function showError(code,bad=null) {
    errorCode=code; invalid=bad;
    let text=code?msg(code):'';
    if(bad) {
      try {PathModel.compare(bad.input,lang);}
      catch(e){text=e.message;}
    }
    $('error').textContent=text;
    $('error').hidden=!text;
  }
  function changeLanguage(to) {
    lang=to;
    try {localStorage.setItem(pref,lang);} catch {}
    localize();
    render();
  }
  function replaceAllowed() {
    return (!privateCase && !steps.some(step=>step.manual)) || confirm(msg('warn'));
  }
  function fill(c,key) {
    source=key;
    $('sample').value=key;
    for(const el of ['command','platform','terminal','assistant']) $(el).value=c[el];
    $('files').value=(c.files||[]).join('\n');
    $('ext').value=c.pathext||'';
    steps=c.trial===undefined?[]:[{path:c.trial,manual:true}];
    privateCase=key==='user'&&!!c.command;
    current=c.command?data():null;
    mode='paths';dirty=false;
    showError('');
    localize();render();
  }
  function changed() {
    privateCase=true;dirty=true;source='user';$('sample').value=source;
    showError('');localize();render();
  }
  function commit() {
    const c=data();
    if(dirty) delete c.trial;
    try {PathModel.compare(c,lang);}
    catch {showError('dirty',{input:c});return;}
    if(dirty && steps.length && !confirm(t('Compare new inputs and discard the preview?','要放弃预演并对照新输入吗？'))) return;
    if(dirty) steps=[];
    current=c;dirty=false;
    showError('');render();
    $('status').textContent=t('Comparison complete. ','已完成对照。')+$('explanation').textContent;
  }
  const pad=n=>String(n).padStart(2,'0');
  function answer(lane,key) {
    const hit=lane.hit;
    return '<div class="answer"><div class="resultLabel">'+icon(key)+msg(key)+
      '<small>'+(lane.index?'#'+pad(lane.index):'—')+'</small></div><strong id="'+key+'Hit" class="'+(hit?'':'miss')+'">'+
      safe(hit||msg(!current.files.length?'insufficient':'neither'))+'</strong>'+
      (lane.uncertain?'<span class="warning">'+(current.files.length?t('Unresolved entries may change this result.','未解析条目可能改变结果。'):msg('uncertain'))+'</span>':'')+'</div>';
  }
  function tag(type,name,ico) {
    return '<span class="tag '+type+'">'+(ico?icon(ico):'')+name+'</span>';
  }
  function row(r,lane,key) {
    const isHit=r.rank===lane.index;
    const flags=[];
    if(isHit) flags.push(tag('match',msg('hit'),'check'));
    if(r.shadowed) flags.push(tag('',msg('shadowed'),'hidden'));
    if(r.matches.length>1) flags.push(tag('','+'+(r.matches.length-1)));
    if(r.excluded.length) flags.push(tag('alert',t('Suffix skipped','跳过后缀')));
    if(r.unknown) flags.push(tag('alert',msg('unknown')));
    if(r.temporary) flags.push(tag('alert',msg('temporary'),'clock'));
    if(r.duplicate) flags.push(tag('',msg('duplicate')+' #'+pad(r.duplicate)));
    if(!flags.length && !r.peer) flags.push(tag('',msg('missing')));
    const move=key==='assistant' && r.rank>1 && !r.unknown && !r.duplicate;
    return '<div class="step '+(isHit?'hit':r.unknown||r.temporary?'caution':'')+'"><span class="num">'+pad(r.rank)+
      '</span><span class="dir">'+safe(r.directory||t('(empty)','（空）'))+'</span>'+
      (flags.length?'<span class="tags">'+flags.join('')+'</span>':'')+
      (move?'<button class="mini" title="'+msg('move')+'" aria-label="'+msg('move')+' '+r.rank+'" data-move="'+r.rank+'">'+icon('up')+'</button>':'')+'</div>';
  }
  const columns=()=>'<div class="columns">'+['terminal','assistant'].map(key=>'<div class="laneTitle">'+icon(key)+msg(key)+'</div>').join('')+'</div>';
  function table(pair) {
    return columns()+'<div class="map"><div class="lane" id="left">'+pair.terminal.rows.map(r=>row(r,pair.terminal,'terminal')).join('')+
      '</div><svg id="links" aria-hidden="true"></svg><div></div><div class="lane" id="right">'+
      pair.assistant.rows.map(r=>row(r,pair.assistant,'assistant')).join('')+'</div></div><div class="legend"><span>'+
      icon('wire')+t('Lines connect matching directories','连线表示两侧相同的目录')+'</span><span>'+
      icon('up')+t('Move to first in preview','预演移到首位')+'</span></div>';
  }
  function findings(pair,report) {
    let html=pair.notes.map(n=>'<p class="detail">'+n+'</p>').join('');
    if(report.extensions.length) html+='<p class="detail">PATHEXT · '+safe(report.extensions.join(' → '))+'</p>';
    for(const k of ['terminal','assistant']) {
      html+='<div class="detail"><h3>'+msg(k)+'</h3>';
      for(const r of pair[k].rows) {
        const notes=[];
        if(r.unknown) notes.push(t('Cannot resolve this entry without external information.','缺少外部信息，无法解析。'));
        else if(r.duplicate) notes.push(msg('duplicate')+' #'+r.duplicate);
        else if(!r.peer) notes.push(msg('missing'));
        else notes.push(msg(k==='assistant'?'terminal':'assistant')+' #'+pad(r.peer));
        if(r.temporary) notes.push(msg('temporary'));
        if(!r.matches.length && !r.unknown && !r.duplicate) notes.push(msg(report.candidateCount?'neither':'insufficient'));
        html+='<p><code>'+pad(r.rank)+' '+safe(r.directory)+'</code> · '+notes.join(' · ')+'</p>';
        r.excluded.forEach(file=>html+='<p>'+t('Skipped by PATHEXT','PATHEXT 已跳过')+' · <code>'+safe(file)+'</code></p>');
        r.matches.forEach((file,i)=>html+='<p>'+msg(i||r.shadowed?'shadowed':'hit')+' · <code>'+safe(file)+'</code></p>');
      }
      html+='</div>';
    }
    return html;
  }
  let activePair;
  function wires() {
    if(!$('links')) return;
    const l=$('left'),r=$('right'),g=$('links');
    const width=r.offsetLeft-l.offsetWidth;
    const h=Math.max(l.offsetHeight,r.offsetHeight);
    g.style.left=l.offsetWidth+'px';
    g.setAttribute('width',width);g.setAttribute('height',h);
    let lines='';
    for(const item of activePair.terminal.rows) {
      if(!item.peer||item.duplicate) continue;
      const a=l.children[item.rank-1],b=r.children[item.peer-1];
      const y1=a.offsetTop+a.offsetHeight/2, y2=b.offsetTop+b.offsetHeight/2;
      const strong=item.matches.length>0;
      const color=strong?'#248464':'#9db2a6';
      lines+='<g fill="'+color+'"><path d="M1 '+y1+' C'+width*.49+' '+y1+' '+width*.51+' '+y2+' '+(width-1)+' '+y2+'" stroke="'+color+'" stroke-width="'+(strong?2.8:1.65)+'" fill="none"/>'+
        '<circle cx="1" cy="'+y1+'" r="3.4"/><circle cx="'+(width-1)+'" cy="'+y2+'" r="3.4"/></g>';
    }
    g.innerHTML=lines;
  }
  const observer=new ResizeObserver(wires);
  function render() {
    observer.disconnect();
    $('export').disabled=dirty||!current;
    if(dirty||!current) {
      $('result').innerHTML='<p class="sheet notice">'+icon('info')+msg(dirty?'dirty':'blank')+'</p>';
      return;
    }
    const report=PathModel.compare(current,lang);
    const pair=report.after||report.before;
    activePair=pair;
    const same=pair.outcome==='same';
    const demo=steps.length>0;
    const recommended=pair.terminal.hit&&!same&&!pair.terminal.rows[pair.terminal.index-1].temporary;
    const action=recommended?'<button id="align" class="primary">'+icon('up')+t('Try terminal first','尝试终端优先')+'</button>':'';
    const undo=demo?'<button id="undo">'+icon('undo')+msg('undo')+'</button>':'';
    const history=demo?'<p id="history">'+t('Original assistant match','助手原始命中')+' · '+safe(report.before.assistant.hit||msg(!report.candidateCount?'insufficient':'neither'))+'</p>':'';
    $('result').innerHTML='<div class="summary"><div class="pair">'+answer(pair.terminal,'terminal')+answer(pair.assistant,'assistant')+
      '</div><div class="reason"><span class="badge '+(same?'ok':'warn')+'">'+icon(same?'check':'compare')+msg(pair.outcome)+'</span><p id="explanation">'+
      pair.explanation+'</p></div>'+history+'</div><section class="sheet trace"><div class="line traceTop"><h2>'+
      t('Search order','查找顺序')+'</h2><div class="tabs"><button id="paths" aria-pressed="'+(mode==='paths')+'">'+t('Paths','路径')+
      '</button><button id="details" aria-pressed="'+(mode==='details')+'">'+t('Details','详细解释')+'</button></div></div>'+
      (mode==='paths'?table(pair):findings(pair,report))+'</section>'+
      '<section class="line trial"><div><h3>'+(demo?msg('trial')+' · '+t('Step ','第 ')+steps.length+t('',' 步'):t('Test a change','预演调整'))+
      '</h3><small>'+t('Only the assistant preview changes.','仅变更助手预演，保留原始输入。')+'</small></div><div class="switches">'+undo+
      '<button id="adjust">'+icon('edit')+msg('adjust')+'</button>'+action+'</div></section>'+
      '<p class="foot">'+icon('shield')+report.scope+'</p>';
    if($('links')) {wires();observer.observe($('left'));observer.observe($('right'));}
  }
function showModal(title,html) {
    $('modalTitle').textContent=title;
    $('content').innerHTML=html;
    $('modal').showModal();
  }
  function trial(value,manual=false) {
    const change={...current,trial:value};
    PathModel.compare(change,lang);
    if(steps.length>=100) throw Error(t('Undo a step before adding more.','请先撤销一步再继续。'));
    current=change;steps.push({path:value,manual});
    mode='paths';render();
    $('status').textContent=msg('trial')+' '+steps.length+' '+$('explanation').textContent;
  }
  function moveFirst(path,rank) {
    const rows=activePair.assistant.rows.map(r=>r.directory);
    if(rank) rows.splice(rank-1,1);
    try {trial([path,...rows].join(sep()));$('undo').focus({preventScroll:true});}
    catch(e){showModal(msg('trial'),'<p>'+safe(e.message)+'</p>');}
  }
  function adjust() {
    showModal(msg('adjust'),'<label>'+msg('assistantPath')+'<textarea id="draft" rows="5" spellcheck="false"></textarea></label>'+
      '<p>'+t('Separate directories with ','目录分隔符为 ')+sep()+'</p><p id="problem" role="alert"></p><button id="apply" class="primary">'+t('Apply preview','应用预演')+'</button>');
    $('draft').value=current.trial??current.assistant;
    $('apply').onclick=()=>{
      try {trial($('draft').value,true);$('modal').close();$('undo').focus({preventScroll:true});}
      catch(e){$('problem').textContent=e.message;}
    };
    $('draft').focus();
  }
  $('result').addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b) return;
    if(b.id==='paths'||b.id==='details') {
      mode=b.id;render();$(mode).focus({preventScroll:true});
    } else if(b.id==='align') {
      const lane=activePair.terminal, r=lane.rows[lane.index-1];
      moveFirst(r.directory,r.peer);
    } else if(b.dataset.move) {
      const rank=Number(b.dataset.move);
      moveFirst(activePair.assistant.rows[rank-1].directory,rank);
    } else if(b.id==='adjust') adjust();
    else if(b.id==='undo') {
      steps.pop();current=data();render();
      ($('undo')||$('adjust')).focus({preventScroll:true});
      $('status').textContent=msg('undo')+' '+$('explanation').textContent;
    }
  });
  $('help').onclick=()=>showModal(msg('help'),
    '<h3>'+t('Start with sanitized data','准备脱敏数据')+'</h3><p>'+
    t('Choose a sample or clear it. Enter a filename without arguments. Paste both PATH values, then list the full paths of known executables. Use consistent replacements for private names.',
      '先试示例或清空。填不带参数的文件名、两份 PATH 和已知可执行文件完整路径。请先将私人名称统一替换。')+
    '</p><p>'+t('Use : on POSIX and ; on Windows. Quote a Windows folder containing a semicolon. Without PATHEXT we model .COM;.EXE;.BAT;.CMD. No variables, aliases or working directories are expanded.',
      'POSIX 用冒号，Windows 用分号。含分号的 Windows 目录需用英文双引号。未填 PATHEXT 时按 .COM;.EXE;.BAT;.CMD 模拟。不展开变量、别名或工作目录。')+
    '</p><h3>'+t('Compare and test','对照与预演')+'</h3><p>'+
    t('Press Ctrl + Enter or click Compare paths. Read Details for the search trace. A listed match can hide later files. A miss only refers to your list. A session label is a clue, not proof.',
      '按 Ctrl + Enter 或点“对照路径”。详细解释列出查找过程。先命中的文件可能遮挡后续候选。未命中仅指所给清单。临时目录标签仅供排查。')+
    '</p><p>'+t('Try terminal first moves its matching directory to the front of the assistant preview. Edit the preview or undo each step. Export a case to reopen it. Only your language preference is saved automatically.',
      '“尝试终端优先”将终端命中目录放到助手预演首位。可以编辑预演或逐步撤销。导出案例可再次导入。只有明确选择的语言会自动保存在本机。')+'</p>');
  $('close').onclick=()=>$('modal').close();
  function download(name,object) {
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(object,null,2)+'\n'],{type:'application/json'}));
    a.download='LXPathHyssop-'+name+'.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    $('modal').close();
  }
  $('export').onclick=()=>{
    showModal(msg('export'),'<h3>'+t('Share a report','分享报告')+'</h3><p>'+
      t('Replace paths with stable numbers within this report. Names and extensions are removed. Order and counts remain visible.',
        '同一份报告内用固定编号代替路径，隐藏文件名及扩展名。顺序与数量仍可见。')+
      '</p><label><input type="checkbox" id="mask" checked> '+t('Mask names and paths','隐藏名称和路径')+
      '</label><button id="report" class="primary">'+icon('download')+t('Download report','下载报告')+
      '</button><h3>'+t('Reopen later','稍后继续')+'</h3><p>'+
      t('A case includes all original names, paths and the latest preview. Keep this file private.','案例包含原始名称、路径和最后一次预演。请妥善保管。')+
      '</p><button id="save">'+icon('download')+t('Save unmasked case','保存未脱敏案例')+'</button>');
    $('report').onclick=()=>download('report',PathModel.compare({...current,redact:$('mask').checked},lang));
    $('save').onclick=()=>download('case',current);
  };
  $('clear').onclick=()=>{
    if(replaceAllowed()) {
      fill({platform:$('platform').value,terminal:'',assistant:'',command:''},'user');
      $('command').focus();
    }
  };
  $('sample').onchange=()=>{
    if(replaceAllowed()) fill(examples[$('sample').value],$('sample').value);
    else $('sample').value=source;
  };
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    $('file').value='';
    if(!file||loading) return;
    loading=true;$('import').disabled=true;
    showError('waiting');
    let obj;
    try {
      if(file.size>262144) throw Error();
      obj=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
    } catch {showError('badJSON');return;}
    finally {loading=false;$('import').disabled=false;}
    try {PathModel.compare(obj,lang);}
    catch {showError('badJSON',{input:obj});return;}
    showError('');
    if(replaceAllowed()) fill(obj,'user');
  };
  for(const key of ['terminal','assistant','files','command','platform','ext']) $(key).oninput=changed;
  $('compare').onclick=commit;
  $('en').onclick=()=>changeLanguage('en');
  $('zh').onclick=()=>changeLanguage('zh-CN');
  document.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!$('modal').open) {e.preventDefault();commit();}
  });
  fill(examples.posix,'posix');
})();
