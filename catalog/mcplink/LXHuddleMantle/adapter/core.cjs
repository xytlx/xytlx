'use strict';
// Shared by the offline page and the stdio service. All state belongs to one Relay.
const messages = {
  fields: ['Check the required fields and remove extra keys.', '请核对必填字段，移除多余字段。'],
  room: ['Check the room ID. Import the original packet first.', '请核对房间 ID，先导入原始信封。'],
  name: ['Use a room name of 1–60 characters on one line.', '房间名应为 1–60 个字符，且不能换行。'],
  roles: ['Use 2–12 different roles, up to 24 letters, numbers, spaces, _ or - each.', '请填写 2–12 个不同的角色，每个最多 24 个字母、汉字、数字、空格、下划线或短横线。'],
  recipient: ['Check the recipient. Only the addressed role can reply or confirm.', '请核对收件角色。只有原收件角色可以回复或确认。'],
  subject: ['Enter a subject of 1–96 characters on one line.', '请输入 1–96 个字符的单行主题。'],
  text: ['Enter 1–4,000 characters of plain text.', '请输入 1–4000 个字符的纯文本。'],
  format: ['Invalid envelope. Use an unedited JSON packet exported here.', '信封格式不正确，请使用本工具导出的原始 JSON。'],
  parent: ['Broken reply chain. Keep each question before its replies. Receipts are final.', '回复链断开。原问题应排在回复之前，回执不能再回复。'],
  conflict: ['Same ID, different data. Nothing was merged. Check the original packet.', '相同 ID 的内容不同，未合并任何消息。请核对原始信封。'],
  thread: ['Choose a conversation that includes this role.', '请选择该角色参与的对话。'],
  limit: ['Session limit reached. Export your work before reopening.', '已达到会话上限，请先导出工作内容再重新打开。']
};
function explain(code,lang) {
  return (Object.hasOwn(messages,code)?messages[code]:messages.format)[lang==='zh-CN'?1:0];
}
function check(condition,code='fields'){ if(!condition)throw new Error(code); }
function fields(o,required,extra=[]){
  check(o && typeof o==='object' && !Array.isArray(o));
  check(required.every(k=>Object.hasOwn(o,k)) &&
    Object.keys(o).every(k=>required.includes(k)||extra.includes(k)));
}
const copy=o=>structuredClone(o);
const bytes=o=>new TextEncoder().encode(JSON.stringify(o)).length;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const uid=()=>globalThis.crypto.randomUUID();
const validId=s=>typeof s==='string' && /^[a-zA-Z0-9_-]{1,64}$/.test(s);
function content(s,max,code,multi=false){
  check(typeof s==='string' && s.length<=max && s.trim() &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\p{Cs}]/u.test(s) &&
    (multi || !/[\r\n\t\u2028\u2029]/.test(s)),code);
}
function header(o){
  fields(o,['id','name','roles']);
  const {id,name,roles}=o;
  check(validId(id),'room');
  content(name,60,'name');
  check(Array.isArray(roles) && roles.length>=2 && roles.length<=12 &&
    roles.every(r=>typeof r==='string' && r.length<=24 && r.trim()===r &&
      /^[\p{L}\p{N}][\p{L}\p{N} _-]*$/u.test(r)) &&
    new Set(roles.map(r=>r.normalize('NFKC').toLowerCase())).size===roles.length,'roles');
  return {id,name,roles:[...roles]};
}
const member=(m,role)=>m.to===role || m.from===role;
const keys=['id','room','root','parent','kind','from','to','subject','text','at'];
function validate(m,info,prior){
  fields(m,keys);
  check(validId(m.id)&&validId(m.root)&&['question','reply','ack'].includes(m.kind),'format');
  check(m.room===info.id,'room');
  check(info.roles.includes(m.from)&&info.roles.includes(m.to)&&m.to!==m.from,'recipient');
  check(typeof m.at==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(m.at)
    && Number.isFinite(Date.parse(m.at)) && new Date(m.at).toISOString()===m.at,'format');
  if(m.kind==='question'){
    check(m.parent===null && m.root===m.id,'parent');
    content(m.subject,96,'subject');
  }else{
    const p=prior.get(m.parent);
    check(p && p.kind!=='ack' && p.root===m.root && m.subject==='' && m.id!==p.id,'parent');
    check(m.from===p.to && m.to===p.from,'recipient');
  }
  if(m.kind==='ack')check(m.text==='','text');
  else content(m.text,4000,'text',true);
  return Object.fromEntries(keys.map(k=>[k,m[k]]));
}
function blank(info){return {info,items:new Map(),size:0};}
function append(state,m){
  const length=bytes(m)+1;
  check(state.items.size<500 && state.size+length<=524288,'limit');
  state.items.set(m.id,m);
  state.size+=length;
}
class Relay {
  #rooms=new Map();
  #room(id){
    check(this.#rooms.has(id),'room');
    return this.#rooms.get(id);
  }
  list_rooms(args={}){
    fields(args,[]);
    return {rooms:copy([...this.#rooms.values()].map(r=>r.info))};
  }
  create_room(args){
    fields(args,['name','roles']);
    check(this.#rooms.size<16,'limit');
    const info=header({...args,id:uid()});
    this.#rooms.set(info.id,blank(info));
    return copy(info);
  }
  #add(args,kind){
    const {room,from}=args;
    const state=this.#room(room);
    const id=uid(),at=new Date().toISOString();
    let data;
    if(kind==='question'){
      data={...args,kind,id,root:id,parent:null,at};
    }else{
      const p=state.items.get(args.parent);
      check(p && p.kind!=='ack','parent');
      check(p.to===from,'recipient');
      if(kind==='ack'){
        for(const item of state.items.values()){
          if(item.kind==='ack' && item.parent===p.id)return copy(item);
        }
      }
      data={...args,id,kind,at,to:p.from,root:p.root,subject:'',text:kind==='ack'?'':args.text};
    }
    const m=validate(data,state.info,state.items);
    append(state,m);
    return copy(m);
  }
  send_question(args){
    fields(args,['room','from','to','subject','text']);
    return this.#add(args,'question');
  }
  reply(args){
    fields(args,['room','parent','from','text']);
    return this.#add(args,'reply');
  }
  acknowledge(args){
    fields(args,['room','parent','from']);
    return this.#add(args,'ack');
  }
  inbox(args){
    fields(args,['room','role'],['view','root']);
    const {room,role,view='received',root}=args;
    const state=this.#room(room);
    check(state.info.roles.includes(role),'recipient');
    check(['all','received','sent'].includes(view));
    if(root!==undefined){
      const m=state.items.get(root);
      check(m && m.kind==='question' && member(m,role),'thread');
    }
    const items=[...state.items.values()].filter(m=>(!root||m.root===root) &&
      (view==='all'?member(m,role):view==='sent'?m.from===role:m.to===role));
    return {messages:copy(items)};
  }
  export_packet(args){
    fields(args,['room','role'],['root']);
    const {messages}=this.inbox({...args,view:'all'});
    return {format:'LXHuddleMantle/1',room:copy(this.#room(args.room).info),recipient:args.role,messages};
  }
  import_packet(args){
    fields(args,['room','role','packet']);
    const {room,role,packet}=args;
    fields(packet,['format','room','recipient','messages']);
    check(packet.format==='LXHuddleMantle/1' && Array.isArray(packet.messages),'format');
    const info=header(packet.room);
    check(room===info.id,'room');
    check(role===packet.recipient && info.roles.includes(role),'recipient');
    const old=this.#rooms.get(room);
    check(old || this.#rooms.size<16,'limit');
    check(!old || same(old.info,info),'conflict');
    check(packet.messages.length<=500,'limit');
    // Stage the entire merge. A packet must stand alone even if the destination
    // already happens to know a missing ancestor.
    const next=old?{...old,items:new Map(old.items)}:blank(info);
    const seen=new Map();
    let added=0;
    for(const entry of packet.messages){
      const m=validate(entry,info,seen);
      check(member(m,role),'recipient');
      const existing=next.items.get(m.id);
      if(existing)check(same(existing,m),'conflict');
      else { append(next,m); added++; }
      seen.set(m.id,m);
    }
    this.#rooms.set(room,next);
    return {room,role,added,duplicates:packet.messages.length-added};
  }
}
if(typeof module!=='undefined')module.exports={Relay,explain};
