'use strict';
// This exact module runs in both the standalone page and the stdio process.
const Celandine = (() => {
  const version = '0.1.0';
  const limit = 2 * 1024 * 1024;
  const token = /^[!#$%&'*+.^_\x60|~0-9A-Za-z-]+$/;
  const mask = '[redacted]';
  const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const ms = x => Number.isFinite(x) && x >= 0 && x <= 86400000;
  const bytes = x => new TextEncoder().encode(x).length;
  const messages = {
    size: ['Use at most 2 MiB and 2,000 records.', '请控制在 2 MiB 和 2,000 条记录以内。'],
    empty: ['Add a JSON object, array or JSONL records.', '请提供 JSON 对象、数组或 JSONL 记录。'],
    json: ['Fix JSON syntax on this line.', '请修正本行的 JSON 语法。'],
    object: ['Expected a record object.', '此处需要一个记录对象。'],
    url: ['Provide an absolute HTTP(S) URL (up to 8,192 characters and 128 parameters).', '请提供完整 HTTP(S) 网址，最多 8,192 个字符、128 个参数。'],
    method: ['Provide a valid HTTP method.', '请填写有效的 HTTP 方法。'],
    status: ['Set response.status to an integer from 100 to 599.', '请将 response.status 设为 100 至 599 的整数。'],
    headers: ['Use up to 128 valid headers per side with single-line string values.', '请求与响应各限 128 个有效头字段，值须为单行字符串。'],
    body: ['Use a string for each body or omit it.', '正文须为字符串，也可省略。'],
    start: ['Supply a real startedDateTime with a time zone.', '请提供带时区的真实开始时间 startedDateTime。'],
    duration: ['Provide durationMs or full phase timings, up to 24 hours.', '请提供 durationMs 或完整分段耗时，最长 24 小时。'],
    phases: ['Check send, wait, receive and optional phases. TLS belongs inside connect.', '请检查 send、wait、receive 和可选阶段，TLS 应包含在 connect 内。'],
    mismatch: ['Phase sum differs from durationMs.', '分段合计与 durationMs 不一致。'],
    protocol: ['Check httpVersion or omit it.', '请检查 httpVersion 或省略该字段。'],
    total: ['Total only. HAR wait carries the total; send and receive are zero placeholders. No phases were measured.', '仅有总耗时。HAR 的 wait 承载总量，send 和 receive 以零占位，均非实测分段。'],
    note: ['Only mapped fields are exported. Unknown HTTP version, reason, MIME type and redirect are blank. Unknown sizes use -1. Check hosts, paths and field names before sharing.', '仅导出约定字段。未知协议版本、状态描述、媒体类型和重定向地址留空，未知大小记为 -1。分享前请检查主机、路径及字段名。']
  };
  function dateOK(t) {
    if (typeof t !== 'string') return false;
    const m = /^([1-9]\d{3})-(\d\d)-(\d\d)T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(t);
    return !!m && Number.isFinite(Date.parse(t)) && +m[3] > 0 &&
      +m[3] <= new Date(Date.UTC(+m[1],+m[2],0)).getUTCDate();
  }
  function readHeaders(input = []) {
    const fields = isObject(input) ? Object.entries(input).map(([name,value])=>({name,value})) : input;
    if (!Array.isArray(fields) || fields.length > 128 || !fields.every(h =>
      isObject(h) && typeof h.name === 'string' && h.name.length <= 256 && token.test(h.name) &&
      typeof h.value === 'string' && !/[\r\n\0]/.test(h.value))) return null;
    return fields.map(h => ({name:h.name,value:mask}));
  }
  function cleanURL(raw, removed) {
    if (typeof raw !== 'string' || raw.length > 8192 || !/^https?:\/\/[^/\\?#]/i.test(raw) || /[\s\\\x00-\x1f]/.test(raw)) return;
    let u;
    try { u = new URL(raw); } catch { return; }
    removed.credentials = Number(!!(u.username || u.password));
    removed.fragment = Number(!!u.hash);
    u.username = u.password = u.hash = '';
    const queryString = [];
    // Bare query components may be tokens, so keep no name for those.
    for (const part of u.search.slice(1).split('&')) {
      if (!part) continue;
      if (queryString.length >= 128) return;
      const name = part.includes('=') ? new URLSearchParams('x&'+part).keys() : null;
      if (name) name.next();
      queryString.push({name:name ? name.next().value : mask,value:mask});
    }
    removed.query = queryString.length;
    u.search = '';
    for (const q of queryString) u.searchParams.append(q.name, q.value);
    return {url:u.href,queryString};
  }
  function readTime(r, errors, msg) {
    const t = r.timings;
    if (t === undefined) {
      if (!ms(r.durationMs)) { errors.push('duration'); return; }
      return {time:r.durationMs,_timingSource:'total',
        timings:{send:0,wait:r.durationMs,receive:0,comment:msg('total')}};
    }
    const required = ['send','wait','receive'];
    const optional = ['blocked','dns','connect','ssl'];
    if (!isObject(t) || !required.every(k=>ms(t[k])) ||
        !Object.keys(t).every(k=>required.includes(k) || (optional.includes(k) && ms(t[k]))) ||
        (t.ssl !== undefined && !(t.ssl <= t.connect))) { errors.push('phases'); return; }
    const time = Object.entries(t).reduce((sum,[k,v])=>sum+(k==='ssl'?0:v),0);
    if (!ms(time) || (r.durationMs !== undefined && !ms(r.durationMs))) errors.push('duration');
    else if (r.durationMs !== undefined && Math.abs(r.durationMs-time)>1e-7) errors.push('mismatch');
    return {time,_timingSource:'phases',timings:t};
  }
  function build(r, errors, removed, bodies, msg) {
    if (!isObject(r)) { errors.push('object'); return; }
    const res = isObject(r.response) ? r.response : {};
    const link = cleanURL(r.url,removed);
    if (!link) errors.push('url');
    if (typeof r.method!=='string' || r.method.length>32 || !token.test(r.method)) errors.push('method');
    if (!Number.isInteger(res.status) || res.status<100 || res.status>599) errors.push('status');
    if (!dateOK(r.startedDateTime)) errors.push('start');
    const time = readTime(r,errors,msg);
    const reqHeads = readHeaders(r.headers), resHeads = readHeaders(res.headers);
    if (!reqHeads || !resHeads) errors.push('headers');
    if ([r.body,res.body].some(x=>x!==undefined && typeof x!=='string')) errors.push('body');
    const {httpVersion=''} = r;
    if (!['','HTTP/1.0','HTTP/1.1','HTTP/2','HTTP/3'].includes(httpVersion)) errors.push('protocol');
    if (errors.length) return;
    removed.headers = reqHeads.length + resHeads.length;
    removed.bodies = bodies ? 0 : Number(r.body!==undefined)+Number(res.body!==undefined);
    const base = headers => ({headers,httpVersion,cookies:[],headersSize:-1,bodySize:-1});
    const request = {...base(reqHeads),method:r.method,...link};
    const content = {size:res.body===undefined ? -1 : bytes(res.body),mimeType:''};
    if (bodies && r.body!==undefined) request.postData = {mimeType:'',text:r.body};
    if (bodies && res.body!==undefined) content.text = res.body;
    return {startedDateTime:r.startedDateTime,...time,request,
      response:{...base(resHeads),status:res.status,statusText:'',content,redirectURL:''},cache:{}};
  }
  function convert(text, options={}) {
    const language = options.language==='zh-CN'?'zh-CN':'en';
    const msg = key => messages[key][language==='en'?0:1];
    const includeBodies = options.includeBodies === true;
    const entries = [], rows = [];
    const report = {language,includeBodies,format:'json',total:0,exported:0,skipped:0,note:msg('note'),rows};
    function fail(code) { throw Object.assign(new Error(msg(code)),{code}); }
    if (typeof text !== 'string' || !text.trim()) fail('empty');
    if (text.length>limit || bytes(text)>limit) fail('size');
    function add(r,index,broken=false) {
      if (rows.length>=2000) fail('size');
      const errors=[],removed={headers:0,query:0,bodies:0,credentials:0,fragment:0};
      if (broken) errors.push('json');
      const entry = broken ? null : build(r,errors,removed,includeBodies,msg);
      const row = {index,errors,messages:errors.map(msg)};
      if (entry) {
        row.entry = entries.length;
        row.timing = entry._timingSource;
        row.removed = removed;
        if (row.timing==='total') row.messages.push(msg('total'));
        entries.push(entry);
      }
      rows.push(row);
    }
    let data;
    try { data=JSON.parse(text.trim()); } catch {
      // Broken array containers must not be reinterpreted as independent lines.
      if (text.trimStart().startsWith('[')) {
        add(null,1,true);
      } else {
        report.format='jsonl';
        let i=0;
        for (const match of text.matchAll(/[^\n]*(?:\n|$)/g)) {
          i++;
          const line=match[0].trim();
          if (!line) continue;
          let item;
          try { item=JSON.parse(line); } catch { add(null,i,true); continue; }
          add(item,i);
        }
      }
    }
    if (Array.isArray(data)) data.forEach((r,i)=>add(r,i+1));
    else if (data!==undefined) add(data,1);
    if (!rows.length) fail('empty');
    report.total=rows.length;
    report.exported=entries.length;
    report.skipped=rows.length-entries.length;
    return {har:{log:{version:'1.2',creator:{name:'LXHarCelandine',version},entries}},report};
  }
  return {convert,version,limit,messages};
})();
if (typeof module !== 'undefined') module.exports = Celandine;
