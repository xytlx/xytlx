'use strict';
// Git matches glob wildcards against bytes. No user-supplied regular expressions.
const encoder = new TextEncoder();
const bytes = s => Array.from(encoder.encode(s));
const depth = file => file.split('/').length-1;
const base = file => file.slice(0,-10);
const plain = x => !!x && typeof x==='object' && !Array.isArray(x);
const shape = (x,keys) => plain(x) && Object.keys(x).every(k=>keys.includes(k));
const validString = s => typeof s==='string' && !/[\uD800-\uDFFF]/u.test(s);

function validPath(s) {
  if(!validString(s) || !s || s.length>240 || /[\\:\x00-\x1f\x7f]/.test(s))return false;
  const pieces=s.replace(/\/$/,'').split('/');
  return pieces.length<=20 && pieces.every(v=>v && v!=='.' && v!=='..' && !/^\.git$/i.test(v));
}

function tokens(segment,bad) {
  const chars=bytes(segment), out=[];
  let i=0;
  function literal(){
    if(chars[i]===92)i++;
    if(i>=chars.length)bad();
    return chars[i++];
  }
  while(i<chars.length){
    const c=chars[i];
    if(c===42){
      if(out.at(-1)!=='*')out.push('*');
      i++;
    }else if(c===63){out.push('?');i++;}
    else if(c===91){
      i++;
      const neg=chars[i]===33 || chars[i]===94;
      if(neg)i++;
      const set=new Set();
      while(i<chars.length && (chars[i]!==93 || !set.size)){
        if(chars[i]===91 && chars[i+1]===58)bad();
        const start=literal();
        let end=start;
        if(chars[i]===45 && chars[i+1]!==93){
          i++;
          end=literal();
        }
        if(end<start || end>=128)bad();
        for(let n=start;n<=end;n++)set.add(n);
      }
      if(chars[i++]!==93 || !set.size)bad();
      out.push({set,neg});
    }else out.push(literal());
  }
  return out;
}
function compile(file,line,raw,fail){
  const bad=()=>fail('Unsupported pattern. Check brackets, escapes and slashes.',
    '不支持该规则，请检查字符集、转义和斜杠。',file+':'+line+' · ');
  let s=raw;
  if(!s || s.startsWith('#'))return null;
  while(s.endsWith(' ')){
    let i=s.length-2;
    while(s[i]==='\\')i--;
    if((s.length-2-i)%2)break;
    s=s.slice(0,-1);
  }
  const negate=s.startsWith('!');
  if(negate)s=s.slice(1);
  const dir=s.endsWith('/');
  if(dir)s=s.slice(0,-1);
  if(!s)return null;
  const local=s.includes('/');
  if(s.startsWith('/'))s=s.slice(1);
  const parts=s.split('/');
  if(parts.some(x=>!x))bad();
  return {file,line,raw,negate,dir,local,base:base(file),offset:depth(file),
    parts:parts.map(x=>x==='**' && local?null:tokens(x,bad))};
}
function matchesPart(pattern,value,tick){
  let i=0,j=0,star=-1,retry=0;
  while(j<value.length){
    tick();
    const t=pattern[i];
    if(t==='*'){star=i++;retry=j;}
    else if(t==='?' || t===value[j] || (typeof t==='object' && t.set.has(value[j])!==t.neg)){
      i++; j++;
    }else if(star>=0){i=star+1;j=++retry;}
    else return false;
  }
  return i===pattern.length || (i===pattern.length-1 && pattern[i]==='*');
}
function matches(rule,pieces,end,tick){
  if(!rule.local)return matchesPart(rule.parts[0],pieces[end-1],tick);
  const memo=new Map();
  function visit(i,j){
    if(i===rule.parts.length)return j===end;
    if(j>=end)return false;
    const id=i*32+j;
    if(memo.has(id))return memo.get(id);
    tick();
    const part=rule.parts[i];
    const hit=part===null ? (i===rule.parts.length-1 || visit(i+1,j) || visit(i,j+1))
      : matchesPart(part,pieces[j],tick) && visit(i+1,j+1);
    memo.set(id,hit);
    return hit;
  }
  return visit(0,rule.offset);
}
function evaluate(path,rules,tick,fail,zh){
  const dir=path.endsWith('/'), names=path.replace(/\/$/,'').split('/');
  const pieces=names.map(bytes), chain=[];
  let blockedBy=null,winner=null;
  for(let n=1;n<=names.length;n++){
    const folder=n<names.length || dir;
    const at=names.slice(0,n).join('/')+(folder?'/':'');
    if(!blockedBy)winner=null;
    for(const rule of rules){
      tick();
      if((rule.dir && !folder) || n<=rule.offset || !at.startsWith(rule.base))continue;
      if(!matches(rule,pieces,n,tick))continue;
      const hit={file:rule.file,line:rule.line,pattern:rule.raw,at,negate:rule.negate,skipped:!!blockedBy};
      chain.push(hit);
      if(chain.length>256)fail('Too many matches. Use fewer rules.','命中过多，请减少规则。');
      if(!blockedBy)winner=hit;
    }
    if(!blockedBy && n<names.length && winner && !winner.negate)blockedBy=at;
  }
  const ignored=!!winner && !winner.negate;
  const reason=blockedBy?(zh?'父目录已被排除，后续规则无法生效。':'An excluded parent prevents later matches from taking effect.')
    :ignored?(zh?'最后一条命中规则排除了该路径。':'The last matching rule excludes this path.')
    :winner?(zh?'最后一条例外使该路径可见。':'The last matching exception keeps this path visible.')
    :(zh?'没有规则排除该路径。':'No rule excludes this path.');
  return {path,ignored,blockedBy,winner,chain,reason};
}
function differences(before,after){
  return after.flatMap(({path,ignored},i)=>before[i].ignored===ignored?[]:[{path,before:before[i].ignored,ignored}]);
}
// Open each required parent, then immediately close its children before opening the next.
// Use the deepest supplied rules file that can actually govern that particular entry.
function suggest(target,files,current,run,fail){
  const additions=new Map();
  function add(path,guard){
    const governing=files.filter(f=>path.startsWith(base(f.file)) &&
      path.length>base(f.file).length).at(-1);
    if(!governing)fail('Add the root .gitignore first.','请先提供根目录 .gitignore。');
    const relative=path.slice(base(governing.file).length,guard?-1:undefined);
    const escaped=relative.replace(/[*?\[\] ]/g,'\\$&');
    const lines=additions.get(governing.file)||[];
    lines.push(guard?'/'+escaped+'*':'!/'+escaped);
    additions.set(governing.file,lines);
  }
  const dirs=target.path.replace(/\/$/,'').split('/');
  const start=target.blockedBy?target.blockedBy.split('/').length-1:dirs.length;
  for(let i=start;i<=dirs.length;i++){
    const directory=i<dirs.length || target.path.endsWith('/');
    const at=dirs.slice(0,i).join('/')+(directory?'/':'');
    add(at,false);
    if(directory)add(at+'*',true);
  }
  const extra=Array.from(additions,([file,lines])=>({file,lines}));
  const after=run(additions);
  const changes=differences(current,after);
  const result=after.find(r=>r.path===target.path);
  if(result.ignored || changes.some(c=>c.path!==target.path && !target.path.startsWith(c.path)))
    fail('Cannot isolate this exception. Review the directory layers.','无法单独放行该路径，请检查目录层级。');
  return {target:target.path,additions:extra,changes,result};
}

