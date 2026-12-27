'use strict';
const strings={
  local:['Offline workspace','离线工作区'],install:['Install extension','安装扩展'],
  title:['Discussion changes','讨论更新对照'],intro:['Compare two snapshots and pick up where you left off.','对照两次访问的快照，接着读上次没看过的回复。'],
  export:['Export JSON','导出 JSON'],edit:['Open snapshots','打开快照'],next:['Next unseen','下一条未读'],
  sample:['Reload example','重新载入示例'],examples:['Sample discussion','示例讨论'],own:['Your snapshots','个人快照'],
  topic:['Meteor watch plans','流星观测计划'],input:['Local comparison','本地对照'],
  base:['Baseline','基线快照'],now:['Latest visit','本次快照'],progress:['Review progress','阅读进度'],
  numbers:['{0} new · {1} edited · {2} unchanged','新增 {0} 条 · 编辑 {1} 条 · 未变 {2} 条'],
  note:['A reply may be folded, paginated or unloaded. Absence alone does not confirm deletion.','折叠、分页或虚拟列表都可能让回复暂时不可见。不能据此判定已删除。'],
  known:['New & edited','新增与编辑'],unknown:['Uncertain','待确认'],new:['New','新增'],edited:['Edited','已编辑'],same:['Unchanged','未变'],
  absent:['Not visible this time','本次未见'],uncertain:['Missing or duplicate ID','标识缺失或重复'],noid:['No ID','无标识'],
  read:['Mark seen','标为已读'],seen:['Seen','已读'],done:['All changes reviewed','已读完所有更新'],
  empty:['No new or edited replies. Check the uncertain group for gaps.','没有新增或已编辑的回复。可查看待确认分组。'],
  clear:['No missing or ambiguous replies.','没有缺失或匹配不明的回复。'],
  editor:['Compare snapshots','对照快照'],format:['Paste two sanitized lists or open local TXT / JSON files. Use one ID | text per line or a JSON array like [{"id":"24","text":"East ridge","time":"18:00"}]. Use [] for an empty visit.','请粘贴两份脱敏列表或打开本机 TXT / JSON。每行填写 标识 | 正文，或使用 JSON 数组，例如 [{"id":"24","text":"东山脊","time":"18:00"}]。空快照填 []。'],
  limits:['Up to 500 replies and 1 MiB per side. Keep IDs stable. Inputs stay in this tab. Exports contain both versions of the text.','每侧限 500 条、1 MiB。两次使用相同标识。输入仅留在本标签页，导出包含两版正文。'],
  load:['Open file','打开文件'],compare:['Compare','开始对照'],reset:['Clear inputs','清空输入'],close:['Close','关闭'],
  cancel:['Cancel','取消'],ok:['Continue','继续'],replace:['Replace the current input? This cannot be undone.','替换当前输入？此操作不可撤销。'],
  reload:['Discard your inputs and review marks and return to the sample? Export first if needed.','放弃输入和已读标记，返回示例？如有需要请先导出。'],
  wipe:['Clear both drafts? Your current results will remain until you compare again.','清空两份草稿？重新对照前保留当前结果。'],
  lose:['Replace the current results and review marks? Export first if needed.','替换当前结果和已读标记？如有需要请先导出。'],
  json:['Use a valid JSON array.','请填写有效的 JSON 数组。'],size:['Use a file or list up to 1 MiB.','请使用不超过 1 MiB 的文件或列表。'],
  formatError:['Check item {0}. Use ID | text. Limit IDs to 100 characters, times to 64 and text to 8,192.','请检查第 {0} 项。格式为 标识 | 正文。标识限 100 字符，时间限 64，正文限 8192。'],
  limit:['Use at most 500 replies.','请使用不超过 500 条回复的快照。'],emptyError:['Enter a list or [] for an empty visit.','请填写列表，空快照用 []。'],
  file:['Could not read this file. Try a UTF-8 TXT or JSON file.','读取失败。请尝试 UTF-8 的 TXT 或 JSON 文件。'],
  reading:['Reading a local file…','正在读取本地文件…'],waiting:['Comparing…','正在对照…'],count:['{0} replies','{0} 条回复'],
  from:['Aug 12, 2026 · 18:00','2026 年 8 月 12 日 18:00'],to:['Aug 12, 2026 · 21:30','2026 年 8 月 12 日 21:30'],
  localA:['Earlier list','较早的列表'],localB:['Later list','较新的列表'],
  download:['Download requested with original text from both snapshots.','已请求下载，包含两份快照的原始文本。'],
  error:['Download failed. Allow downloads and try again.','下载失败，请允许下载后重试。'],
  help:['JSON includes both snapshots, raw text and review marks.','JSON 包含两次快照、原始正文和已读标记。'],
  pref:['Language changed for this session only.','语言切换只对本次会话生效。'],
  guideIntro:['This file works independently. To jump to real replies, install the separate extension in desktop Chrome or Edge.','此文件可独立使用。如需在真实网页跳转，请在桌面 Chrome 或 Edge 安装独立扩展。'],
  step1:['1. Extract the extension ZIP to a permanent folder.','1. 将扩展压缩包解压到固定文件夹。'],
  step2:['2. Open your browser’s extensions page.','2. 打开浏览器的扩展程序页面。'],
  step3:['3. Enable Developer mode and choose Load unpacked.','3. 开启开发者模式，选择“加载已解压的扩展程序”。'],
  step3hint:['Select the folder containing manifest.json and pin LXDiscussVervain.','选择含 manifest.json 的目录，固定 LXDiscussVervain。'],
  step4:['4. Open a public HTTPS thread and click the toolbar icon.','4. 打开公开 HTTPS 讨论，点击工具栏图标。'],
  step4hint:['Confirm it is public, check replies, then save a baseline. On another visit, check again to jump to changes.','确认页面公开，检查回复并保存基线。下次访问同一地址时重新检查，跳到有变化的位置。'],
  privacy:['No automatic checks. Private chats are out of scope. The extension stores local fingerprints, times and read marks separately from this file.','不自动检查，不用于私聊。扩展仅在本机保存指纹、时间和已读标记，与离线文件相互独立。']
};
const $=id=>document.getElementById(id);
const pref='LXDiscussVervain.lang';
let lang='en', demo=true, data, rows, reviewing=false, cursor=-1, loaded=[], problem=null, timer, pending, working=false;
let reviewed={seen:[]};
try {lang=Review.language(localStorage.getItem(pref));} catch {}
const t=(key,...values)=>strings[key][lang==='zh-CN'?1:0].replace(/\{(\d+)\}/g,(_,n)=>values[n]);
function node(tag,value,cls) {
  const el=document.createElement(tag);
  if(value!==undefined) el.textContent=value;
  if(cls) el.className=cls;
  return el;
}
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use=document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','#i-'+name);
  svg.setAttribute('class','ico');svg.setAttribute('aria-hidden','true');svg.append(use);
  return svg;
}
for(const title of document.querySelectorAll('.modalTitle')){
  const choices=document.querySelector('.language').cloneNode(true);
  for(const button of choices.children){
    const id=button.id;
    button.removeAttribute('id');
    button.onclick=()=>$(id).click();
  }
  title.lastElementChild.before(choices);
}
document.querySelectorAll('[data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)));
for(let i=0;i<82;i++){
  const star=document.createElementNS('http://www.w3.org/2000/svg','circle');
  Object.entries({cx:(i*137)%360,cy:(i*i*17+i*37)%96,r:0.45+i%4*.18,opacity:.36+i%5*.14})
    .forEach(([k,v])=>star.setAttribute(k,v));
  $('stars').append(star);
}
function sampleData(){
  const items=[
    [101,'16:15','Can we see the northern sky from the ridge?','从山脊能看见北边的天空吗？'],
    [102,'16:24','The trail is open all night.','步道整夜开放。'],
    [103,'16:47','I can bring spare blankets.','我可以多带几条毯子。'],
    [104,'17:01','Meet at the west gate at 9 pm.','晚上九点在西门集合。'],
    [105,'17:26','Bring a red flashlight.','带上红光手电。'],
    [106,'17:50','The peak is just after midnight.','高峰期在午夜刚过。'],
    [107,'18:42','I found a clear view of the northeast sky from the upper trail.','我在上方步道找到了一个能看清东北方天空的位置。'],
    [104,'19:05','Meet at the east gate at 9:30 pm. The west gate is closed.','改为晚上九点半在东门集合，西门关闭了。'],
    [108,'19:28','I’ll bring a tripod and two spare camera batteries.','我会带三脚架和两块备用相机电池。'],
    [106,'20:12','The best viewing window is between 1 and 3 am.','最佳观测时段是凌晨一点到三点。'],
    [109,'21:06','The clouds are clearing. See you on the ridge!','云正在散开。山脊见！'],
    ['','21:18','Is there a place to park nearby?','附近可以停车吗？']
  ];
  const make=list=>list.map(index=>{
    const [id,time,en,zh]=items[index];
    return {id:String(id),time,text:lang==='en'?en:zh,mark:String(index+1)};
  });
  return [make([0,1,2,3,4,5]),make([0,1,4,6,7,8,9,10,11])];
}
function showProblem(){
  const [side,code,param]=problem || [];
  $('problem').textContent=problem?(side?t(side)+' · ':'')+t(code,param):'';
}
function notify(key){
  clearTimeout(timer);$('notice').textContent=t(key);
  timer=setTimeout(()=>{$('notice').textContent='';},3500);
}
const changed=x=>x.kind==='new'||x.kind==='edited';
const doubtful=x=>x.kind==='absent'||x.kind==='uncertain';
function render(){
  document.documentElement.lang=lang;
  document.title='LXDiscussVervain · '+t('title');
  $('notice').textContent='';
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  document.querySelectorAll('[data-close]').forEach(el=>el.setAttribute('aria-label',t('close')));
  $('export').title=t('help');
  $('export').setAttribute('aria-description',t('help'));
  for(const button of document.querySelectorAll('.language button')) button.setAttribute('aria-pressed',button.lang===lang);
  $('source').textContent=t(demo?'examples':'own');
  $('topic').textContent=t(demo?'topic':'input');
  if(demo) data=sampleData();
  for(const [i,letter] of ['a','b'].entries()){
    $(letter+'Count').textContent=t('count',data[i].length);
    $(letter+'Time').textContent=t(demo?['from','to'][i]:['localA','localB'][i]);
  }
  showProblem();draw();
}
function draw(){
  rows=Review.compare(...data,reviewed.seen);
  const known=rows.filter(changed),unknown=rows.filter(doubtful);
  const seen=known.filter(x=>x.seen).length;
  for(const [id,n] of [['known',known.length],['unknown',unknown.length]]){
    $(id).replaceChildren(t(id),node('em',n));
    $(id).setAttribute('aria-pressed',reviewing===(id==='unknown'));
  }
  $('next').disabled=known.length===seen;
  $('bar').max=known.length||1;$('bar').value=seen;
  $('score').textContent=seen+' / '+known.length;
  $('numbers').textContent=t('numbers',...['new','edited','same'].map(k=>rows.filter(x=>x.kind===k).length));
  const list=$('timeline');list.replaceChildren();
  const items=reviewing?unknown:known;
  if(!items.length) list.append(node('p',t(reviewing?'clear':'empty'),'empty'));
  for(const [i,x] of items.entries()){
    const r=x.row || x.old;
    const line=node('article',undefined,'change '+x.kind+(x.seen?' reviewed':''));
    line.tabIndex=-1;
    const meta=node('div',undefined,'meta');
    const tag=node('strong',t(x.kind));tag.prepend(icon(reviewing?'info':x.kind==='edited'?'pencil':'plus'));
    meta.append(tag,node('small',r.id?'#'+r.id:t('noid')));
    if(r.time) meta.append(node('time',r.time));
    line.append(meta);
    if(x.kind==='edited') line.append(node('del',x.old.text));
    line.append(node('p',r.text));
    if(!reviewing){
      const mark=node('button',t(x.seen?'seen':'read'),'mark quiet');
      mark.prepend(icon(x.seen?'check':'eye'));
      mark.setAttribute('aria-label',t(x.seen?'seen':'read')+' #'+r.id);
      mark.setAttribute('aria-pressed',x.seen);
      mark.onclick=()=>{
        reviewed=Review.toggle(reviewed,x);draw();
        document.querySelectorAll('.mark')[i].focus({preventScroll:true});
        if($('next').disabled) notify('done');
      };
      line.append(mark);
    }
    list.append(line);
  }
}
$('known').onclick=()=>{reviewing=false;draw();};
$('unknown').onclick=()=>{reviewing=true;draw();};
$('next').onclick=()=>{
  reviewing=false;draw();
  const changes=rows.filter(changed);
  for(let n=0;n<changes.length;n++){
    cursor=(cursor+1)%changes.length;
    if(!changes[cursor].seen) break;
  }
  const line=document.querySelectorAll('.change')[cursor];
  if(line){line.focus({preventScroll:true});line.scrollIntoView({block:'nearest'});}
};
for(const id of ['zh','en']) $(id).onclick=()=>{
  lang=id==='zh'?'zh-CN':'en'; render();
  try {localStorage.setItem(pref,lang);} catch {notify('pref');}
};
window.addEventListener('storage',e=>{
  if(e.key===pref || e.key===null){lang=Review.language(e.newValue);render();}
});
function ask(key,fn){
  pending=fn;$('question').textContent=t(key);$('warning').showModal();$('decline').focus();
}
$('decline').onclick=()=>$('warning').close();
$('approve').onclick=()=>{$('warning').close();pending();};
$('install').onclick=()=>$('guide').showModal();
$('edit').onclick=()=>{$('editor').showModal();$('before').focus();};
document.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>el.closest('dialog').close());
function drafts(){return [$('before').value,$('after').value];}
function clearDraft(){
  $('before').value=$('after').value='';problem=null;showProblem();
}
$('reset').onclick=()=>{if(drafts().some(Boolean)) ask('wipe',clearDraft);};
function start(isDemo,lists){
  demo=isDemo;data=lists;reviewed={seen:[]};cursor=-1;reviewing=false;problem=null;
  loaded=drafts();render();
}
$('sample').onclick=()=>{
  const reset=()=>{clearDraft();start(true);};
  if(!demo || drafts().some(Boolean) || reviewed.seen.length) ask('reload',reset);
  else reset();
};
function workingState(active){
  working=active;
  $('editor').setAttribute('aria-busy',active);
  for(const id of ['before','after','compare','reset','leftOpen','rightOpen']) $(id).disabled=active;
}
for(const [side,id,key] of [['left','before','base'],['right','after','now']]){
  const file=$(side+'File');
  $(side+'Open').onclick=()=>file.click();
  file.onchange=async()=>{
    const f=file.files[0];file.value='';
    if(!f || working) return;
    if(f.size>1048576){problem=[key,'size'];showProblem();return;}
    workingState(true);problem=[null,'reading'];showProblem();
    try {
      const value=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      problem=null;
      const apply=()=>{$(id).value=value;};
      if($(id).value) ask('replace',apply); else apply();
    } catch {problem=[key,'file'];}
    finally {workingState(false);showProblem();}
  };
}
$('compare').onclick=async()=>{
  if(working) return;
  const values=drafts(),parsed=[];
  workingState(true);problem=[null,'waiting'];showProblem();
  await new Promise(resolve=>requestAnimationFrame(resolve));
  try {
    for(const value of values) parsed.push(Review.parse(value));
    problem=null;
    const commit=()=>{$('editor').close();start(false,parsed);};
    if(!demo && loaded.every((v,i)=>v===values[i])) $('editor').close();
    else if(!demo) ask('lose',commit);
    else commit();
  } catch(e){
    const [code,n]=e.message.split(' ');
    problem=[parsed.length?'now':'base',code==='format'?'formatError':code==='empty'?'emptyError':code,n];
  } finally {workingState(false);showProblem();}
};
$('export').onclick=()=>{
  const plain=r=>r && ({id:r.id,text:r.text,time:r.time});
  const output={sample:demo,language:lang,changes:rows.map(x=>({
    kind:x.kind,label:t(x.kind),seen:changed(x)?x.seen:null,baseline:plain(x.old),current:plain(x.row)
  })),baseline:data[0].map(plain),current:data[1].map(plain)};
  try{
    const a=node('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}));
    a.download='LXDiscussVervain'+(demo?'-sample':'')+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);notify('download');
  } catch {notify('error');}
};
render();document.body.hidden=false;
