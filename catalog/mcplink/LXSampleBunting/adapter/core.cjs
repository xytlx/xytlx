'use strict';
// The same small protocol model is embedded verbatim in the offline page.
const Lab = (() => {
  const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const only = (o,keys) => record(o) && Object.keys(o).every(k => keys.includes(k));
  const bounded = (x,n) => typeof x === 'string' && x.length <= n && x.trim().length > 0;
  const integer = (x,min,max) => Number.isInteger(x) && x>=min && x<=max;
  const scenarios = ['matched','refused','timeout','cancelled','mismatch','unsupported'];
  const roles = ['user','assistant'];
  const schema = {
    type:'object', additionalProperties:false, required:['messages'],
    properties:{
      messages:{type:'array',minItems:1,maxItems:8,items:{
        type:'object',additionalProperties:false,required:['role','content'],
        properties:{role:{type:'string',enum:roles},content:{
          type:'object',additionalProperties:false,required:['type','text'],
          properties:{type:{const:'text',type:'string'},text:{type:'string',minLength:1,maxLength:4096,pattern:'\\S'}}
        }}
      }},
      maxTokens:{type:'integer',minimum:1,maximum:4096,default:256},
      timeoutMs:{type:'integer',minimum:100,maximum:30000,default:5000},
      mode:{type:'string',enum:['simulate','live'],default:'simulate'},
      confirm:{type:'boolean',default:false},
      scenario:{type:'string',enum:scenarios,default:'matched'},
      reply:{type:'string',minLength:1,maxLength:4096,pattern:'\\S'}
    },
    allOf:[{if:{required:['mode'],properties:{mode:{const:'live'}}},
      then:{required:['confirm'],properties:{confirm:{const:true}},not:{anyOf:[{required:['scenario']},{required:['reply']}]}}}]
  };
  function validate(a) {
    if (!only(a,Object.keys(schema.properties))) return 'invalid';
    if (!Array.isArray(a.messages) || !integer(a.messages.length,1,8)) return 'messages';
    for (const m of a.messages) {
      if (!only(m,['role','content']) || !roles.includes(m.role) ||
        !only(m.content,['type','text']) || m.content.type!=='text' || !bounded(m.content.text,4096)) return 'messages';
    }
    if ('maxTokens' in a && !integer(a.maxTokens,1,4096)) return 'tokens';
    if ('timeoutMs' in a && !integer(a.timeoutMs,100,30000)) return 'timeoutMs';
    if (('mode' in a && !['simulate','live'].includes(a.mode)) ||
        ('confirm' in a && typeof a.confirm!=='boolean') ||
        ('scenario' in a && !scenarios.includes(a.scenario)) ||
        ('reply' in a && !bounded(a.reply,4096))) return 'invalid';
    if (a.mode==='live' && ('scenario' in a || 'reply' in a)) return 'invalid';
    if (a.mode==='live' && a.confirm!==true) return 'consent';
    return null;
  }
  function request(a,id) {
    return {jsonrpc:'2.0',id,method:'sampling/createMessage',params:{messages:a.messages,maxTokens:a.maxTokens??256}};
  }
  function cancel(id) {
    return {jsonrpc:'2.0',method:'notifications/cancelled',params:{requestId:id}};
  }
  function classify(id,p) {
    if (!record(p) || p.jsonrpc!=='2.0' || 'method' in p) return 'invalidReply';
    if (id!==p.id) return 'mismatch';
    if ('error' in p) {
      if ('result' in p || !record(p.error) || !Number.isInteger(p.error.code) || typeof p.error.message!=='string') return 'invalidReply';
      return p.error.code===-1 ? 'refused' : 'clientError';
    }
    const r=p.result;
    if (!record(r) || !bounded(r.model,256) || !roles.includes(r.role) ||
        !record(r.content) || r.content.type!=='text' || typeof r.content.text!=='string' ||
        r.content.text.length>16384 || ('stopReason' in r && typeof r.stopReason!=='string')) return 'invalidReply';
    return 'matched';
  }
  function response(id,text) {
    return {jsonrpc:'2.0',id,result:{role:'assistant',content:{type:'text',text},model:'local-echo',stopReason:'endTurn'}};
  }
  function simulate(a,id) {
    const error=validate(a);
    if(error || a.mode==='live') throw Error(error||'invalid');
    const scenario=a.scenario??'matched';
    const trace={mode:'simulate',status:scenario,request:null,response:null};
    if(scenario==='unsupported')return trace;
    trace.request=request(a,id);
    if(['timeout','cancelled'].includes(scenario)){
      trace.cancellation=cancel(id);
      return trace;
    }
    trace.response=scenario==='refused'
      ? {jsonrpc:'2.0',id,error:{code:-1,message:'Rejected'}}
      : response(scenario==='mismatch'?String(id)+'-other':id,a.reply??a.messages.at(-1).content.text);
    trace.status=classify(id,trace.response);
    return trace;
  }
  return {record,schema,validate,request,cancel,classify,response,simulate,scenarios};
})();
if(typeof module!=='undefined')module.exports=Lab;
