/* Local time codes use integer milliseconds. No media or network access here. */
(() => {
  'use strict';
  function stamp(ms) {
    const n = Math.max(0, Math.round(ms));
    const part = v => String(Math.floor(v)).padStart(2, '0');
    const whole = (n >= 3600000 ? part(n/3600000)+':' : '') + part(n/60000%60)+':'+part(n/1000%60);
    return whole + (n%1000 ? '.'+String(n%1000).padStart(3,'0').replace(/0+$/,'') : '');
  }
  function time(raw) {
    const value = raw.trim();
    if (!/^(?:\d{1,8}|\d{1,6}:[0-5]\d|\d{1,4}:[0-5]\d:[0-5]\d)(?:\.\d{1,3})?$/.test(value)) return NaN;
    const [clock,frac=''] = value.split('.');
    return clock.split(':').reduce((n,s)=>60*n+Number(s),0)*1000 + Number(frac.padEnd(3,'0'));
  }
  function invalid(code,line) {
    throw Object.assign(new Error(code), {line,code});
  }
  function parse(text, duration) {
    if(typeof text!=='string'||text.length>65536) invalid('limit',1);
    if(!Number.isSafeInteger(duration)||duration<=0||duration>=36e9) invalid('noVideo',1);
    const result=[];
    for(const [i,part] of text.split(/\r\n?|\n/).entries()) {
      const line=part.trim();
      if(!line) continue;
      if(result.length>=500) invalid('limit',i+1);
      const match=/^([\d:.]+)(?:\s*[-–,]\s*|\s+)([\d:.]+)(?:\s+(once|always))?$/.exec(line);
      if(!match) invalid('format',i+1);
      const a=time(match[1]),b=time(match[2]);
      if(!Number.isFinite(a+b)) invalid('format',i+1);
      if(a>=b) invalid('order',i+1);
      if(b>duration) invalid('bounds',i+1);
      result.push({a,b,mode:match[3]||'once'});
    }
    return result;
  }
  function serialize(rows) {
    return rows.map(r=>stamp(r.a)+' '+stamp(r.b)+' '+r.mode).join('\n');
  }
  function plan(rows, used=new Set()) {
    const blocks=[];
    const ordered=rows.map((row,id)=>({...row,id})).filter(r=>!used.has(r.id)).sort((x,y)=>x.a-y.a);
    for(const {a,b,mode,id} of ordered) {
      const last=blocks.at(-1);
      if(last && last.b>a) {
        last.b=Math.max(last.b,b);
        last.ids.push(id);
        if(mode!==last.mode) last.mode='mixed';
      } else blocks.push({a,b,mode,ids:[id]});
    }
    return {blocks,saved:blocks.reduce((n,r)=>n+r.b-r.a,0)};
  }
  function session(rows) {
    const used=new Set();
    let schedule=plan(rows),last=null,pass=null,on=true;
    return {
      enable(value){on=!!value},
      state(){return {on,last,used:[...used]}},
      at(t,seek=()=>true) {
        if(pass && t>=pass.a && t<pass.b) return null;
        pass=null;
        if(!on) return null;
        const next=schedule.blocks.find(r=>r.a<=t && t<r.b);
        if(!next||!seek(next.b)) return null;
        last=next;
        for(const id of next.ids) if(rows[id].mode==='once') used.add(id);
        if(next.mode!=='always') schedule=plan(rows,used);
        return next.b;
      },
      restore(seek=()=>true) {
        if(!last||!seek(last.a)) return null;
        pass=last;last=null;
        return pass.a;
      }
    };
  }
  const api={parse,serialize,time,stamp,plan,session};
  if(typeof module!=='undefined') module.exports=api;
  else globalThis.LXSkip=api;
})();
