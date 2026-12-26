'use strict';
const Wire = (() => {
  const BINARY = 65536, TEXT = 1048576, ROWS = 4096, ITEMS = 16384, DEPTH = 16;
  const utf = new TextEncoder();
  const reader = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true});
  const bytesHex = Array.from({length:256},(_,i)=>i.toString(16).toUpperCase().padStart(2,'0'));
  const hex = bytes => Array.from(bytes,x=>bytesHex[x]).join(' ');
  function fail(code,en,zh,offset) {
    throw Object.assign(new Error(en),{code,en,zh,offset});
  }
  function limit(exceeded,en,zh) {
    if(exceeded) fail('limit','Limit exceeded · '+en,'超出限制 · '+zh);
  }
  function checkSize(n) { limit(n>BINARY,'64 KiB per message','每条消息 64 KiB'); }
  function depth(n) { limit(n>DEPTH,'16 message levels','消息深度 16 层'); }
  function unhex(text) {
    limit(text.length>4*BINARY,'262,144 hex input characters','十六进制输入 262,144 字符');
    const s=text.replace(/\s/g,'');
    if(/[^a-fA-F0-9]/.test(s)||s.length%2)
      fail('hex','Use pairs of hexadecimal digits, e.g. 08 96 01.','请输入成对的十六进制数字，如 08 96 01。');
    checkSize(s.length/2);
    const out=new Uint8Array(s.length/2);
    for(let i=0;i<out.length;i++) out[i]=parseInt(s.slice(i*2,i*2+2),16);
    return out;
  }
  const kinds=new Map();
  for(const [wire,names] of [
    [0,'int32 uint32 sint32 int64 uint64 sint64 bool'],
    [1,'fixed64 sfixed64 double'],[2,'string bytes'],[5,'fixed32 sfixed32 float']
  ]) for(const name of names.split(' ')) kinds.set(name,wire);

  // A sticky lexer must consume the entire input, including comments.
  function compile(source) {
    limit(source.length>65536,'65,536 schema characters','定义 65,536 字符');
    const rx=/\s+|\/\/[^\n\r]*|\/\*[\s\S]*?\*\/|"proto3"|'proto3'|[A-Za-z_][A-Za-z0-9_]*|[0-9]+|[.={};\[\]]/y;
    const types=new Map();
    let pos=0,start=0,t='',fields=0;
    function error(en,zh,at=start) {
      const line=source.slice(0,at).split('\n').length;
      fail('schema','Schema · line '+line+' · '+en,'定义 · 第 '+line+' 行 · '+zh,at);
    }
    function next() {
      const old=t;
      do {
        start=pos;
        if(pos===source.length){t='';break;}
        rx.lastIndex=pos;
        const token=rx.exec(source);
        if(!token) error('Unsupported syntax or unclosed comment.','不支持的语法或注释未闭合。');
        pos=rx.lastIndex;
        t=token[0];
      } while(/^[\s/]/.test(t));
      return old;
    }
    function take(s) { if(t!==s) error('Expected '+s,'应为 '+s); next(); }
    function id() {
      if(!/^[A-Za-z]/.test(t)||t.length>64)
        error('Expected an ASCII name of up to 64 characters.','需要以英文字母开头的名称，最多 64 字符。');
      return next();
    }
    function qualified() {
      let name=id();
      while(t==='.'){next();name+='.'+id();if(name.length>256) error('Type path too long.','类型路径过长。');}
      return name;
    }
    function message(parent='',level=1) {
      depth(level);
      take('message');
      const name=id(), full=parent?parent+'.'+name:name;
      if(types.has(full)||kinds.has(name)||types.get(parent)?.names.has(name))
        error('Conflicting message '+name,'消息名冲突 '+name);
      limit(types.size>=128,'128 messages in schema','最多 128 个消息定义');
      const m={full,fields:new Map(),names:new Map()};
      types.set(full,m);
      take('{');
      while(t!=='}') {
        if(t==='message'){message(full,level+1);continue;}
        if(!t||/^(oneof|optional|required|map|enum|reserved|extensions|extend|group|option|service|import)$/.test(t))
          error(t?'Unsupported declaration '+t:'Missing }',t?'不支持的声明 '+t:'缺少 }');
        const repeated=t==='repeated';
        if(repeated) next();
        const at=start,type=qualified(),key=id();
        take('=');
        const num=Number(t);
        if(!/^[1-9][0-9]*$/.test(t)||num>536870911||(num>=19000&&num<=19999))
          error('Invalid or reserved field number.','编号无效或属于保留范围。');
        if(m.fields.has(num)||m.names.has(key)||types.has(full+'.'+key))
          error('Duplicate field name or number.','字段名或编号重复。');
        next();
        const wire=kinds.get(type)??2;
        let packed=repeated&&wire!==2;
        if(t==='[') {
          if(!packed) error('Only repeated numeric and bool fields allow packed.','仅重复数值和布尔字段允许 packed。');
          next();take('packed');take('=');
          if(t!=='true'&&t!=='false') error('Expected true or false.','应为 true 或 false。');
          packed=next()==='true';take(']');
        }
        take(';');
        limit(++fields>1024,'1,024 declared fields','最多声明 1,024 个字段');
        const f={num,key,type,repeated,packed,wire,at};
        m.names.set(key,f); m.fields.set(num,f);
      }
      next();
    }
    next();
    if(t!=='syntax') error('Start with syntax = "proto3";','请以 syntax = "proto3"; 开始。');
    next();take('=');
    if(!/^["']proto3/.test(t)) error('Only proto3 is supported.','仅支持 proto3。');
    next();take(';');
    if(t==='package'){next();qualified();take(';');}
    while(t){
      if(t!=='message') error('Expected a message. Unsupported '+t,'需要消息定义，不支持 '+t);
      message();
    }
    if(!types.size) error('Add a message definition.','请添加消息定义。');
    for(const m of types.values()) for(const f of m.fields.values()) {
      if(kinds.has(f.type)) continue;
      let scope=m.full;
      while(scope&&!f.child) {
        f.child=types.get(scope+'.'+f.type);
        scope=scope.slice(0,Math.max(0,scope.lastIndexOf('.')));
      }
      f.child??=types.get(f.type);
      if(!f.child) error('Unknown type '+f.type,'未知类型 '+f.type,f.at);
    }
    return types;
  }

  // Check duplicate names before they can be lost to JSON object construction.
  const nonIntegerTokens=new WeakMap();
  function json(s,tokens) {
    limit(s.length>TEXT,'1,048,576 JSON characters','JSON 1,048,576 字符');
    const rx=/[ \t\n\r]+|"(?:[^"\\\x00-\x1f]|\\(?:["\\\/bfnrt]|u[\da-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\],:]/y;
    let p=0,t='',at=0,count=0;
    function bad(duplicate=false) {
      fail('json','JSON · '+(duplicate?'Duplicate key':'Invalid syntax')+' at character '+(at+1),
        'JSON · 第 '+(at+1)+' 个字符处'+(duplicate?'键名重复':'语法错误'),at);
    }
    function advance() {
      do{
        at=p;
        if(p===s.length){t='';return;}
        rx.lastIndex=p;
        const match=rx.exec(s);
        if(!match) bad();
        p=rx.lastIndex;t=match[0];
      }while(/^[ \t\n\r]/.test(t));
      if(tokens) tokens.push(t);
    }
    function read(level,parent,key){
      limit(level>34||++count>32768,'34 JSON levels or 32,768 values','JSON 34 层或 32,768 个值');
      if(t==='{'||t==='['){
        const array=t==='[', end=array?']':'}', obj=array?[]:Object.create(null);
        advance();
        if(t!==end) for(;;) {
          if(array) obj.push(read(level+1,obj,obj.length));
          else {
            if(t[0]!=='"') bad();
            const key=JSON.parse(t);
            if(Object.hasOwn(obj,key)) bad(true);
            advance();if(t!==':') bad();
            advance();obj[key]=read(level+1,obj,key);
          }
          if(t!==',') break;
          advance();
        }
        if(t!==end) bad();
        advance();return obj;
      }
      if(!/^["\dtfn-]/.test(t)) bad();
      const value=JSON.parse(t);
      if(typeof value==='number'){
        if(!Number.isFinite(value)||(value===0&&/[1-9]/.test(t.split(/[eE]/,1)[0])))
          fail('json','JSON number out of range at character '+(at+1),'JSON 数字超出范围，位置 '+(at+1),at);
        if(parent&&/[.eE]/.test(t)){
          if(!nonIntegerTokens.has(parent))nonIntegerTokens.set(parent,new Set());
          nonIntegerTokens.get(parent).add(key);
        }
      }
      advance();return value;
    }
    advance();
    const result=read(0);
    if(t) bad();
    return result;
  }

  // Re-indent the original tokens, including decimal literals and escape sequences.
  function format(s){
    const tokens=[],out=[];
    json(s,tokens);
    let indent=0;
    const line=()=>out.push('\n','  '.repeat(indent));
    tokens.forEach((token,i)=>{
      if(token==='{'||token==='['){
        out.push(token);indent++;
        if(![']','}'].includes(tokens[i+1]))line();
      }else if(token==='}'||token===']'){
        indent--;
        if(!['[','{'].includes(tokens[i-1]))line();
        out.push(token);
      }else if(token===','){out.push(token);line();}
      else out.push(token===':'?': ':token);
    });
    const text=out.join('');
    limit(text.length>TEXT,'1,048,576 JSON characters','JSON 1,048,576 字符');
    return text;
  }

  function base64(bytes) {
    let s='';
    for(let i=0;i<bytes.length;i+=4096) s+=String.fromCharCode(...bytes.subarray(i,i+4096));
    return btoa(s);
  }
  const budget=()=>({rows:0,items:0});
  function record(b){limit(++b.rows>ROWS,'4,096 wire records','4,096 条字段记录');}
  function item(b){limit(++b.items>ITEMS,'16,384 field values','16,384 个字段值');}
  function invalid(path,en,zh){
    fail('value',path+' · '+en,path+' · '+zh);
  }
  function append(out,buf) {
    checkSize(out.length+buf.length);
    for(const b of buf) out.push(b);
  }
  function writeVar(out,x) {
    while(x>=128n){out.push(Number(x&127n)|128);x>>=7n;}
    out.push(Number(x));checkSize(out.length);
  }
  function numberBytes(out,t,v,path) {
    if(t==='bool'){
      if(typeof v!=='boolean') invalid(path,'Use true or false.','请输入 true 或 false。');
      out.push(+v);return;
    }
    if(t==='float'||t==='double') {
      if(!Number.isFinite(v)||(t==='float'&&(!Number.isFinite(Math.fround(v))||(v!==0&&Math.fround(v)===0))))
        invalid(path,'Expected a finite '+t,'需要有限数值 '+t);
      const buf=new Uint8Array(t==='float'?4:8);
      new DataView(buf.buffer)['setFloat'+buf.length*8](0,v,true);
      append(out,buf);return;
    }
    const bits=t.endsWith('64')?64:32;
    if(bits===64?(typeof v!=='string'||v.length>20||!/^(-?[1-9]\d*|0)$/.test(v)):!Number.isInteger(v))
      invalid(path,bits===64?'Use a quoted decimal integer.':'Expected an integer.',
        bits===64?'请使用带引号的十进制整数字符串。':'需要整数。');
    const n=BigInt(v),unsigned=t.startsWith('u')||t.startsWith('fixed');
    if((unsigned?BigInt.asUintN:BigInt.asIntN)(bits,n)!==n)
      invalid(path,'Outside '+t+' range.','超出 '+t+' 范围。');
    if(t.includes('fixed')) {
      for(let i=0;i<bits;i+=8) out.push(Number((n>>BigInt(i))&255n));
    } else writeVar(out,t.startsWith('sint')?(n<<1n)^(n>>63n):BigInt.asUintN(64,n));
  }
  function encode(m,obj) {
    const b=budget();
    function write(m,v,level,path) {
      depth(level);
      const out=[];
      if(v===null||typeof v!=='object'||Array.isArray(v)) invalid(path||m.full,'Expected a JSON object.','需要 JSON 对象。');
      for(const k of Object.keys(v)) if(!m.names.has(k)) invalid((path+'.'+k).slice(0,120),'Unknown JSON field.','未知 JSON 字段。');
      for(const f of m.fields.values()) {
        if(!Object.hasOwn(v,f.key)) continue;
        const val=v[f.key],key=path?path+'.'+f.key:f.key;
        if(f.repeated&&!Array.isArray(val)) invalid(key,'Expected an array.','需要数组。');
        const list=f.repeated?val:[val];
        const tag=wire=>{record(b); writeVar(out,BigInt(f.num*8+wire));};
        function block(buf) {tag(2);writeVar(out,BigInt(buf.length));append(out,buf);}
        const pack=[];
        for(let i=0;i<list.length;i++){
          item(b);
          const x=list[i],p=f.repeated?key+'['+i+']':key;
          if(f.child) block(write(f.child,x,level+1,p));
          else if(f.wire===2) {
            if(typeof x!=='string'||/[\uD800-\uDFFF]/u.test(x)) invalid(p,'Expected a valid string.','需要有效字符串。');
            if(!f.repeated&&!x.length) continue;
            if(f.type==='string') block(utf.encode(x));
            else {
              let raw;
              try{raw=atob(x);}catch{}
              if(raw===undefined||btoa(raw)!==x) invalid(p,'Use standard padded Base64.','请使用带填充的标准 Base64。');
              block(Uint8Array.from(raw,c=>c.charCodeAt(0)));
            }
          } else {
            if(f.type!=='float'&&f.type!=='double'&&nonIntegerTokens.get(f.repeated?val:v)?.has(f.repeated?i:f.key))
              invalid(p,'Use integer notation without a decimal point or exponent.','请使用不含小数点、指数的整数。');
            const buf=f.packed?pack:[];
            numberBytes(buf,f.type,x,p);
            if(!f.packed&&(f.repeated||buf.some(Boolean))){tag(f.wire);append(out,buf);}
          }
        }
        if(pack.length) block(pack);
      }
      return out;
    }
    return Uint8Array.from(write(m,obj,1,''));
  }

  function decode(m,data) {
    checkSize(data.length);
    let p=0,unknown=0,duplicates=0;
    const rows=[],b=budget(),view=new DataView(data.buffer,data.byteOffset,data.length);
    function bad(en,zh,at=p){
      fail('wire','Byte '+at+' · '+en,'字节 '+at+' · '+zh,at);
    }
    function ensure(n,end){
      if(n>end-p) bad('Truncated field or invalid length.','字段被截断或长度无效。');
    }
    function variable(end) {
      let n=0n;
      for(let i=0;i<10;i++){
        ensure(1,end);
        const x=data[p++];
        if(i===9&&x>1) bad('Varint overflow.','变长整数溢出。',p-1);
        n|=BigInt(x&127)<<BigInt(7*i);
        if(x<128){
          if(i&&x===0)bad('Overlong varint.','变长整数编码过长。',p-1);
          return n;
        }
      }
    }
    function scalar(f,end) {
      const at=p,t=f.type, bits=t.endsWith('64')?64:32;
      let n;
      if(f.wire===0){
        n=variable(end);
        if(t==='bool'){
          if(n>1n) bad('Expected bool 0 or 1.','布尔值只能为 0 或 1。',at);
          return !!n;
        }
        if(bits===32&&n>0xffffffffn&&!(t==='int32'&&BigInt.asIntN(64,n)>=-2147483648n&&BigInt.asIntN(64,n)<0n))
          bad('Overflow for '+t,t+' 溢出。',at);
        if(t.startsWith('sint')) n=(n>>1n)^-(n&1n);
        else if(t.startsWith('int')) n=BigInt.asIntN(bits,n);
      } else {
        const size=f.wire===1?8:4;
        ensure(size,end);p+=size;
        if(t==='float'||t==='double'){
          const v=view['getFloat'+size*8](at,true);
          if(!Number.isFinite(v)) bad('Non-finite number.','不支持非有限数值。',at);
          return v;
        }
        n=0n;
        for(let i=p-1;i>=at;i--) n=(n<<8n)|BigInt(data[i]);
        if(t.startsWith('s')) n=BigInt.asIntN(bits,n);
      }
      return bits===64?n.toString():Number(n);
    }
    function message(m,end,level,path,obj) {
      depth(level);
      while(p<end){
        record(b);
        const start=p,tag=variable(end),wire=Number(tag&7n),num=Number(tag>>3n);
        if(num===0||num>536870911||p-start>5||![0,1,2,5].includes(wire))
          bad('Invalid tag or unsupported wire type.','标签无效或不支持此编码类型。',start);
        const f=m.fields.get(num), packed=!!f&&wire===2&&f.wire!==2&&f.repeated;
        if(f&&!packed&&f.wire!==wire)
          bad('Wire type does not match '+f.key,'编码类型与字段 '+f.key+' 不符。',start);
        const row={start,tagEnd:p,wire,num,packed,type:f?.type,unknown:!f,level};
        rows.push(row);
        let stop=end;
        if(wire===2) {
          const len=variable(end);
          if(len>BigInt(end-p)) bad('Length extends past message.','声明长度超出消息边界。',start);
          stop=p+Number(len);
        }
        row.payload=p;
        row.path=(path?path+'.':'')+(f?f.key:'#'+num);
        if(!f) {
          unknown++;
          if(wire===0) variable(end);
          else if(wire===2) p=stop;
          else {const size=wire===1?8:4;ensure(size,end);p+=size;}
          row.value=hex(data.subarray(row.payload,Math.min(p,row.payload+24)))+(p-row.payload>24?'…':'');
        } else {
          const k=f.key;
          if(f.repeated) {
            obj[k]??=[];
            if(!packed) row.path+='['+obj[k].length+']';
          } else if(Object.hasOwn(obj,k)) duplicates++;
          if(packed){
            const values=[];
            while(p<stop){item(b);const x=scalar(f,stop);obj[k].push(x);values.push(x);}
            row.value=values;
          } else {
            item(b);
            let x;
            if(f.child){
              x=(!f.repeated&&obj[k])||Object.create(null);
              message(f.child,stop,level+1,row.path,x);
              row.message=true;
            } else if(wire===2){
              const buf=data.subarray(p,stop);
              if(f.type==='bytes') x=base64(buf);
              else try{x=reader.decode(buf);}catch{bad('Invalid UTF-8 for '+k,k+' 的 UTF-8 无效。');}
              p=stop;
            } else x=scalar(f,stop);
            if(f.repeated) obj[k].push(x);
            else obj[k]=x;
            row.value=x;
          }
        }
        row.end=p;
      }
      return obj;
    }
    const value=message(m,data.length,1,'',Object.create(null));
    limit(JSON.stringify(value,null,2).length>TEXT,'1,048,576 JSON characters','JSON 1,048,576 字符');
    return {value,rows,unknown,duplicates};
  }
  return {compile,encode,decode,json,format,hex,unhex,checkSize};
})();
if(typeof module!=='undefined') module.exports=Wire;
