'use strict';
const Agave = (() => {
  const words = {
    shape:['Check the required fields. Remove all extra fields.','请核对必填字段并删除多余字段。'],
    size:['Use at most 1 MiB and 1,000 rows per snapshot.','每份快照最多 1 MiB、1,000 行。'],
    syntax:['Paste a JSON snapshot or a tab-separated table with the specified header.','请粘贴 JSON 快照或带指定表头的制表符分隔表。'],
    time:['Use real ISO dates with seconds and a zone. Start cannot follow capture.','请使用含秒和时区的有效 ISO 时间。启动时间不能晚于采样。'],
    order:['After must be later than Before. Check the time zones.','后一次采样须晚于前一次，请核对时区。'],
    mixed:['Use a single capture time in each table.','同一表格须使用相同的采样时间。'],
    pid:['Use unique positive PIDs and nonnegative parent IDs.','PID 必须是唯一正整数，父 PID 须为非负整数。'],
    text:['Use short names or aliases without paths, arguments or special symbols.','请使用简短的名称或代号，勿含路径、参数或特殊符号。'],
    rss:['RSS must be an integer from 0 to 4 TiB in B, KiB, MiB or GiB.','RSS 须为 0 到 4 TiB 以内的整数，单位限 B、KiB、MiB 或 GiB。'],
    scope:['Choose a host PID from Before, a session tag and 1–32 distinct tool names.','请填写前一份快照中的宿主 PID、会话标记和 1 至 32 个不同的工具名。'],
    candidate:['Same tool and tag in both captures, linked to the original host.','两次工具名和标记均匹配，原进程链可追溯至指定宿主。'],
    uncertain:['Tool match with incomplete or conflicting evidence.','工具名匹配，但关联证据不足或存在冲突。'],
    context:['Outside the selected tools or the selected host itself.','未选中的工具或指定宿主本身。'],
    ended:['No matching start identity in the second capture.','后一次采样中未见相同启动身份。'],
    new:['Only seen in the second capture.','仅见于后一次采样。'],
    reused:['Same PID, different start time. Treat as separate processes.','PID 相同，启动时间不同。按两个进程分别统计。'],
    missing:['Parent absent from this sample.','本次采样中未见父进程。'],
    laterParent:['Parent started later. Its PID may have been reused.','父进程启动更晚，可能复用了 PID。'],
    cycle:['Parent cycle detected. The affected links were cut.','检测到父子循环，已断开环内连接。'],
    noHost:['No reliable path to the original host.','无法可靠追溯至原宿主。'],
    noTag:['Session tags are missing or differ from the selection.','会话标记缺失或与选择不一致。'],
    rename:['Name changed for the same start identity.','同一启动身份对应的名称发生变化。'],
    overlap:['Conflicting PID lifetimes. Check the clock, machine and boot.','PID 的生存时间冲突，请核对时钟、电脑和开机批次。'],
    moved:['Parent PID changed between captures.','两次采样之间父 PID 改变。'],
    active:['The host is still visible. Verify other active sessions.','宿主仍可见，请核对其他活跃会话。'],
    verify:['Check for shared workers and take another sample after the grace period.','核对是否为共享进程，等待正常退出时间后再次采样。'],
    trace:['Verify parent identities, tool name and session tags in a fuller capture.','请在更完整的快照中核实父进程身份、工具名和会话标记。'],
    info:['RSS may include shared pages. Two observations cannot prove a leak or file access.','RSS 可能重复计算共享页。两次观测无法证实泄漏或文件访问。'],
    before:['Before','前一次'],after:['After','后一次']
  };
  const message=(key,lang)=>words[key]?.[lang==='zh-CN'?1:0] || key;
  function fail(code){throw Object.assign(new Error(code),{code})}
  function describe(error,lang){
    return (error.side?message(error.side,lang)+' · ':'')+(error.row?'#'+error.row+' · ':'')+
      message(Object.hasOwn(words,error.code)?error.code:'shape',lang);
  }
  const units={B:1,KiB:1024,MiB:1048576,GiB:1073741824};
  const namePattern=String.raw`^[\p{L}\p{N}_][\p{L}\p{M}\p{N}._ +@-]{0,63}$`;
  const safeName=new RegExp(namePattern,'u');
  const zonePattern='^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:[.][0-9]{1,3})?(?:Z|[+-][0-9]{2}:[0-9]{2})$';
  const zoned=new RegExp(zonePattern);
  function instant(s){
    if(typeof s!=='string'||!zoned.test(s)||s.slice(11,13)>'23'||!Number.isFinite(Date.parse(s))||
       new Date(s.slice(0,10)+'T00:00:00Z').toISOString().slice(0,10)!==s.slice(0,10)) fail('time');
    return Date.parse(s);
  }
  const fields=['pid','ppid','started','name','rss','unit','project'];
  const validName=s=>typeof s==='string'&&safeName.test(s)&&s.trim()===s;
  const id=n=>Number.isInteger(n)&&n>=0&&n<=4294967295;
  function record(o,keys){
    if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k))) fail('shape');
  }
  function parseSnapshot(text){
    if(typeof text!=='string'||new TextEncoder().encode(text).length>1048576) fail('size');
    text=text.replace(/^\uFEFF/,'').trimEnd();
    if(text.trimStart().startsWith('{')){
      try{return JSON.parse(text)}catch{fail('syntax')}
    }
    const lines=text.split(/\r?\n/), header=lines.shift();
    const base=['captured',...fields.slice(0,6)].join('\t');
    if((header!==base&&header!==base+'\tproject')||!lines.length) fail('syntax');
    if(lines.length>1000) fail('size');
    const captured=lines[0].split('\t')[0];
    const processes=lines.map((line,i)=>{
      try{
        const cells=line.split('\t');
        if(cells.length!==header.split('\t').length && !(header!==base&&cells.length===7))fail('shape');
        if(cells.shift()!==captured)fail('mixed');
        const row={};
        cells.forEach((v,n)=>{
          if(!v&&n===6)return;
          if([0,1,4].includes(n)){
            if(!/^\d+$/.test(v))fail(n===4?'rss':'pid');
            v=Number(v);
          }
          row[fields[n]]=v;
        });
        return row;
      }catch(e){e.row=i+1;throw e}
    });
    return {captured,processes};
  }
  // Cut incoherent edges before grouping. An iterative walk also handles a full-length chain.
  function forest(s,host){
    record(s,['captured','processes']);
    const time=instant(s.captured);
    if(!Array.isArray(s.processes))fail('shape');
    if(s.processes.length>1000)fail('size');
    const map=new Map();
    s.processes.forEach((p,i)=>{
      try{
        record(p,fields);
        if(!id(p.pid)||!p.pid||!id(p.ppid)||map.has(p.pid))fail('pid');
        if(!validName(p.name)||(p.project!==undefined&&!validName(p.project)))fail('text');
        if(typeof p.unit!=='string'||!Object.hasOwn(units,p.unit)||!Number.isInteger(p.rss)||p.rss<0||p.rss*units[p.unit]>2**42)fail('rss');
        const birth=instant(p.started);
        if(birth>time)fail('time');
        map.set(p.pid,{...p,birth,bytes:p.rss*units[p.unit],flags:[],parent:p.ppid});
      }catch(e){e.row=i+1;throw e}
    });
    const visited=new Set();
    for(const p of map.values()){
      const chain=new Set();
      let q=p;
      while(q&&!visited.has(q)){
        if(chain.has(q)){
          let node=q;
          do{
            node.flags.push('cycle');
            node.parent=0;
            node=map.get(node.ppid);
          }while(node!==q);
          break;
        }
        chain.add(q);
        q=map.get(q.ppid);
      }
      for(const v of chain) visited.add(v);
    }
    for(const p of map.values()){
      const q=map.get(p.parent);
      if(p.parent&&(!q||q.birth>p.birth)){
        p.flags.push(q?'laterParent':'missing');
        p.parent=0;
      }
    }
    for(const p of map.values()){
      let q=p,depth=0;
      p.linked=false;
      while(q.parent){
        q=map.get(q.parent);
        if(q.pid===host)p.linked=true;
        depth++;
      }
      p.depth=depth;
      p.root=q.pid;
    }
    return {map,time};
  }
  const identity=p=>p.pid+'@'+p.birth;
  function compare(input,lang='en'){
    const t=k=>message(k,lang);
    record(input,['host','session','tools','before','after']);
    const {host,session,tools}=input;
    if(!id(host)||!host||!validName(session)||!Array.isArray(tools)||!tools.length||tools.length>32||
       !tools.every(validName)||new Set(tools).size!==tools.length)fail('scope');
    const sides={};
    for(const side of ['before','after']){
      try{sides[side]=forest(input[side],host)}catch(e){e.side=side;throw e}
    }
    if(sides.before.time>=sides.after.time)fail('order');
    const a=sides.before.map,b=sides.after.map,owner=a.get(host);
    if(!owner)fail('scope');
    const hostPresent=b.get(host)?.birth===owner.birth;
    const services=new Map(),trees=new Map(),pairs=new Map();
    const total={before:0,after:0,delta:0};
    function add(groups,key,label,side,p){
      if(!groups.has(key)) groups.set(key,{...label,before:0,after:0,delta:0});
      const g=groups.get(key);g[side]+=p.bytes;g.delta=g.after-g.before;
    }
    for(const side of ['before','after']){
      const {map}=sides[side];
      for(const p of map.values()){
        const k=identity(p),root=map.get(p.root);
        total[side]+=p.bytes;
        add(services,p.name,{name:p.name},side,p);
        add(trees,identity(root),{pid:root.pid,name:root.name,started:root.started},side,p);
        if(!pairs.has(k))pairs.set(k,{key:k,before:null,after:null});
        pairs.get(k)[side]=p;
      }
    }
    total.delta=total.after-total.before;
    const summary={kept:0,new:0,ended:0,reused:0,candidates:0,candidateBytes:0,uncertain:0,uncertainBytes:0,flagged:0,missingAfter:0,missingBytes:0};
    const rows=[...pairs.values()],review=[];
    for(const r of rows){
      const {before:x,after:y}=r,p=y||x;
      r.status=x&&y?'kept':x?'ended':'new';
      r.reused=!!(!x&&a.has(p.pid)||!y&&b.has(p.pid));
      if(r.reused&&y)summary.reused++;
      summary[r.status]++;
      r.delta=(y?.bytes||0)-(x?.bytes||0);
      const flags=new Set([...(x?.flags||[]),...(y?.flags||[])]);
      if(flags.size)summary.flagged++;
      if(r.reused){
        flags.add('reused');
        if(b.get(p.pid).birth<=sides.before.time)flags.add('overlap');
      }
      if(y?.flags.includes('missing')){
        summary.missingAfter++;summary.missingBytes+=y.bytes;
      }
      if(x&&y&&x.ppid!==y.ppid)flags.add('moved');
      if(x&&y&&x.name!==y.name)flags.add('rename');
      const tool=tools.includes(x?.name)||tools.includes(y?.name);
      r.grade='context';
      if(x&&y&&p.pid!==host&&tool){
        if(!x.linked||owner.flags.includes('cycle'))flags.add('noHost');
        if(x.project!==session||y.project!==session||(owner.project&&owner.project!==session))flags.add('noTag');
        if(x.linked){
          let parent=a.get(x.parent);
          while(parent&&parent!==owner){
            if(parent.project&&parent.project!==session)flags.add('noTag');
            parent=a.get(parent.parent);
          }
        }
        if(hostPresent)flags.add('active');
        r.grade=['noHost','noTag','rename','cycle','laterParent'].some(k=>flags.has(k))?'uncertain':'candidate';
        if(r.grade==='candidate'){
          summary.candidates++;summary.candidateBytes+=y.bytes;
        }else{
          summary.uncertain++;summary.uncertainBytes+=y.bytes;
        }
      }
      r.flags=[...flags];
      r.reason=t(r.status==='kept'?r.grade:r.status);
      if(r.grade!=='context'||r.flags.length){
        review.push({pid:p.pid,started:p.started,grade:r.grade,reason:r.reason,notes:r.flags.map(t),
          check:t(r.grade==='candidate'?'verify':'trace')});
      }
    }
    return {scope:{host,session,tools:[...tools],hostPresent,before:input.before.captured,after:input.after.captured},
      summary,total,services:[...services.values()],trees:[...trees.values()],rows,review,notice:t('info')};
  }
  function example(){
    const stamp=m=>'2026-06-18T'+m+':00Z';
    const proc=(pid,ppid,name,rss,time='09:04',project='delta-07')=>({pid,ppid,name,rss,unit:'MiB',started:stamp(time),project});
    const before=[proc(1840,0,'orbit-host',148,'09:00'),proc(2168,1840,'atlas-mcp',192),
      proc(2216,2168,'index-worker',88,'09:05'),proc(2480,1840,'canvas-mcp',136),
      proc(3064,1840,'notes-mcp',74),proc(3192,1840,'node',60,'09:06','other'),
      proc(4100,0,'relay',62,'09:00','shared'),proc(4176,4100,'atlas-mcp',84,'09:08','shared'),
      proc(4528,4100,'sync-agent',36,'09:09','shared')];
    const after=[{...before[1],rss:248},{...before[2],rss:96},{...before[3],rss:168,ppid:0},
      {...before[5],rss:54},before[6],{...before[7],rss:92},proc(4528,4100,'event-router',48,'09:44','shared'),
      proc(4912,4100,'task-runner',26,'09:45','other')];
    return {before:{captured:stamp('09:30'),processes:before},after:{captured:stamp('09:50'),processes:after},
      host:1840,session:'delta-07',tools:['atlas-mcp','canvas-mcp','notes-mcp']};
  }
  return {compare,parseSnapshot,example,describe,message,words,zonePattern,namePattern};
})();
if(typeof module!=='undefined') module.exports=Agave;
