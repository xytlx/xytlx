'use strict';
// One trusted project environment. All identities are relative and case sensitive.
const Rules = (() => {
  const primary = ['AGENTS.override.md','AGENTS.md'];
  const encoder = new TextEncoder();
  const fail = (code,path='') => { throw Object.assign(new Error(code),{path}); };
  const bytes = text => encoder.encode(text);
  const blank = text => /^\p{White_Space}*$/u.test(text);
  const join = (dir,name) => dir==='.' ? name : dir+'/'+name;
  const parent = p => p.includes('/') ? p.slice(0,p.lastIndexOf('/')) : '.';
  const last = p => p.slice(p.lastIndexOf('/')+1);
  const below = (dir,root) => root==='.' || dir===root || dir.startsWith(root+'/');
  const valid = part => !!part && !/^[.]{1,2}$|[\\/:\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(part)
    && !/[\ud800-\udfff]/u.test(part);

  function names(extra=[]) {
    if (!Array.isArray(extra) || extra.some(n=>typeof n!=='string'||!valid(n)||n==='.git')) fail('filename');
    return Array.from(new Set([...primary,...extra]));
  }
  function decode(data) {
    try { return new TextDecoder('utf-8',{ignoreBOM:true,fatal:true}).decode(data); }
    catch { fail('encoding'); }
  }
  function pathParts(input) {
    if (typeof input!=='string') fail('path');
    const parts=input.replaceAll('\\','/').split('/');
    if (parts.length>100 || input.length>4096 || !parts.every(valid)) fail('path',input);
    return parts;
  }
  function snapshot(rows) {
    if (!Array.isArray(rows)) fail('format');
    const dirs=new Set(['.']), markers=new Set(), files=new Map(), seen=new Set();
    let total=0;
    for (const row of rows) {
      if (!row || typeof row.path!=='string'||typeof row.text!=='string') fail('format');
      const folder=/[\\/]$/.test(row.path);
      const parts=pathParts(folder ? row.path.slice(0,-1) : row.path);
      const path=parts.join('/');
      if (seen.has(path)) fail('duplicate',path);
      seen.add(path);
      if ((folder && row.text!=='') || /[\ud800-\udfff]/u.test(row.text)) fail('format',path);
      let dir='.';
      for (let i=0;i<parts.length;i++) {
        if (parts[i]==='.git') { markers.add(dir); break; }
        dir=join(dir,parts[i]);
        if (i===parts.length-1 && !folder) {
          if (dirs.has(dir)) fail('duplicate',dir);
          total+=bytes(row.text).length;
          if (total>8388608) fail('large');
          files.set(dir,row.text);
        } else {
          if (files.has(dir)) fail('duplicate',dir);
          dirs.add(dir);
          if (dirs.size>10000) fail('many');
        }
      }
    }
    return {dirs,markers,files};
  }
  async function fromFiles(list,extra=[]) {
    const allow=new Set(names(extra)), locations=new Set(), markers=new Set(), rows=[];
    let total=0, top;
    for (const f of list) {
      const [folder,...parts]=f.webkitRelativePath.split('/');
      top??=folder;
      if (!folder || top!==folder || parts.length===0) fail('directory');
      const git=parts.indexOf('.git');
      if (git!==-1) {
        markers.add(parts.slice(0,git+1).join('/'));
        continue;
      }
      const name=parts.pop();
      if (parts.length) locations.add(parts.join('/')+'/');
      if (!allow.has(name)) continue;
      const path=[...parts,name].join('/');
      total+=f.size;
      if (total>8388608) fail('large',path);
      try { rows.push({path,text:decode(await f.arrayBuffer())}); }
      catch (e) { fail(e.message==='encoding'?'encoding':'read',path); }
    }
    if (!top) fail('directory');
    return snapshot(rows.concat([...locations,...markers].map(path=>({path,text:''}))));
  }

  function globalStep(g) {
    const entries=[g.override||'',g.base||''];
    const index=entries.findIndex(t=>!blank(t));
    const text=index<0?'':entries[index], size=bytes(text).length;
    return {global:true,dir:'',path:index<0?'':'global:'+primary[index],text,size,taken:size,
      status:index<0?'empty':'included',masked:index===0&&entries[1]?['global:'+primary[1]]:[],
      skipped:index===1&&entries[0].length>0,split:false};
  }
  function trace(s,cwd,{root:mode='auto',cap=32768,fallback=[],global=null}={}) {
    if (!s.dirs.has(cwd)) fail('directory');
    if (!Number.isSafeInteger(cap)||cap<0) fail('cap');
    const order=names(fallback);
    let lineage=[cwd];
    while (lineage[0]!=='.') lineage.unshift(parent(lineage[0]));
    const marker=lineage.slice().reverse().find(d=>s.markers.has(d));
    const root=mode==='auto' ? marker||cwd : mode==='cwd' ? cwd : mode.slice(6);
    if (!lineage.includes(root)) fail('outside',cwd);
    let used=0;
    const steps=global?[globalStep(global)]:[];
    for (const dir of lineage.slice(lineage.indexOf(root))) {
      const [path,...masked]=order.map(n=>join(dir,n)).filter(p=>s.files.has(p));
      const step={dir,path,masked,text:'',size:0,taken:0,status:'missing',split:false};
      steps.push(step);
      if (!path) continue;
      const data=bytes(s.files.get(path));
      step.size=data.length;
      if (used===cap) { step.status='limit'; continue; }
      step.taken=Math.min(data.length,cap-used);
      const cut=step.taken<data.length;
      step.split=cut && (data[step.taken]&192)===128;
      const prefix=new TextDecoder('utf-8',{ignoreBOM:true}).decode(data.subarray(0,step.taken));
      // Discovery has already selected this path. Skipping whitespace cannot unmask its peers.
      if (blank(prefix)) { step.status='empty'; continue; }
      step.text=prefix;
      step.status=cut?'cut':'included';
      used+=step.taken;
    }
    const active=steps.filter(t=>t.text);
    return {cwd,root,mode,noMarker:mode==='auto'&&!marker,cap,used,steps,active,
      text:active.map(t=>t.text).join('\n\n')};
  }

  function compare(a,b) {
    const paths=r=>r.active.map(t=>t.path);
    const x=paths(a),y=paths(b);
    return {common:x.filter(p=>y.includes(p)),onlyA:x.filter(p=>!y.includes(p)),onlyB:y.filter(p=>!x.includes(p))};
  }
  function report(r,lang) {
    const zh=lang==='zh-CN';
    const states=zh?{limit:'额度耗尽',empty:'空内容',cut:'截断',included:'已纳入'}:
      {limit:'Budget exhausted',empty:'Empty',cut:'Truncated',included:'Included'};
    const lines=['LXScopeNacre 0.1.1', (zh?'工作目录  ':'Working folder  ')+r.cwd,
      (zh?'项目根  ':'Project root  ')+r.root,
      (zh?'项目字节  ':'Project bytes  ')+r.used+' / '+r.cap,
      zh?'全局层和分隔符不计入。仅供预演，不判定语义冲突。':'Excludes global text and separators. Rehearsal only. No semantic checks.',
      '',zh?'来源与字节范围（起点计入，终点不计入）':'Sources and byte ranges (end exclusive)'];
    let offset=0;
    for (const t of r.steps) {
      if (!t.path) continue;
      let line=states[t.status]+'  '+t.path+'  [0, '+t.taken+') / '+t.size+' B';
      if (t.text) {
        const end=offset+bytes(t.text).length;
        line+=(zh?'  合并后 ':'  merged ')+'['+offset+', '+end+')';
        offset=end+2;
      }
      if (t.split) line+=zh?'  切入 UTF-8 字符，显示为 �':'  split UTF-8 sequence shown as �';
      lines.push(line);
    }
    lines.push('',zh?'合并原文':'Merged text','',r.text);
    return lines.join('\n');
  }
  return {snapshot,trace,compare,report,names,fromFiles,decode,bytes,join,parent,last,below};
})();
if (typeof module!=='undefined') module.exports=Rules;
