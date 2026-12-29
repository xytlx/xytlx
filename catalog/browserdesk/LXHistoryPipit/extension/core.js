'use strict';
const Archive = (() => {
  const maxBytes = 32 * 1024 * 1024;
  const maxRows = 50000;
  const fail = name => { throw new Error(name); };
  const pad = i => String(i).padStart(2,'0');
  function day(value) {
    const d = new Date(value);
    return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  }
  function midnight(value) {
    if (!/^\d{4}-\d\d-\d\d$/.test(value)) fail('dates');
    const d = new Date(value + 'T00:00:00');
    if (day(d) !== value || value < '1970-01-01' || value > '9998-12-31') fail('dates');
    return d;
  }
  function range(from, to) {
    const start = midnight(from), end = midnight(to);
    if (start > end) fail('dates');
    end.setDate(end.getDate()+1);
    return [+start,+end];
  }

  function hosts(text = '') {
    if (!text.trim()) return [];
    const parts = text.split(/[\s,，]+/).filter(Boolean);
    if (!parts.length || parts.length > 100) fail('domain');
    return parts.map(part => {
      if (/[^\p{L}\p{N}.\-]/u.test(part)) fail('domain');
      let host;
      try { host = new URL('https://'+part).hostname.replace(/\.$/,''); }
      catch { fail('domain'); }
      if (!host || host.length > 253 || host.split('.').some(v=>!v || v.length>63 || /^-|-$/.test(v))) fail('domain');
      return host;
    });
  }
  function web(text) {
    if (typeof text !== 'string' || text.length>8192 || /[\u0000-\u0020\\]/.test(text)) return null;
    try {
      const u = new URL(text);
      return /^https?:$/.test(u.protocol) && !u.username && !u.password && u.href.length<=8192 ? u : null;
    } catch { return null; }
  }
  function allowed(include,exclude) {
    const yes = hosts(include), no = hosts(exclude);
    return name => {
      const h = name.replace(/\.$/,'');
      const matches = rule => h===rule || h.endsWith('.'+rule);
      return (!yes.length || yes.some(matches)) && !no.some(matches);
    };
  }
  function sensitive(u) {
    const h = u.hostname.replace(/\.$/,'');
    if (h.includes('..') || h.startsWith('.') || h.endsWith('.') || !h.includes('.') || /(^|\.)(localhost|local|internal|lan)$/.test(h) || /(^\d+(\.\d+){3}$|:)/.test(h)) return true;
    if (/(^|[.-])(mail|webmail|inbox|gmail|outlook|accounts?|login|signin|sso|auth|oauth|vault|wallet|bank\w*|pay|payments?|paypal|checkout|medical|health|patient|passwords?)([.-]|$)/i.test(h)) return true;
    let path;
    try { path = decodeURIComponent(u.pathname); } catch { return true; }
    return /(?:^|[\/._-])(log-?in|sign-?in|oauth2?|auth|sso|passwords?|reset|accounts?|banking|checkout|payment|wallet|mail|inbox|patient)(?:[\/._-]|$)/i.test(path);
  }
  function policy({include,exclude,strip=true}) {
    const accepts = allowed(include,exclude);
    return text => {
      const u = web(text);
      if (!u || !accepts(u.hostname) || sensitive(u)) return null;
      u.hash='';
      if (strip) u.search='';
      return u.href;
    };
  }
  function merge(...sources) {
    const set = new Map();
    for (const rows of sources) for (const v of rows) {
      const key = v.at+' '+v.url;
      if (!set.has(key)) set.set(key,v);
      if (set.size>maxRows) fail('limit');
    }
    return Array.from(set.values()).sort((a,b)=>b.at-a.at);
  }
  const format = 'LXHistoryPipit/1';
  function checked(text) {
    if (text.length>maxBytes || new TextEncoder().encode(text).byteLength>maxBytes) fail('limit');
    return text;
  }
  function encode(visits,sample=false) {
    return checked(JSON.stringify(sample?{format,sample:true,visits}:{format,visits}));
  }
  function unpack(text) {
    const obj = JSON.parse(checked(text));
    if (obj?.format !== format || !Array.isArray(obj.visits)) fail('bad');
    if (obj.visits.length>maxRows) fail('limit');
    const visits=obj.visits.map(v=>{
      if (!v || !web(v.url) || typeof v.title !== 'string' || v.title.length>2048 ||
          !Number.isSafeInteger(v.at) || v.at<0 || v.at>253370678399999) fail('bad');
      return {url:v.url,title:v.title,at:v.at};
    });
    return {sample:obj.sample===true,visits};
  }
  const decode=text=>unpack(text).visits;
  function filter(rows,{from,to,include,exclude,keyword=''}) {
    const [a,b]=range(from||'1970-01-01',to||'9998-12-31');
    const accepts=allowed(include,exclude);
    const query=keyword.trim().toLowerCase();
    return rows.filter(v=>v.at>=a && v.at<b && accepts(new URL(v.url).hostname)
      && (!query || (v.title+' '+v.url).toLowerCase().includes(query)));
  }
  async function collect(history,scope,progress=()=>{},cancelled=()=>false) {
    const [start,end]=range(scope.from,scope.to);
    const clean=policy(scope);
    const pages=new Map(), visits=[];
    const check=()=>{if(cancelled()) fail('cancel');};
    // A full candidate page could be truncated. Bisect time, never silently accept it.
    async function scan(lo,hi) {
      check();
      const batch=await history.search({text:'',startTime:lo,endTime:hi,maxResults:1000});
      check();
      if(batch.length>=1000) {
        if(hi-lo<=1) fail('limit');
        const mid=Math.floor((lo+hi)/2);
        await scan(lo,mid);
        await scan(mid,hi);
      } else {
        for(const item of batch) {
          const url=clean(item.url);
          if(url) pages.set(item.url,{url,title:(item.title||'').slice(0,2048)});
          if(pages.size>maxRows) fail('limit');
        }
      }
    }
    await scan(start,end);
    const list=Array.from(pages.entries());
    for(let i=0;i<list.length;i+=8) {
      check();
      const chunk=list.slice(i,i+8);
      const results=await Promise.all(chunk.map(([url])=>history.getVisits({url})));
      check();
      results.forEach((items,j)=>{
        for(const item of items) {
          const t=item.visitTime;
          if(item.isLocal===true && Number.isFinite(t) && t>=start && t<end) {
            visits.push({...chunk[j][1],at:Math.trunc(t)});
            if(visits.length>maxRows) fail('limit');
          }
        }
      });
      progress(i+chunk.length,list.length);
    }
    return merge(visits);
  }
  return {day,range,merge,filter,policy,unpack,decode,encode,collect,maxBytes};
})();
if (typeof module === 'object') module.exports=Archive;