function trace(input,lang='en'){
  const zh=lang==='zh-CN';
  function fail(en,cn,prefix=''){throw new Error(prefix+(zh?cn:en));}
  let budget=8000000;
  function tick(){if(--budget<0)fail('Work limit reached. Split the sample.','计算超限，请拆分样本。');}
  const invalid=()=>fail('Supply 1–16 .gitignore files and 1–120 relative paths.','请提供 1–16 份 .gitignore 和 1–120 条相对路径。');
  if(!shape(input,['files','paths','edits','target']))invalid();
  const {files,paths,edits=[],target}=input;
  if(!Array.isArray(files)||!files.length||files.length>16||!Array.isArray(paths)||!paths.length||paths.length>120)invalid();
  const seen=new Set();
  let total=0;
  const sources=files.map(f=>{
    if(!shape(f,['file','text']) || !validPath(f.file) || !/(^|\/)\.gitignore$/.test(f.file) ||
       seen.has(f.file) || !validString(f.text) || f.text.length>48000 || /[\0\x0b\x0c]|\r(?!\n)/.test(f.text))invalid();
    seen.add(f.file);
    const lines=f.text.replace(/^\uFEFF/,'').split(/\r?\n/);
    if(lines.at(-1)==='')lines.pop();
    total+=lines.length;
    if(total>240 || lines.some(l=>l.length>512))fail('Limit: 240 lines, 512 characters per line.','最多 240 行，每行 512 个字符。');
    return {file:f.file,lines};
  }).sort((a,b)=>depth(a.file)-depth(b.file));
  const names=new Set();
  for(const p of paths){
    if(!validPath(p) || names.has(p.replace(/\/$/,'')) || (!p.endsWith('/') &&
      [...paths,...seen].some(other=>typeof other==='string' && other.startsWith(p+'/'))) ||
      [...seen].some(f=>p.startsWith(f+'/')))
      fail('Use unique relative paths with /, no . or .. segments. End directories with /.','请使用不重复的相对路径，以 / 分隔，目录末尾加 /，不得包含 . 或 .. 路径段。');
    names.add(p.replace(/\/$/,''));
  }
  if(target!==undefined && !paths.includes(target))fail('Choose a target from the path list.','请从路径清单中选择目标。');
  const overrides=new Map();
  const badEdit=()=>fail('Edit one existing line at a time. Use an empty string to disable it.','每条修改须对应一个已有行号，留空表示停用。');
  if(!Array.isArray(edits)||edits.length>240)badEdit();
  for(const e of edits){
    if(!shape(e,['file','line','text']) || !seen.has(e.file) || !Number.isInteger(e.line) || e.line<1 ||
      e.line>sources.find(f=>f.file===e.file).lines.length || !validString(e.text) ||
      e.text.length>512 || /[\r\n\0\x0b\x0c]/.test(e.text) || overrides.has(e.file+':'+e.line))badEdit();
    overrides.set(e.file+':'+e.line,e.text);
  }
  function run(additions=new Map(),original=false){
    const rules=sources.flatMap(({file,lines})=>[...lines,...(additions.get(file)||[])].map((raw,i)=>{
      const line=i+1;
      return compile(file,line,original?raw:(overrides.get(file+':'+line)??raw),fail);
    }).filter(Boolean));
    let hits=0;
    return paths.map(p=>{
      const r=evaluate(p,rules,tick,fail,zh);
      hits+=r.chain.length;
      if(hits>2400)fail('Too many matches. Split the paths.','命中过多，请拆分路径。');
      return r;
    });
  }
  const current=run();
  const original=edits.length?run(new Map(),true):current;
  const focus=current.find(r=>r.path===target);
  const proposal=focus?.ignored?suggest(focus,sources,current,run,fail):null;
  return {results:current.map((r,i)=>({...r,before:original[i].ignored,beforeWinner:original[i].winner})),
    changes:differences(original,current),proposal,
    scope:zh?'仅模拟所给规则和路径，区分大小写，假定未跟踪。':'Only supplied rules and paths. Case-sensitive, assuming untracked entries.'};
}
if(typeof module!=='undefined')module.exports={trace};
