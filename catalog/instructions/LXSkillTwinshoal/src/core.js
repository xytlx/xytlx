'use strict';
const Twin = (() => {
  const utf8 = new TextEncoder();
  const fail = code => { throw new Error(code); };
  const fold = name => name.normalize('NFKC').toUpperCase().toLowerCase();
  const equal = (a,b) => a.length===b.length && a.every((v,i)=>v===b[i]);
  const leaf = path => path.split('/').pop();
  const parent = path => path.split('/').slice(0,-1).join('/');
  const limit = 32*1024*1024;

  function safe(path, entry={}) {
    if (entry.link || entry.isSymbolicLink || entry.symlink || entry.target ||
        /link|junction|reparse/i.test([entry.type,entry.kind].join()) ||
        (entry.mode & 0o170000)===0o120000 || entry.nlink>1) fail('link');
    if (!path || typeof path!=='string' || path.length>480 || path.split('/').length>40) fail('unsafe');
    for (const raw of path.split('/')) {
      const name=fold(raw);
      if (!name || name.trim()!==name || name.endsWith('.') || utf8.encode(raw).length>240 ||
          /[\p{Cc}\p{Cf}\p{Cs}\\/:*?"<>|]/u.test(name) ||
          /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9]|conin\$|conout\$) *(?:\.|$)/i.test(name)) fail('unsafe');
      if (/\.(lnk|url|webloc|alias|desktop|symlink|library-ms|scf|website)$/.test(name)) fail('link');
      if (name.startsWith('.') || /(?:^|[._ -])(credentials?|private|secrets?|tokens?|passwords?|passwd|auth|logins?|cookies?|api[-_]?keys?|id_rsa|id_ed25519|keychain|session|wallet|私密|凭据|密码|私钥|令牌|密钥)(?:[._ -]|$)/.test(name) ||
          /^(node_modules|__pycache__|thumbs.db|desktop.ini|authorized_keys)$|\.(key|pem|p12|pfx|jks|kdbx|ppk|db|sqlite3?|exe|dll|com|msi|rar|zip|gz|7z|tar)$/.test(name)) fail('private');
    }
    return path;
  }

  // Check every prefix, not just complete file names, on case-insensitive disks.
  function registry(){
    const seen=new Map();
    return (path,entry)=>{
      safe(path,entry);
      const parts=path.split('/');
      for (let i=1; i<=parts.length; i++){
        const part=parts.slice(0,i).join('/'), k=fold(part), dir=i<parts.length;
        if(seen.has(k) && (!dir || seen.get(k)!==part)) fail('collision');
        seen.set(k,dir?part:null);
      }
    };
  }
  function decode(bytes, manifest=false){
    let enc='UTF-8', text;
    if(bytes[0]===255 && bytes[1]===254) enc='UTF-16LE';
    else if(bytes[0]===254 && bytes[1]===255) enc='UTF-16BE';
    else if(bytes[0]===239 && bytes[1]===187 && bytes[2]===191) enc='UTF-8 BOM';
    try {
      text=new TextDecoder(enc.split(' ')[0],{fatal:true}).decode(bytes);
      if(text.includes('\0')) text=undefined;
    } catch { text=undefined; }
    if(text===undefined){
      if(manifest) fail('encoding');
      enc='binary';
    }
    const probe=text ?? new TextDecoder('latin1').decode(bytes).replaceAll('\0','');
    if(/\bbearer[ \t]+[\w.+/=-]{16,}|(?:密码|密钥|私钥|令牌)[\s"']*[:=：]\s*\S/i.test(probe)) fail('private');
    if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:["']?\b(?:passw(?:or)?d|api[_-]?key|access[_-]?token|client[_-]?secret|auth[_-]?token|secret|token)["']?\s*[:=]\s*["']?[^\s"']+)|\b(?:gh[pousr]_|github_pat_|sk-|AKIA)[\w-]{12,}|authorization\s*:\s*bearer\s+\S+|:\/\/[^/\s:@]+:[^/\s@]+@/i.test(probe)) fail('private');
    if(bytes.length>100 && bytes[0]===76 && bytes[1]===0 && bytes[4]===1 && bytes[5]===20 && bytes[6]===2) fail('link');
    return {enc,text};
  }
  function metadata(text,folder) {
    const header=text.replace(/\r\n?/g,'\n').match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/)?.[1] || '';
    const field=regex=>(header.match(regex)?.[1]||'').replace(/[ \t]+#.*$/,'').trim().replace(/^(['"])(.*)\1$/,'$2');
    const name=field(/^name:[ \t]*(.*)$/m);
    const version=field(/^[ \t]*version:[ \t]*(.*)$/m) || field(/^metadata:.*?[{, ]version:[ \t]*([^,}]+)/m);
    if(name.length>120 || /[\p{Cc}\p{Cf}]/u.test(name+version) || version.length>80) fail('unsafe');
    return {name:name || leaf(folder),version,fallback:!name};
  }
  function validate(files) {
    if(files.length>2000) fail('limit');
    const add=registry();
    let bytes=0;
    for(const f of files){
      add(f.path,f);
      const size=f.bytes?.length ?? f.size;
      if(!Number.isSafeInteger(size) || size<0 || size>8*1024*1024 || (bytes+=size)>limit) fail('limit');
    }
  }
  function scan(files,root='skill'){
    validate(files);
    safe(root);
    const roots=new Map();
    for(const file of files){
      if(leaf(file.path)!=='SKILL.md') continue;
      const at=parent(file.path), folder=at || root;
      const {text}=decode(file.bytes,true);
      roots.set(at,{...metadata(text,folder),folder,files:[]});
    }
    if(!roots.size) fail('empty');
    if(roots.size>400) fail('limit');
    for(const f of files){
      let folder=parent(f.path);
      while(folder && !roots.has(folder)) folder=parent(folder);
      const owner=roots.get(folder);
      if(!owner) continue;
      const path=f.path.slice(folder?folder.length+1:0);
      const {enc}=decode(f.bytes);
      owner.files.push({path,bytes:f.bytes,enc});
    }
    for(const s of roots.values()) s.files.sort((a,b)=>a.path===b.path?0:a.path==='SKILL.md'?-1:b.path==='SKILL.md'?1:a.path.localeCompare(b.path));
    return [...roots.values()];
  }

  function index(list,key){
    const groups=new Map();
    for(const item of list){
      const k=fold(item[key]);
      if(!groups.has(k)) groups.set(k,[]);
      groups.get(k).push(item);
    }
    return groups;
  }
  function filePairs(a,b){
    const left=index(a?.files||[],'path'),right=index(b?.files||[],'path');
    return Array.from(new Set([...left.keys(),...right.keys()]),key=>{
      const l=left.get(key)?.[0], r=right.get(key)?.[0];
      const same=!!(l && r && l.path===r.path && equal(l.bytes,r.bytes));
      return {l,r,same};
    });
  }
  function compare(left,right,base=[]){
    const [a,b,c]=[left,right,base].map(side=>index(side,'name'));
    const rows=[];
    for (const key of new Set([...a.keys(),...b.keys()])){
      const ls=a.get(key)||[], rs=b.get(key)||[], bs=c.get(key)||[];
      const duplicate=ls.length>1 || rs.length>1;
      // Never guess which same-name copy to overwrite in an ambiguous group.
      const pairs=duplicate?[...ls.map(l=>[l,null]),...rs.map(r=>[null,r])]:[[ls[0],rs[0]]];
      for(const [l,r] of pairs){
        const files=filePairs(l,r), changes=files.filter(x=>!x.same);
        const casing=!!(l && r && (l.name!==r.name ||
          (fold(leaf(l.folder))===fold(leaf(r.folder)) && leaf(l.folder)!==leaf(r.folder)) ||
          changes.some(x=>x.l && x.r && x.l.path!==x.r.path)));
        const version=!!(l && r && l.version!==r.version);
        const encoding=changes.some(x=>x.l && x.r && x.l.enc!==x.r.enc);
        const status=duplicate?'duplicate':!r?'leftOnly':!l?'rightOnly':casing?'casing':!changes.length?'same':version?'version':encoding?'encoding':'changed';
        const parallel=ls.length===1 && rs.length===1 && bs.length===1 && changes.length ?
          [l,r].every(s=>filePairs(s,bs[0]).some(x=>!x.same)):null;
        rows.push({id:rows.length,name:(l||r).name,l,r,files,changes,casing,version,encoding,status,duplicate,parallel});
      }
    }
    const targets=new Map();
    for(const skill of [...left,...right]){
      const key=fold(leaf(skill.folder));
      if(!targets.has(key)) targets.set(key,new Set());
      targets.get(key).add(fold(skill.name));
    }
    for(const row of rows){
      row.folderConflict=[row.l,row.r].some(s=>s && targets.get(fold(leaf(s.folder))).size>1);
      if(row.folderConflict && row.status!=='same') row.status='duplicate';
    }
    return rows;
  }

  function plan(rows,picks) {
    const routes=[];
    for(const row of rows){
      const choice=picks[row.id];
      if(!choice || choice==='skip' || row.status==='same') continue;
      if(!['left','right','both'].includes(choice) || (!row.l && choice!=='right') || (!row.r && choice!=='left')) fail('choice');
      for(const side of choice==='both'?['left','right']:[choice]){
        const [skill,other,to]=side==='left'?[row.l,row.r,'right']:[row.r,row.l,'left'];
        const replace=!!other && choice!=='both';
        const dir='to-'+to+'/'+String(row.id+1).padStart(3,'0')+'/'+leaf(skill.folder);
        routes.push({to,side,dir,skill,replace,target:replace?other.folder:leaf(skill.folder),
          review:row.duplicate || row.folderConflict || choice==='both' || row.casing,
          lost:replace?row.files.filter(p=>side==='left'?!p.l:!p.r).map(p=>(p.l||p.r).path):[]});
      }
    }
    return routes;
  }

  // Store-only ZIP, UTF-8 names, fixed DOS date, no external attributes or permissions.
  const table=Uint32Array.from({length:256},(_,v)=>{
    for(let i=0;i<8;i++) v=(v>>>1)^((v&1)?0xedb88320:0);
    return v;
  });
  function crc(bytes){
    let value=-1;
    for(const v of bytes) value=table[(value^v)&255]^(value>>>8);
    return (value^-1)>>>0;
  }
  function record(...fields){
    const data=new Uint8Array(fields.reduce((sum,f)=>sum+(Array.isArray(f)?4:2),0));
    const view=new DataView(data.buffer);
    let i=0;
    for(const field of fields){
      if(Array.isArray(field)){view.setUint32(i,field[0],true);i+=4;}
      else {view.setUint16(i,field,true);i+=2;}
    }
    return data;
  }
  function archive(routes,notes){
    if(!routes.length) fail('choice');
    const add=registry(), locals=[], central=[];
    let offset=0,count=0;
    function store(path,bytes){
      add(path);
      const name=utf8.encode(path);
      const common=[20,2048,0,0,33,[crc(bytes)],[bytes.length],[bytes.length],name.length,0];
      const header=record([0x04034b50],...common);
      locals.push(header,name,bytes);
      central.push(record([0x02014b50],20,...common,0,0,0,[0],[offset]),name);
      offset+=header.length+name.length+bytes.length;
      count++;
    }
    store('ROUTES.txt',utf8.encode(notes));
    for(const r of routes) for(const f of r.skill.files) store(r.dir+'/'+f.path,f.bytes);
    const length=central.reduce((n,v)=>n+v.length,0);
    const end=record([0x06054b50],0,0,count,count,[length],[offset],0);
    const result=new Uint8Array(offset+length+end.length);
    let i=0;
    for(const data of [...locals,...central,end]) {result.set(data,i);i+=data.length;}
    return result;
  }
  return {scan,compare,plan,archive,safe,validate,decode};
})();
if(typeof module!=='undefined') module.exports=Twin;
