'use strict';
// Pure operations shared by the single-file notebook and the stdio service.
const Marigold = (() => {
  function need(ok, code='format'){ if(!ok) throw new Error(code); }
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  function fields(v, required, optional=[]){
    need(object(v) && required.every(k=>Object.hasOwn(v,k)) &&
      Object.keys(v).every(k=>required.includes(k)||optional.includes(k)));
  }
  const id = s => need(typeof s==='string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(s),'id');
  function text(s,limit,allowEmpty=false){
    need(typeof s==='string' && s.length<=limit && (allowEmpty || /[^\p{Z}\p{C}]/u.test(s))
      && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\p{Cs}]/u.test(s),'text');
  }
  // Native parsing checks JSON grammar. Reject duplicate keys before accepting
  // the resulting object, including keys that use different escape sequences.
  function parse(raw){
    need(typeof raw==='string' && raw.length<=2097152,'size');
    let value;
    try { value=JSON.parse(raw); } catch { throw new Error('json'); }
    const stack=[];
    for(const token of raw.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\]]/g)){
      const s=token[0];
      if(s[0]==='"'){
        const decoded=JSON.parse(s);
        need(!/\p{Cs}/u.test(decoded),'text');
        let i=token.index+s.length;
        while(/\s/.test(raw[i]||'')) i++;
        if(raw[i]===':'){
          const keys=stack.at(-1);
          need(!keys.has(decoded),'duplicate');
          keys.add(decoded);
        }
      } else if(s==='{'||s==='['){
        need(stack.length<24,'size');
        stack.push(new Set());
      } else stack.pop();
    }
    return value;
  }
  function header(s){
    fields(s,['id','version','title','questions']);
    id(s.id);id(s.version);text(s.title,120);
    need(Array.isArray(s.questions) && s.questions.length>=1 && s.questions.length<=30,'count');
  }
  function question(q){
    fields(q,['id','version','prompt','options'],['context','topic']);
    id(q.id);id(q.version);text(q.prompt,500);
    if('context' in q) text(q.context,1200,true);
    if('topic' in q) text(q.topic,80);
    need(Array.isArray(q.options) && q.options.length<=8,'options');
    const labels = new Set();
    for(const label of q.options){
      text(label,200);
      const key=label.normalize('NFKC').replace(/\p{Cf}/gu,'').trim().replace(/\s+/gu,' ').toLowerCase();
      need(!labels.has(key),'duplicate');
      labels.add(key);
    }
  }
  function create(sheet){
    header(sheet);
    const ids=new Set();
    for(const q of sheet.questions){
      question(q);
      need(!ids.has(q.id),'duplicate'); ids.add(q.id);
    }
    need(JSON.stringify(sheet).length<=48000,'size');
    return sheet;
  }
  function answer(q,a){
    fields(a,['id'],['choice','custom','deferred']);
    need(q.id===a.id && Object.keys(a).length===2,'answer');
    if('choice' in a) need(q.options.includes(a.choice),'answer');
    else if('custom' in a) text(a.custom,1200);
    else need(a.deferred===true,'answer');
  }
  function unpack(reply){
    fields(reply,['sheet','answers']);
    header(reply.sheet);
    need(Array.isArray(reply.answers) && reply.answers.length<=60,'count');
    for(const a of [...reply.sheet.questions,...reply.answers]){
      need(object(a));id(a.id);
    }
  }
  function resume(reply){
    unpack(reply);create(reply.sheet);
    const unseen=new Map(reply.sheet.questions.map(q=>[q.id,q]));
    for(const a of reply.answers){
      need(unseen.has(a.id),'answer');
      answer(unseen.get(a.id),a);unseen.delete(a.id);
    }
    return reply;
  }
  function inspect(original,snapshot,q,answers){
    const matches=snapshot.questions.filter(x=>x.id===q.id);
    const bad=reason=>({id:q.id,status:'conflict',reason});
    if(original.id!==snapshot.id) return bad('sheet');
    if(matches.length!==1 || answers.length>1) return bad(matches.length?'duplicate':'missing');
    const old=matches[0], a=answers[0];
    try { question(old); } catch {return bad('question');}
    if(original.version!==snapshot.version || old.version!==q.version)
      return {id:q.id,status:'stale',reason:'version'};
    if(original.title!==snapshot.title || q.prompt!==old.prompt || q.topic!==old.topic ||
       q.context!==old.context || JSON.stringify(q.options)!==JSON.stringify(old.options))
      return bad('content');
    if(!a) return {id:q.id,status:'pending',reason:'unanswered'};
    try { answer(q,a); } catch {return bad('answer');}
    if(a.deferred) return {id:q.id,status:'pending',reason:'deferred'};
    return {id:q.id,status:'passed',answer:a};
  }
  function check(original,reply){
    create(original);unpack(reply);
    const items=original.questions.map(q=>inspect(original,reply.sheet,q,reply.answers.filter(a=>a.id===q.id)));
    const known=new Set(items.map(i=>i.id));
    for(const {id} of [...reply.sheet.questions,...reply.answers]){
      if(!known.has(id)){items.push({id,status:'conflict',reason:'unknown'});known.add(id);}
    }
    return {items};
  }
  return {create,check,resume,parse,fields};
})();
if(typeof module!=='undefined') module.exports=Marigold;
