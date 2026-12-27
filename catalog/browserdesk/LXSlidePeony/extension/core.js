'use strict';
const Peony = (() => {
  const LIMIT = 2 * 1024 * 1024;
  const fields = ['title','url','date','duration','views'];
  const labels = ['标题','链接','日期','时长','观看数'];
  const units = {k:1e3,m:1e6,b:1e9,千:1e3,万:1e4,亿:1e8};
  const pad = n => String(n).padStart(2,'0');
  const text = x => String(x ?? '').trim();
  function views(x) {
    const m = /^(?:播放量\s*[:：]?\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*([kmb千万亿])?\s*(?:views?|次(?:观看|播放)|播放|观看)?$/i.exec(text(x));
    if (!m || (m[1].includes('.') && !m[2])) return null;
    const n = Number(m[1].replaceAll(',','')) * (units[m[2]?.toLowerCase()] || 1);
    return Number.isSafeInteger(Math.round(n)) && Math.abs(n - Math.round(n)) < 1e-5 ? Math.round(n) : null;
  }
  function duration(x) {
    const s = text(x);
    if (!s) return null;
    let m = /^(?:(\d{1,4}):)?(\d{1,5}):([0-5]\d)$/.exec(s);
    if (m && m[1] && (m[2].length !== 2 || +m[2] > 59)) return null;
    if (!m) m = /^(?:(\d{1,4})\s*(?:h|小时)\s*)?(?:(\d{1,5})\s*(?:m|分钟?)\s*)?(?:(\d{1,6})\s*(?:s|秒))?$/i.exec(s);
    return m ? +(m[1]||0)*3600 + +(m[2]||0)*60 + +(m[3]||0) : null;
  }
  const months = 'january february march april may june july august september october november december'.split(' ');
  function date(x) {
    const s = text(x).toLowerCase();
    let m = /^(\d{4})([-/])(\d\d?)\2(\d\d?)$/.exec(s) || /^(\d{4})(年)(\d\d?)月(\d\d?)日$/.exec(s);
    let y, mo, d;
    if (m) [,y,,mo,d]=m;
    else {
      m = /^([a-z]+) (\d\d?),? (\d{4})$/.exec(s);
      if (!m) {
        m = /^(\d\d?) ([a-z]+) (\d{4})$/.exec(s);
        if (!m) return null;
        [m[2],m[1]]=[m[1],m[2]];
      }
      y=m[3]; d=m[2];
      mo=months.findIndex(name=>name===m[1] || name.slice(0,3)===m[1])+1;
    }
    if (+y<1000 || +mo<1 || +mo>12 || +d<1 || +d>new Date(Date.UTC(+y,+mo,0)).getUTCDate()) return null;
    return [y,pad(+mo),pad(+d)].join('-');
  }
  function url(x) {
    if (typeof x !== 'string' || !/^https?:\/\/[^/]/i.test(x) || /[\s\\\x00-\x1f\x7f]/u.test(x) || x.length>2048) return null;
    try {
      const u=new URL(x);
      return u.username || u.password || !u.hostname || u.href.length>2048 ? null : u.href;
    } catch { return null; }
  }
  function csv(s) {
    const rows=[];
    let row=[], value='', quoted=false, ended=false;
    function push() {
      if (row.length>=32) throw Error('format');
      row.push(value);
      value=''; ended=false;
    }
    for (let i=0;i<=s.length;i++) {
      const ch=s[i]??'\n';
      if (quoted) {
        if (ch!=='"') value+=ch;
        else if (s[i+1]==='"') { value+='"'; i++; }
        else { quoted=false; ended=true; }
      } else if (ch===',') push();
      else if (ch==='\n' || ch==='\r') {
        push();
        if (row.some(v=>v.trim())) rows.push(row);
        if (rows.length>501) throw Error('size');
        row=[];
      } else if (ended) throw Error('format');
      else if (ch==='"') {
        if (value) throw Error('format');
        quoted=true;
      } else value+=ch;
    }
    if (quoted || rows.length<2) throw Error('format');
    const header=rows.shift().map(k=>fields[labels.indexOf(k.trim())] || k.trim().toLowerCase());
    if (!header.includes('title') || new Set(header).size!==header.length) throw Error('format');
    return rows.map(values=>{
      if (header.length!==values.length) throw Error('format');
      return Object.fromEntries(header.map((k,i)=>[k,values[i]]));
    });
  }
  function clean(list) {
    if (!Array.isArray(list) || !list.length) throw Error('format');
    if (list.length>500) throw Error('size');
    const seen=new Set(), rows=[];
    for (const item of list) {
      if (!item || typeof item.title!=='string') continue;
      const row={};
      for (const k of fields) {
        const v=item[k]??'';
        if (typeof v!=='string' && !(typeof v==='number' && Number.isFinite(v) && k==='views')) throw Error('format');
        row[k]=text(v);
        if (row[k].length>(k==='url'?2048:k==='title'?240:80)) throw Error('size');
      }
      if (!row.title) continue;
      if (row.url && !url(row.url)) continue;
      const key=row.url?url(row.url):JSON.stringify(row);
      if (!seen.has(key)) { rows.push(row); seen.add(key); }
    }
    if (!rows.length) throw Error('invalid');
    encode(rows);
    return {rows, skipped:list.length-rows.length};
  }
  function parse(s) {
    if (new TextEncoder().encode(s).length>LIMIT) throw Error('size');
    const v=s.trim();
    return clean(/^[\[{]/.test(v)?JSON.parse(v):csv(v));
  }
  function encode(rows) {
    const s=JSON.stringify(rows, fields, 2)+'\n';
    if (new TextEncoder().encode(s).length>LIMIT) throw Error('size');
    return s;
  }
  const read={duration,date,views};
  function sort(rows,key,dir) {
    if (!key) return rows.slice();
    return rows.map(row=>({row,value:read[key](row[key])})).sort(({value:a},{value:b})=>
      a===b?0:a===null?1:b===null?-1:a>b?dir:-dir
    ).map(x=>x.row);
  }
  function clock(n) {
    return (n>=3600?Math.floor(n/3600)+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60);
  }
  return {LIMIT,fields,views,duration,date,url,clean,parse,encode,sort,clock};
})();
if (typeof module!=='undefined') module.exports=Peony;