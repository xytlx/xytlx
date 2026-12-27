'use strict';
const $ = id=>document.getElementById(id);
const messages={
  en:{
    markers:'Spoiler tags',keywords:'Keywords',wordHint:'One per line. Ignores letter case.',placeholder:'A name or phrase',
    coverage:'What to cover',match:'Matches only',paragraph:'Whole paragraph',apply:'Apply masks',
    reveal:'Reveal',hide:'Cover',all:'Cover all',restore:'Restore page',pause:'Pause',resume:'Resume',paused:'Paused',
    count:'{h} of {n} hidden',ready:'Use on a regular web page. Only this tab will change.',busy:'Applying masks…',
    remember:'Remember these rules on this device',hint:'You can also paste exported rules here.',
    rules:'Use tags or enter up to 80 phrases, 120 characters each and 4,096 in total.',
    restricted:'Open a regular HTTP or HTTPS page, then click the toolbar icon again.',
    failed:'Could not cover this page. Refresh it and try again.',limit:'Too much text or too many matches. Narrow the rules or try a shorter passage.',
    none:'No matches. Check the tags or try another keyword.',saved:'Rules saved locally.',forgot:'Saved rules removed.',
    storage:'Storage unavailable. Changes may not persist.',changed:'Apply to update the masks.',
    invalid:'Invalid rules. Choose a rules file exported by LXMaskPlover.'
  },
  'zh-CN':{
    markers:'剧透标记',keywords:'关键词',wordHint:'每行一条，忽略英文字母大小写。',placeholder:'输入人名或短语',
    coverage:'遮罩范围',match:'只遮命中内容',paragraph:'遮住整段',apply:'应用遮罩',
    reveal:'揭开',hide:'重遮',all:'全部重遮',restore:'恢复原文',pause:'暂停遮罩',resume:'继续遮罩',paused:'已暂停',
    count:'已遮住 {h} / {n} 处',ready:'在普通网页上使用，仅作用于当前标签页。',busy:'正在应用遮罩…',
    remember:'在本机记住这些规则',hint:'也可以在这里粘贴导出的规则。',
    rules:'请启用标记或输入关键词。最多 80 条，每条 120 个字符，合计不超过 4096 个字符。',
    restricted:'请打开普通 HTTP 或 HTTPS 网页，再次点击工具栏图标。',
    failed:'此页面无法遮罩，请刷新后重试。',limit:'文本或命中处过多，请缩小匹配范围或换用短文。',
    none:'没有命中，请检查标记或更换关键词。',saved:'已在本机保存规则。',forgot:'已移除本机保存的规则。',
    storage:'无法使用本机存储，更改可能无法保留。',changed:'请重新应用遮罩以更新结果。',
    invalid:'规则无效，请选择由 LXMaskPlover 导出的规则文件。'
  }
};
let lang=Plover.language(Plover.read('lang'));
let mode='match', notice='', stats=null;
function t(key,params={}) {
  return messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>params[k]);
}
function labels(){
  const {count,paused,reveal,hide,pause,resume,all,restore}=messages[lang];
  return {lang,count,paused,reveal,hide,pause,resume,all,restore};
}
function status(key='') {
  notice=key;
  $('message').textContent=key?t(key):'';
  $('message').classList.toggle('error',['limit','invalid','restricted','failed','rules','fileError','empty','storage'].includes(key));
}
function language(value) {
  lang=Plover.language(value);
  document.documentElement.lang=lang;
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  $('words').placeholder=t('placeholder');
  status(notice);
}
function scope(value) {
  mode=value;
  for(const key of ['match','paragraph']) $(key).setAttribute('aria-pressed',mode===key);
}
function populate(r) {
  scope(r.scope);
  $('markers').checked=r.markers;
  $('words').value=r.keywords.join('\n');
}
function readRules() {
  const words=$('words').value;
  if(words.length>4096) throw Error('rules');
  return Plover.rule({v:1,markers:$('markers').checked,keywords:words.split('\n'),scope:mode});
}
function bind(onLanguage, onEdit) {
  for (const id of ['en','zh']) $(id).onclick=async()=>{
    language(id==='zh'?'zh-CN':'en');
    const ok=Plover.write('lang',lang);
    await onLanguage();
    if(!ok) status('storage');
  };
  window.addEventListener('storage',e=>{
    if(e.key==='LXMaskPlover.1.lang') {language(e.newValue);onLanguage();}
  });
  for (const id of ['match','paragraph']) $(id).onclick=()=>{scope(id);onEdit();};
  $('words').oninput=$('markers').onchange=onEdit;
  language(lang);
}
