'use strict';
Object.assign(messages.en,{
  jump:'Skip to reader',offline:'Offline reader',install:'Install extension',title:'Mask rules',
  importRules:'Import rules',exportRules:'Export rules',preview:'Reading preview',sample:'Load sample',edit:'Paste or open text',
  help:'Select a mask to reveal it. Select Cover to hide it again.',local:'Text stays on this device.',
  editor:'Paste or open text',inputInfo:'Use a blank line between paragraphs. UTF-8 text only, up to 100,000 characters.',
  file:'Open text file',use:'Read with masks',empty:'Enter some text or open a text file.',
  fileError:'Choose a shorter UTF-8 text file without binary data.',
  close:'Close',step0:'Unzip the extension',how0:'Extract LXMaskPlover-Extension.zip to a permanent folder. Keep the folder after installation.',
  step1:'Open the extensions page',how1:'In Chrome, open chrome://extensions. In Edge, open edge://extensions. Turn on Developer mode.',
  step2:'Load the folder',how2:'Choose Load unpacked. Select the folder containing manifest.json, then pin LXMaskPlover in the extensions menu.',
  step3:'Cover a page',how3:'On a regular web page, select the toolbar icon. Enter keywords or paste the contents of an exported rules file. Select Apply masks.',
  limits:'This file only works on the text you put here. The extension scans once on request. It cannot hide spoilers before a page loads.',
  replaceText:'Replace your current text with the sample?',replaceRules:'Replace your current mask rules?',
  replaceDraft:'Replace the text in this editor?',exported:'Rules exported without the reading text.',loaded:'Rules imported. Apply to update.',
  story:'The Last Beacon',sampleNote:'Sample story  ·  Fiction',own:'Your text',ownNote:'Local reading copy',
  idle:'Original text',applied:'Masks applied.',restored:'Original text restored.',changed:'Apply to update the masks.',
  rulesHelp:'Import or export rules as JSON.',saving:'Opening file…',
  sampleBody:'The ferry had left an hour ago when the lantern in the old lighthouse began to flicker. From the pier, Mara counted >!seven slow flashes!< before the light went out.\n\nThere was a note tucked under the brass bell. It said ||Meet me when the tide turns|| in a hand she knew well.\n\nAcross the bay, the night keeper was already rowing toward the island. In the bow sat >!her missing brother!<, holding a second lantern.\n\nMara folded the note into her pocket and stepped down to the water.',
  sampleWords:'night keeper'
});
Object.assign(messages['zh-CN'],{
  jump:'跳到阅读区',offline:'离线阅读',install:'安装扩展',title:'遮罩规则',
  importRules:'导入规则',exportRules:'导出规则',preview:'阅读预览',sample:'载入示例',edit:'粘贴或打开文本',
  help:'选择遮罩即可揭开，再点「重遮」即可隐藏。',local:'文本仅在本机处理。',
  editor:'粘贴或打开文本',inputInfo:'段落间请留空行。仅支持 UTF-8 纯文本，最多 10 万个字符。',
  file:'打开文本文件',use:'遮罩并阅读',empty:'请粘贴一段文字或打开文本文件。',
  fileError:'请选择较短的 UTF-8 纯文本文件，不能含有二进制数据。',
  close:'关闭',step0:'解压扩展包',how0:'将 LXMaskPlover-Extension.zip 解压到固定文件夹，安装后保留该文件夹。',
  step1:'打开扩展管理页',how1:'在 Chrome 地址栏输入 chrome://extensions，在 Edge 中输入 edge://extensions，然后打开「开发者模式」。',
  step2:'加载文件夹',how2:'选择「加载已解压的扩展程序」，选中包含 manifest.json 的文件夹，再从扩展菜单固定 LXMaskPlover。',
  step3:'遮住网页内容',how3:'打开普通网页，点击工具栏图标。填写关键词或粘贴导出的规则文件内容，再点「应用遮罩」。',
  limits:'离线版仅处理你放入这里的文字。扩展每次按需扫描，无法在网页加载前拦截剧透。',
  replaceText:'要用示例替换当前文本吗？',replaceRules:'要替换当前遮罩规则吗？',
  replaceDraft:'替换编辑框内的文字吗？',exported:'已导出规则，不含阅读正文。',loaded:'已导入规则，应用后将更新遮罩。',
  story:'最后一盏灯',sampleNote:'示例故事  ·  虚构作品',own:'我的文本',ownNote:'本地阅读副本',
  idle:'原文',applied:'已应用遮罩。',restored:'已恢复原文。',changed:'重新应用后更新遮罩。',
  rulesHelp:'使用 JSON 文件导入或导出规则。',saving:'正在打开文件…',
  sampleBody:'末班渡船离港已有一个钟头，旧灯塔忽然闪了起来。玛拉站在栈桥上，数到>!第七次闪光!<，海面就重新沉入黑暗。\n\n铜钟下面压着一张字条。上面写着||潮水转向时来找我||，落笔的习惯让她觉得很熟悉。\n\n海湾对岸，守夜人正划着小艇朝岛上驶来。船头坐着>!失踪多年的哥哥!<，手中还提着另一盏灯。\n\n玛拉把字条折好，放进口袋，沿石阶一步步走向海边。',
  sampleWords:'守夜人'
});
const strokes={
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  plug:'M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-14 0ZM12 18v3',
  sliders:'M3 6h7m4 0h7M3 18h3m4 0h11M3 12h12m4 0h2M10 4v4h4V4ZM6 16v4h4v-4Zm9-6v4h4v-4Z',
  hide:'M3 3l18 18M9 5.6Q15 3 22 12l-3 3.5M5 7Q3 9 2 12q6 9 14 6M9 10a3 3 0 0 0 4 5',
  up:'M12 15V3M7 8l5-5 5 5M4 14v6h16v-6',down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6v14',
  spark:'M10 3q0 9 8 10-8 0-8 9 0-9-8-9Q10 12 10 3Zm9-2v6m-3-3h6',
  edit:'M16 4l4 4L9 19l-6 2 2-6ZM13 7l4 4M13 21h8',
  pause:'M6 4h4v16H6zM15 4h4v16h-4z',play:'M6 4v16l14-8Z',
  undo:'M3 5v6h6m-6 0a9 9 0 1 1 2 8',info:'M12 2a10 10 0 1 0 .01 0M12 11v6m0-10v.3',
  close:'M5 5l14 14M5 19 19 5',folder:'M2 5h8l2 3h10v12H2Z',
  pin:'M9 3h6l-1 6 4 4v2H6v-2l4-4Zm3 12v7'
};
function icon(el,key) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const p=document.createElementNS(svg.namespaceURI,'path');
  for(const [k,v] of Object.entries({d:strokes[key],fill:'none',stroke:'currentColor','stroke-linecap':'round','stroke-linejoin':'round','stroke-width':'1.8'})) p.setAttribute(k,v);
  svg.append(p);el.replaceChildren(svg);
}
for(const el of document.querySelectorAll('[data-icon]')) icon(el,el.dataset.icon);
let original='', sampleLanguage='', session, dirty=false, draft=null;
function renderCount() {
  const active=!!stats?.total;
  $('count').textContent=active?(stats.paused?t('paused'):t('count',{h:stats.hidden,n:stats.total})):t('idle');
  $('pause').querySelector('span').textContent=t(stats?.paused?'resume':'pause');
  icon($('pause').querySelector('i'),stats?.paused?'play':'pause');
  for(const id of ['pause','all','restore']) $(id).disabled=!active;
}
function title(){
  $('storyTitle').textContent=sampleLanguage?messages[sampleLanguage].story:t('own');
  $('storyTitle').lang=sampleLanguage||lang;
  $('kind').textContent=t(sampleLanguage?'sampleNote':'ownNote');
  $('story').lang=sampleLanguage||'';
  $('scene').lang=sampleLanguage||lang;
}
function localize() {
  for(const b of document.querySelectorAll('.close')) b.setAttribute('aria-label',t('close'));
  title();session?.translate(labels());renderCount();
}
function apply(text=original,source=sampleLanguage) {
  try {
    const rules=readRules();
    if(text.length>100000) throw Error('limit');
    const paragraphs=Plover.paragraphs(text);
    if(paragraphs.length>3000) throw Error('limit');
    const article=$('story');
    const replacement=article.cloneNode(false);
    for(const content of paragraphs) {
      const p=document.createElement('p');
      p.textContent=content;
      replacement.append(p);
    }
    // Render in place for computed styles. Put the old session back on any failure.
    article.replaceWith(replacement);
    try {
      session=PloverReader.create(replacement,rules,labels(),s=>{stats=s;renderCount();});
    } catch(e) {replacement.replaceWith(article);throw e;}
    original=text;sampleLanguage=source;title();
    status(stats.total?'applied':'none');
    return true;
  } catch(e) {status(['rules','limit'].includes(e.message)?e.message:'failed');return false;}
}
function sample(){
  if((draft || (!sampleLanguage && original)) && !confirm(t('replaceText'))) return;
  if(dirty && !confirm(t('replaceRules'))) return;
  populate({markers:true,keywords:[t('sampleWords')],scope:'match'});
  dirty=false; draft=null;
  apply(t('sampleBody'),lang);
}
function changed(){dirty=true;status('changed');}
bind(localize,changed);
$('apply').onclick=()=>apply();
$('pause').onclick=()=>session.pause();
$('all').onclick=()=>session.cover();
$('restore').onclick=()=>{session.restore();stats=session=null;renderCount();status('restored');};
$('sample').onclick=sample;
$('install').onclick=()=>$('guide').showModal();
$('edit').onclick=()=>{
  $('inputError').textContent='';
  $('input').value=draft??(sampleLanguage?'':original);
  $('editor').showModal();
};
$('input').oninput=()=>{draft=$('input').value;$('inputError').textContent='';};
$('use').onclick=()=>{
  const text=$('input').value;
  if(!text.trim()) {$('inputError').textContent=t('empty');return;}
  if(apply(text,'')) {draft=null;$('editor').close();}
  else {
    $('inputError').textContent=$('message').textContent;
    if(notice==='rules') {$('editor').close();$('words').focus();}
  }
};
async function load(file,limit) {
  if(!file || file.size>limit) throw Error();
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  if(text.includes('\0')) throw Error();
  return text;
}
$('file').onclick=()=>$('textFile').click();
$('textFile').onchange=async e=>{
  const file=e.target.files[0]; if(!file) return;
  e.target.value='';
  const old=$('input').value;
  $('inputError').textContent=t('saving');
  try {
    const text=await load(file,400000);
    if(!text.trim()||text.length>100000) throw Error();
    $('inputError').textContent='';
    if(!$('editor').open || old!==$('input').value || (old && !confirm(t('replaceDraft')))) return;
    $('input').value=draft=text;
  } catch {$('inputError').textContent=t('fileError');}
};
$('importRules').onclick=()=>$('rulesFile').click();
$('rulesFile').onchange=async e=>{
  const file=e.target.files[0]; if(!file) return;
  e.target.value='';
  try {
    const rules=Plover.rule(JSON.parse(await load(file,32768)));
    if(dirty && !confirm(t('replaceRules'))) return;
    populate(rules);dirty=true;status('loaded');
  } catch {status('invalid');}
};
$('exportRules').onclick=()=>{
  try {
    const data=JSON.stringify(readRules(),null,2);
    const a=document.createElement('a');
    a.download='LXMaskPlover-rules.json';
    a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    dirty=false;status('exported');
  } catch {status('rules');}
};
sample();localize();
