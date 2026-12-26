'use strict';
const fs=require('node:fs');
const path=require('node:path');
const q=require('./core.js');
const messages=require('./messages.json');
const {check}=q;
const win=process.platform==='win32';
const language=value=>value==='zh-CN'?'zh-CN':'en';
let lang=language(process.env.LXREWINDQUILT_LANG);

function parse(argv){
  const opt={files:[]}, used=new Set();
  for(let i=0;i<argv.length;i++){
    const a=argv[i];
    check(a==='--file'||!used.has(a),'args');
    used.add(a);
    if(a==='--help')opt.help=true;
    else if(['capture','compare','recover'].includes(a)){
      check(!opt.action,'args');opt.action=a;
    }else if(a==='--all')opt.all=true;
    else{
      const v=argv[++i];
      check(v && !v.startsWith('--'),'args');
      if(a==='--lang') lang=language(v);
      else if(a==='--file') opt.files.push(v);
      else if(['--out','--workspace','--pack'].includes(a)) opt[a.slice(2)]=v;
      else check(false,'args');
    }
  }
  if(opt.help)return opt;
  const selection=opt.action!=='compare';
  check(opt.action && opt.workspace && !!opt.pack===(opt.action!=='capture') &&
      !!opt.out===selection && Number(!!opt.all)+Number(opt.files.length>0)===Number(selection),'args');
  q.checkPaths(opt.files);
  return opt;
}

