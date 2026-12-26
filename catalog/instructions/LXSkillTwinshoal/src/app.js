'use strict';
(() => {
const $=id=>document.getElementById(id);
const modal=document.querySelector('dialog');
const key='LXSkillTwinshoal.language';
let lang='en';
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN';}catch{}
const t=(en,zh)=>lang==='en'?en:zh;
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={
  left:['Left','左侧'],right:['Right','右侧'],base:['Common base','共同底稿'],
  same:['Identical','一致'],version:['Version change','版本变化'],casing:['Case conflict','大小写冲突'],encoding:['Encoding','编码不同'],
  leftOnly:['Left only','仅左侧'],rightOnly:['Right only','仅右侧'],changed:['Content edit','内容变化'],duplicate:['Name conflict','重名冲突'],
  both:['Keep both','保留双方'],skip:['Skip','跳过'],fromLeft:['Use left','采用左侧'],fromRight:['Use right','采用右侧'],
  all:['All','全部'],diff:['Differences','有差异'],picked:['Selected','已选'],none:['No choice','尚未选择'],
  unsafe:['Invalid or unsafe path. Choose a clean folder with portable file names.','路径无效或不安全。请选用文件名可跨系统使用的干净目录。'],
  private:['Possible private data or a restricted file. Remove it from a separate copy and try again.','检测到疑似私密内容或受限文件。请从单独的副本中排除后重试。'],
  collision:['Some paths collide on a case-insensitive disk. Separate those files before importing.','部分路径在忽略大小写的磁盘上会重名。请先分开这些文件。'],
  link:['Links and shortcuts are not allowed. Select a verified copy with regular files.','不接受链接或快捷方式。请改选已核实的普通文件副本。'],
  empty:['No SKILL.md found. Check the spelling and choose a skill folder or its parent.','找不到 SKILL.md。请核对文件名，选择技能目录或其上级目录。'],
  limit:['Choose a smaller tree. Limit per side is 400 skills, 2,000 files, 8 MiB each and 32 MiB total.','请选择更小的目录。每侧最多 400 项技能、2,000 个文件，单文件 8 MiB，合计 32 MiB。'],
  read:['Could not read this folder. Check permissions and try a fresh copy.','读取失败。请检查权限并重选可读的副本。'],
  badText:['Cannot read SKILL.md. Use UTF-8 or UTF-16 with a byte order mark.','无法读取 SKILL.md。请使用 UTF-8 或带字节序标记的 UTF-16。'],
  download:['Could not create the ZIP. Review the selected files and try again.','未能创建 ZIP。请检查选定文件后重试。']
};
const L=id=>t(...labels[id]);
const glyph={
  folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 10h18',
  box:'m12 3 9 5v9l-9 5-9-5V8z M3 8l9 5 9-5m-9 5v9M7.5 5.5l9 5',
  undo:'M9 5 3 11l6 6M4 11h11a6 6 0 0 1 6 6v2',
  base:'M12 8v6m-6 2v-3h12v3M9 2h6v6H9zM3 16h6v6H3zM15 16h6v6h-6z',
  right:'M4 12h16m-6-6 6 6-6 6',left:'M20 12H4m6-6-6 6 6 6',both:'M4 8h16m-5-5 5 5-5 5M20 16H4m5-5-5 5 5 5',
  skip:'M5 5 15 12 5 19zM19 5v14',help:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.1',
  shield:'m12 2 8 4v6q-1 6-8 10-7-4-8-10V6zM8 12l3 3 5-6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  next:'m9 5 7 7-7 7',close:'M6 6l12 12M6 18 18 6',check:'m4 13 5 5L20 6',
  reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  stack:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5'
};
const ico=id=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyph[id]+'"/></svg>';
const tag=(cls,txt)=>'<span class="tag '+cls+'">'+esc(txt)+'</span>';
const bytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(1)+' MiB';
const total=files=>files.reduce((n,f)=>n+f.bytes.length,0);
const countFiles=n=>t(n+' file'+(n===1?'':'s'),n+' 个文件');
const countSkills=n=>t(n+' skill'+(n===1?'':'s'),n+' 项技能');
const action=choice=>L(({left:'fromLeft',right:'fromRight'})[choice]||choice);
const arrow=side=>L(side)+' → '+L(side==='left'?'right':'left');
const encode=new TextEncoder();
let sides, rows, demo, active, filter, choices, undo, error, notice, busy=false, sideToPick;
const routes=()=>Twin.plan(rows,choices);

function sample(){
  const data={left:[],right:[],base:[]};
  function push(side,name,version,body,extra={},folder=name){
    const files={'SKILL.md':'---\nname: '+name+'\ndescription: '+body+'\nmetadata:\n  version: "'+version+'"\n---\n'+body+'\n',...extra};
    for(const [path,text] of Object.entries(files))data[side].push({path:folder+'/'+path,bytes:encode.encode(text)});
  }
  for(const side of ['left','right','base']){
    const west=side==='left',east=side==='right';
    push(side,'tidal-report',west?'2.4.0':east?'2.1.0':'2.0.0','Summarize observations in a daily tide report.',{
      'references/levels.csv':'time,height_m\n06:00,'+(west?'2.05':east?'2.30':'2.10')+'\n',
      'templates/daily.md':'# Tide report\n\nStation | High | Low\n',
      ...(west?{'notes/units.md':'Record heights in metres.\n'}:{})
    });
    push(side,'chart-labels','1.3.0','Prepare labels for a coastal chart.',{'labels.txt':west?'Bay\nHarbor\n':'Bay\nPoint\n'});
    if(west)push(side,'lighthouse-log','1.0.0','Summarize lighthouse sightings.',{'example.txt':'North lantern'});
    if(east)push(side,'soundings','1.5.0','Group depth readings by station.',{'records.csv':'station,depth\nC,15\n'});
    push(side,'port-guide','1.2.2','Organize public harbor notes.',{'guide.txt':(west?'\uFEFF':'')+'Pier and pier head\n'});
    push(side,'sail-plan','3.0.0','List waypoints for the next passage.',{[west?'Route.md':'route.md']:'# Waypoints\nCove\nQuay\n'},west?'sail-plan':'Sail-Plan');
    push(side,'weather-notes','1.1.1','Format weather observations.');
    push(side,'watch-list','1.0.1','Organize a list of watch times.',{'watch.txt':'08:00\n12:00\n16:00'});
  }
  demo=true;
  sides={left:{name:'Harbor Studio',items:Twin.scan(data.left)},right:{name:'Field Notebook',items:Twin.scan(data.right)},base:{name:'Shared origin',items:Twin.scan(data.base)}};
  reset();
}
function reset(){
  rows=sides.left && sides.right?Twin.compare(sides.left.items,sides.right.items,sides.base?.items):[];
  choices=[];undo=[];error=notice=null;active=0;filter='all';$('search').value='';$('list').scrollTop=0;
  render();
}
function bank(side){
  const node=$('bank-'+side), tree=sides[side];
  node.dataset.label=tree?.name||'';
  node.innerHTML='<div class="kicker">'+ico('folder')+t(L(side)+' folder',L(side)+'目录')+'</div><div class="bankline"><div><h2>'+
    (tree?esc(tree.name):t('Choose a folder','请选择目录'))+'</h2><p>'+(tree?countSkills(tree.items.length)+' · '+countFiles(tree.items.reduce((n,s)=>n+s.files.length,0)):t('SKILL.md + files','SKILL.md 与附属文件'))+
    '</p></div><button id="pick-'+side+'" aria-label="'+t('Choose '+side+' folder','选择'+L(side)+'目录')+'">'+ico('folder')+t('Choose folder','选择目录')+'</button></div>';
  $('pick-'+side).onclick=()=>pick(side);
}
function messages(){
  $('alert').textContent=error?L(error):'';
  $('live').innerHTML=busy?t('Reading selected files…','正在读取选定文件…'):notice==='done'?'<span id="done">'+t('ZIP prepared. Check your downloads and open ROUTES.txt before copying.','ZIP 已生成。请查看浏览器下载，复制前先阅读 ROUTES.txt。')+'</span>':
    notice==='undo'?t('Last decision undone.','已撤销上一次选择。'):notice==='loaded'?t('Folder loaded. Previous decisions cleared.','已载入目录，原有选择已清除。'):'';
}
function render(){
  document.documentElement.lang=lang;
  document.documentElement.className=t('','zh');
  for(const id of ['en','zh'])$(id).setAttribute('aria-pressed',id===t('en','zh'));
  const title=t('Compare skill folders','技能目录双向迁移');
  document.querySelector('h1').textContent=title;
  document.title='LXSkillTwinshoal · '+title;
  $('help').innerHTML=ico('help')+t('Guide','使用说明');
  $('demo').textContent=demo?t('Sample data','合成样例'):'';
  $('sample').innerHTML=ico('reset')+(demo?t('Reset sample','重置样例'):t('Load sample','载入样例'));
  $('pick-base').innerHTML=ico('base')+(sides.base?t('Change base','更换底稿'):t('Add base','添加底稿'));
  $('pick-base').disabled=demo||!sides.left||!sides.right;
  $('pick-base').hidden=demo;
  $('remove-base').hidden=!sides.base||demo;
  $('remove-base').textContent=t('Remove base','移除底稿');
  bank('left');bank('right');
  $('meta').innerHTML='<span>'+ico('shield')+(demo?t('Try a decision below, or choose a folder to start with your own files.','试选下方方案，或选择任一目录，开始对照自己的文件。'):t('Read-only copies. Changing a folder clears all decisions.','只读副本。更换目录将清空全部选择。'))+'</span>'+
    '<span id="bank-base" data-label="'+esc(sides.base?.name||'')+'">'+ico('base')+(sides.base?L('base')+' · '+esc(sides.base.name):t('No base · History unknown','无底稿 · 修改历史未知'))+'</span>';
  $('find-icon').innerHTML=ico('search');
  $('search').placeholder=t('Find a skill or path','搜索技能或路径');
  $('search').setAttribute('aria-label',$('search').placeholder);
  $('privacy').innerHTML=ico('shield')+t('Offline · No files uploaded or changed · Scripts never run','离线处理 · 不上传或改写文件 · 不运行技能脚本');
  messages(); refresh();
}
const selected=id=>choices[id] && choices[id]!=='skip';
function visible(){
  const query=$('search').value.toLowerCase().trim();
  return rows.filter(row=>(filter==='all'||(filter==='diff'?row.status!=='same':selected(row.id))) &&
    (!query || [row.name,row.l?.folder,row.r?.folder,...row.files.flatMap(x=>[x.l?.path,x.r?.path])].some(v=>v?.toLowerCase().includes(query))));
}
function refresh(focusId){
  const list=visible(), scroll=$('list').scrollTop;
  if(!list.some(r=>r.id===active)) active=list[0]?.id;
  $('total').textContent=countSkills(list.length);
  $('filters').innerHTML=['all','diff','picked'].map(id=>'<button id="filter-'+id+'" aria-pressed="'+(filter===id)+'">'+L(id)+' '+rows.filter(r=>id==='all'||(id==='diff'?r.status!=='same':selected(r.id))).length+'</button>').join('');
  for(const id of ['all','diff','picked'])$('filter-'+id).onclick=()=>{filter=id;refresh('filter-'+id);};
  $('list').innerHTML=list.map(row=>{
    const choice=choices[row.id];
    return '<button class="row" data-status="'+row.status+'" id="row-'+row.id+'" aria-current="'+(row.id===active)+'">'+
      (selected(row.id)?'<span class="chosen">'+ico('check')+'</span>':ico('stack'))+'<span class="item">'+esc(row.name)+
      (row.duplicate?'<small>'+esc((row.l||row.r).folder)+'</small>':'')+'</span>'+tag(choice?(choice==='skip'?'skip':'selected'):row.status,choice?(choice==='both'||choice==='skip'?action(choice):arrow(choice)):L(row.status))+'</button>';
  }).join('') || '<p id="no-match" class="empty">'+(rows.length?t('No matches. Clear the search or choose All.','没有匹配项。请清空搜索或选择“全部”。'):t('Waiting for two folders','等待选择两侧目录'))+'</p>';
  for(const row of list)$('row-'+row.id).onclick=()=>{active=row.id;refresh('row-'+active);};
  $('list').scrollTop=scroll;
  detail(rows[active]);
  const plan=routes(), count=rows.filter(r=>selected(r.id)).length;
  $('summary').innerHTML=ico('box')+'<b>'+t(count+' selected', '已选 '+count+' 项')+'</b><span>'+t('To left','复制到左侧')+' '+plan.filter(r=>r.to==='left').length+' &nbsp;·&nbsp; '+t('To right','复制到右侧')+' '+plan.filter(r=>r.to==='right').length+' &nbsp;·&nbsp; '+bytes(plan.reduce((n,r)=>n+total(r.skill.files),0))+'</span>';
  $('undo').disabled=!undo.length;
  $('undo').innerHTML=ico('undo')+t('Undo','撤销');
  $('review').disabled=!plan.length;
  $('review').innerHTML=t('Review & export','复查并导出')+ico('right');
  if(focusId) ($(focusId)||$('search')).focus({preventScroll:true});
}
function describe(row){
  if(row.duplicate||row.folderConflict) return t('Names overlap. Copies stay in separate numbered folders. Check their identities before installing.','名称存在冲突。副本用独立编号隔开，安装前请核实技能标识。');
  if(row.status==='same')return t('All relative file paths and bytes match. No transfer is needed.','所有相对文件路径和字节都一致，无需迁移。');
  if(!row.l||!row.r)return t('This skill appears on one side only. Copy the entire skill or skip it.','仅一侧存在这项技能。可以复制完整技能或跳过。');
  if(row.casing)return t('Check capitalization. Some disks treat these spellings as the same path.','请检查大小写。某些磁盘会把不同写法视为同一路径。');
  if(row.parallel===true)return t('Both copies changed from the common base. Check the files before choosing a side.','两侧都偏离了共同底稿。请先核对文件，再选择采用哪一侧。');
  if(row.parallel===false)return t('Only one copy differs from the common base. Check the file changes below.','仅有一侧与共同底稿不同，请核对下方文件变化。');
  return t('Same name, different files. Without a matching base, parallel edits are possible.','同名技能的文件不同。缺少匹配的共同底稿，可能存在并行修改。');
}
function identity(skill,side){
  return '<div class="identity">'+ico('folder')+'<div><div class="kicker">'+L(side)+'</div><strong>'+
    (skill?(skill.version?esc(skill.version):t('No version','未标版本'))+' · '+countFiles(skill.files.length)+' · '+bytes(total(skill.files)):t('Absent','无此技能'))+'</strong>'+
    (skill?'<code>'+esc(skill.folder)+'/</code>'+(skill.fallback?'<small> · '+t('Folder as name','按目录名识别')+'</small>':''):'')+'</div></div>';
}
const enc=f=>f.enc==='binary'?t('Binary / other','二进制或其他'):f.enc;
const stats=f=>f?esc(enc(f))+' · '+bytes(f.bytes.length):'—';
function detail(row){
  if(!row){
    const next=!sides.left?'left':'right';
    $('details').innerHTML='<div class="empty" id="waiting"><h2>'+(rows.length?t('No skills in view','没有可显示的技能'):t('Choose the '+next+' folder','请选择'+L(next)+'目录'))+'</h2><p>'+
      (rows.length?t('Show the full list to continue.','恢复全部列表后继续。'):t('Select another authorized tree, or start with an empty destination.','选择另一份授权目录，也可以使用空白目标。'))+'</p><button id="recover">'+(rows.length?t('Show all','显示全部'):t('Use empty destination','使用空白目标'))+'</button></div>';
    $('recover').onclick=()=>{
      if(rows.length){filter='all';$('search').value='';refresh();}
      else{sides[next]={name:'∅',items:[]};reset();}
    };
    return;
  }
  const {l,r}=row;
  const status=[row.status,...['version','casing','encoding'].filter(k=>row[k]&&row.status!==k)];
  const choice=choices[row.id];
  const summary=choice==='both'?t('Two copies in separate folders. Neither original is replaced.','两份副本分开存放，均不替换原件。'):
    selected(row.id)?arrow(choice)+' · '+(l&&r?t('Whole skill replacement. Review before copying.','按整个技能替换，复制前请核对。'):t('Copy as a new skill.','复制为新技能。')):
    choice?t('Skipped. No files from this skill will be exported.','已跳过。该技能的文件不会导出。'):t('Choose the copy to send. Unselected skills stay out of the ZIP.','选择要迁移的副本。未选择的技能不会进入 ZIP。');
  $('details').innerHTML='<div class="detail-head"><h2>'+esc(row.name)+'</h2><div class="tags">'+status.map(s=>tag(s,L(s))).join('')+
    (row.parallel?'<span id="parallel" class="tag">'+t('Parallel edits','两侧均修改')+'</span>':'')+'</div></div><p class="hint">'+describe(row)+'</p>'+
    '<div class="compare">'+identity(l,'left')+identity(r,'right')+'</div>'+
    '<div class="file-labels"><span>'+t('Files','文件')+' · '+t(row.changes.length+' difference'+(row.changes.length===1?'':'s'),row.changes.length+' 处差异')+'</span><span>'+L('left')+'</span><span>'+L('right')+'</span><span>'+t('Change','变化')+'</span></div>'+
    '<div class="file-list">'+row.files.map((pair,i)=>{
      const {l,r,same}=pair, status=same?'same':!r?'leftOnly':!l?'rightOnly':l.path!==r.path?'casing':l.enc!==r.enc?'encoding':'changed';
      return '<button class="file-row" id="file-'+i+'"><span class="doc">'+ico('file')+esc((l||r).path)+'</span><span aria-label="'+L('left')+'">'+stats(l)+'</span><span aria-label="'+L('right')+'">'+stats(r)+'</span>'+tag(status,L(status))+ico('next')+'</button>';
    }).join('')+'</div>'+
    (row.status==='same'?'':'<div class="resolve"><div class="section-label">'+t('Transfer decision','迁移方案')+'<span>'+t('Select a file above to preview it','选择上方文件可预览内容')+'</span></div><div class="decision">'+['left','right','both','skip'].map(k=>'<button id="choose-'+k+'" aria-pressed="'+(k===choice)+'" '+((!l&&['left','both'].includes(k)||!r&&['right','both'].includes(k))?'disabled':'')+'>'+ico(k==='left'?'right':k==='right'?'left':k)+action(k)+'</button>').join('')+
    '</div><div role="status" class="impact '+(choice?'picked':'')+'">'+summary+'</div></div>');
  row.files.forEach((pair,i)=>$('file-'+i).onclick=()=>preview(pair));
  if(row.status==='same')return;
  for(const k of ['left','right','both','skip'])$('choose-'+k).onclick=()=>{
    if(choices[row.id]!==k){undo.push([row.id,choices[row.id]]);choices[row.id]=k;}
    notice=error=null;messages();refresh('choose-'+k);
  };
}

function popup(title,body,foot='',id='panel'){
  modal.id=id;
  modal.innerHTML='<div class="line"><h2 id="dialog-title">'+esc(title)+'</h2><button id="close" class="text" aria-label="'+t('Close','关闭')+'">'+ico('close')+'</button></div><article>'+body+'</article>'+(foot?'<div class="foot">'+foot+'</div>':'');
  $('close').onclick=()=>modal.close();
  modal.showModal();modal.scrollTop=0;
}
function preview(pair){
  const texts=[pair.l,pair.r].map(f=>f && Twin.decode(f.bytes).text);
  const lines=texts.map(text=>text?.slice(0,16000).split(/\r\n?|\n/).slice(0,300));
  const start=pair.l && pair.r?pair.l.bytes.findIndex((b,i)=>pair.r.bytes[i]!==b):-1;
  const offset=start<0 && !pair.same && pair.l && pair.r && pair.l.bytes.length!==pair.r.bytes.length?pair.l.bytes.length:start;
  const content=[pair.l,pair.r].map((f,i)=>{
    let body='';
    if(f){
      const data=lines[i]?lines[i].map((line,k)=>{
        const value=esc(line)||' ';
        return lines[1-i]?.[k]===line?'<div>'+value+'</div>':'<mark>'+value+'</mark>';
      }).join(''):Array.from(f.bytes.slice(0,256),n=>n.toString(16).padStart(2,'0')).join(' ');
      body='<h3>'+esc(f.path)+'</h3>'+stats(f)+'<pre tabindex="0">'+data+'</pre>';
    }
    return '<section><b>'+L(i?'right':'left')+'</b>'+(body||'<p>—</p>')+'</section>';
  }).join('');
  popup(t('File comparison','文件对照'),'<p>'+(offset>=0?t('First differing byte at offset '+offset+'. ','首个不同字节偏移量为 '+offset+'。'):'')+
    t('Preview highlights by line number. Up to 300 lines or 16,000 characters, or 256 binary bytes.','按行号标出差异。预览最多 300 行或 16,000 字符，二进制显示前 256 字节。')+'</p><div class="compare">'+content+'</div>','','preview');
}
function pick(side){
  if(busy)return;
  sideToPick=side;
  popup(side==='base'?L('base'):t('Choose '+side+' folder','选择'+L(side)+'目录'),
    '<p>'+t('Choose a folder containing SKILL.md or a collection of skill folders. Exclude hidden files, credentials, shortcuts, links and private items first.','选择包含 SKILL.md 的目录或多个技能的上级目录。请事先排除隐藏文件、凭据、快捷方式、链接和私密项。')+'</p><p>'+
    t('Browsers can hide link metadata. For an extra check, run check-tree.cjs from the source package first. The browser may call this “upload”. Files stay here.','浏览器可能隐藏链接属性。可先用源码包中的 check-tree.cjs 做额外预检。系统窗口可能显示“上传”，文件仍只在本机处理。')+
    '</p><p>'+(demo?t('This will replace the entire sample.','成功选取后将移除全部样例。'):t('Loading a new folder will reset your decisions.','成功载入新目录会清空已作出的选择。'))+
    '</p><label><input type="checkbox" id="consent">'+t('I verified this is an authorized, link-free folder with no private data.','我已核实该目录获得授权，且不含任何链接和私密资料。')+'</label>',
    '<button id="cancel">'+t('Cancel','取消')+'</button><button id="browse" class="primary" disabled>'+ico('folder')+t('Browse folders','浏览目录')+'</button>');
  $('cancel').onclick=()=>modal.close();
  $('consent').onchange=()=>{$('browse').disabled=!$('consent').checked;};
  $('browse').onclick=()=>{if($('consent').checked){$('folder').value='';$('folder').click();}};
}
$('folder').onchange=async()=>{
  const files=Array.from($('folder').files);
  if(!files.length || busy || !modal.open || !$('consent')?.checked)return;
  modal.close();
  busy=true;notice=error=null;messages();
  document.querySelector('main').inert=true;
  try{
    const root=files[0].webkitRelativePath.split('/')[0];
    Twin.safe(root);
    const entries=files.map(file=>{
      const path=file.webkitRelativePath;
      if(!path.startsWith(root+'/') || !path.endsWith('/'+file.name)) throw Error('unsafe');
      return {path:path.slice(root.length+1),size:file.size,file};
    });
    Twin.validate(entries);
    // Do not read unrelated siblings. Only read files below an exact manifest.
    const owners=entries.filter(e=>e.path==='SKILL.md'||e.path.endsWith('/SKILL.md')).map(e=>e.path.slice(0,-8));
    if(owners.length>400) throw Error('limit');
    const owned=entries.filter(e=>owners.some(p=>e.path.startsWith(p)));
    for(const entry of owned){
      entry.bytes=new Uint8Array(await entry.file.arrayBuffer());
      if(entry.bytes.length!==entry.size)throw Error('read');
      delete entry.file;
    }
    const items=Twin.scan(owned,root);
    if(demo){sides={};demo=false;}
    if(sideToPick!=='base')delete sides.base;
    sides[sideToPick]={name:root,items};
    reset();
    notice='loaded';
  }catch(e){
    error=e.message==='encoding'?'badText':Object.hasOwn(labels,e.message)?e.message:'read';
  }finally{
    $('folder').value='';busy=false;document.querySelector('main').inert=false;
    messages();$('pick-'+sideToPick)?.focus();
  }
};
const routeType=r=>r.review?t('Keep separate · Check names','单独保留 · 核实重名'):r.replace?t('Replace whole skill','替换整个技能'):t('Add a copy','新增副本');
function routeNotes(plan){
  const lines=['LXSkillTwinshoal · '+t('Migration routes','迁移路线'),demo?t('Synthetic sample','合成样例'):'',
    t('Extract to an empty staging folder. Each numbered folder contains a complete selected skill. Copy only its inner skill directory to the indicated side.','请解压到空白中转目录。每个编号目录包含一项选定技能。只把其中的技能文件夹复制到标明的一侧。'),
    t('Back up first. Inspect scripts, nested skills and duplicate names. For a replacement, set aside the old folder first. Do not overlay or delete it. Keep variants outside active folders until their identities are distinct.','先备份。核实脚本、嵌套技能和重名。替换前请单独留存旧目录，不要覆盖合并或删除。双方副本应在启用目录外分开保管，直至技能标识互不冲突。'),
    t('Original names and file bytes are preserved. Restore permissions manually when appropriate.','原始名称和文件字节保持不变。必要时请自行恢复权限。')];
  for(const r of plan){
    lines.push('',arrow(r.side)+' · '+r.skill.name+' · '+routeType(r),t('Source','来源')+'  '+r.skill.folder,
      'ZIP  '+r.dir+'/',t('Target for review','待核实目标')+'  '+L(r.to)+' / '+r.target);
    if(r.lost.length)lines.push(t('Only in old copy','仅旧副本有')+'  '+r.lost.join(' | '));
    for(const f of r.skill.files) lines.push('  '+f.path+'    '+bytes(f.bytes.length));
  }
  return lines.join('\r\n')+'\r\n';
}
function review(){
  const plan=routes();
  if(!plan.length)return;
  const fileCount=plan.reduce((n,r)=>n+r.skill.files.length,0);
  const summary=countFiles(fileCount)+' · '+bytes(plan.reduce((n,r)=>n+total(r.skill.files),0))+' + ROUTES.txt';
  popup(t('Review transfer routes','复查迁移路线'),
    '<p>'+esc(summary)+'</p><div class="routes" tabindex="0">'+plan.map(r=>'<div class="entry">'+tag(r.to+'Only',arrow(r.side))+
      '<div><h3>'+esc(r.skill.name)+' · '+countFiles(r.skill.files.length)+'</h3><code>'+esc(r.dir)+'/</code><small>'+routeType(r)+' · '+esc(r.target)+
      (r.lost.length?'<br>'+t('Only in old copy','仅旧副本有')+' · '+esc(r.lost.join(', ')):'')+'</small></div></div>').join('')+'</div>'+
      '<div class="banner">'+ico('shield')+t('Extract into an empty folder. Back up the destination and check ROUTES.txt before copying. Keep conflicting names separate.','请解压到空目录。复制前备份目标并阅读 ROUTES.txt。重名副本须分开存放。')+'</div>',
    '<button id="notes">'+t('Save route notes','保存路线说明')+'</button><button class="primary" id="save">'+ico('save')+t('Download ZIP','下载 ZIP')+'</button>');
  const notes=routeNotes(plan);
  $('notes').onclick=()=>download(notes,'ROUTES.txt','text/plain;charset=utf-8');
  $('save').onclick=()=>{
    try{
      const data=Twin.archive(plan,notes);
      download(data,'LXSkillTwinshoal.zip','application/zip');
      notice='done';error=null;
    }catch(e){notice=null;error='download';}
    modal.close();messages();
  };
}
function download(data,name,type){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([data],{type}));
  link.download=name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function guide(){
  const tips=[
    [t('1. Choose two folders','1. 选择两个目录'),t('Try the synthetic sample, then choose one authorized folder on each side. Only files under a SKILL.md are included. A nested skill owns its own files. The first real selection clears both sample folders.','先体验合成样例，再各选一个授权目录。仅纳入 SKILL.md 所在目录及下级的文件。嵌套技能独立归属。首次选择真实目录后，两侧样例都会移除。')],
    [t('2. Check the evidence','2. 核对差异'),t('Simple name and version fields are read from the header. Without a name, the folder identifies the skill. Select a file to preview it. Add the original common folder as a base to check for parallel changes. This cannot prove edit order.','读取清单头部简单的名称及版本字段。缺少名称时按目录名识别。点击文件可预览。可添加双方共同的原始目录作为底稿，核对是否两侧均有修改。无法由此推断先后顺序。')],
    [t('3. Choose a source','3. 选择来源'),t('Use left sends a left copy to the right, and vice versa. Keep both prepares two separate copies. Skip, unselected and identical skills stay out. Undo changes only the plan.','采用左侧会将左侧副本发往右侧，反之亦然。保留双方会生成分开的两份副本。跳过、未选和一致的技能不会导出。撤销只作用于当前计划。')],
    [t('4. Review and export','4. 复查与导出'),t('Review the directions, save the ZIP, then follow ROUTES.txt manually. Existing files are never modified. A reload clears the session. Only an explicit language preference is stored locally if available.','复查方向、保存 ZIP，按 ROUTES.txt 手工迁移。原件不会改动。重新加载会清空当前工作，仅在允许存储时记录主动选择的语言。')],
    [t('Input limits','输入限制'),L('limit')+' '+t('Use ordinary, link-free files. Browsers may hide links. Sensitive name and content checks are partial. Inspect everything before selecting.','只选择无链接的普通文件。浏览器可能隐藏链接。敏感名称和内容检测有局限，请先自行核实全部文件。')]
  ];
  popup(t('How to transfer skills','技能迁移说明'),tips.map(([title,p])=>'<h3>'+title+'</h3><p>'+p+'</p>').join(''));
}
$('help').onclick=guide;
$('sample').onclick=()=>{
  if(demo && !undo.length){sample();return;}
  popup(t('Reset to sample data?','重置为合成样例？'),
    '<p>'+t('This clears the current folders and decisions. Source files will stay untouched.','这会清空当前目录选择和迁移方案。源文件保持不变。')+'</p>',
    '<button id="cancel">'+t('Cancel','取消')+'</button><button class="primary" id="reset-confirm">'+t('Load sample','载入样例')+'</button>');
  $('cancel').onclick=()=>modal.close();
  $('reset-confirm').onclick=()=>{modal.close();sample();};
};
$('pick-base').onclick=()=>pick('base');
$('remove-base').onclick=()=>{delete sides.base;reset();};
$('review').onclick=review;
$('search').oninput=()=>refresh();
$('undo').onclick=()=>{
  if(!undo.length)return;
  const [id,prior]=undo.pop();
  choices[id]=prior;active=id;
  if(!visible().some(r=>r.id===id)){filter='all';$('search').value='';}
  notice='undo';error=null;messages();refresh('row-'+id);$('row-'+id).scrollIntoView({block:'nearest'});
};
for(const id of ['en','zh'])$(id).onclick=()=>{
  lang=id==='en'?'en':'zh-CN';
  try{localStorage.setItem(key,lang);}catch{}
  const scroll=document.querySelector('.file-list')?.scrollTop||0;
  render();
  if(document.querySelector('.file-list'))document.querySelector('.file-list').scrollTop=scroll;
};
sample();
})();
