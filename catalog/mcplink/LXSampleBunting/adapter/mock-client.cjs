'use strict';
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const path=require('node:path');
const lab=require('./core.cjs');
const argv=process.argv.slice(2);
const options=Object.create(null);
let live=false,help=false,bad=false;
for(let i=0;i<argv.length;i++){
  const key=argv[i];
  if(key==='--confirm')live=true;
  else if(key==='--help')help=true;
  else if(['--scenario','--message','--reply','--lang'].includes(key) && i+1<argv.length)options[key.slice(2)]=argv[++i];
  else bad=true;
}
const lang=options.lang==='zh-CN'?'zh-CN':'en';
const cn=lang==='zh-CN';
const scenario=options.scenario??'matched';
const message=options.message??(cn?'核对编号 B-42。':'Check sample B-42.');
const args={messages:[{role:'user',content:{type:'text',text:message}}],scenario};
if(options.reply!==undefined)args.reply=options.reply;
if(help || bad || lab.validate(args)){
  console.log(cn?'默认模拟。--confirm 仅批准这一次本机假客户端往返。':'Simulation by default. --confirm approves one exchange with this offline mock only.');
  console.log('node mock-client.cjs [--confirm] [--message TEXT] [--reply TEXT] [--lang en|zh-CN] [--scenario '+lab.scenarios.join('|')+']');
  process.exit(help?0:2);
}
const server=spawn(process.execPath,[path.join(__dirname,'main.cjs'),'--lang',lang,...(live?['--allow-sampling']:[])],
  {windowsHide:true,stdio:['pipe','pipe','ignore']});
const send=p=>server.stdin.write(JSON.stringify({jsonrpc:'2.0',...p})+'\n');
const lines=createInterface({input:server.stdout});
let request,done=false,stopped=false;
function stop(result){
  if(done)return;
  done=true;clearTimeout(deadline);server.stdin.end();
  if(!result){
    console.error(cn?'未能完成往返，请检查本机服务。':'Exchange failed. Check the local server.');
    process.exitCode=1;server.kill();
  }else console.log(JSON.stringify(result,null,2));
}
const deadline=setTimeout(()=>stop(),20000);
server.on('error',()=>stop());server.stdin.on('error',()=>stop());
server.on('close',()=>{if(!done)stop()});
lines.on('line',s=>{
  let p;
  try{p=JSON.parse(s)}catch{return stop()}
  if(p.id===1 && p.result?.protocolVersion==='2025-11-25'){
    send({method:'notifications/initialized'});
    const a=live?{messages:args.messages,mode:'live',confirm:true,
      timeoutMs:['timeout','mismatch'].includes(scenario)?350:8000}:args;
    send({id:2,method:'tools/call',params:{name:'lxsb_roundtrip',arguments:a}});
  }else if(p.method==='sampling/createMessage'){
    // Approval is limited to the exact message passed to this mock.
    if(!live || request || scenario==='unsupported' ||
       JSON.stringify(p.params)!==JSON.stringify({messages:args.messages,maxTokens:256}))return stop();
    request=p;
    if(scenario==='cancelled')send({method:'notifications/cancelled',params:{requestId:2}});
    else if(scenario==='refused')send({id:p.id,error:{code:-1,message:cn?'已拒绝':'Declined'}});
    else if(scenario!=='timeout')send(lab.response(scenario==='mismatch'?p.id+'-other':p.id,options.reply??message));
  }else if(p.method==='notifications/cancelled' && request && request.id===p.params.requestId){
    stopped=true;
    if(scenario==='cancelled')stop({mode:'live',status:'cancelled',request,response:null,cancellation:p});
  }else if(p.id===2){
    const out=p.result?.structuredContent;
    if(live && scenario!=='unsupported' && (!request || out?.request?.id!==request.id))return stop();
    if(live && ['timeout','mismatch'].includes(scenario) && !stopped)return stop();
    if(out && scenario==='mismatch' && live)out.ignoredId=request.id+'-other';
    stop(out);
  }else stop();
});
send({id:1,method:'initialize',params:{protocolVersion:'2025-11-25',
  clientInfo:{name:'lxsb-offline',version:'0.1.0'},capabilities:scenario==='unsupported'?{}:{sampling:{}}}});
