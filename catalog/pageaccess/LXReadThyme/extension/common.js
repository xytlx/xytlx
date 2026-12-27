'use strict';
const $ = id=>document.getElementById(id);
const key='LXReadThyme.queue', langKey='LXReadThyme.language';
let language='en', library=Thyme.fresh(), last=null, temporary=false;
try {
  if (localStorage.getItem(langKey)==='zh-CN') language='zh-CN';
  last=localStorage.getItem(key);
  if(last!==null) library=Thyme.check(JSON.parse(last));
} catch { temporary=true; }
const copy = {
  private:['Local only','仅保存在本机'], help:['How to use','使用帮助'], import:['Import','导入'], export:['Export','导出'],
  add:['Add article','添加文章'], heading:['Reading list','阅读清单'], sample:['Sample list','示例清单'], mine:['My list','我的清单'],
  sampleInfo:['Practice here. Your own list stays separate.','这里可以练习操作，个人清单与示例分开保存。'],
  try:['Try sample','试用示例'], all:['All','全部'], unread:['Unread','未读'], reading:['Reading','在读'], read:['Read','已读'],
  groups:['All groups','全部分组'], ungrouped:['Ungrouped','未分组'],group:['Group','分组'],find:['Search titles or sites','搜索标题或网站'],
  left:['left','剩余'],minute:['min','分钟'],time:['Time left','剩余时间'], item:['Article','文章'], progress:['Progress','阅读进度'],
  budget:['Daily budget','每日预算'], planner:['Tea break','茶歇书单'],fits:['Shortest first, within your budget.','按剩余时间从短到长选择。'],
  pace:['Reading speed','阅读速度'],hanRate:['Chinese characters / min','中文每分钟字数'],wordRate:['English words / min','英文每分钟词数'],
  note:['Mixed text is approximate. Each article rounds up to a minute.','混排时间为估算值，每篇向上取整到分钟。'],
  speedError:['Enter a whole number from 1 to 5,000.','请输入 1 到 5000 的整数。'],budgetError:['Enter 1–1,440 whole minutes.','请输入 1 到 1440 的整数分钟。'],
  noFit:['Increase your budget to fit an article.','调高预算即可安排文章。'],done:['Everything on this list is read.','这份清单已全部读完。'],
  noPlan:['Save an article to plan your next break.','添加文章后即可安排茶歇阅读。'],
  blank:['Your list is empty','清单里还没有文章'],start:['Paste an article or choose a text file to see your first estimate.','粘贴文章或选择文本文件，查看第一篇文章的预计时长。'],
  noMatch:['No matching articles','没有符合条件的文章'],clear:['Reset filters','重置筛选'],
  title:['Title','标题'],url:['Web address (optional)','网址（可选）'],text:['Article text','文章正文'],file:['Choose .txt','选择 .txt 文件'],
  useSample:['Fill with sample text','填入示例正文'],sampleText:['A sample article','一篇示例文章'],newHint:['This adds to My list. Only the title, link, group and counts are kept.','添加到我的清单。仅保存标题、链接、分组和字词统计。'],
  security:['Use a public link without private parameters.','请使用不含私密参数的公开链接。'],
  save:['Save article','保存文章'],cancel:['Cancel','取消'],close:['Close','关闭'],ok:['Done','完成'],edit:['Edit progress','调整进度'],
  update:['Save changes','保存修改'],remove:['Remove','移除'],removeHint:['Remove this article from the list? This cannot be undone.','从清单中移除这篇文章？此操作无法撤销。'],
  open:['Open page','打开网页'],status:['Status','阅读状态'],percent:['Percent read','已读百分比'],pasted:['Text','文本'], counts:['Article length','文章长度'],
  badText:['Enter a title and some readable text.','请填写标题并提供可统计的正文。'],badData:['Check the title, group and list size (500 maximum).','请检查标题、分组和清单大小（最多 500 篇）。'],
  badProgress:['Enter a whole percentage from 0 to 100.','请输入 0 到 100 的整数百分比。'],
  wrongFile:['Choose a UTF-8 .txt file up to 1 MB.','请选择不超过 1 MB 的 UTF-8 .txt 文件。'],
  discard:['Replace the text in this form?','替换当前输入框里的正文？'],saveOk:['Article saved','已保存文章'],changed:['Changes saved','修改已保存'],
  duplicate:['Already saved. The existing article is selected.','已保存过，已定位到原条目。'],removed:['Article removed','文章已移除'],
  invalid:['Choose a valid LXReadThyme JSON file up to 4 MB. Your list is unchanged.','请选择有效的 LXReadThyme JSON 文件（最多 4 MB）。原清单未变。'],
  sync:['Update matching progress and groups, and use the imported speeds and budget.','更新已有条目的进度和分组，同时采用导入的速度和预算。'],
  synced:['List merged. Reading settings updated.','清单已合并，阅读设置已更新。'],
  imported:['New articles added','已新增文章'],importInfo:['Merge into My list? By default, existing entries win on matching links or IDs. An empty list also adopts the imported speeds and budget.','合并到我的清单？相同网址或编号默认保留本地条目。若原清单为空，同时采用导入的速度和预算。'],
  exported:['JSON prepared. Check your downloads.','已生成 JSON，请查看下载记录。'],exportInfo:['Export this list, links, counts, progress and settings to JSON? Check for private links before sharing.','将当前清单、链接、字词统计、进度和设置导出为 JSON？分享前请检查有无私密链接。'],
  exportDemo:['Export the sample list only?','仅导出当前示例清单？'],
  temporary:['Local storage unavailable. Changes last in this window only. Export before closing.','本地存储不可用。变更仅在当前窗口有效，请在关闭前导出。'],
  stale:['Another window changed the list. Reopen the article and try again.','其他窗口修改了清单，请重新打开条目再试。'],
  loading:['Counting article text…','正在统计文章…'],busy:['Reading file…','正在读取文件…'],
  restricted:['This page cannot be read. Open a normal HTTP or HTTPS article and click the toolbar icon again.','无法读取此页面。请打开普通 HTTP 或 HTTPS 文章，再点击工具栏图标。'],
  unsafe:['Use a public HTTP or HTTPS link without sign-in or sensitive parameters.','请使用不含登录信息或敏感参数的 HTTP 或 HTTPS 公开链接。'],
  emptyPage:['No readable article found. Try pasting the text into your list.','未找到可读正文，请尝试将文字粘贴到清单。'],
  large:['This page is too large. Paste a shorter excerpt into your list.','页面过大，请在清单里粘贴较短的节选。'],
  current:['Current article','当前文章'],saved:['Already in your list','已在清单中'],saveView:['Save & view list','保存并查看清单'],show:['View in list','在清单中查看'],
  library:['Open my list','打开我的清单'],privacy:['Only the title, web address and counts are saved. Check the link before saving.','仅保存标题、网址与字词统计，保存前请核对链接。'],
  popupFail:['Could not save. Open your list to export or free space first.','无法保存。请打开清单，先导出备份或腾出空间。'],
  guide:['Using the extension','使用扩展'],step1:['Unzip LXReadThyme-Extension.zip into a folder you can keep.','将 LXReadThyme-Extension.zip 解压到会长期保留的文件夹。'],
  step2:['Go to chrome://extensions or edge://extensions. Enable Developer mode.','打开 chrome://extensions 或 edge://extensions，启用开发者模式。'],
  step3:['Choose Load unpacked. Select the folder containing manifest.json.','点击“加载已解压的扩展程序”，选择包含 manifest.json 的文件夹。'],
  step4:['On an article, click LXReadThyme in Extensions. Check the link, then save. Click again to see its status.','在文章页点击扩展菜单中的 LXReadThyme，核对链接后保存。再次点击可查看状态。'],
  how:['How time is counted','时间怎么算'],explain:['Tap a title to set progress or change its group. Chinese characters and other words use separate speeds. The unread fraction sets the time left. Non-spaced languages, code, images and dynamic pages can skew the result.','点击标题可调整进度和分组。汉字与其他词分别按两种速度换算，再按未读比例估时。无空格语言、代码、图片和动态页面会影响结果。'],
  transfer:['The offline file and extension keep separate lists. Export JSON here and import it in the other window. Only opening a link visits its site. No history or scrolling is tracked.','离线文件与扩展分别存储清单。可在一端导出 JSON，再在另一端导入。只有主动打开链接才会访问网站，不追踪浏览历史或滚动位置。']
};
function t(k) { return copy[k][language==='en'?0:1]; }
const number = x=>x.toLocaleString(language);
function lengthOf(i) {
  return language==='en' ? number(i.han)+' Han · '+number(i.words)+(i.words===1?' word':' words') :
    number(i.han)+' 汉字 · '+number(i.words)+' 词';
}
const duration = m=>number(m)+' '+t('minute');
function localize() {
  document.documentElement.lang=language;
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
  for(const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label',t(el.dataset.label));
  for(const el of document.querySelectorAll('[data-hint]')) el.placeholder=t(el.dataset.hint);
  for(const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed',String(b.dataset.lang===language));
  $('temporary').hidden=!temporary;
}
function changeLang(value) {
  language=value==='zh-CN'?value:'en';
  try { localStorage.setItem(langKey,language); } catch { temporary=true; }
  refresh();
}
for(const b of document.querySelectorAll('[data-lang]')) b.onclick=()=>changeLang(b.dataset.lang);
function store(next) {
  const data=JSON.stringify(Thyme.check(next));
  if (!temporary) {
    try {
      const prior=localStorage.getItem(key);
      if (prior!==last) {
        library=prior===null?Thyme.fresh():Thyme.check(JSON.parse(prior));
        last=prior;
        return false;
      }
      localStorage.setItem(key,data);
      last=data;
    } catch { temporary=true; }
  }
  library=next;
  $('temporary').hidden=!temporary;
  return true;
}
window.addEventListener('storage',e=>{
  if (e.key===langKey || e.key===null) language=e.newValue==='zh-CN'?'zh-CN':'en';
  if (!temporary && (e.key===key || e.key===null)) {
    try {
      last=localStorage.getItem(key);
      library=last===null ? Thyme.fresh() : Thyme.check(JSON.parse(last));
    } catch { temporary=true; }
  }
  refresh();
});