// Validate before resolution so aliasing via "..", drive-relative or device paths is rejected.
function local(raw){
  check(!/^[\\/]{2}|^[a-z]:(?![\\/])/i.test(raw),'path');
  if(!win)check(!raw.includes('\\'),'path');
  const rest=raw.slice(path.parse(raw).root.length);
  for(const part of rest.split(path.sep==='/'?/\//:/[\\/]/)){
    if(part && part!=='.') q.segment(part);
  }
  const abs=path.resolve(raw);
  check(abs!==path.parse(abs).root,'path');
  const parts=abs.slice(path.parse(abs).root.length).split(path.sep);
  for(const part of parts){
    // Refuse direct entry through a private parent, even when the leaf looks ordinary.
    check(!/^(?:\.git|\.hg|\.svn|\.ssh|\.gnupg|\.aws|\.azure|\.kube|\.codex|\.claude|\.cursor|\.chat|\.history|\.env.*|node_modules)$/i.test(part),'filtered');
  }
  return abs;
}
function regular(p,dir=false){
  const s=fs.lstatSync(p,{bigint:true});
  check(!s.isSymbolicLink() && (dir?s.isDirectory():s.isFile() && s.nlink===1n),'link');
  return s;
}
function directory(p){
  const root=path.parse(p).root;
  let cur=root;
  for(const part of p.slice(root.length).split(path.sep).filter(Boolean)){
    q.segment(part);
    cur=path.join(cur,part);
    regular(cur,true);
  }
  const real=fs.realpathSync.native(p);
  check((win?q.fold(real)===q.fold(p):real===p),'link');
  return real;
}
function separate(work,raw,fresh){
  const abs=local(raw), base=path.basename(abs);
  q.segment(base);
  const parent=directory(path.dirname(abs));
  const target=path.join(parent,base);
  const a=q.fold(work), b=q.fold(target);
  check(a!==b && !b.startsWith(a+path.sep) && !a.startsWith(b+path.sep),'outside');
  if(fresh){
    check(!fs.lstatSync(target,{throwIfNoEntry:false}),'exists');
    // Avoid same-name output even on a case-sensitive host.
    for(const item of fs.readdirSync(parent))check(q.fold(item)!==q.fold(base),'exists');
  }
  return target;
}
function read(p,limit){
  directory(path.dirname(p));
  const before=regular(p);
  check(before.size<=BigInt(limit),'limit');
  const fd=fs.openSync(p,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
  try{
    function stable(){
      const s=fs.fstatSync(fd,{bigint:true});
      check(s.isFile() && s.nlink===1n && s.ino===before.ino && s.dev===before.dev &&
        s.size===before.size && s.mtimeNs===before.mtimeNs,'read');
    }
    stable();
    const b=new Uint8Array(Number(before.size));
    for(let i=0;i<b.length;){
      const got=fs.readSync(fd,b,i,b.length-i,i);
      check(got>0,'read');i+=got;
    }
    stable();
    return b;
  }finally{fs.closeSync(fd)}
}
function scan(work){
  const items=new Map();
  let filtered=0,visited=0;
  function visit(dir,prefix){
    const handle=fs.opendirSync(dir);
    try{
      for(let e;(e=handle.readSync());){
        check(++visited<=100000,'limit');
        const name=q.segment(e.name), rel=prefix+name;
        if(q.blocked(name)){filtered++;continue}
        q.checkPaths([rel]);
        const p=path.join(dir,name);
        if(e.isDirectory()){
          directory(p);visit(p,rel+'/');
        }else{
          const st=regular(p);
          items.set(rel,Number(st.size));
          check(items.size<=q.MAX_COUNT,'limit');
        }
      }
    }finally{handle.closeSync()}
  }
  visit(work,'');q.checkPaths(items.keys());
  return {items,filtered};
}
function collect(work,items,chosen,capture){
  let total=0;
  const files=new Map();
  for(const [p,n] of items){
    if(!chosen.has(p)){files.set(p,capture?null:n);continue}
    check(n<=q.MAX_FILE && (total+=n)<=q.MAX_TOTAL,'limit');
    const bytes=read(path.join(work,...p.split('/')),n);
    check(bytes.length===n,'read');
    files.set(p,bytes);
  }
  return files;
}
function writeNew(dest,bytes){
  directory(path.dirname(dest));
  fs.writeFileSync(dest,bytes,{flag:'wx',mode:0o600});
}
function output(target,files){
  const created=new Set();
  fs.mkdirSync(target,{mode:0o700});
  for(const [name,bytes] of files){
    const parts=name.split('/');
    const leaf=parts.pop();
    let current=target;
    for(const part of parts){
      directory(current);
      current=path.join(current,part);
      if(!created.has(current)){
        fs.mkdirSync(current,{mode:0o700});created.add(current);
      }
    }
    writeNew(path.join(current,leaf),bytes);
  }
}

async function main(){
  const o=parse(process.argv.slice(2)), msg=messages[lang];
  if(o.help){console.log(msg.help);return}
  const work=directory(local(o.workspace)), root=q.rootName(path.basename(work));
  const target=o.out && separate(work,o.out,true);
  if(o.action==='capture'){
    check(/\.lxq$/i.test(target),'args');
    const {items,filtered}=scan(work);
    const chosen=new Set(o.all?items.keys():o.files);
    for(const p of chosen)check(items.has(p),'selection');
    const bytes=await q.encode({root,created:Date.now(),filtered,files:collect(work,items,chosen,true)});
    writeNew(target,bytes);console.log(msg.saved,chosen.size);
    return;
  }
  const source=separate(work,o.pack,false);
  check(/\.lxq$/i.test(source),'args');
  const data=await q.decode(read(source,q.MAX_PACK));
  check(root===data.root,'root');
  const {items,filtered}=scan(work);
  const originals=new Set(Array.from(data.files).filter(([,b])=>b!==null).map(([p])=>p));
  const rows=q.compare(data,collect(work,items,originals,false));
  if(o.action==='compare'){
    console.log(JSON.stringify(q.manifest(data,rows,[],lang,filtered),null,2));
  }else{
    const selected=o.all?[...originals]:o.files;
    const files=q.recovery(data,rows,selected,lang,filtered);
    output(target,files);console.log(msg.exported,selected.length);
  }
}
main().catch(e=>{
  console.error(messages[lang][e.issue] || messages[lang].io);
  process.exitCode=1;
});
