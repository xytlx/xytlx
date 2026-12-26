'use strict';
const Ledger=(()=>{
  const zero=()=>[0,0,0,0];
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const sum=a=>a.reduce((s,v)=>s+v,0);
  const eq=(a,b)=>a.every((v,i)=>v===b[i]);
  const key=(...fields)=>JSON.stringify(fields);
  const str=x=>typeof x==='string' && x.trim() ? x : '';
  const leaf=x=>str(x).split(/[\\/]+/).filter(Boolean).at(-1)||'';
  const valid=x=>Number.isSafeInteger(x)&&x>=0;
  const dateOk=s=>typeof s==='string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
  function instant(s){
    if(typeof s!=='string'||!dateOk(s.slice(0,10))||
      !/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(s))return NaN;
    return Date.parse(s);
  }
  function counts(u,kind){
    if(!u || typeof u!=='object')throw Error('missing');
    const field=(name)=>u[name]===undefined?0:u[name];
    let v;
    if(kind==='Claude Code'){
      const detail=u.cache_creation;
      if(detail && (typeof detail!=='object'||!valid(detail.ephemeral_5m_input_tokens??0)||
         !valid(detail.ephemeral_1h_input_tokens??0)))throw Error('cache');
      const write=u.cache_creation_input_tokens===undefined && detail ?
        (detail.ephemeral_5m_input_tokens??0)+(detail.ephemeral_1h_input_tokens??0):field('cache_creation_input_tokens');
      v=[u.input_tokens,u.output_tokens,field('cache_read_input_tokens'),write];
    }else if(kind==='Codex'){
      const read=field('cached_input_tokens'), write=field('cache_write_input_tokens');
      if(!valid(u.input_tokens)) throw Error('input');
      v=[u.input_tokens-read-write,u.output_tokens,read,write];
    }else v=[u.input,u.output,field('read'),field('write')];
    if(!v.every(valid)||!valid(sum(v)))throw Error('counts');
    return v;
  }

  // Parse into a bounded list of usage fields. Never keep the parsed message object.
  function parse(files){
    const stats={invalid:0,ignored:0,duplicate:0,uncertain:0,restart:0,conflict:0};
    const notes=[], seen=new Map(), candidates=[], rows=[];
    function note(reason,where){
      stats[reason]++;
      if(notes.length<70 && !['ignored','duplicate'].includes(reason))notes.push({reason,...where});
    }
    files.forEach((file,index)=>{
      let session='',project='',model='';
      let line=0;
      for(const text of file.split(/\r?\n/)){
        line++;
        if(!text.trim())continue;
        const where={file:index+1,line};
        try{
          const x=JSON.parse(text);
          if(!x||typeof x!=='object'||Array.isArray(x))throw Error('object');
          const p=x.payload||{};
          if(x.type==='session_meta'){
            session=str(p.id);project=leaf(p.cwd);model=str(p.model);continue;
          }
          if(x.type==='turn_context'){
            if(p.cwd)project=leaf(p.cwd);
            model=str(p.model)||str(p.collaboration_mode?.settings?.model);continue;
          }
          const time=instant(x.timestamp);
          let kind,m,pr,delta,total,uid,stream,weak=false;
          if(x.type==='assistant'&&x.message?.usage){
            const msg=x.message;
            kind='Claude Code';m=str(msg.model);pr=str(x.project)||leaf(x.cwd);
            delta=counts(msg.usage,kind);
            uid=str(msg.id)||str(x.requestId);
            weak=!uid;
            uid=uid?key(kind,uid):key(kind,x.sessionId,time,m,pr,delta);
          }else if((x.type==='event_msg'&&p.type==='token_count')||x.type==='token_count'){
            const event=x.type==='token_count'?x:p, info=event.info;
            if(!info){note('ignored',where);continue}
            kind='Codex';m=str(info.model)||str(event.model)||model;pr=str(x.project)||leaf(event.cwd)||project;
            if(info.total_token_usage)total=counts(info.total_token_usage,kind);
            if(info.last_token_usage)delta=counts(info.last_token_usage,kind);
            if(!total&&!delta)throw Error('empty');
            const sid=str(x.session_id)||str(event.session_id)||session;
            stream=key(kind,sid||index);
            weak=!sid||!total||[info.total_token_usage,info.last_token_usage].some(u=>
              u&&u.total_tokens!=null&&u.total_tokens!==u.input_tokens+u.output_tokens);
            uid=key(kind,sid||pr,str(event.response_id)||str(x.id)||[time,total,delta,m]);
          }else if(x.type==='usage'){
            kind='JSONL';m=str(x.model);pr=str(x.project);
            if(!str(x.id)||[x.model,x.project,x.session].some(v=>v!=null&&typeof v!=='string'))throw Error('metadata');
            uid=key(kind,str(x.session),x.id);
            if(x.mode==='cumulative'){
              if(!str(x.session))throw Error('session');
              total=counts(x,kind);stream=key(kind,x.session);
            }else if(x.mode===undefined||x.mode==='delta')delta=counts(x,kind);
            else throw Error('mode');
          }else{note('ignored',where);continue}
          if(!Number.isFinite(time)||m.length>240||pr.length>240)throw Error('metadata');
          const next={kind,time,model:m,project:pr,delta,total,stream,weak,where};
          const previous=seen.get(uid);
          if(previous){
            if(previous.model!==m||previous.project!==pr||!!previous.total!==!!total ||
               (kind!=='Claude Code'&&!eq(previous.total||previous.delta,total||delta))){
              note('conflict',where);continue;
            }
            // Streaming Claude responses can repeat with a later, larger output.
            if(kind==='Claude Code'){
              const d=sub(delta,previous.delta);
              if(d.every(i=>i>=0))previous.delta=delta;
              else if(d.some(i=>i>0)){note('conflict',where);continue}
              previous.time=Math.min(time,previous.time);
            }
            note('duplicate',where);continue;
          }
          candidates.push(next);seen.set(uid,next);
          if(candidates.length>150000)throw new RangeError();
        }catch(e){
          if(e instanceof RangeError)throw e;
          note('invalid',where);
        }
      }
    });
    const baselines=new Map();
    let grand=0;
    for(const item of candidates.sort((a,b)=>a.time-b.time)){
      const {kind,time,model,project,stream,total,delta,where}=item;
      let uncertain=item.weak, v=delta;
      if(total){
        const last=baselines.get(stream);
        if(delta&&sub(total,delta).some(n=>n<0)){note('conflict',where);continue}
        baselines.set(stream,total);
        if(last&&eq(total,last)){note('duplicate',where);continue}
        if(!last||sub(total,last).some(n=>n<0)){
          if(last){
            if(sub(total,last).some(n=>n>0)&&!delta){note('conflict',where);continue}
            note('restart',where);
          }
          v=delta||total;
          if(kind==='Codex'&&(!delta||!eq(delta,total)))uncertain=true;
        }else{
          v=sub(total,last);
          if(delta&&!eq(delta,v))uncertain=true;
        }
      }else if(stream&&baselines.has(stream)){
        // Without a snapshot, an increment is not evidence for a new absolute baseline.
        baselines.set(stream,add(baselines.get(stream),v));
      }
      if(!sum(v)){note('ignored',where);continue}
      grand+=sum(v);
      if(!valid(grand))throw new RangeError();
      if(uncertain)note('uncertain',where);
      rows.push({kind,time,model,project,counts:v,uncertain});
    }
    return {rows,stats,notes};
  }
  function localize(rows,zone){
    const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
    return rows.map(r=>({...r,day:fmt.format(r.time)}));
  }
  function bucket(detail={}){
    return {...detail,events:0,counts:zero(),total:0,unknown:0,known:0,cost:null};
  }
  function report(rows,q,rates){
    const whole=bucket(),models=new Map(),days=new Map(),groups=new Map();
    function get(map,k,props){
      if(!map.has(k))map.set(k,bucket(props));
      return map.get(k);
    }
    for(const r of rows){
      const {day,model,project,kind,counts}=r;
      if(day<q.from||day>q.to||(q.model!=null&&model!==q.model)||(q.project!=null&&project!==q.project))continue;
      const price=rates.get(model)||[];
      const missing=counts.some((x,i)=>x>0&&!Number.isFinite(price[i]));
      const amount=missing?0:sum(counts.map((x,i)=>x*(price[i]||0)))/1e6;
      for(const b of [whole,get(models,model,{model}),get(days,day,{day}),
        get(groups,key(day,project,model,kind),{day,project,model,kind})]){
        b.events++;b.counts=add(b.counts,counts);b.total+=sum(counts);
        b.unknown+=Number(missing);b.known+=amount;b.cost=b.unknown?null:b.known;
      }
    }
    return {...whole,from:q.from,to:q.to,models:[...models.values()].sort((a,b)=>b.total-a.total),
      daily:[...days.values()],groups:[...groups.values()]};
  }
  function csv(reports,zone,lang){
    const zh=lang==='zh-CN';
    const fields=zh?['区间','开始','结束','时区','日期','来源','项目','模型','事件数','输入','输出','缓存读取','缓存写入','合计','估算美元','缺价事件数']:
      ['Period','From','To','Time zone','Day','Source','Project','Model','Events','Input','Output','Cache read','Cache write','Total','Estimated USD','Unpriced events'];
    const lines=[fields.join(',')];
    function quote(x){
      if(typeof x==='number')return String(x);
      const s=String(x);
      return '"'+(/^[\s\u0000-\u001f]*[=+@\-＝＋－＠]/u.test(s)?"'":'')+s.replaceAll('"','""')+'"';
    }
    reports.forEach((r,i)=>{
      for(const g of r.groups){
        const data=[(zh?['当前','对照']:['Current','Comparison'])[i],r.from,r.to,zone,g.day,g.kind,g.project,g.model,
          g.events,...g.counts,g.total];
        lines.push(data.map(quote).join(',')+','+(g.cost==null?'':Number(g.cost.toFixed(12)))+','+g.unknown);
      }
    });
    return '\uFEFF'+lines.join('\r\n')+'\r\n';
  }
  function sample(){
    const models=['Claude Sonnet 4.5','GPT-5.1 Codex','Claude Haiku 4.5','GPT-5 Mini'];
    const rates=new Map(models.map((m,i)=>[m,[[3,13,.35,4],[1.5,10,.18,1.8],[1,5,.1,1.25],[.3,2,.05,.4]][i]]));
    const values=[42,60,54,35,45,63,57,86,54,72,53,40,42,69,91,74,63,48,58,46,73,59,65,82,61,53,37,48,82,63,
      39,56,47,71,89,61,43,67,78,54,65,103,84,65,42,56,73,62,86,121,95,71,78,50,61,87,77,100,69,84];
    const rows=[];
    values.forEach((v,d)=>{
      for(let i=0;i<4;i++){
        for(let j=0;j<3;j++){
          const amount=Math.round(v*1950*[.43,.30,.18,.09][i]*[.5,.32,.18][j]*(1+.22*Math.sin(d*.83+3*i+j)));
          const input=Math.round(amount*(.31+.08*Math.sin(d+i)));
          const output=Math.round(amount*(.13+.045*Math.cos(d+j)));
          const write=i%2?0:Math.round(.085*amount);
          rows.push({kind:i%2?'Codex':'Claude Code',model:models[i],project:['Atlas','Beacon','Orchard'][j],
            time:Date.UTC(2026,9,2+d,5+3*i+j),counts:[input,output,amount-input-output-write,write]});
        }
      }
    });
    return {rows,rates,stats:{duplicate:0,invalid:0,ignored:0,uncertain:0,restart:0,conflict:0},notes:[]};
  }
  return {parse,localize,report,csv,sample,dateOk};
})();
if(typeof module!=='undefined')module.exports=Ledger;
