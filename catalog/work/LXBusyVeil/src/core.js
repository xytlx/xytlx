'use strict';

// A wall value uses UTC fields to hold civil components. Only instant() converts it
// into an absolute timestamp. No dependency on the machine's default time zone.
const Busy = (() => {
  const DAY = 86400000, MIN = 60000;
  const weekdays = ['SU','MO','TU','WE','TH','FR','SA'];
  const dateText = t => new Date(t).toISOString().slice(0,10);
  function check(ok, code='format') {
    if (!ok) throw new Error(code);
  }
  function day(value) {
    check(/^(19|20|21)\d\d-\d\d-\d\d$/.test(value), 'date');
    const t=Date.parse(value+'T00:00:00Z');
    check(Number.isFinite(t) && dateText(t)===value, 'date');
    return t;
  }
  function clocks() {
    const zones=new Map(), cache=new Map();
    function validate(z) {
      if (!zones.has(z)) {
        check(typeof z==='string' && /^(?:UTC|GMT|[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)+)$/.test(z), 'zone');
        check(zones.size<64,'limit');
        try {
          zones.set(z,new Intl.DateTimeFormat('en-US',{timeZone:z,year:'numeric',month:'2-digit',
            day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));
        } catch { throw new Error('zone'); }
      }
      return z;
    }
    function offset(t,z) {
      if(z==='UTC') return 0;
      const key=z+':'+t;
      if (!cache.has(key)) {
        check(cache.size<100000,'limit');
        const v={};
        for (const p of zones.get(z).formatToParts(t)) v[p.type]=Number(p.value);
        cache.set(key,Date.UTC(v.year,v.month-1,v.day,v.hour,v.minute,v.second)-t);
      }
      return cache.get(key);
    }
    function instant(t,z,skipGap=false) {
      if(z==='UTC') return t;
      const offsets=new Set([offset(t-DAY,z),offset(t,z),offset(t+DAY,z)]);
      const possible=[...offsets].map(o=>t-o).filter(i=>i+offset(i,z)===t);
      if (!possible.length && skipGap) return null;
      check(possible.length===1,'clock');
      return possible[0];
    }
    return {validate,offset,instant};
  }

  // Split property parameters outside quoted strings. Discard payload fields
  // (including markup, meeting URLs and attachments) at the parsing boundary.
  function property(line) {
    const head=[];
    let q=false, i=0, start=0;
    for (;i<line.length;i++) {
      const ch=line[i];
      if (ch==='"') q=!q;
      if (!q && (ch===':'||ch===';')) {
        head.push(line.slice(start,i));
        start=i+1;
        if (ch===':') break;
      }
    }
    check(i<line.length && /^[A-Za-z0-9-]+$/.test(head[0]));
    const name=head.shift().toUpperCase(), params=Object.create(null);
    for (const item of head) {
      const m=/^([\w-]+)=("[^"]*"|.+)$/.exec(item);
      check(m);
      const key=m[1].toUpperCase();
      check(!(key in params));
      params[key]=m[2].replace(/^"([^"]*)"$/,'$1');
    }
    return {name,params,value:line.slice(start)};
  }
  const kept=new Set(['UID','DTSTART','DTEND','DURATION','STATUS','TRANSP','RRULE','EXDATE','RDATE','RECURRENCE-ID']);
  function readCalendar(source,clock) {
    check(typeof source==='string' && !/[\0\uFFFD]/.test(source));
    const rows=[], stack=[];
    let done=false, row, zoneId, cancel=false;
    const lines=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/\n[ \t]/g,'').split('\n');
    check(lines.length<=120000,'limit');
    for(const line of lines) {
      if (!line) continue;
      check(!done);
      const p=property(line), k=p.name, v=p.value.toUpperCase(), inside=stack.at(-1);
      if ('TZID' in p.params) clock.validate(p.params.TZID);
      if (k==='BEGIN') {
        check(!Object.keys(p.params).length);
        const allowed=(!inside && v==='VCALENDAR') ||
          (inside==='VCALENDAR' && ['VEVENT','VTIMEZONE','VTODO','VJOURNAL'].includes(v)) ||
          (['VEVENT','VTODO'].includes(inside) && v==='VALARM') ||
          (inside==='VTIMEZONE' && ['DAYLIGHT','STANDARD'].includes(v));
        check(allowed);
        if(v==='VEVENT') row=Object.create(null);
        if(v==='VTIMEZONE') zoneId=null;
        stack.push(v);
      } else if(k==='END') {
        check(inside===v && !Object.keys(p.params).length);
        stack.pop();
        if(v==='VEVENT') rows.push(row);
        if(v==='VTIMEZONE') check(zoneId,'zone');
        if(v==='VCALENDAR') done=true;
      } else {
        check(inside);
        if(k==='EXRULE'||k==='RSCALE') throw new Error('rule');
        if(k==='X-WR-TIMEZONE') clock.validate(p.value);
        if(k==='TZID' && inside==='VTIMEZONE') zoneId=clock.validate(p.value);
        if(inside==='VCALENDAR' && k==='METHOD') {
          check(['PUBLISH','REQUEST','CANCEL'].includes(v));
          cancel=v==='CANCEL';
        }
        if (inside==='VCALENDAR' && k==='CALSCALE') check(v==='GREGORIAN');
        if(k==='RRULE' && inside!=='VEVENT') {
          check(['STANDARD','DAYLIGHT'].includes(inside) && !Object.keys(p.params).length,'rule');
          const r=parseRule(v);
          check(r.freq==='YEARLY','rule');
          if(r.until) check(/^\d{8}T\d{6}Z$/.test(r.until) && Number.isFinite(parseWall(r.until)),'rule');
        }
        if(inside==='VEVENT' && kept.has(k)) {
          check(p.value.length);
          if (['RDATE','EXDATE'].includes(k)) (row[k]??=[]).push(p);
          else {
            check(!row[k], k==='RRULE'?'rule':'format');
            row[k]=p;
          }
        }
        if(inside==='VCALENDAR' && kept.has(k)) throw new Error('format');
      }
    }
    check(done && !stack.length && rows.length);
    return {rows,cancel};
  }

  function parseWall(raw) {
    const m=/^(\d{4})(\d\d)(\d\d)(?:T([01]\d|2[0-3])([0-5]\d)([0-5]\d)Z?)?$/.exec(raw);
    check(m);
    return day(m[1]+'-'+m[2]+'-'+m[3])+((+m[4]*60+ +m[5])*MIN+ +m[6]*1000 || 0);
  }
  function stamp(p,zone,clock) {
    const {params,value}=p;
    check(Object.keys(params).every(k=>k==='TZID'||k==='VALUE'),'rule');
    const type=params.VALUE?.toUpperCase(), all=value.length===8, utc=value.endsWith('Z');
    check(type===undefined || type===(all?'DATE':'DATE-TIME'));
    check(!(params.TZID && (utc||all)),'zone');
    const z=utc?'UTC':params.TZID||zone;
    const wall=parseWall(value);
    return {wall,z,all,floating:!utc&&!params.TZID,at:clock.instant(wall,z)};
  }
  function parseRule(raw) {
    const r=Object.create(null);
    for(const field of raw.split(';')) {
      const pair=/^([A-Z]+)=([^=;]+)$/.exec(field);
      check(pair,'rule');
      const [,key,val]=pair;
      check(['FREQ','UNTIL','COUNT','INTERVAL','BYDAY','BYMONTHDAY','BYMONTH','WKST'].includes(key) && !(key in r),'rule');
      r[key]=val;
    }
    const freq=r.FREQ, monthly=freq==='MONTHLY', weekly=freq==='WEEKLY', yearly=freq==='YEARLY';
    check(weekly || monthly || yearly || freq==='DAILY','rule');
    check(!(r.COUNT && r.UNTIL) && !(weekly && r.BYMONTHDAY),'rule');
    const positive=s=>{
      check(/^\d+$/.test(s) && +s>0 && +s<=2147483647,'rule');
      return +s;
    };
    const numbers=(s,bound,negative)=>s?.split(',').map(x=>{
      check((negative?/^[+-]?\d{1,2}$/:/^\d{1,2}$/).test(x) && +x!==0 && +x<=bound && +x>=(negative?-bound:1),'rule');
      return +x;
    });
    const months=numbers(r.BYMONTH,12,false), dates=numbers(r.BYMONTHDAY,31,true);
    const days=r.BYDAY?.split(',').map(x=>{
      const m=/^([+-]?[1-5])?(MO|TU|WE|TH|FR|SA|SU)$/.exec(x);
      check(m && (!m[1] || monthly || yearly && months),'rule');
      return {n:Number(m[1]||0),dow:weekdays.indexOf(m[2])};
    });
    const wk=weekdays.indexOf(r.WKST??'MO');
    check(wk>=0 && (days?.length||0)<=77 && (dates?.length||0)<=62 && (months?.length||0)<=12,'rule');
    return {freq,until:r.UNTIL,count:r.COUNT?positive(r.COUNT):Infinity,interval:positive(r.INTERVAL??'1'),wk,days,dates,months};
  }
  function matches(r,a,b) {
    const d=b.getUTCDate(), m=b.getUTCMonth(), wd=b.getUTCDay();
    const years=b.getUTCFullYear()-a.getUTCFullYear(), delta=(b-a)/DAY;
    const step={DAILY:delta,WEEKLY:Math.floor((delta+(a.getUTCDay()+7-r.wk)%7)/7),
      MONTHLY:years*12+m-a.getUTCMonth(),YEARLY:years}[r.freq];
    if(step%r.interval) return false;
    if (r.months && !r.months.includes(m+1)) return false;
    if (r.freq==='YEARLY' && !r.months && !r.dates && !r.days && m!==a.getUTCMonth()) return false;
    if (r.freq==='WEEKLY' && !r.days && wd!==a.getUTCDay()) return false;
    if (['MONTHLY','YEARLY'].includes(r.freq) && !r.days && !r.dates && d!==a.getUTCDate()) return false;
    if (!r.days && !r.dates) return true;
    const remaining=new Date(Date.UTC(b.getUTCFullYear(),m+1,0)).getUTCDate()-d;
    if (r.dates && !r.dates.includes(d) && !r.dates.includes(-remaining-1)) return false;
    return !r.days || r.days.some(x=>x.dow===wd && (!x.n || x.n===Math.ceil(d/7) || x.n===-1-Math.floor(remaining/7)));
  }

  function span(row,start,clock) {
    check(!(row.DTEND && row.DURATION));
    if(row.DTEND) {
      const end=stamp(row.DTEND,start.z,clock);
      check(end.all===start.all && end.at>start.at && (start.all || start.floating===end.floating));
      return start.all ? {days:(end.wall-start.wall)/DAY,ms:0} : {days:0,ms:end.at-start.at};
    }
    if(!row.DURATION) return {days:Number(start.all),ms:0};
    const value=row.DURATION.value.toUpperCase();
    const m=/^\+?P(?:(\d+)W|(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?)$/.exec(value);
    check(m && !value.endsWith('T') && !(start.all && value.includes('T')));
    const [w,d,h,min,s]=m.slice(1).map(v=>Number(v||0));
    const days=w*7+d, ms=(h*3600+min*60+s)*1000;
    check(days*DAY+ms>0 && days*DAY+ms<=36525*DAY);
    return {days,ms};
  }

  function expand(file,zone,clock,stop,add,budget) {
    const {rows,cancel}=readCalendar(file,clock);
    const groups=new Map();
    function event(row,parent) {
      check(!row.STATUS || ['CONFIRMED','TENTATIVE','CANCELLED'].includes(row.STATUS.value.toUpperCase()));
      check(!row.TRANSP || ['OPAQUE','TRANSPARENT'].includes(row.TRANSP.value.toUpperCase()));
      const cancelled=cancel || parent?.cancelled || row.STATUS?.value.toUpperCase()==='CANCELLED';
      const transparent=row.TRANSP ? row.TRANSP.value.toUpperCase()==='TRANSPARENT' : !!parent?.transparent;
      const start=row.DTSTART && stamp(row.DTSTART,zone,clock);
      check(start || (cancelled||transparent) && !row.RRULE && !row.DTEND && !row.DURATION && !row.RDATE && !row.EXDATE);
      const length=start && (parent && !row.DTEND && !row.DURATION ? parent.length : span(row,start,clock));
      return {start,length,cancelled,transparent,skip:cancelled||transparent};
    }
    for(const row of rows) {
      check(--budget.rows>=0,'limit');
      const id=row.UID?.value??Symbol();
      if(!groups.has(id)) groups.set(id,{changes:[]});
      const g=groups.get(id);
      if(row['RECURRENCE-ID']) {
        check(row.UID && !row.RRULE && !row.RDATE && !row.EXDATE,'rule');
        g.changes.push(row);
      } else {
        check(!g.main,'rule');
        g.main=row;
      }
    }
    for(const {main,changes} of groups.values()) {
      check(main,'rule');
      const base=event(main);
      if(!base.start) { check(!changes.length,'rule'); continue; }
      const a=base.start;
      const overrides=new Map(), exclude=new Set(), starts=new Map([[a.at,a.wall]]);
      const related=p=>{
        const t=stamp(p,zone,clock);
        check(a.all===t.all && a.floating===t.floating,'rule');
        return t;
      };
      let horizon=stop;
      for(const row of changes) {
        const id=related(row['RECURRENCE-ID']).at;
        check(!overrides.has(id) && (main.RRULE||main.RDATE),'rule');
        const replacement=event(row,base);
        check(!replacement.start || replacement.start.all===a.all,'rule');
        overrides.set(id,replacement);
        horizon=Math.max(horizon,id+DAY);
      }
      for(const key of ['RDATE','EXDATE']) {
        for(const p of main[key]||[]) {
          for(const value of p.value.split(',')) {
            check(--budget.extra>=0,'limit');
            const t=related({...p,value});
            if(key==='EXDATE') exclude.add(t.at);
            else starts.set(t.at,t.at+clock.offset(t.at,a.z));
          }
        }
      }
      if(main.RRULE) {
        check(!Object.keys(main.RRULE.params).length,'rule');
        const r=parseRule(main.RRULE.value.toUpperCase());
        let until=Infinity;
        if(r.until) {
          const limit=stamp({value:r.until,params:{}},zone,clock);
          check(limit.all===a.all && limit.floating===a.floating && limit.at>=a.at,'rule');
          until=limit.at;
        }
        const anchor=new Date(a.wall);
        check(matches(r,anchor,anchor),'rule');
        let count=1;
        // Dates that don't exist on the source clock do not consume COUNT.
        for(let t=a.wall+DAY;t<=Math.min(horizon,until)+DAY && count<r.count;t+=DAY) {
          check(--budget.steps>=0,'limit');
          if(!matches(r,anchor,new Date(t))) continue;
          const instant=clock.instant(t,a.z,true);
          if(instant===null) continue;
          if(instant>until) break;
          starts.set(instant,t);
          count++;
        }
      }
      for(const id of overrides.keys()) check(starts.has(id),'rule');
      for(const [id,wall] of starts) {
        const change=overrides.get(id);
        if(!change && exclude.has(id)) continue;
        const e=change||base;
        if(e.skip) continue;
        const start=change?e.start.at:id;
        const civil=change?e.start.wall:wall;
        const {days,ms}=e.length;
        const end=(days ? clock.instant(civil+days*DAY,e.start.z) : start)+ms;
        if(end>start) add(start,end);
      }
    }
  }
  function project(files,from,to,zone) {
    const begin=day(from), after=day(to)+DAY;
    check(begin<after && after-begin<=31*DAY,'range');
    const clock=clocks();
    clock.validate(zone);
    const days=[];
    for(let t=begin;t<after;t+=DAY) {
      const s=clock.instant(t,zone), e=clock.instant(t+DAY,zone);
      // The exported grid has a single 24-hour axis. Never collapse a repeated
      // hour, or depict a missing one as available.
      check(e-s===DAY && (t-s)%MIN===0,'shift');
      days.push({date:dateText(t),offset:(t-s)/MIN,blocks:[],s,e});
    }
    check(Array.isArray(files) && files.length && files.length<=20 && files.reduce((n,f)=>n+f.length,0)<=8388608,'limit');
    const budget={rows:10000,steps:400000,extra:20000};
    let earliest=Infinity;
    const add=(start,end)=>{
      earliest=Math.min(start,earliest);
      if(start>=days.at(-1).e || end<=days[0].s) return;
      for(const d of days) {
        if(end<=d.s || start>=d.e) continue;
        const l=Math.floor((Math.max(start,d.s)-d.s)/MIN);
        const r=Math.ceil((Math.min(end,d.e)-d.s)/MIN);
        d.blocks.push([l,r]);
      }
    };
    for(const [i,file] of files.entries()) {
      try { expand(file,zone,clock,days.at(-1).e,add,budget); }
      catch(e) { e.fileIndex=i+1; throw e; }
    }
    for(const d of days) {
      const merged=[];
      for(const [l,r] of d.blocks.sort((a,b)=>a[0]-b[0])) {
        const last=merged.at(-1);
        if(last && l<=last[1]) last[1]=Math.max(last[1],r);
        else merged.push([l,r]);
      }
      d.blocks=merged;
      delete d.s;
      delete d.e;
    }
    return {days,first:Number.isFinite(earliest)?dateText(earliest+clock.offset(earliest,zone)):null};
  }
  return {project,day,dateText};
})();
if(typeof module!=='undefined') module.exports=Busy;
