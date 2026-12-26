'use strict';
// One implementation for the local page and the command line.
const Quilt = (() => {
  const MAX_COUNT=2000, MAX_FILE=4*1024**2, MAX_TOTAL=16*1024**2, MAX_META=2*1024**2;
  const MAX_PACK=40+MAX_META+MAX_TOTAL;
  const utf8=new TextEncoder();
  function check(ok,code='format'){
    if(!ok) throw Object.assign(new Error(code),{issue:code});
  }
  function segment(s){
    check(typeof s==='string' && s.length && utf8.encode(s).length<=255 &&
      !/[\p{Cc}\p{Cs}\p{Cf}\u2028\u2029\\/:*?"<>|\ufffd]|[. ]$/u.test(s) &&
      !/^(?:con|aux|nul|prn|clock\$|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])$/i.test(s.split('.')[0].trimEnd()) &&
      !/~\d+(?:\.|$)/.test(s),'path');
    return s;
  }
  const fold=p=>p.normalize('NFC').toUpperCase().toLowerCase().normalize('NFC');
  function checkPaths(paths,max=MAX_COUNT){
    const seen=new Map();
    let count=0;
    for(const p of paths){
      check(++count<=max,'limit');
      check(typeof p==='string' && p.length<=512 && p.split('/').length<=32,'path');
      let prefix='';
      for(const part of p.split('/')){
        prefix+=(prefix?'/':'')+segment(part);
        const key=fold(prefix), file=prefix===p;
        if(seen.has(key)) check(!file && seen.get(key)===prefix,'collision');
        else seen.set(key,file?null:prefix);
      }
    }
  }
  // Deliberately conservative name policy. Never inspect contents to infer a secret.
  function blocked(p){
    return p.split('/').some(part=>{
      const s=part.normalize('NFKC').toLowerCase();
      return /^(?:\.git|\.hg|\.svn|\.codex|\.claude|\.cursor|\.aider.*|\.history|\.chat|\.windsurf|\.ssh|\.gnupg|\.aws|\.azure|\.kube|\.docker|\.config|\.npmrc|\.yarnrc.*|\.netrc|_netrc|\.pypirc|\.git-credentials|\.env.*|\.direnv|\.venv|venv|node_modules|vendor|build|dist|out|target|bin|obj|coverage|\.cache|\.next|\.nuxt|\.turbo|__pycache__|\.gradle|\.idea|\.vscode|\.ds_store|thumbs\.db|kubeconfig|id_(rsa|ecdsa|ed25519|dsa).*)$/.test(s)
        || /(?:^|[._ -])(?:credentials?|firebase-adminsdk|adminsdk|passwords?|passwd|secrets?|tokens?|auth|api[-_]?keys?|private[-_]?keys?|service[-_]?account|oauth|cookies?|keystore)(?:[._ -]|$)/.test(s)
        || /\.(?:pem|key|p8|kdb|keystore|env|pfx|p12|asc|gpg|kdbx|jks|ppk|der|crt|lxq|zip|vsix|tar|gz|7z|rar)$/.test(s);
    });
  }
  function rootName(name){
    segment(name);check(!blocked(name),'filtered');return name;
  }
  function header(root,created,filtered){
    rootName(root);
    check(Number.isSafeInteger(created) && created>=0 && created<=8640000000000000);
    check(Number.isSafeInteger(filtered) && filtered>=0 && filtered<=100000,'limit');
  }
  function validate(entries){
    check(Array.isArray(entries) && entries.length<=MAX_COUNT,'limit');
    const paths=[];let sum=0, saved=0;
    for(const item of entries){
      check(Array.isArray(item) && item.length===2);
      const [p,n]=item;
      paths.push(p);
      if(n!==null){
        check(Number.isSafeInteger(n) && n>=0 && n<=MAX_FILE && (sum+=n)<=MAX_TOTAL,'limit');
        saved++;
      }
    }
    checkPaths(paths);
    for(const p of paths) check(!blocked(p),'filtered');
    check(saved>0,'selection');
    return sum;
  }
  async function hash(bytes){
    return new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes));
  }
  const same=(a,b)=>a.length===b.length && a.every((byte,i)=>byte===b[i]);
  async function encode({root,created,filtered,files}){
    header(root,created,filtered);
    const entries=Array.from(files,([p,b])=>{
      check(b===null || b instanceof Uint8Array);
      return [p,b===null?null:b.length];
    });
    const size=validate(entries);
    const meta=utf8.encode(JSON.stringify([root,created,filtered,entries]));
    check(meta.length<=MAX_META,'limit');
    const out=new Uint8Array(40+meta.length+size);
    out.set(utf8.encode('LXQ1'));
    new DataView(out.buffer).setUint32(36,meta.length,true);
    out.set(meta,40);
    let pos=40+meta.length;
    for(const b of files.values()) if(b!==null){out.set(b,pos);pos+=b.length}
    out.set(await hash(out.subarray(36)),4);
    return out;
  }
  async function decode(bytes){
    check(bytes instanceof Uint8Array && bytes.length>=40 && bytes.length<=MAX_PACK);
    check(same(bytes.subarray(0,4),utf8.encode('LXQ1')));
    const n=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(36,true);
    check(n<=MAX_META && 40+n<=bytes.length);
    check(same(bytes.subarray(4,36),await hash(bytes.subarray(36))));
    const raw=bytes.subarray(40,40+n);
    let meta;
    try{
      const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(raw);
      // Bound nesting and cardinality before allocating a parsed tree.
      let depth=0, commas=0, quoted=false;
      for(let i=0;i<text.length;i++){
        const c=text[i];
        if(quoted && c==='\\'){i++;continue}
        if(c==='"'){quoted=!quoted;continue}
        if(quoted)continue;
        if(c==='[')check(++depth<=3);
        if(c===']')check(--depth>=0);
        if(c===',')check(++commas<=MAX_COUNT*2+3);
        check(c!=='{' && c!=='}');
      }
      check(depth===0 && !quoted);
      meta=JSON.parse(text);
      check(Array.isArray(meta) && meta.length===4 && JSON.stringify(meta)===text);
    }catch{check(false)}
    const [root,created,filtered,entries]=meta;
    header(root,created,filtered);
    check(40+n+validate(entries)===bytes.length);
    const files=new Map();
    let pos=40+n;
    for(const [p,size] of entries){
      files.set(p,size===null?null:new Uint8Array(bytes.buffer,bytes.byteOffset+pos,size));
      if(size!==null)pos+=size;
    }
    return {root,created,filtered,files};
  }
  function compare(data,current){
    const paths=new Set([...data.files.keys(),...current.keys()]);
    checkPaths(paths,MAX_COUNT*2);
    return Array.from(paths).sort().map(path=>{
      const before=data.files.get(path), after=current.get(path);
      let status;
      if(before===undefined) status='added';
      else if(before===null) status='excluded';
      else if(after===undefined) status='deleted';
      else{
        check(after instanceof Uint8Array,'read');
        status=same(before,after)?'unchanged':'changed';
      }
      return {path,status,before:before?.length??null,
        after:after instanceof Uint8Array?after.length:after??null};
    });
  }
  function manifest(data,rows,selection,lang,afterFiltered=0){
    const zh=lang==='zh-CN';
    const labels=zh?{changed:'改动',deleted:'删除',added:'新增',excluded:'未纳入',unchanged:'未变'}:
      {changed:'Changed',deleted:'Deleted',added:'Added',excluded:'Excluded',unchanged:'Unchanged'};
    const selected=new Set(selection);
    return {format:'LXRewindQuilt/1',workspace:data.root,created:new Date(data.created).toISOString(),
      note:zh?'仅选中的改前原件保存于 originals/。请在新目录核对。仅凭差异无法判定修改者。':
        'Only selected originals go into originals/. Review in a new folder. Changes cannot identify the author.',
      filteredBefore:data.filtered,filteredAfter:afterFiltered,
      entries:rows.map(r=>({...r,label:labels[r.status],selected:selected.has(r.path)}))};
  }
  function recovery(data,rows,selection,lang,afterFiltered){
    check(selection.length>0,'selection');
    checkPaths(selection);
    const files=new Map();
    for(const p of selection){
      check(data.files.get(p) instanceof Uint8Array,'selection');
      files.set('originals/'+p,data.files.get(p));
    }
    const report=manifest(data,rows,selection,lang,afterFiltered);
    files.set('manifest.json',utf8.encode(JSON.stringify(report,null,2)+'\n'));
    return files;
  }
  return {MAX_COUNT,MAX_FILE,MAX_TOTAL,MAX_PACK,check,segment,rootName,fold,checkPaths,blocked,
    encode,decode,compare,recovery,manifest};
})();
if(typeof module==='object')module.exports=Quilt;
