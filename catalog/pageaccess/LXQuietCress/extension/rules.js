// The same whole-field grammar is used on pages and in the offline reader.
(() => {
  'use strict';
  const digits = String.raw`(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,15})`;
  const value = digits + '(?:[.][0-9]{1,2})?[ ]?[KMB千万亿]|' + digits;
  const english = 'likes?|reactions?|upvotes?|hearts?|favorites?|favourites?';
  const chinese = '点赞数?|获赞|赞|喜欢|反应数?|赞同|爱心';
  const symbols = '(?:♥|❤|👍)\\uFE0F?';
  const label = '(?:' + english + '|' + chinese + '|' + symbols + ')';
  const right = '(?:' + english + '|(?:个|次)?\\s*(?:' + chinese + ')|人(?:点赞|喜欢|赞了)|' + symbols + ')';
  const prefix = new RegExp('^'+label+'\\s*[:：]?\\s*('+value+')$','iu');
  const wrapped = new RegExp('^'+label+'\\s*\\(\\s*('+value+')\\s*\\)$','iu');
  const suffix = new RegExp('^('+value+')\\s*'+right+'$','iu');
  const number = new RegExp('^('+value+')$','iu');
  const hint = new RegExp('^(?:'+label+'|unlike|取消点赞|取消赞|取消喜欢|liked)(?:button|btn|count|counter|数)?$','iu');

  function match(text, labelled=false) {
    if(typeof text!=='string'||text.length>95) return null;
    const s=text.trim();
    if (!s || /[\r\n]/.test(s)) return null;
    const m=s.match(prefix)||s.match(wrapped)||s.match(suffix)||(labelled && s.match(number));
    if(!m) return null;
    const start=text.indexOf(m[1]);
    return {value:m[1],start,end:start+m[1].length,label:s.replace(m[1],'').replace(/[():：]/g,'').trim()};
  }
  function semantic(text) {
    if(!text || text.length>95) return false;
    return hint.test(text.replace(/[-_\s]/g,'')) || !!match(text);
  }
  const rules={match,semantic};
  if(typeof module==='object' && module.exports) module.exports=rules;
  else globalThis.LXQuietRules=rules;
})();
