'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
  folder:'M3 6h7l2 2h9v12H3z M3 10h18',
  sample:'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 13h8',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3l-1 1v1m0 3h.01',
  save:'M4 3h12l5 5v13H3V3h1 M8 3v6h8V3M7 21v-7h10v7',
  arrow:'M5 19 19 5M6 5h13v13',close:'M6 6l12 12M6 18 18 6',
  update:'M4 11a8 8 0 0 1 14-4l2 3m0-6v6h-6m6 3a8 8 0 0 1-14 4l-2-3m0 6v-6h6',
  comment:'M5 4h14q2 0 2 2v10q0 2-2 2H9l-6 4V6q0-2 2-2z',
  check:'M5 12l5 5 9-10',file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  back:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  panel:'M3 4h18v16H3zM15 5v14',files:'M3 4h18v16H3zM9 5v14',
  copy:'M8 8h12v13H8zM4 16H3V3h12v1',down:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  send:'M3 4l18 8L3 20l3-8zM6 12h9',branch:'M6 4v12m0 0c0-7 12-2 12-10M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  plus:'M4 12h16M12 4v16',pen:'M4 16 16 4l4 4L8 20H4z M13 7l4 4',reply:'M9 6l-6 6 6 6M3 12h9c6 0 8 4 8 7',
  alert:'M12 3 2 21h20zM12 10v4m0 3h.01'
};
function icon(id){return `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[id]}"/></svg>`}
function btn(id,label,ic='',cls='',attrs=''){
  return `<button type="button" id="${id}" class="${cls}" ${attrs}>${ic?icon(ic):''}<span>${label}</span></button>`;
}
function tool(id,label,ic,attrs=''){return btn(id,'',ic,'tool',`title="${label}" aria-label="${label}" ${attrs}`)}
let zh=false;
try{zh=localStorage.getItem('LXAssemblyRook.lang')==='zh-CN'}catch{}
const w=(en,cn)=>zh?cn:en;
const old=()=>w('Old','旧侧'), fresh=()=>w('New','新侧');
const status=s=>({open:w('Open','待解决'),resolved:w('Resolved','已解决'),rebind:w('Rebind','待重绑'),all:w('All','全部')})[s];
const position=t=>(t.side==='old'?old():fresh())+' '+t.start+(t.start===t.end?'':'–'+t.end);
const basename=s=>s.split('/').at(-1);
const filePath=f=>f.new||f.old;
const root=$('app'),dialog=$('dialog');
let review=Rook.review(example,examples(zh)),sample=true,dirty=false,fi=0,active=0,filter='all';
let selection=null,binding=-1,draft='',reply='',left=root.clientWidth>=1060,right=root.clientWidth>=850;
let toastTimer,mode='',json=false,replaceAction=null,editedSample=false;
function notify(msg){
  clearTimeout(toastTimer); $('toast').textContent=msg;
  toastTimer=setTimeout(()=>$('toast').textContent='',3500);
}
function paint(s){
  // Tokenize text first, escape every fragment before adding color.
  return s.split(/(\/\/.*|'[^']*'|"[^"]*"|\b(?:export|return|const|let|if|function|throw|await|async|import|from|catch|interface|number|string|boolean)\b|\b\d+(?:\.\d+)?\b|\b\w+(?=\())/g)
    .map((v,i)=>i%2?`<span class="${/^['"]/.test(v)?'str':/^\d/.test(v)?'num':v.startsWith('/')?'note':/^(?:export|return|const|let|if|function|throw|await|async|import|from|catch|interface)$/.test(v)?'kw':'fn'}">${esc(v)}</span>`:esc(v)).join('');
}
const counts=f=>`<span class="counts"><b>+${f.added}</b><b>−${f.removed}</b></span>`;
function fileIcon(name){
  const ext=basename(name).split('.').pop().toLowerCase();
  return ['js','ts','md','css','py'].includes(ext)?`<span aria-hidden="true" class="ext ${ext}">${ext.toUpperCase()}</span>`:icon('file');
}
function filesPanel(){
  const {files,items,summary}=review;
  return `<aside id="files" ${left?'':'hidden'} aria-label="${w('Files','文件')}">
    <div class="paneTitle"><h2>${w('Changed files','改动文件')} <small>${files.length}</small></h2>${tool('hideFiles',w('Hide files','收起文件'),'files')}</div>
    <div class="filelist">${files.map((f,i)=>{
      const name=filePath(f);
      return `<button class="file ${i===fi?'selected':''}" data-file="${i}" title="${esc(name)}" ${i===fi?'aria-current="true"':''}>
        ${fileIcon(name)}<span><strong>${esc(basename(name))}</strong><small>${esc(name.includes('/')?name.slice(0,name.lastIndexOf('/')):w('Root','根目录'))}</small></span>${counts(f)}</button>`;
    }).join('')}</div>
    <div class="progress"><div class="spread"><strong>${w('Resolved','已解决')}</strong><span>${summary.resolved} / ${items.length}</span></div>
    <progress aria-label="${w('Resolved threads','已解决讨论')}" value="${summary.resolved}" max="${items.length||1}"></progress>
    ${btn('update',w('Update diff','换版核对'),'update','border wide')}</div>
    </aside>`;
}
function threads(){
  const {items,summary}=review;
  const shown=items.map((t,i)=>({...t,i})).filter(t=>filter==='all'||t.status===filter);
  return `<aside id="threads" ${right?'':'hidden'} aria-label="${w('Threads','讨论')}">
    <div class="paneTitle"><h2>${w('Threads','讨论')} <small>${items.length}</small></h2>${tool('hideThreads',w('Hide threads','收起讨论'),'panel')}</div>
    <div class="tabs">${['all','open','resolved',...(summary.rebind?['rebind']:[])].map(k=>btn('filter-'+k,status(k)+(k==='all'?'':' '+summary[k]),'','tab','aria-pressed="'+(filter===k)+'"')).join('')}</div>
    <div class="discussions">${shown.map(t=>`<button data-thread="${t.i}" class="thread ${t.status==='resolved'?'done':t.status==='rebind'?'stale':''} ${active===t.i?'chosen':''}" aria-pressed="${active===t.i}">
      <span class="threadTop"><strong>${esc(basename(t.path))}</strong><span class="pos">${position(t)}</span></span>
      <span class="excerpt">${esc(t.text)}</span>
      <span class="threadBottom"><span class="state">${t.resolved&&t.status==='resolved'?icon('check'):t.status==='rebind'?icon('alert'):'<i></i>'}${status(t.status)}</span>
      ${t.replies.length?`<span>${icon('reply')} ${t.replies.length}</span>`:''}</span></button>`).join('')||`<p class="empty">${items.length?w('No matching threads.','没有符合筛选条件的讨论。'):w('Select a line number to start a thread.','选择行号开始讨论。')}</p>`}</div>
    </aside>`;
}
function conversation(){
  const t=review.items[active];
  const close=tool('cancel',w('Close discussion','关闭讨论'),'close');
  if(selection){
    const bind=binding>=0;
    return `<section id="inline" class="compose"><div class="spread"><strong>${icon('pen')} ${position(selection)} · ${bind?w('New location','新位置'):w('New thread','新讨论')}</strong>${close}</div>
      ${bind?`<p>${esc(review.items[binding].text)}</p>`:`<textarea id="draft" maxlength="2000" rows="2" aria-label="${w('Comment','评注')}" placeholder="${w('What needs to change?','需要改动什么？')}">${esc(draft)}</textarea>`}
      <div class="spread"><small>${w('Shift + click another number to extend','按住 Shift 再点行号可扩选')}</small>
      ${bind?btn('bind',w('Confirm location','确认重绑'),'check','primary'):btn('post',w('Add comment','添加评注'),'plus','primary')}</div></section>`;
  }
  if(!t)return '';
  const stale=t.status==='rebind';
  return `<section id="inline" class="${stale?'warning':''}">
    <div class="spread"><div class="idline">${icon('comment')} <strong>${w('Thread','讨论')} ${String(active+1).padStart(2,'0')}</strong><span class="pos">${position(t)}</span></div>
    <div class="actions">${stale?btn('rebind',w('Rebind','重绑'),'pen','primary'):btn('resolve',t.resolved?w('Reopen','重新打开'):w('Resolve','标为已解决'),t.resolved?'update':'check','quiet')}${close}</div></div>
    ${stale?`<p>${w('Location changed. Choose a new range to continue.','位置已变化，请重新选择行号。')}</p><pre>${esc(t.path)}\n${esc(t.anchor.lines.map(l=>l.text).join('\n'))}</pre>`:''}
    <p>${esc(t.text)}</p>
    ${t.replies.map(x=>`<div class="answer">${icon('reply')}<p>${esc(x)}</p></div>`).join('')}
    <div class="replyline"><textarea id="reply" rows="1" maxlength="2000" aria-label="${w('Reply','答复')}" placeholder="${w('Write a reply…','写下答复…')}">${esc(reply)}</textarea>${btn('send',w('Reply','答复'),'send','quiet')}</div>
    </section>`;
}
function editor(){
  const file=review.files[fi],name=filePath(file),t=selection||review.items[active];
  const attached=review.items.map((v,i)=>({...v,i})).filter(v=>v.status!=='rebind'&&file[v.side]===v.path);
  function line(r){
    const selected=t&&t.status!=='rebind'&&file[t.side]===t.path&&r[t.side]>=t.start&&r[t.side]<=t.end;
    const notes=attached.filter(v=>r[v.side]===v.end);
    const lineNo=side=>r[side]===null?'<span></span>':`<button id="${side}-${r[side]}" data-side="${side}" data-n="${r[side]}" aria-label="${side==='old'?old():fresh()} ${r[side]}" class="ln ${selected&&side===t.side?'mark':''}">${r[side]}</button>`;
    return `<div class="row ${r.kind==='+'?'ins':r.kind==='-'?'del':''} ${selected?'selectedLine':''}">
      ${lineNo('old')}${lineNo('new')}<span class="sign">${r.kind}</span><code>${paint(r.text)}</code>
      ${notes.length?`<button class="pin" data-thread="${notes[0].i}" aria-label="${w('Show thread','查看讨论')} ${notes[0].i+1}">${icon('comment')}${notes.length>1?notes.length:''}</button>`:'<span></span>'}</div>
      ${r.noNL?`<div class="eof">\\ ${w('No newline at end of file','文件末尾无换行')}</div>`:''}
      ${selected&&r[t.side]===t.end?conversation():''}`;
  }
  return `<main><div class="paneTitle center">
    ${!left?tool('showFiles',w('Show files','展开文件'),'files'):''}
    ${fileIcon(name)}<h1 title="${esc(name)}">${file.old&&file.new&&file.old!==file.new?esc(file.old)+' → ':''}${esc(name)}</h1>${counts(file)}
    <div class="actions">${tool('prev',w('Previous file','上个文件'),'back',fi?'':'disabled')}${tool('next',w('Next file','下个文件'),'next',fi===review.files.length-1?'disabled':'')}
    ${tool('threadsToggle',w('Toggle threads','切换讨论面板'),'panel','aria-expanded="'+right+'"')}</div></div>
    <div id="code" tabindex="0" aria-label="${w('Unified diff','统一差异')}">
    ${binding>=0&&!selection?`<div class="hint">${w('Choose a new line number to rebind.','请选择新行号重新绑定。')} ${btn('cancel',w('Cancel','取消'))}</div>`:''}
    ${t?.status==='rebind'?conversation():''}
    ${file.hunks.map(h=>`<div class="hunk"><span>${old()}</span><span>${fresh()}</span><code>${esc(h.header)}</code></div>${h.rows.map(line).join('')}`).join('')}
    </div></main>`;
}
function draw(reset=false){
  const saved=['code','files','threads'].map(id=>$(id)?.scrollTop||0);
  const fileList=review.files;
  const digits=review.files[fi].hunks.reduce((m,h)=>Math.max(m,...h.rows.map(r=>String(r.new||r.old).length),...h.rows.map(r=>String(r.old||r.new).length)),1);
  root.style.setProperty('--gutterMin',digits*8+8+'px');
  document.documentElement.lang=zh?'zh-CN':'en';
  const sum=review.summary;
  root.innerHTML=`<header><div class="brand">${logo}LXAssemblyRook</div>
    ${btn('open',w('Open diff','打开差异'),'folder','border')}
    ${btn('sample',w('Example','示例'),'sample',sample?'example':'quiet','aria-pressed="'+sample+'"')}
    <div class="actions top"><div class="languages">
      ${btn('en','English','','','lang="en" aria-pressed="'+!zh+'"')}${btn('zh','简体中文','','','lang="zh-CN" aria-pressed="'+zh+'"')}</div>
      ${tool('help',w('Help','帮助'),'help')}
      ${btn('save',w('Save review','保存审阅'),'save','border')}
      ${btn('handoff',w('Handoff','交接清单'),'arrow','primary')}</div></header>
    <div class="stage ${left?'left':''} ${right?'right':''}">${filesPanel()}${editor()}${threads()}</div>
    <footer><span>${icon('lock')} ${w('Offline','离线')}</span>
    <span class="footerHint">${sample?w('Example review','示例审阅'):dirty?w('Unsaved changes','尚未保存'):w('Local review','本地审阅')} · ${w('Click a line number to comment. Shift + click for a range.','点行号写评注，按住 Shift 再点可扩选。')}</span>
    <span class="totals">${counts({added:fileList.reduce((n,f)=>n+f.added,0),removed:fileList.reduce((n,f)=>n+f.removed,0)})}
    ${sum.rebind?`<b>${sum.rebind} ${status('rebind')}</b>`:''} ${icon('comment')} ${sum.open} ${status('open')}</span></footer>`;
  ['code','files','threads'].forEach((id,i)=>$(id).scrollTop=(reset&&i===0)?0:saved[i]);
}
function focusThread(field){
  const el=$('inline');
  if(el)el.scrollIntoView({block:'nearest'});
  if(field)$(field)?.focus({preventScroll:true});
}
function hasDraft(){return !!(draft||reply)}
function guard(fn,full=false){
  if(!hasDraft()&&!(full&&dirty)){fn();return}
  replaceAction=fn;
  modal('guard',w('Discard unsaved work?','放弃未保存内容？'),
    `<p>${hasDraft()?w('Post your draft before leaving to keep it.','请先提交正在编辑的内容，以免丢失。'):w('Save the review as JSON first to reopen it later.','请先保存审阅 JSON，便于以后继续。')}</p>
    <div class="actions">${btn('discard',w('Discard','放弃更改'),'','border')}${btn('keep',w('Keep working','继续编辑'),'','primary')}</div>`);
}
function clearEdit(){selection=null;binding=-1;draft='';reply='';active=-1}
function showThread(i){
  const t=review.items[i];
  if(!t)return;
  clearEdit();active=i;
  const index=review.files.findIndex(f=>f[t.side]===t.path);
  if(index>=0)fi=index;
  if(root.clientWidth<1060)left=false;
  if(root.clientWidth<850)right=false;
  draw();focusThread(staleField(t));
}
function staleField(t){return t.status==='rebind'?'rebind':'resolve'}
function swapFile(i){
  const b=binding;
  clearEdit();binding=b;fi=i;
  if(root.clientWidth<1060)left=false;
  draw(true);$('code').focus();
}
function select(side,n,extend,origin){
  const path=review.files[fi][side];
  const from=origin??(extend&&selection&&side===selection.side?selection.from:n);
  const candidate={side,path,from,start:Math.min(from,n),end:Math.max(from,n)};
  if(candidate.end-candidate.start>=40||!Rook.locate([review.files[fi]],candidate)){
    notify(Rook.reason(new Error('range'),zh));return;
  }
  selection=candidate;active=-1;draw();focusThread(binding>=0?'bind':'draft');
}
function edit(items,i){
  try{
    review=Rook.review(review.diff,items);
    dirty=true;editedSample=true;
    if(filter!=='all'&&items[i]&&review.items[i].status!==filter)filter='all';
    showThread(i);
  }catch(e){notify(Rook.reason(e,zh))}
}
function modal(kind,title,html){
  $('toast').textContent='';
  mode=kind;
  dialog.innerHTML=`<div class="spread"><h2 id="dialogTitle">${title}</h2>${tool('close',w('Close','关闭'),'close')}</div>${html}`;
  if(!dialog.open)dialog.showModal();
}
function openInput(update){
  modal(update?'update':'open',update?w('Check a new revision','换版核对'):w('Open a diff or saved review','打开差异或已保存的审阅'),
    `<p>${update?w('Threads stay with their original lines. Changed excerpts or context need manual rebinding.','讨论保留原始行号，摘录或邻行有变化时需手动重绑。'):w('Choose a UTF-8 file or paste a unified diff. A saved review JSON restores its threads.','选择 UTF-8 文件或粘贴统一差异。打开已保存的审阅 JSON 可恢复讨论。')}</p>
    <div class="actions">${btn('browse',w('Choose file','选择文件'),'folder','border')}<input hidden type="file" id="pick"><small id="picked"></small></div>
    <textarea aria-label="${w('Input','输入')}" id="source" spellcheck="false" placeholder="--- a/file.txt&#10;+++ b/file.txt&#10;@@ -1 +1 @@&#10;-before&#10;+after"></textarea>
    <div id="problem" role="alert"></div>
    <div class="spread"><small>${w('Local processing only','仅在本机处理')}</small>${btn('load',update?w('Check anchors','核对位置'):w('Open review','开始审阅'),'arrow','primary')}</div>`);
  const input=$('source'),file=$('pick'),load=$('load');
  input.focus();
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    load.disabled=true;input.disabled=true;$('picked').textContent=w('Reading…','读取中…');
    try{
      if(f.size>4194304)throw new Error();
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      if(!input.isConnected)return;
      input.value=raw;input.raw=raw;$('picked').textContent=f.name;$('problem').textContent='';
    }catch{
      if(!input.isConnected)return;
      $('picked').textContent='';$('problem').textContent=w('Choose a readable UTF-8 file under 4 MiB.','请选择可读取且小于 4 MiB 的 UTF-8 文件。');
    }finally{load.disabled=false;input.disabled=false;file.value=''}
  };
  input.oninput=()=>{delete input.raw;$('picked').textContent=''};
}
function loadReview(){
  const update=mode==='update',src=$('source').raw??$('source').value;
  try{
    if(src.length>4194304)throw new Error('limit');
    const saved=!update&&src.trimStart().startsWith('{');
    const r=saved?Rook.restore(JSON.parse(src)):Rook.review(src,update?review.items:[]);
    dialog.close();clearEdit();fi=0;review=r;sample=false;dirty=update;filter='all';
    right=root.clientWidth>=850||!!r.summary.rebind;
    draw(true);
    notify(r.summary.rebind?w('Check the threads marked Rebind.','请检查待重绑的讨论。'):w('Review loaded','已载入审阅'));
  }catch(e){
    $('problem').textContent=Rook.reason(e instanceof SyntaxError?new Error('save'):e,zh);
    $('source').focus();
  }
}
function handoff(){
  const {open,resolved,rebind}=review.summary;
  modal('handoff',w('Review handoff','审阅交接清单'),`<p>${w('Only open items are actionable. Check for private code before sharing.','仅待解决项需要处理。分享前请检查是否包含私有代码。')}</p>
    <div class="spread"><div class="languages">${btn('md','Markdown','','','aria-pressed="'+!json+'"')}${btn('json','JSON','','','aria-pressed="'+json+'"')}</div>
    <small>${open} ${status('open')} · ${resolved} ${status('resolved')} · ${rebind} ${status('rebind')}</small></div>
    <textarea id="output" aria-label="${w('Handoff preview','交接预览')}" readonly spellcheck="false"></textarea>
    <div class="spread">${btn('export',w('Download','下载'),'down','border')}${btn('copy',w('Copy handoff','复制交接清单'),'copy','primary')}</div>`);
  $('output').value=json?JSON.stringify(Rook.handoff(review),null,2):Rook.markdown(review,zh);
}
function download(data,name){
  const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
  const link=document.createElement('a');link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  notify(w('Download requested. Check your downloads.','已发起下载，请检查下载记录。'));
}
function help(){
  modal('help',w('Review a diff offline','离线审阅差异'),`<ol>
    <li>${w('Open a UTF-8 unified text diff with relative paths, or try the example. Maximum 400,000 characters and 8,000 lines.','打开含相对路径的 UTF-8 统一文本差异，也可先试示例。上限 40 万字符、8000 行。')}</li>
    <li>${w('Click or drag along old or new line numbers. Shift + click a second number on that side for up to 40 lines in a single hunk. Use Enter on focused numbers and Ctrl / ⌘ + Enter to post.','点击或拖选旧侧或新侧行号，按住 Shift 再点同侧另一行，可选同一块中最多 40 行。行号聚焦时按回车，Ctrl / ⌘ + 回车提交。')}</li>
    <li>${w('Save review downloads JSON including the full diff. Open it to resume. Update diff checks all threads against a new revision.','保存审阅会下载含完整差异的 JSON，重新打开可继续工作。换版核对会检查新版本中的所有讨论。')}</li>
    <li>${w('Handoff exports excerpts and discussions. Paste Markdown into your assistant or use the separate MCP adapter. Nothing is sent automatically.','交接清单导出摘录与讨论。可将 Markdown 粘贴给助手，或另接 MCP 服务。不会自动发送。')}</li>
    <li>${w('Only language is remembered locally. Save before closing. Example comments are fictional.','本机仅记忆语言，关闭前请保存。示例评注均为虚构。')}</li></ol>`);
}
const commands={
  en:()=>language(false),zh:()=>language(true),
  sample:()=>guard(()=>{clearEdit();sample=true;editedSample=dirty=false;fi=active=0;filter='all';review=Rook.review(example,examples(zh));draw(true)},true),
  open:()=>guard(()=>{draft=reply='';openInput(false)},true),
  update:()=>guard(()=>{draft=reply='';openInput(true)}),
  browse:()=>$('pick').click(),load:loadReview,
  close:()=>dialog.close(),keep:()=>dialog.close(),discard:()=>{dialog.close();draft=reply='';replaceAction()},
  help,save:()=>{
    if(hasDraft()){notify(w('Post or cancel your draft before saving.','请先提交或取消草稿再保存。'));return}
    download(JSON.stringify(Rook.session(review)),'LXAssemblyRook.review.json');dirty=false;draw();
  },
  handoff:()=>{if(hasDraft())notify(w('Post your draft first.','请先提交草稿。'));else{json=false;handoff()}},
  json:()=>{json=true;handoff()},md:()=>{json=false;handoff()},
  export:()=>download($('output').value,'review.'+(json?'json':'md')),
  copy:async()=>{
    try{await navigator.clipboard.writeText($('output').value);$('copy').textContent=w('Copied','已复制')}
    catch{$('output').select();$('copy').textContent=w('Press Ctrl / ⌘ + C','请按 Ctrl / ⌘ + C')}
  },
  showFiles:()=>{left=true;if(root.clientWidth<1060)right=false;draw()},
  hideFiles:()=>{left=false;draw()},hideThreads:()=>{right=false;draw()},
  threadsToggle:()=>{right=!right;if(root.clientWidth<1060)left=false;draw()},
  prev:()=>guard(()=>swapFile(fi-1)),next:()=>guard(()=>swapFile(fi+1)),
  cancel:()=>guard(()=>{clearEdit();draw()}),
  post:()=>edit([...review.items,{...selection,text:draft}],review.items.length),
  send:()=>{const t=review.items[active];change({replies:[...t.replies,reply]})},
  resolve:()=>guard(()=>change({resolved:!review.items[active].resolved})),
  rebind:()=>guard(()=>{binding=active;active=-1;reply='';draw(true)}),
  bind:()=>{
    const {text,replies,resolved}=review.items[binding];
    edit(review.items.map((t,i)=>i===binding?{...selection,text,replies,resolved}:t),binding);
  }
};
function change(fields){edit(review.items.map((t,i)=>i===active?{...t,...fields}:t),active)}
function language(next){
  zh=next;
  try{localStorage.setItem('LXAssemblyRook.lang',zh?'zh-CN':'en')}catch{}
  if(sample&&!editedSample)review=Rook.review(example,examples(zh));
  $('toast').textContent='';draw();$(zh?'zh':'en').focus();
}
document.addEventListener('input',e=>{
  if(e.target.id==='draft')draft=e.target.value;
  if(e.target.id==='reply')reply=e.target.value;
});
let dragging=null;
document.addEventListener('pointerdown',e=>{
  const b=e.target.closest('.ln');
  dragging=e.button===0&&b?{side:b.dataset.side,n:+b.dataset.n}:null;
});
document.addEventListener('pointercancel',()=>dragging=null);
document.addEventListener('pointerup',e=>{
  const end=e.target.closest('.ln'),start=dragging;
  dragging=null;
  if(!end||!start||start.side!==end.dataset.side||start.n===+end.dataset.n)return;
  guard(()=>select(start.side,+end.dataset.n,false,start.n));
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const {side,n,file,thread}=b.dataset;
  if(side){
    const run=()=>select(side,+n,e.shiftKey);
    if(reply||draft&&(!e.shiftKey||side!==selection.side))guard(run);else run();
  }else if(file!==undefined)guard(()=>swapFile(+file));
  else if(thread!==undefined)guard(()=>showThread(+thread));
  else if(b.id.startsWith('filter-')){filter=b.id.slice(7);draw()}
  else if(Object.hasOwn(commands,b.id))commands[b.id]();
});
document.addEventListener('keydown',e=>{
  if(e.isComposing||dialog.open)return;
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&['draft','reply'].includes(e.target.id)){
    e.preventDefault();commands[e.target.id==='draft'?'post':'send']();
  }
  if(e.key==='Escape'&&$('inline'))commands.cancel();
});
window.addEventListener('beforeunload',e=>{if(dirty||hasDraft()){e.preventDefault();e.returnValue=true}});
let width=root.clientWidth;
new ResizeObserver(()=>{
  const next=root.clientWidth;
  let update=false;
  if((width>=1060)!==(next>=1060)){left=next>=1060;update=true}
  if((width>=850)!==(next>=850)){right=next>=850;update=true}
  width=next;
  if(update)draw();
}).observe(root);
draw();
