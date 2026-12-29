'use strict';
const Avocet=(()=>{
  const limits={fixed:[1,3600,5],initial:[1,3600,5],factor:[1,8,2],cap:[1,3600,20],tokensPerPoll:[0,1000000,240],budget:[0,3600,15]};
  const defaults=Object.fromEntries(Object.entries(limits).map(([k,v])=>[k,v[2]]));
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const str=x=>typeof x==='string'&&x.length<=100&&x.trim()!==''&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(x);
  const time=x=>Number.isFinite(x)&&x>=0&&x<=4102444800&&Math.abs(x*1000-Math.round(x*1000))<0.0006;
  const ms=x=>Math.round(x*1000);
  const check=(ok,code='shape',line=0)=>{
    if(!ok)throw Object.assign(new Error(code),{code,line});
  };
  function options(v){
    check(object(v)&&Object.keys(v).every(k=>Object.hasOwn(limits,k)),'options');
    const o={...defaults,...v};
    for(const [k,[min,max]] of Object.entries(limits))
      check(Number.isInteger(o[k])&&o[k]>=min&&o[k]<=max,'options');
    check(o.cap>=o.initial,'cap');
    return o;
  }
  function parse(log){
    check(typeof log==='string'&&log.length<=1048576&&new TextEncoder().encode(log).length<=1048576,'size');
    check(log.trim(),'empty');
    const rows=[];
    function read(s,line){
      try{return JSON.parse(s)}catch{check(false,'json',line)}
    }
    if(log.trimStart().startsWith('[')){
      const arr=read(log.trim(),1);
      check(arr.length<=5000,'size');
      arr.forEach((x,i)=>rows.push([x,i+1]));
    }else{
      log.split('\n').forEach((s,i)=>{
        if(!s.trim())return;
        check(rows.length<5000,'size');
        rows.push([read(s.trim(),i+1),i+1]);
      });
    }
    check(rows.length,'empty');
    // Terminal output is evidence of detection only. Do not use response text as usage.
    const calls=new Map(),events=[];
    for(const [x,line] of rows){
      check(object(x),'shape',line);
      if(x.type==='response_item'&&x.payload?.type==='function_call'&&x.payload.name==='write_stdin'){
        const b=x.payload;
        const arg=typeof b.arguments==='string'?read(b.arguments,line):b.arguments;
        check(object(arg)&&typeof arg.chars==='string','shape',line);
        if(arg.chars!=='')continue;
        check((Number.isSafeInteger(arg.session_id)||str(arg.session_id))&&str(b.call_id),'shape',line);
        check(!calls.has(b.call_id),'duplicate',line);
        calls.set(b.call_id,String(arg.session_id));
      }
    }
    for(const [x,line] of rows){
      if(['session_meta','event_msg','turn_context','compacted','response_item'].includes(x.type)&&object(x.payload)){
        const b=x.payload;
        if(x.type!=='response_item'||!calls.has(b.call_id)||!['function_call','function_call_output'].includes(b.type))continue;
        const task=calls.get(b.call_id),at=Date.parse(x.timestamp)/1000;
        check(typeof x.timestamp==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(x.timestamp)&&time(at),'shape',line);
        const event={task,at,id:b.call_id};
        if(b.type==='function_call')events.push([{...event,type:'poll'},line]);
        else {
          const out=typeof b.output==='string'?b.output:'';
          const match=/(?:^|\n)Output:[ \t]*(?:\r?\n|$)/.exec(out);
          const header=match?out.slice(0,match.index):out;
          const session=/Process running with session ID (\S+)/i.exec(header);
          let status='unknown';
          if(/Process exited with code -?\d+/i.test(header))status='done';
          else if(match&&session?.[1]===task){
            const body=out.slice(match.index+match[0].length).trim();
            status=!body||body==='(no new output)'?'empty':'output';
          }
          events.push([{...event,type:'return',status},line]);
        }
      }else events.push([x,line]);
    }
    check(events.length,'empty');
    return {events,skipped:rows.length-events.length};
  }
  function group(events){
    const groups=new Map();
    for(const [x,line] of events){
      const {task,at,type,id,status,tokens,until}=x;
      check(str(task)&&time(at)&&['start','complete','gap','poll','return'].includes(type),'shape',line);
      const keys=['task','at','type'];
      if(type==='gap')keys.push('until');
      if(type==='poll'||type==='return')keys.push('id','tokens');
      if(type==='return')keys.push('status');
      check(Object.keys(x).every(k=>keys.includes(k)),'shape',line);
      if(!groups.has(task))groups.set(task,{task,start:null,complete:null,pairs:new Map(),gaps:[]});
      check(groups.size<=200,'size');
      const t=groups.get(task);
      if(type==='start'||type==='complete'){
        check(t[type]===null,'duplicate',line);
        t[type]=at;
      }else if(type==='gap'){
        check(time(until)&&until>at,'order',line);
        t.gaps.push({at,until,reason:'gap'});
      }else{
        check(str(id)&&(tokens==null||(Number.isInteger(tokens)&&tokens>=0&&tokens<=1e9)),'shape',line);
        if(type==='return')check(['empty','output','done','unknown'].includes(status),'shape',line);
        if(!t.pairs.has(id))t.pairs.set(id,{id});
        const pair=t.pairs.get(id);
        check(!pair[type],'duplicate',line);
        pair[type]={at,status,tokens,line};
      }
    }
    return Array.from(groups.values());
  }
  function observe(t){
    const {task,start,complete,gaps,pairs}=t;
    check(start===null||complete===null||complete>=start,'order');
    const polls=[];
    for(const {id,poll,return:reply} of pairs.values()){
      if(!poll){gaps.push({id,at:null,until:reply.at,reason:'orphan'});continue}
      check((start===null||poll.at>=start)&&(!reply||reply.at>=poll.at),'order',poll.line);
      check(poll.tokens==null||reply?.tokens==null||poll.tokens===reply.tokens,'conflict',poll.line);
      const status=reply?.status??'unknown';
      if(status==='done'&&complete!==null)check(reply.at>=complete,'order',reply.line);
      const returned=reply?.at??null;
      if(status==='unknown')gaps.push({id,at:poll.at,until:returned,reason:reply?'unknown':'unmatched'});
      polls.push({id,at:poll.at,returned,status,tokens:poll.tokens??reply?.tokens??null});
    }
    polls.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id,'en'));
    gaps.sort((a,b)=>(a.at??a.until)-(b.at??b.until));
    let streak=0,longest=0,knownTokens=null,emptyTokens=null,empty=0,missingTokens=0,missingEmptyTokens=0,previous=null;
    for(const p of polls){
      if(p.tokens==null)missingTokens++;else knownTokens=(knownTokens??0)+p.tokens;
      if(p.status==='empty'){
        empty++;
        if(p.tokens!==null)emptyTokens=(emptyTokens??0)+p.tokens;else missingEmptyTokens++;
        // A gap at an unknown boundary breaks the sequence at its known endpoint.
        if(previous&&gaps.some(g=>(g.at??g.until)<=p.at&&(g.until??g.at)>=previous.at))streak=0;
        streak++;
      }else streak=0;
      p.streak=streak;
      longest=Math.max(longest,streak);
      previous=p;
    }
    const reason=start===null?'noStart':complete===null?'noCompletion':null;
    if(!reason)check(ms(complete)-ms(start)<=31*86400000,'duration');
    return {task,start,complete,reason,polls,gaps,requests:polls.length,empty,longest,knownTokens,emptyTokens,missingTokens,missingEmptyTokens,unknown:gaps.length};
  }
  // Count identical intervals in one step, including the terminal check.
  function policy(duration,first,factor,cap,cost){
    let elapsed=0,requests=0,step=first*1000;
    while(true){
      if(factor===1||step===cap*1000){
        const tail=Math.max(1,Math.ceil((duration-elapsed)/step));
        requests+=tail;elapsed+=tail*step;break;
      }
      elapsed+=step;requests++;
      if(elapsed>=duration)break;
      step=Math.min(cap*1000,step*factor);
    }
    return {requests,estimatedTokens:requests*cost,delay:(elapsed-duration)/1000,detectedAfter:elapsed/1000};
  }
  function simulate(tasks,o){
    const details=[];
    for(const t of tasks){
      if(t.reason)continue;
      const d=ms(t.complete)-ms(t.start);
      details.push({task:t.task,duration:d/1000,
        fixed:policy(d,o.fixed,1,o.fixed,o.tokensPerPoll),
        backoff:policy(d,o.initial,o.factor,o.cap,o.tokensPerPoll)});
    }
    function aggregate(k){
      if(!details.length)return null;
      const list=details.map(x=>x[k]);
      const requests=list.reduce((n,x)=>n+x.requests,0);
      return {requests,estimatedTokens:requests*o.tokensPerPoll,
        meanDelay:Math.round(list.reduce((s,x)=>s+ms(x.delay),0)/list.length)/1000,
        maxDelay:Math.max(...list.map(x=>x.delay))};
    }
    const fixed=aggregate('fixed'),backoff=aggregate('backoff');
    const candidates=[{policy:'fixed',...fixed,parameters:{fixed:o.fixed}},
      {policy:'backoff',...backoff,parameters:{initial:o.initial,factor:o.factor,cap:o.cap}}]
      .filter(x=>x.maxDelay<=o.budget).sort((a,b)=>a.requests-b.requests||a.meanDelay-b.meanDelay);
    return {assumptions:o,included:details.length,excluded:tasks.length-details.length,details,fixed,backoff,recommendation:candidates[0]??null};
  }
  function analyze(log,settings={}){
    const o=options(settings);
    const {events,skipped}=parse(log);
    const tasks=group(events).map(observe);
    const observed={longest:Math.max(...tasks.map(t=>t.longest))};
    for(const k of ['requests','empty','knownTokens','emptyTokens','missingTokens','missingEmptyTokens','unknown']){
      const counts=tasks.map(t=>t[k]).filter(v=>v!==null);
      observed[k]=counts.length?counts.reduce((a,b)=>a+b,0):null;
    }
    return {observed,tasks,skipped,simulation:simulate(tasks,o)};
  }
  return {analyze,limits,defaults};
})();
if(typeof module!=='undefined')module.exports=Avocet;
