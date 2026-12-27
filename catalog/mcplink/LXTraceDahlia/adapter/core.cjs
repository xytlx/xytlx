'use strict';
// Shared by the offline page, stdin analyzer and stdio server.
const Dahlia = (() => {
  const MAX = 524288, ROWS = 3000;
  const size = s => new TextEncoder().encode(s).length;
  const object = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const key = x => Number.isSafeInteger(x) || (typeof x === 'string' && x.length <= 256);
  const has = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const interval = (a,b) => a !== null && b !== null && b >= a ? b-a : null;
  const allowed = ms => Number.isSafeInteger(ms) && ms >= 1 && ms <= 86400000;
  function split(text) {
    if (typeof text !== 'string' || size(text)>MAX) throw Error('limit');
    const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);
    if (!lines.at(-1)) lines.pop();
    if (lines.length>ROWS) throw Error('limit');
    return lines;
  }
  function time(v) {
    if (Number.isSafeInteger(v) && v>=0) return v;
    if (typeof v==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(v)) {
      const [year,month,day]=v.slice(0,10).split('-').map(Number);
      if(day<1 || day>new Date(Date.UTC(year,month,0)).getUTCDate() || +v.slice(11,13)>23) return null;
      const n=Date.parse(v);
      if (Number.isSafeInteger(n) && n>=0) return n;
    }
    return null;
  }
  class Trace {
    constructor(stallMs=10000) {
      if (!allowed(stallMs)) throw Error('threshold');
      this.stallMs=stallMs;
      this.byId=new Map();
      this.tokens=new Map();
      this.calls=[];
      this.events=[];
      this.clock=null;
      this.bytes=0;
    }
    push(raw) {
      const bytes=this.bytes+size(raw)+(this.events.length?1:0);
      if (bytes>MAX || this.events.length>=ROWS) throw Error('limit');
      this.bytes=bytes;
      const e={line:this.events.length+1,at:null,call:null,type:'invalid',deltaMs:null,flags:[]};
      this.events.push(e);
      this.parse(raw,e);
      if (e.type!=='invalid' && e.at!==null && (this.clock===null || e.at>this.clock)) this.clock=e.at;
      return e;
    }
    parse(raw,e) {
      let x;
      try { x=JSON.parse(raw); } catch { return e; }
      if (!object(x) || x.jsonrpc!=='2.0') return e;
      const stamp=x.ts??x.timestamp;
      const at=e.at=time(stamp);
      if (stamp!==undefined && at===null) e.flags.push('badTime');
      if (at!==null) {
        if (this.clock!==null && at<this.clock) e.flags.push('clock');

      }
      const p=x.params, id=x.id;
      let c;
      if (x.method==='tools/call') {
        if (!key(id) || !object(p) || typeof p.name!=='string' || !p.name || p.name.length>256 ||
          (has(p,'_meta') && !object(p._meta))) return e;
        const token=p._meta?.progressToken;
        if (token!==undefined && !key(token)) return e;
        if (this.byId.has(id)) { e.type='duplicate'; return e; }
        c={line:e.line,id,name:p.name,token:token??null,start:at,last:at,end:null,terminal:null,
          flags:new Set(),count:0,progress:null,total:null,message:null};
        if (token===undefined) e.flags.push('noToken');
        else {
          const owners=this.tokens.get(token)??new Set();
          if (owners.size) {
            e.flags.push('collision');
            if (owners.size===1) owners.values().next().value.flags.add('collision');
          }
          owners.add(c);
          this.tokens.set(token,owners);
        }
        this.calls.push(c);
        this.byId.set(id,c);
        e.type='start';
      } else if (x.method==='notifications/progress') {
        if (has(x,'id') || !object(p) || !key(p.progressToken) || !Number.isFinite(p.progress) ||
            (has(p,'total') && !Number.isFinite(p.total)) ||
            (has(p,'message') && (typeof p.message!=='string'||p.message.length>1024))) return e;
        const owners=this.tokens.get(p.progressToken);
        Object.assign(e,{token:p.progressToken,progress:p.progress,total:p.total??null,message:p.message??null});
        if (!owners) {e.type='orphan';return e;}
        if (owners.size!==1) {e.type='ambiguous';return e;}
        c=owners.values().next().value;
        e.type='progress';
        if (c.progress!==null && p.progress<=c.progress) e.flags.push(p.progress<c.progress?'regression':'repeat');
        c.progress=p.progress;
        if (p.total!==undefined) c.total=p.total;
        if (p.message!==undefined) c.message=p.message;
        if (c.total!==null && (c.total<=0 || p.progress>c.total) || p.progress<0) e.flags.push('over');
        c.count++;
      } else if (x.method==='notifications/cancelled' || !has(x,'method')) {
        const cancel=!!x.method;
        if (cancel ? has(x,'id') || !key(p?.requestId) :
          !key(id) || has(x,'result')===has(x,'error') || !(object(x.result)||object(x.error))) return e;
        e.id=cancel?p.requestId:id;
        c=this.byId.get(e.id);
        if (!c) {e.type='orphan';return e;}
        e.type=c.terminal=cancel?'cancelled':(x.error||x.result.isError===true?'failed':'complete');
        c.end=at;
        if (!c.count && c.token!==null) e.flags.push('missing');
        this.byId.delete(c.id);
        const owners=this.tokens.get(c.token);
        if (owners) {
          owners.delete(c);
          if (!owners.size) this.tokens.delete(c.token);
        }
      } else {
        if (typeof x.method==='string' && x.method) e.type='other';
        return e;
      }
      e.call=c.line;
      if (e.type!=='start') {
        e.deltaMs=interval(c.last,at);
        if (e.deltaMs>=this.stallMs && c.token!==null) e.flags.push('gap');
      }
      c.last=at;
      for(const flag of e.flags) c.flags.add(flag);
      return e;
    }
    report() {
      const calls=this.calls.map(({terminal,flags,...c})=>{
        const idleMs=terminal?null:interval(c.last,this.clock);
        const stalled=c.token!==null && idleMs>=this.stallMs;
        const status=terminal || (stalled?'stalled':c.count?'running':'waiting');
        const issues=[...flags];
        if (stalled && !c.count) issues.push('missing');
        return {...c,status,idleMs,elapsedMs:interval(c.start,terminal?c.end:this.clock),flags:issues};
      });
      return {stallMs:this.stallMs,clock:this.clock,calls,events:this.events.slice()};
    }
  }
  function analyze(text,ms) {
    const t=new Trace(ms);
    for (const line of split(text)) t.push(line);
    return t.report();
  }
  return {Trace,analyze,split,key,object,allowed,MAX,ROWS};
})();
if (typeof module!=='undefined') module.exports=Dahlia;
