'use strict'
const $=id=>document.getElementById(id)
const key='LXRunVellum.lang'
let lang='en'
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN' } catch {}
const strings={
  skip:['Skip to transcript','跳到会话正文'], search:['Search across conversations','搜索所有会话正文'],
  help:['How to use','使用帮助'], import:['Import JSONL','导入 JSONL'], close:['Close','关闭'],
  projects:['Projects','项目'],path:['Filter by path','按目录路径筛选'],repo:['All repositories','全部仓库'],
  reset:['Reset filters','重置筛选'],all:['All projects','所有项目'],unknown:['No directory','目录缺失'],
  clear:['Clear archive','清空档案'],sample:['Explore sample','查看样例'],sampleName:['Sample archive','样例档案'],
  private:['Local only','仅在本机处理'],privacy:['Files stay in this tab. Only your language choice is saved.','文件仅在此标签页中处理，只保存你的语言选择。'],
  files:['Imported files','已导入文件'],sessions:['Sessions','会话'],results:['Matches','命中记录'],newest:['Newest','从新到旧'],oldest:['Oldest','从旧到新'],
  noTime:['Unknown time','时间未知'],noTitle:['Untitled session','未命名会话'],noMatch:['No matches','没有匹配的记录'],
  tryAgain:['Try a shorter search or reset the filters.','可缩短关键词，或重置筛选条件。'],
  empty:['Your archive is empty','当前没有会话'],start:['Choose one or more Codex or Claude JSONL exports with Import JSONL.','点击“导入 JSONL”选择一份或多份 Codex 或 Claude 会话导出。'],
  previous:['Previous','上一页'],next:['Next','下一页'],earlier:['Earlier messages','更早的消息'],later:['Later messages','后续消息'],
  detail:['Session details','会话详情'],user:['User','用户'], assistant:['Assistant','助手'],summary:['Compaction summary','压缩摘要'],
  sibling:['Next reply to the same parent','跳到同一父消息的另一条回复'],reply:['Reply','回复'],
  boundary:['Context compacted','上下文已压缩'],jump:['Jump to compaction','跳到压缩处'],before:['Before','前一条'],after:['After','后一条'],
  messages:['messages','条消息'],pick:['Select for excerpt','选入摘录'],unpick:['Remove from excerpt','移出摘录'],
  select:['Select session','选中整段会话'],deselect:['Deselect session','取消选中此会话'],review:['Review excerpt','查看摘录'],
  line:['Line','行号'],branch:['Branch','分支'],fork:['Forked from','分叉来源'],side:['Sidechain','支线'],
  parent:['Parent','上级消息'],source:['Source','来源'],folder:['Directory','目录'],session:['Session','会话'],sourceInfo:['Record details','记录详情'],
  cancel:['Cancel','取消'],done:['Done','完成'],read:['Reading selected files','正在读取所选文件'],
  limit:['Up to 100 files, 64 MiB each, 128 MiB in total and 50,000 records. Split larger exports on line breaks.','最多 100 个文件，每个 64 MiB，总计 128 MiB、50,000 条记录。更大的导出请按行拆分。'],
  cannot:['Could not read this file. Check access and select it again.','无法读取此文件。请检查文件权限并重新选择。'],
  failed:['No readable conversations. Choose UTF-8 JSONL with user or assistant messages.','没有可读会话。请选择包含用户或助手消息的 UTF-8 JSONL 文件。'],
  duplicate:['Duplicate file skipped','跳过重复文件'],report:['Import report','导入报告'],added:['Files added','新增文件'],
  invalid:['invalid or oversized lines skipped','行无效或过长，已跳过'],readable:['Readable records','可读记录'],
  remove:['Remove','移除'], download:['Download Markdown','下载 Markdown'], saved:['Download requested. Check your browser downloads.','已请求下载，请查看浏览器下载列表。'],
  notice:['Only selected text, source type, session number, role and time are included. Check for private details before sharing. Nothing is redacted automatically.','仅包含所选原文、来源类型、会话序号、角色和时间。分享前请检查隐私，程序不会自动脱敏。'],
  warning:['Remove all imported records and selections from this tab? Your original files are untouched.','从本标签页移除全部记录和摘录选择？原始文件不受影响。'],
  replace:['Loading the sample clears the current archive and selection in this tab.','载入样例将清除此标签页的当前档案和摘录选择。'],
  instructions:['Choose one or more UTF-8 JSONL exports. The first successful import replaces the example. Later imports add files. Clear the archive before loading a corrected copy.','选择一份或多份 UTF-8 JSONL 导出。首次成功导入会替换样例，之后会追加文件。导入更正版本前请先清空档案。'],
  locate:['Filter by repository, then choose a full working directory. A folder name stands in for a missing repository. Ctrl or ⌘ + K searches message text. Open a match to read the surrounding turns.','按仓库筛选后选择完整工作目录。缺少仓库信息时用目录名代替。按 Ctrl 或 ⌘ + K 搜索消息原文，点击命中记录查看上下文。'],
  explain:['Times use UTC. Undated turns appear last. Jump to a compaction and use Before or After to inspect adjacent records. Only surviving text can be shown. No deleted content can be restored.','时间以 UTC 显示。无时间的消息排在末尾。跳到压缩处后，用“前一条”或“后一条”查看相邻记录。只能显示现存文字，无法恢复已删除的内容。'],
  guidance:['Use the bookmark next to a message to select it. Review excerpts from multiple sessions in selection order and download Markdown. Check the source line using the time beside a message.','点击消息旁的书签选入摘录。可按选择顺序预览多段会话并下载 Markdown。点击消息旁的时间可核对来源行号。'],
  security:['Choose only files you may read. No folders are scanned. Tools, reasoning and attachments are excluded. Bad UTF-8, invalid JSON and lines over 1 MiB are skipped. Reloading closes the archive.','只选择有权阅读的文件。程序不会扫描目录。工具、推理和附件不纳入正文。跳过无效 UTF-8、损坏的 JSON 和超过 1 MiB 的行。刷新即关闭当前档案。'],
  selectFirst:['Use the bookmark beside a message to start an excerpt.','点击消息旁的书签开始摘录。'],
  many:['Some files were not added.','有文件未加入档案。'],reading:['Transcript','会话正文'],pickCount:['Selected','已选择']
}
const t=k=>strings[k][lang==='en'?0:1]
function el(tag,cls='',text) {
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text!==undefined)e.textContent=text
  return e
}
const span=(text,cls)=>el('span',cls,text)
const block=cls=>el('div',cls)
function label(node,title) {
  node.setAttribute('aria-label',title)
  node.title=title
  return node
}
function button(text,fn,cls='',id=''){
  const b=el('button',cls,text)
  b.onclick=fn
  if(id)b.id=id
  return b
}
const shapes={
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 1.7v1M12 17h.1',
  upload:'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
  repo:'M6 3h13v18H6q-3 0-3-3V6q0-3 3-3Zm-3 15q0-3 3-3h13M9 3v6l2-1 2 1V3',
  filter:'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m5 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  reset:'M4 9a8.4 8.4 0 1 1 0 7M4 4v5h5',
  folder:'M2 7V5h7l3 3h10v12H2V7Zm0 3h20',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  lock:'M7 10V8a5 5 0 0 1 10 0v2M5 10h14v11H5zM12 15v2',
  stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  sort:'M6 3v17m-4-4 4 4 4-4M12 5h10m-10 6h7m-7 6h4',
  branch:'M6 15V3m0 12q12 0 12-6M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  close:'M5 5l14 14M19 5 5 19',
  bookmark:'M6 3h12v18l-6-4-6 4z',check:'M11 4H3v17h17V11M8 11l4 4 9-11',
  user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1a8 6 0 0 1 16 0v1',
  assistant:'M11 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10ZM19 2v5m-2.5-2.5h5',
  boundary:'M3 3l9 6 9-6M3 21l9-6 9 6M3 12h18',
  detail:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7h.1',
  time:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  message:'M4 3h16v14h-9l-7 4zM8 8h8m-8 4h5'
}
function icon(name){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  const p=document.createElementNS(ns,'path')
  p.setAttribute('d',shapes[name])
  svg.append(p)
  return svg
}
function localize(){
  document.documentElement.lang=lang
  document.title='LXRunVellum · '+t('reading')
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t))
  document.querySelectorAll('[data-label]').forEach(n=>label(n,t(n.dataset.label)))
  document.querySelectorAll('[data-ph]').forEach(n=>label(n,t(n.dataset.ph)).placeholder=t(n.dataset.ph))
  for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',lang.startsWith(id))
}
function clock(time){
  return time===null?t('noTime'):new Date(time).toISOString().slice(11,16)
}
function day(time){
  return time===null?t('noTime'):new Intl.DateTimeFormat(lang,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(time)
}
function modal(title,items,actions=[]){
  $('modalTitle').textContent=title
  $('content').replaceChildren(...items)
  $('actions').replaceChildren(...actions)
  if(!$('modal').open)$('modal').showModal()
  $('content').scrollTop=0
}
const closeDialog=()=>$('modal').close()
function confirmAction(title,msg,fn){
  modal(title,[el('p','',msg)],[button(t('cancel'),closeDialog),button(title,()=>{closeDialog();fn()},'primary','confirm')])
}
function pageControls(start,step,size,go){
  const bar=block('pages')
  const prev=button(t('previous'),()=>go(start-step)),next=button(t('next'),()=>go(start+step))
  prev.disabled=start===0
  next.disabled=start+step>=size
  bar.append(prev,span((start+1)+'–'+Math.min(size,start+step)+' / '+size),next)
  return bar
}
function highlight(node,text,q,excerpt=false){
  const at=q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1
  if(at<0){node.textContent=text; return}
  const end=at+q.length
  node.append(excerpt&&at>38?'…'+text.slice(at-38,at):text.slice(0,at),el('mark','',text.slice(at,end)),
    excerpt?text.slice(end,end+65):text.slice(end))
}
