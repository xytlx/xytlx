'use strict';
// This module is also inlined into the offline page.
const Sedge = (() => {
  const levels = ['low','medium','high','critical'];
  const obj = (properties, required = Object.keys(properties)) =>
    ({type:'object',properties,required,additionalProperties:false});
  const list = (items,maxItems,minItems=0,uniqueItems=false) =>
    ({type:'array',items,maxItems,minItems,uniqueItems});
  const int = (maximum,minimum=1) => ({type:'integer',minimum,maximum});
  const str = (maxLength,pattern='\\S') => ({type:'string',maxLength,minLength:1,pattern});
  const id = str(48,'^[a-zA-Z0-9_-]+$');
  const file = str(240,'^(?!/)(?!.*(?:^|/)\\.{1,2}(?:/|$))(?!.*//)[^\\\\:\\x00-\\x1f]+(?<!/)$');
  const files = list(file,300,1,true);
  const finding = obj({id,file,start:int(10000000),end:int(10000000),rule:str(80),
    summary:str(300),severity:{type:'string',enum:levels},evidence:str(2000)});
  const round = obj({name:str(80),reviewed:files,findings:list(finding,600)});
  const goals = obj({coverage:int(300),distinct:int(600,0),maxRounds:int(50),quiet:int(50,0)},[]);
  const decision = obj({ids:list(id,600,1,true),status:{type:'string',enum:['pending','keep','exclude']}});
  const schema = obj({files,rounds:list(round,50),goals,decisions:list(decision,600)},['files','rounds']);
  const pair = (lang,en,zh) => lang === 'zh-CN' ? zh : en;
  function validate(session,lang) {
    function check(ok,at,en,zh) {
      if (!ok) throw new Error(pair(lang,'Invalid ','无效字段 ')+at+' · '+pair(lang,en,zh));
    }
    function walk(v,s,p) {
      if(s.type==='object') {
        check(v && typeof v==='object' && !Array.isArray(v),p,'Expected an object','需要对象');
        check(Object.keys(v).every(k=>Object.hasOwn(s.properties,k)),p,'Remove unknown fields','请移除未知字段');
        for(const [k,sub] of Object.entries(s.properties)) {
          if(Object.hasOwn(v,k) || s.required.includes(k)) walk(v[k],sub,p+'.'+k);
        }
      } else if(s.type==='array') {
        const range=s.minItems+'–'+s.maxItems;
        check(Array.isArray(v) && v.length>=s.minItems && v.length<=s.maxItems,p,
          'Expected list of '+range,'列表长度应为 '+range);
        if(s.uniqueItems)check(new Set(v).size===v.length,p,'Remove duplicates','请去掉重复项');
        v.forEach((item,i)=>walk(item,s.items,p+'['+i+']'));
      } else if(s.type==='integer') {
        const range=s.minimum+'–'+s.maximum;
        check(Number.isInteger(v) && v>=s.minimum && v<=s.maximum,p,'Enter integer '+range,'请输入整数 '+range);
      } else if(s.enum) {
        check(s.enum.includes(v),p,'Choose '+s.enum.join(' / '),'请选择 '+s.enum.join(' / '));
      } else {
        check(typeof v==='string' && v.trim() && [...v].length<=s.maxLength &&
          !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(v),p,
          'Enter text up to '+s.maxLength+' characters','请输入文本，最多 '+s.maxLength+' 字符');
        check(new RegExp(s.pattern,'u').test(v) && (s!==file || v===v.trim()),p,
          s===file?'Use a relative path with forward slashes':'Use letters, digits, _ or -',
          s===file?'请用正斜线分隔的相对路径':'请用英文字母、数字、_ 或 -');
      }
    }
    walk(session,schema,'session');
    const inventory=new Set(session.files), ids=new Set();
    check((session.goals?.coverage??1)<=inventory.size,'goals.coverage','Exceeds inventory','超过文件总数');
    session.rounds.forEach((r,i)=>{
      const seen=new Set(r.reviewed), at='rounds['+i+']';
      check(r.reviewed.every(f=>inventory.has(f)),at+'.reviewed','Use files from inventory','文件必须在清单内');
      r.findings.forEach((f,j)=>{
        const here=at+'.findings['+j+']';
        check(!ids.has(f.id),here+'.id','Give each occurrence a unique ID','每条证据需要独立编号');
        ids.add(f.id);
        check(ids.size<=600,here,'Maximum 600 occurrences','最多 600 条证据');
        check(f.end>=f.start,here+'.end','End precedes start','末行不能早于起始行');
        check(seen.has(f.file),here+'.file','Include file in reviewed','请将文件列入本轮 reviewed');
      });
    });
    for(const d of session.decisions||[]) for(const key of d.ids)
      check(ids.delete(key),'decisions.ids','Unknown or repeated ID','证据编号未知或重复');
  }
  const keyFor = f => JSON.stringify([f.file,f.start,f.end,f.rule,
    f.summary.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase()]);
  function review(session, lang='en') {
    validate(session,lang);
    const {files,rounds,decisions=[]}=session;
    const goals={coverage:files.length,distinct:0,maxRounds:6,quiet:2,...session.goals};
    const coverage=new Map(files.map(file=>[file,[]]));
    const timeline=[], rows=[];
    rounds.forEach((r,i)=>{
      for(const f of r.reviewed) coverage.get(f).push(i+1);
      for(const f of r.findings)rows.push({...f,round:i+1});
      timeline.push({name:r.name,reviewed:r.reviewed.length,count:r.findings.length,added:0});
    });
    // Explicit partitions take precedence. New evidence joins only unambiguous keys.
    const manual=new Map(), owners=new Map(), buckets=new Map();
    for(const d of decisions)for(const id of d.ids)manual.set(id,d);
    for(const f of rows)if(manual.has(f.id)){
      const k=keyFor(f), d=manual.get(f.id);
      if(!owners.has(k))owners.set(k,d);
      else if(owners.get(k)!==d)owners.set(k,null);
    }
    for(const f of rows){
      const k=keyFor(f), bucket=manual.get(f.id)||owners.get(k)||k;
      if(!buckets.has(bucket))buckets.set(bucket,{id:f.id,status:bucket.status||'pending',
        severity:f.severity,overlap:false,occurrences:[]});
      const g=buckets.get(bucket);
      g.occurrences.push(f);
      if(levels.indexOf(f.severity)>levels.indexOf(g.severity))g.severity=f.severity;
    }
    const groups=[...buckets.values()];
    let distinct=0;
    for(const g of groups) {
      if(g.status!=='exclude'){
        timeline[g.occurrences[0].round-1].added++;
        distinct++;
      }
    }
    // At most 600 occurrences. Compare intervals, including evidence from manual merges.
    const entries=groups.flatMap(g=>g.occurrences.map(f=>({g,f})));
    entries.forEach(({g,f},i)=>{
      for(let j=0;j<i;j++){
        const {g:h,f:t}=entries[j];
        if(g!==h && f.file===t.file && f.start<=t.end && t.start<=f.end)g.overlap=h.overlap=true;
      }
    });
    const visits=Array.from(coverage,([file,rounds])=>({file,rounds}));
    const uncovered=visits.filter(v=>!v.rounds.length).map(v=>v.file);
    const covered=files.length-uncovered.length;
    let quiet=0;
    for(const r of timeline)quiet=r.added?0:quiet+1;
    const gaps={coverage:Math.max(0,goals.coverage-covered),distinct:Math.max(0,goals.distinct-distinct)};
    const reason=!gaps.coverage && !gaps.distinct?'goals':rounds.length>=goals.maxRounds?'limit':
      goals.quiet && quiet>=goals.quiet?'quiet':'continue';
    const stop=reason!=='continue', least=Math.min(...visits.map(v=>v.rounds.length));
    const next={stop,reason,round:stop?null:rounds.length+1,
      files:stop?[]:visits.filter(v=>v.rounds.length===least).map(v=>v.file)};
    return {goals,groups,timeline,visits,covered,uncovered,distinct,quiet,gaps,next};
  }
  const terms={
    goals:['Both targets met','两项目标均已达到'],limit:['Round limit reached','已到轮次上限'],
    quiet:['No new findings for the selected interval','连续无新增已达上限'],continue:['Continue reviewing','继续复核'],
    keep:['Kept','已保留'],pending:['Pending','待确认'],exclude:['Excluded','已排除'],
    low:['Low','低'],medium:['Medium','中'],high:['High','高'],critical:['Critical','严重']
  };
  const term=(key,lang)=>pair(lang,...terms[key]);
  const location=f=>f.file+':'+f.start+(f.end===f.start?'':'–'+f.end);
  function markdown(r,lang='en') {
    const t=(en,zh)=>pair(lang,en,zh);
    const safe=s=>s.replace(/\s+/gu,' ').replace(/[&<>\\*_~[\]#|\x60!]/gu,c=>'&#'+c.charCodeAt(0)+';');
    const lines=['# LXReviewSedge', '', '## '+term(r.next.reason,lang),'',
      t('Files reviewed','已审文件')+' '+r.covered+'/'+r.goals.coverage+' · '+t('Distinct','不同发现')+' '+r.distinct+'/'+r.goals.distinct,
      t('Rounds','轮次')+' '+r.timeline.length+'/'+r.goals.maxRounds+' · '+t('Quiet rounds','连续无新增')+' '+r.quiet+'/'+(r.goals.quiet||t('Off','关闭')),
      '',t('Uncovered','未覆盖')+' · '+(r.uncovered.map(safe).join(', ')||'—'),
      '',t('Next files','下轮文件')+' · '+(r.next.files.map(safe).join(', ')||'—')];
    for(const excluded of [false,true]){
      lines.push('','## '+(excluded?term('exclude',lang):t('Review checklist','复核清单')),'');
      for(const g of r.groups.filter(g=>(g.status==='exclude')===excluded)){
        lines.push((excluded?'- ':'- [ ] ')+term(g.status,lang)+' · '+term(g.severity,lang)+' · '+safe(g.occurrences[0].summary));
        for(const f of g.occurrences)lines.push('  - R'+f.round+' '+safe(r.timeline[f.round-1].name)+' · '+safe(f.id)+' · '+
          safe(location(f))+' · '+safe(f.rule)+' · '+term(f.severity,lang)+' · '+safe(f.summary)+' — '+safe(f.evidence));
      }
    }
    return lines.join('\n')+'\n';
  }
  return {review,markdown,schema,location,term};
})();
if(typeof module!=='undefined')module.exports=Sedge;
