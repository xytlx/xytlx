'use strict';
globalThis.Alder = (() => {
  const language = value => value === 'zh-CN' ? value : 'en';
  const controls = /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u;
  function web(value) {
    if (typeof value !== 'string' || value.length > 4096 || controls.test(value) ||
        !/^https?:\/\/[^/\s\\]/i.test(value) || /[\s\\]/u.test(value)) return false;
    try {
      const u = new URL(value);
      const host = u.hostname.toLowerCase().replace(/\.$/, '');
      return Boolean(host && !u.username && !u.password && host !== 'chromewebstore.google.com'
        && !(host === 'chrome.google.com' && /^\/webstore/i.test(u.pathname))
        && !(host === 'microsoftedge.microsoft.com' && /^\/addons/i.test(u.pathname)));
    } catch { return false; }
  }
  function capture(tab) {
    if (!tab || tab.incognito || tab.pendingUrl || !web(tab.url)) return null;
    const title = tab.title?.trim() || new URL(tab.url).hostname;
    return title.length > 512 || controls.test(title) ? null : {title, url:tab.url};
  }
  const pad = n => String(n).padStart(2,'0');
  function local(ms) {
    const d = new Date(ms);
    return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-') +
      'T'+pad(d.getHours())+':'+pad(d.getMinutes());
  }
  function parseLocal(date,time) {
    const raw = date+'T'+time;
    const n = Date.parse(raw);
    return Number.isFinite(n) && n > 0 && raw.length === 16 && local(n) === raw ? n : null;
  }
  function quick(key, now = Date.now()) {
    const d = new Date(now);
    if (key === 'tomorrow') {
      d.setDate(d.getDate()+1);
      return d.setHours(9,0,0,0);
    }
    if (key === 'hour') return now + (60-d.getMinutes())*60000 - d.getSeconds()*1000 - d.getMilliseconds();
    return now + Number(key)*60000;
  }
  function create({title,url},due) {
    return {id:crypto.randomUUID(),title,url,due,done:false};
  }
  function validList(list) {
    return Array.isArray(list) && list.length <= 500 && list.every(r =>
      r && typeof r.id === 'string' && /^[a-f0-9-]{36}$/.test(r.id) &&
      typeof r.title === 'string' && r.title.trim() && r.title.length <= 512 && !controls.test(r.title) &&
      web(r.url) && typeof r.done === 'boolean' && Number.isSafeInteger(r.due) &&
      r.due > 0 && r.due < 253402300800000) && new Set(list.map(r=>r.id)).size === list.length;
  }
  // Compare the edited row inside the write lock. An old view must not erase a newer edit.
  function change(list, {previous, replace, add}) {
    const next = list.slice();
    if (previous) {
      const i = next.findIndex(r=>r.id === previous.id);
      if (i < 0 || !['url','title','due','done'].every(k=>next[i][k] === previous[k])) throw Error('changed');
      if (replace) next[i] = replace;
      else next.splice(i,1);
    } else next.push(...add);
    if (next.length > 500) throw Error('limit');
    if (!validList(next)) throw Error('invalid');
    const keys = new Set();
    for (const row of next) {
      if (row.done) continue;
      const key = row.due+' '+new URL(row.url).href;
      if (keys.has(key)) throw Error('duplicate');
      keys.add(key);
    }
    return next;
  }
  function group(list,now = Date.now()) {
    const day = new Date(now);
    const boundary = day.setHours(24,0,0,0);
    const result = {today:[],later:[],done:[],count:0,next:null};
    for (const r of [...list].sort((a,b)=>a.due-b.due)) {
      if (r.done) { result.done.unshift(r); continue; }
      result[r.due < boundary ? 'today' : 'later'].push(r);
      if (r.due <= now) result.count++;
      else if (result.next === null) result.next = r.due;
    }
    return result;
  }
  const stamp = ms=>new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const escapeText = text=>text.replace(/[\\;,]/g,'\\$&').replace(/\r\n|[\r\n]/g,'\\n');
  function fold(line) {
    const encoder = new TextEncoder();
    let value = '', size = 0;
    for (const ch of line) {
      const bytes = encoder.encode(ch).length;
      if (size+bytes > 75) { value+='\r\n '; size=1; }
      value+=ch;
      size+=bytes;
    }
    return value;
  }
  function calendar(list, now = Date.now()) {
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LXRemindAlder//Reminders 1.0//EN'];
    for (const r of list) {
      if (r.done) continue;
      const title = escapeText(r.title);
      lines.push('BEGIN:VEVENT','UID:'+r.id+'@lxremindalder.invalid','DTSTAMP:'+stamp(now),
        'DTSTART:'+stamp(r.due),'DURATION:PT5M','SUMMARY:'+title,'URL:'+new URL(r.url).href,
        'DESCRIPTION:'+escapeText(r.url),'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY',
        'DESCRIPTION:'+title,'END:VALARM','END:VEVENT');
    }
    return [...lines,'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';
  }
  return {language,web,capture,local,parseLocal,quick,create,validList,change,group,calendar};
})();
if (typeof module !== 'undefined') module.exports = globalThis.Alder;
