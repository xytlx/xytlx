'use strict';
const Draft = (() => {
  function check(ok) {
    if (!ok) throw new Error('Invalid draft field');
  }
  const language = code => code === 'zh-CN' ? code : 'en';
  const open = row => row.flag || !row.reply.trim();
  const valid = (value, size) => typeof value === 'string' && value.length <= size &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value) && value.isWellFormed();
  function address(source) {
    check(valid(source, 2048) && /^https?:\/\/[^\s\\<>"\x60]+$/i.test(source));
    const url = new URL(source);
    check(!url.username && !url.password && !url.search);
    return url;
  }
  function same(left, right) {
    const a = address(left), b = address(right);
    return a.origin === b.origin && a.pathname === b.pathname;
  }
  function clean(row) {
    const {quote, original, reply, source, kind, flag} = row;
    check(valid(quote,4000) && quote.trim() && valid(original,4000) && original.trim());
    check(valid(reply,8000) && typeof flag === 'boolean');
    check(['anchor','page','manual','sample'].includes(kind));
    if (source !== '') {
      const url = address(source);
      if (kind === 'anchor') check(!!url.hash);
      if (kind === 'page') check(!url.hash);
    } else check(kind === 'manual');
    return {quote, original, reply, source, kind, flag};
  }
  function item(quote, source='', kind='manual') {
    return clean({quote, original:quote, reply:'', source, kind, flag:false});
  }
  function read(raw) {
    check(typeof raw === 'string' && raw.length <= 6291456);
    const data = JSON.parse(raw);
    check(data.version === 1 && Array.isArray(data.items) && data.items.length <= 50);
    return data.items.map(clean);
  }
  function move(items, index, step) {
    const dst = index + step;
    if (items[index] && items[dst]) [items[dst],items[index]] = [items[index],items[dst]];
  }
  function labels(lang) {
    return lang === 'zh-CN'
      ? {anchor:'评论锚点',page:'页面',manual:'手动来源',sample:'示例',edited:'引文已编辑',flag:'未答'}
      : {anchor:'Comment',page:'Page',manual:'Manual source',sample:'Example',edited:'Edited quote',flag:'Unanswered'};
  }
  function escapeQuote(text) {
    return text.replace(/[\\*_~[\]<>|&\x60]/g, '\\$&')
      .replace(/^(\s*)([#>+-])/gm,'$1\\$2');
  }
  function output(items, format, lang='en') {
    if (format === 'json') return JSON.stringify({version:1,items}, null, 2);
    const names = labels(lang), md = format === 'md';
    return items.map(row => {
      const name = names[row.kind];
      const ref = row.source && (md ? '['+name+'](<'+row.source+'>)' : name+' · '+row.source);
      const byline = [ref, row.quote !== row.original && names.edited].filter(Boolean).join(' · ');
      const quote = (md ? escapeQuote(row.quote) : row.quote) + (byline ? '\n\n'+byline : '');
      const block = md ? quote.split(/\r\n?|\n/).map(line => line ? '> '+line : '>').join('\n') : '“'+row.quote+'”'+(byline?'\n'+byline:'');
      return [block, row.reply, open(row) && '['+names.flag+']'].filter(Boolean).join('\n\n');
    }).join('\n\n');
  }
  return {language, open, item, same, read, move, labels, output};
})();
if (typeof module !== 'undefined') module.exports = Draft;
