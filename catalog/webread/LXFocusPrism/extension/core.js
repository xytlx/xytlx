'use strict';
const Prism = (() => {
  const pairs={
    contents:['Contents','目录'], settings:['Typography','阅读设置'], progress:['Reading progress','阅读进度'],
    start:['Beginning','开头'], language:['Language','界面语言'], offline:['Offline reader','离线阅读'],
    article:['Web article','网页正文'], selection:['Selected text','所选文字'], sample:['Sample article','示例文章'],
    pasted:['Pasted text','粘贴的文字'], file:['Local file','本地文件'], duration:['{n} min read','约 {n} 分钟读完'],
    isolate:['Read selection','净读选区'], hint:['Select a passage in the article to read it on its own.','在正文中选中一段文字，单独阅读。'],
    selectFirst:['Select some article text first, then try again.','请先在正文中选中文字，再试一次。'],
    back:['Back to page','返回原页'], restore:['Full text','返回全文'], sampleBack:['Show sample','恢复示例'],
    open:['Open text','打开文本'], setup:['Extension setup','安装扩展'], close:['Close','关闭'],
    family:['Typeface','字体'], serif:['Serif','衬线体'], sans:['Sans serif','无衬线体'], mono:['Monospace','等宽体'],
    size:['Font size','字号'], spacing:['Line spacing','行距'], width:['Text width','栏宽'],
    smaller:['Smaller text','减小字号'], larger:['Larger text','增大字号'], reset:['Reset style','恢复默认样式'],
    theme:['Appearance','外观'], light:['Paper','纸白'], dark:['Night','深色'],
    working:['Preparing text…','正在整理正文…'], emptyTitle:['Choose a passage','请选择一段正文'],
    empty:['No article found. Return to the page, select visible text outside input fields, then use the shortcut again.','没有识别到正文。请返回原页，选中输入框以外的可见文字，再按快捷键。'],
    restrictedTitle:['This page is unavailable','无法读取此页'],
    restricted:['Try an ordinary website. Browser pages, local files and protected sites cannot be read here.','请在普通网站重试。浏览器内置页、本地文件和受保护的网站无法在此读取。'],
    blocked:['A dialog or access restriction is present. Return to the page and use only text you have permission to read.','页面有弹窗或访问限制。请返回原页，仅阅读你有权查看的文字。'],
    tooLong:['Too much text. Try a shorter passage.','内容过长，请选择较短的段落。'],
    expired:['Text is kept only while reading. Close this tab and open the reader again from the source page.','正文只在阅读时保留。请关闭此标签页，再从原页开启净读。'],
    noSource:['The source tab is gone. You can keep reading or close this tab.','原标签页已关闭。你可以继续阅读，也可以关闭此页。'],
    noStorage:['Language will only change in this window.','语言只在当前窗口生效。'],
    read:['Start reading','开始阅读'], paste:['Paste plain text','粘贴纯文本'], choose:['Choose a text file','选择文本文件'],
    format:['UTF-8 .txt · Up to 1 MiB · Opens immediately','UTF-8 编码的 .txt 文件 · 最大 1 MiB · 选择后直接打开'],
    sampleTip:['Optional formatting: # heading, ## section, - list, or fenced code with three backticks.','可选格式：# 标题、## 小节、- 列表。代码块前后各用三个反引号。'],
    emptyText:['No text yet. Paste a passage or choose a nonempty file.','没有文字。请粘贴内容或选择非空文件。'],
    invalid:['Choose a UTF-8 .txt file without binary data.','请选择不含二进制数据的 UTF-8 纯文本 .txt 文件。'],
    unreadable:['Could not read the file. Try another file or paste text.','无法读取文件，请换一个文件或粘贴文字。'],
    limit:['File too large. Choose a .txt file up to 1 MiB.','文件过大。请选择不超过 1 MiB 的 .txt 文件。'],
    unpack:['Unzip the extension','解压扩展包'], unpackBody:['Extract LXFocusPrism-Extension.zip into a folder you can keep. Find manifest.json inside.','将 LXFocusPrism-Extension.zip 解压到长期保留的文件夹，确认里面有 manifest.json。'],
    enable:['Open extension settings','进入扩展管理页'], enableBody:['Enter chrome://extensions or edge://extensions in the address bar. Turn on Developer mode.','在地址栏输入 chrome://extensions 或 edge://extensions，开启开发者模式。'],
    load:['Load unpacked','加载已解压的扩展'],loadBody:['Choose Load unpacked and select that folder. Pin LXFocusPrism to the toolbar.','选择“加载已解压的扩展程序”，选取该文件夹，将 LXFocusPrism 固定到工具栏。'],
    use:['Read a webpage','净读网页'], useBody:['On a website, select text if you like. Click the book icon or press Alt + Shift + L. Repeat to return. If unassigned, set the key under Keyboard shortcuts in Extensions.','在普通网页中可先选中文字，再点击书本图标或按 Alt + Shift + L。重复操作即可返回。如快捷键未分配，请到扩展管理页的“键盘快捷键”中设置。'],
    privacy:['Only the active page is processed on request. This offline file works on its own.','扩展只在你主动触发时处理当前页。此离线文件可单独使用。']
  };
  const messages={};
  for(const [i,lang] of ['en','zh-CN'].entries()) messages[lang]=Object.fromEntries(Object.entries(pairs).map(([key,p])=>[key,p[i]]));
  function parse(raw) {
    if(raw.length>1000000) throw Error('tooLong');
    if(/[\u0000-\u0008\u000e-\u001f]/.test(raw)) throw Error('invalid');
    const blocks=[];
    let code=null;
    function flush() {
      if(code.length) blocks.push({kind:'pre',text:code.join('\n')});
      code=null;
    }
    for(const line of raw.replace(/\r\n?/g,'\n').split('\n')) {
      if(blocks.length>=8000) throw Error('tooLong');
      if(/^\s*```/.test(line)){
        if(code===null) code=[]; else flush();
      }else if(code!==null) code.push(line);
      else if(line.trim()){
        const heading=line.match(/^(#{1,6})\s+(.+)/);
        const list=line.match(/^(\s*)([-*+]|\d{1,6}\.)\s+(.+)/);
        if(heading) blocks.push({kind:'h'+heading[1].length,text:heading[2]});
        else if(list) blocks.push({kind:'li',list:/\d/.test(list[2])?'ol':'ul',depth:Math.min(8,Math.floor(list[1].length/2)),start:parseInt(list[2],10)||1,text:list[3]});
        else blocks.push({kind:'p',text:line});
      }
    }
    if(code) flush();
    if(!blocks.some(b=>b.text.trim())) throw Error('emptyText');
    return blocks;
  }
  return {parse,messages,language:value=>value==='zh-CN'?value:'en'};
})();
if(typeof module==='object') module.exports=Prism;
