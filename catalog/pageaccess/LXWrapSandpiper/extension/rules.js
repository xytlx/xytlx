'use strict';
const Wrap = (() => {
  const words = {
    page:['Page','网页默认'], language:['Language','语言'], original:['Original','原样'], word:['By word','按词折行'],
    anywhere:['Break long strings','长串强制折行'], restore:['Restore all','全部复原'],
    tabs:['Tab width','制表宽度'], leading:['Line height','行距'], width:['Text width','文本宽度'],
    scan:['Rescan','重新扫描'], checking:['Measuring visible blocks…','正在测量可见代码块…'],
    found:['Wide blocks','超宽代码块'], active:['Wrapped','已折行'], apply:['Apply to all','应用到全部'],
    jump:['Show block','定位代码块'], block:['Block','代码块'], originalAll:['Restore original','恢复原样'],
    pause:['Pause wrapping','暂停折行'], resume:['Resume wrapping','继续折行'], hide:['Hide toolbar','隐藏工具条'],
    restricted:['This page is unavailable. Open a regular HTTP or HTTPS page and click the extension again.','无法访问此页。请在普通 HTTP 或 HTTPS 网页上重新点击扩展。'],
    empty:['No wide code blocks found. Reveal more code, then rescan.','未发现超宽代码块。展开更多代码后重新扫描。'],
    hint:['Rescan for new blocks. Refresh the page to remove all changes.','新增代码块后请重新扫描。刷新页面可清除全部调整。'],
    overflow:['Horizontal overflow','横向溢出'], fit:['Fits','已适配'], failed:['Something changed. Rescan or reload this page.','页面已变化，请重新扫描或刷新此页。'],
    savedOff:['Language applies for this session only.','语言选择仅在本次使用时有效。'],
    studio:['Line wrap studio','代码折行工作台'], offline:['Offline workspace','离线工作区'],
    install:['Set up extension','安装扩展'], export:['Export layout','导出布局'],
    intro:['Paste code or open a text file to compare line breaks.','粘贴代码或打开文本文件，对照折行前后的显示效果。'],
    source:['Source','原文'], preview:['Wrap preview','折行预览'], mode:['Wrapping','折行方式'],
    open:['Open file','打开文件'], sample:['Load example','载入示例'], clear:['Clear','清空'],
    paste:['Paste your code or log here…','在此粘贴代码或日志…'], blank:['Add text on the left to see the result.','输入原文后即可查看结果。'],
    demo:['Example','示例'], own:['Your text','你的文本'], file:['Local file','本地文件'],
    tooBig:['Use a UTF-8 text file up to 256 KiB, or paste up to 100,000 characters and 3,000 lines.','请选择不超过 256 KiB 的 UTF-8 文本文件，或粘贴不超过 10 万字符、3,000 行的文本。'],
    bad:['Cannot read this as UTF-8 text. Choose another file.','无法读取为 UTF-8 文本，请换一个文件。'],
    confirm:['Replace your text? Unsaved changes will be lost.','确定替换当前文本吗？未保存的内容将丢失。'],
    working:['Reading file…','正在读取文件…'], lines:['Source lines','原文行数'], rows:['Display rows','显示行数'],
    noText:['Export saves layout settings only. Your text stays here.','仅导出布局设置，不包含原文。'],
    exported:['Layout JSON prepared. No source text included.','布局 JSON 已生成，不含原文。'],
    measure:['Measured at the selected text width.','按选定的文本宽度测量。'],
    improve:['Less overflow','溢出减少'], close:['Close','关闭'],
    stage1:['Unzip the extension','解压扩展包'], step1:['Extract LXWrapSandpiper-Extension.zip into a folder you can keep.','将 LXWrapSandpiper-Extension.zip 解压到要保留的文件夹。'],
    stage2:['Open the extensions page','进入扩展管理页'], step2:['Enter chrome://extensions or edge://extensions in the address bar. Turn on Developer mode.','在地址栏输入 chrome://extensions 或 edge://extensions，打开开发者模式。'],
    stage3:['Load unpacked','加载已解压的扩展'], step3:['Choose the folder containing manifest.json. On an ordinary web page, click LXWrapSandpiper in the extensions menu.','选择包含 manifest.json 的文件夹。在普通网页上，从扩展菜单点击 LXWrapSandpiper。'],
    stage4:['Choose how to wrap','选择折行方式'], step4:['Try By word, then Break long strings for long links. Restore all removes the temporary layout.','先试按词折行，长链接可用长串强制折行。点击全部复原可撤销临时布局。'],
    localOnly:['This offline workspace only changes its preview. Install the extension separately to wrap web pages.','此离线工作区仅调整预览。需要在网页上折行时，请单独安装扩展。'],
    onlyLayout:['Layout only · JSON','仅布局 · JSON'], longTip:['Long strings may still overflow. Try Break long strings.','长串仍可能超宽，可试用长串强制折行。'],
    restoreLayout:['Reset layout','重置布局'], choose:['Select a UTF-8 text file','选择 UTF-8 文本文件'],
    wrapNote:['Soft wraps keep the original line breaks.','视觉折行保留原始换行。'], openGuide:['How to wrap a web page','如何在网页折行']
  };
  const labels = {};
  ['en','zh-CN'].forEach((lang,i)=>{
    labels[lang] = Object.fromEntries(Object.entries(words).map(([key,values])=>[key,values[i]]));
  });
  function language(value) { return value === 'zh-CN' ? value : 'en'; }
  function layout({mode,width,tabSize,lineHeight}) {
    if (!['anywhere','word'].includes(mode) || !Number.isInteger(width) || width<160 || width>1200 ||
        ![2,4,8].includes(tabSize) || ![1.2,1.4,1.6,1.8,2].includes(lineHeight)) throw new RangeError('layout');
    return {version:1,mode,widthPx:width,tabSize,lineHeight};
  }
  function locale(onChange) {
    const key='lxwrap.lang';
    let lang='en', temporary=false;
    try { lang=language(localStorage.getItem(key)); } catch { temporary=true; }
    function render() {
      document.documentElement.lang=lang;
      const t=labels[lang];
      for (const el of document.querySelectorAll('[data-i18n]')) el.textContent=t[el.dataset.i18n];
      for (const el of document.querySelectorAll('[data-label]')) {
        el.title=t[el.dataset.label];
        el.setAttribute('aria-label',el.title);
      }
      for (const [id,value] of [['en','en'],['zh','zh-CN']]) {
        const button=document.getElementById(id);
        button.setAttribute('aria-pressed',String(value===lang));
        button.onclick=()=>{
          lang=value;
          try { localStorage.setItem(key,lang); temporary=false; } catch { temporary=true; }
          render();
        };
      }
      const note=document.getElementById('temporary');
      note.hidden=!temporary;
      onChange(t,lang);
    }
    window.addEventListener('storage',e=>{
      if(e.key===key || e.key===null){lang=language(e.newValue);render();}
    });
    render();
  }
  return {language,layout,labels,locale};
})();
if(typeof module!=='undefined') module.exports=Wrap;
