'use strict';
const messages = {
  offline:['Offline workspace','离线工作台'], live:['Tab workspace','标签页工作台'],
  headline:['Find across pages','跨页查找'], tabHeadline:['Find across tabs','跨标签页查找'],
  private:['Local only','仅本机处理'], help:['Help','帮助'], actions:['Find an action','查找操作'],
  add:['Add text','添加正文'], import:['Import files','导入文件'], inputTitle:['Page title (optional)','页面标题（可选）'],
  inputBody:['Page text','页面正文'], paste:['Paste the visible text of one page here…','在这里粘贴一个页面的正文…'],
  save:['Add page','加入页面'], cancel:['Cancel','取消'], close:['Close','关闭'],
  replace:['Adding your own text will dismiss the sample pages.','添加自己的正文后将移除示例页面。'],
  invalid:['Enter some text, up to 200,000 characters.','请输入正文，最多 200,000 个字符。'],
  unnamed:['Untitled page {n}','未命名页面 {n}'], query:['Search page text','搜索页面正文'],
  placeholder:['Find a word or phrase…','输入字词或短语…'], exact:['Match case','区分大小写'],
  reset:['Clear search','清空搜索词'], scope:['Pages','页面'], tabs:['Tabs','标签页'],
  demo:['Sample pages','示例页面'], own:['Your pages','我的页面'], authorized:['Added tabs','已加入的标签页'],
  selected:['{n} of {total} selected','已选择 {n} / {total} 页'],
  all:['Select all','全选'], none:['Deselect all','取消全选'], sample:['Load sample','加载示例'],
  clear:['Clear all','全部清除'], remove:['Remove {title}','移除“{title}”'],
  include:['Include {title}','搜索“{title}”'], skip:['Off','已排除'],
  results:['Matches','搜索结果'], hits:['{n} matches','{n} 处命中'], single:['1 match','1 处命中'],
  pages:['in {n} pages','涉及 {n} 页'], page:['in 1 page','涉及 1 页'],
  prev:['Previous match','上一个命中'], next:['Next match','下一个命中'], export:['Export results','导出结果'],
  current:['{n} of {total}','第 {n} 处，共 {total} 处'], preview:['View passage','查看原文'],
  locate:['Locate in tab','在标签页定位'], tip:['Marks show match positions from the start to the end of each page.','刻线表示命中在每页正文中从头到尾的位置。'],
  readTip:['Choose a match to read the original passage.','选择一条命中即可阅读原文。'],
  noPages:['No pages yet','尚未添加页面'], first:['Paste a page or import plain text files to begin.','粘贴页面正文或导入纯文本文件即可开始。'],
  startTabs:['On each web page, click the extension icon and choose “Add this tab”.','在各个网页上点击扩展图标，选择“加入当前标签页”。'],
  noScope:['Select a page to search','请勾选要搜索的页面'], needTerm:['Enter a word or phrase','请输入字词或短语'],
  noMatches:['No matches','未找到匹配内容'], retry:['Try a shorter phrase or check the selected pages and case setting.','请缩短短语，或检查勾选的页面和大小写设置。'],
  limited:['Showing the first 300 matches per page. Narrow the search for more specific results.','每页仅显示前 300 处命中。请缩小搜索范围。'],
  full:['Limit reached. Remove a page before adding another (12 maximum).','最多加入 12 页，请先移除一页。'],
  invalidFile:['Import failed. Choose nonempty UTF-8 .txt or .md files up to 200,000 characters each.','导入失败。请选择非空的 UTF-8 .txt 或 .md 文件，每份最多 200,000 个字符。'],
  importing:['Reading files…','正在读取文件…'], confirmTitle:['Clear all pages?','清除全部页面？'],
  confirmBody:['This removes the current text and results from this workspace. Original files and tabs stay open and unchanged.','将清除工作台里的正文和结果。原文件和标签页保持不变。'],
  exportTip:['The UTF-8 text export includes the search term, page titles and matching excerpts. Only export text you can share.','导出的 UTF-8 文本包含搜索词、标题和命中上下文。请留意内容的分享权限。'],
  report:['Search term','搜索词'], matchesLimit:['Up to 12 pages, 200,000 UTF-16 units each and 300 results per page. Search is literal and ignores case by default.','最多 12 页，每页 200,000 个 UTF-16 代码单元、300 条结果。按字面匹配，默认不区分大小写。'],
  shortcuts:['Enter moves to the next match in search. Shift + Enter moves back. Alt + / finds actions. Escape closes a dialog.','在搜索框按 Enter 查看下一处，Shift + Enter 返回上一处。Alt + / 查找操作，Esc 关闭对话框。'],
  offlineHelp:['This file cannot read browser tabs. Paste text or open UTF-8 .txt and .md files. The first import replaces the samples. Reloading discards your pages.','独立网页无法读取浏览器标签页。请粘贴正文或导入 UTF-8 的 .txt 和 .md 文件。首次导入会替换示例。刷新会丢弃已加入的页面。'],
  liveHelp:['Add loaded HTTP or HTTPS pages individually from the toolbar. Forms, editors, frames and restricted pages are skipped. Locate checks the text again. If it changed, add the tab again.','从工具栏逐个加入已加载的 HTTP 或 HTTPS 页面。跳过表单、编辑区、内嵌框架和受限页。定位时会再次核对正文，内容变化后请重新加入。'],
  sessionHelp:['Snapshots stay in browser session memory until removed, reloaded in the source tab, or closed with the source tab or browser.','快照仅保存在浏览器会话内存中。移除、刷新或关闭源标签页以及退出浏览器都会清除对应快照。'],
  keyHint:['Type an action name…','输入操作名称…'], noAction:['No matching action','没有匹配的操作'],
  popupTitle:['Search this page with others','与其他页面一起查找'],
  consent:['Add a snapshot of the visible page text to this browser session. Forms and editors are skipped. Repeat on each tab you choose.','将当前页的可见正文快照加入本次浏览器会话，跳过表单和编辑区。请在每个需要的标签页上单独操作。'],
  capture:['Add this tab','加入当前标签页'], open:['Open search','打开搜索工作台'],
  reading:['Reading this tab…','正在读取当前标签页…'], ready:['Tabs in this session · {n}','本次已加入 {n} 页'],
  added:['Tab added · {n} in this session','已加入，本次共 {n} 页'], updated:['Snapshot updated · {n} in this session','快照已更新，本次共 {n} 页'],
  blocked:['Cannot read this tab. Try a fully loaded, unrestricted HTTP or HTTPS page.','无法读取此页。请在已加载完成且未受限制的 HTTP 或 HTTPS 页面重试。'],
  emptyPage:['No readable body text. Choose another page.','没有可读取的正文，请尝试其他网页。'],
  large:['Page too large. Paste a shorter passage in the offline file.','页面过大，请将较短的片段粘贴到离线版。'],
  storage:['Session memory unavailable. Check extension access or remove a large page and retry.','会话存储不可用。请检查扩展权限或移除较大的页面后重试。'],
  stale:['This page changed or access expired. Add it again from its toolbar.','页面已变化或授权已失效。请在原标签页从工具栏重新加入。'],
  locating:['Checking the selected passage…','正在核对选中的段落…'],
  choose:['Choose a match to preview it, then locate it in the original tab.','选择命中以预览，再到原标签页定位。'],
  switchTo:['简体中文','English'], language:['Switch to Simplified Chinese','切换为英文'],
  counter:['Match number','命中序号'], manage:['How to add tabs','如何加入标签页'],
  browse:['Search results','搜索结果'], title:['Page search','页面查找'],
  enterTitle:['Name this page','为页面命名'], excludeTip:['Unchecked pages stay in this session.','取消勾选后仍会保留该页。']
};
const key='lxGrevillea.language';
let lang='en', onLanguage;
function t(name,args={}) {
  return messages[name][lang==='zh-CN'?1:0].replace(/\{(\w+)\}/g,(_,k)=>args[k]??'');
}
function applyLanguage(value) {
  lang=value==='zh-CN'?'zh-CN':'en';
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  document.querySelectorAll('[data-label]').forEach(el=>{
    el.setAttribute('aria-label',t(el.dataset.label));
    el.title=t(el.dataset.label);
  });
  document.querySelectorAll('[data-ph]').forEach(el=>el.placeholder=t(el.dataset.ph));
  const toggle=document.getElementById('lang');
  toggle.textContent=t('switchTo');
  toggle.lang=lang==='en'?'zh-CN':'en';
  toggle.title=t('language');
  onLanguage();
}
function initLanguage(refresh) {
  onLanguage=refresh;
  let initial;
  try { initial=localStorage.getItem(key); } catch {}
  applyLanguage(initial);
  document.getElementById('lang').onclick=()=>{
    applyLanguage(lang==='en'?'zh-CN':'en');
    try { localStorage.setItem(key,lang); } catch {}
  };
  window.addEventListener('storage',e=>{if(e.key===key) applyLanguage(e.newValue);});
}
