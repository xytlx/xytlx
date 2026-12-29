'use strict';

// This module is shared verbatim by the web page and the stdio service.
const SchemaVireo = (() => {
  const limits = {schema:2097152, query:131072, tokens:240000, depth:64, fields:2000};
  const rootsDefault = {query:'Query', mutation:'Mutation', subscription:'Subscription'};
  const names = /^[_a-zA-Z]\w*$/;
  const errors = {
    empty: ['Add both a schema and a query.', '请填写类型定义和查询。'],
    limit: ['Document too large or complex. Try a smaller selection.', '内容过大或过于复杂，请缩小查询或类型定义。'],
    sdl: ['Check the schema syntax near line ', '请检查类型定义，附近行号 '],
    json: ['Use introspection JSON with types and complete field types.', '请提供含 types 和完整字段类型的内省 JSON。'],
    query: ['Check the query syntax near line ', '请检查查询语法，附近行号 '],
    fragment: ['Unknown or circular query fragment at line ', '查询片段缺失或循环引用，行号 '],
    root: ['No matching root type. Check the schema and operation.', '未找到根类型，请核对类型定义和查询操作。']
  };
  class InputError extends Error {
    constructor(code,line) {
      super(errors[code][0]+(line||''));
      this.code=code;
      this.line=line;
    }
    local(lang) { return errors[this.code][lang==='zh-CN'?1:0]+(this.line||''); }
  }
  function fail(code,line) { throw new InputError(code,line); }
  function depth(d) { if(d>limits.depth) fail('limit'); }
  function block(raw) {
    const lines=raw.slice(3,-3).replace(/\\"""/g,'"""').split(/\r\n?|\n/);
    let common=Infinity;
    for(let i=1;i<lines.length;i++) if(lines[i].trim()) common=Math.min(common,lines[i].search(/\S/));
    const out=lines.map((l,i)=>i?l.slice(common):l);
    let start=0, end=out.length;
    while(start<end && !out[start].trim()) start++;
    while(end>start && !out[end-1].trim()) end--;
    return out.slice(start,end).join('\n');
  }
  function tokenize(src, kind) {
    const re=/[\s,\uFEFF]+|#[^\r\n]*|\.\.\.|[_a-zA-Z]\w*|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[Ee][+-]?\d+)?|[!$&():=@\[\]{}|]|"(?:\\[^\r\n]|[^"\\\r\n])*"/y;
    const list=[];
    let i=0,line=1;
    while(i<src.length) {
      let text;
      if(src.startsWith('"""',i)) {
        let pos=i+3;
        while(pos<src.length && !src.startsWith('"""',pos)) pos+=src.startsWith('\\"""',pos)?4:1;
        if(pos>=src.length) fail(kind,line);
        text=src.slice(i,pos+3);
      } else {
        re.lastIndex=i;
        const match=re.exec(src);
        if(!match) fail(kind,line);
        text=match[0];
      }
      const end=i+text.length;
      if(!/^[\s,#]/.test(text)) {
        const token={text,start:i,end,line};
        if(text.startsWith('"')) {
          try { token.value=text.startsWith('"""')?block(text):JSON.parse(text); }
          catch { fail(kind,line); }
        }
        if(names.test(text) && text.length>512) fail('limit');
        list.push(token);
        if(list.length>limits.tokens) fail('limit');
      }
      line+=(text.match(/\r\n?|\n/g)||[]).length;
      i=end;
    }
    list.push({text:'',line,start:i,end:i});
    return list;
  }
  class Parser {
    constructor(src,kind) {
      this.src=src;
      this.kind=kind;
      this.tokens=tokenize(src,kind);
      this.i=0;
    }
    get at() { return this.tokens[this.i]; }
    get prev() { return this.tokens[this.i-1]; }
    error() { fail(this.kind,this.at.line); }
    take(t) {
      if(this.at.text!==t) return false;
      this.i++;
      return true;
    }
    need(t) { if(!this.take(t)) this.error(); }
    name() {
      if(!names.test(this.at.text)) this.error();
      return this.tokens[this.i++].text;
    }
    description() { return this.at.value===undefined?'':this.tokens[this.i++].value; }
    type(d=0) {
      depth(d);
      let out;
      if(this.take('[')) { out='['+this.type(d+1)+']';this.need(']'); }
      else out=this.name();
      return out+(this.take('!')?'!':'');
    }
    value(d=0) {
      depth(d);
      const first=this.at;
      if(this.take('[')) { while(!this.take(']')) this.value(d+1); }
      else if(this.take('{')) { while(!this.take('}')) { this.name();this.need(':');this.value(d+1); } }
      else if(this.kind==='query' && this.take('$')) this.name();
      else if(first.value!==undefined || /^[-\d]/.test(first.text)) this.i++;
      else this.name();
      return this.src.slice(first.start,this.prev.end);
    }
    values() {
      const given=new Map();
      if(this.take('(')) {
        do {
          const name=this.name();
          if(given.has(name)) this.error();
          this.need(':');given.set(name,this.value());
        } while(!this.take(')'));
      }
      return given;
    }
    directives() {
      const info={deprecated:false,reason:null};
      while(this.take('@')) {
        const name=this.name(), args=this.values();
        if(name==='deprecated' && this.kind==='sdl') {
          info.deprecated=true;
          const reason=args.get('reason');
          if(reason===undefined) {info.reason='No longer supported';info.implicitReason=true;}
          else if(reason!=='null') {
            if(!reason.startsWith('"')) this.error();
            info.reason=tokenize(reason,'sdl')[0].value;
          }
        }
      }
      return info;
    }
    argument() {
      const description=this.description(), name=this.name();
      this.need(':');
      const type=this.type(), defaultValue=this.take('=')?this.value():null;
      return {name,description,type,defaultValue,...this.directives()};
    }
    args() {
      const args=[];
      if(this.take('(')) {
        do { args.push(this.argument()); } while(!this.take(')'));
      }
      return args;
    }
    schema() {
      const types=new Map(),roots={...rootsDefault};
      while(this.at.text) {
        const description=this.description(), extend=this.take('extend'), kind=this.name();
        if(kind==='schema') {
          if(!extend) for(const k of Object.keys(roots)) roots[k]=null;
          this.directives();
          this.need('{');
          while(!this.take('}')) {
            const op=this.name();
            if(!Object.hasOwn(roots,op)) this.error();
            this.need(':'); roots[op]=this.name();
          }
          continue;
        }
        if(kind==='directive') {
          this.need('@');this.name();this.args();this.take('repeatable');this.need('on');this.take('|');
          do { this.name(); } while(this.take('|'));
          continue;
        }
        if(!['type','interface','scalar','input','enum','union'].includes(kind)) this.error();
        const name=this.name();
        const info=types.get(name)||{description:'',fields:new Map(),kind};
        if(description) info.description=description;
        types.set(name,info);
        if(this.take('implements')) { this.take('&'); do {this.name();} while(this.take('&')); }
        this.directives();
        if(kind==='scalar') continue;
        if(kind==='union') {
          if(this.take('=')) { this.take('|'); do { this.name(); } while(this.take('|')); }
          else if(!extend) this.error();
          continue;
        }
        if(!this.take('{')) {if(extend) continue;this.error();}
        while(!this.take('}')) {
          if(kind==='input') {this.argument();continue;}
          const desc=this.description(), field=this.name();
          if(kind==='enum') {this.directives();continue;}
          if(info.fields.has(field)) this.error();
          const args=this.args();
          this.need(':');
          info.fields.set(field,{description:desc,args,type:this.type(),...this.directives()});
        }
      }
      if(!types.size) this.error();
      return {types,roots,format:'SDL'};
    }
    selection(d=0) {
      depth(d);this.need('{');
      const entries=[];
      do {
        const line=this.at.line;
        if(this.take('...')) {
          const type=this.take('on')?this.name():null;
          const spread=!type && names.test(this.at.text)?this.name():null;
          this.directives();
          entries.push({line,type,spread,children:spread?null:this.selection(d+1)});
        } else {
          const start=this.at.start, first=this.name(), alias=this.take(':')?first:null;
          const fieldStart=alias?this.at.start:start;
          const field=alias?this.name():first, end=this.prev.end, fieldLine=this.prev.line;
          const given=this.values();
          this.directives();
          const children=this.at.text==='{'?this.selection(d+1):[];
          entries.push({start,fieldStart,end,line:fieldLine,alias,field,given,children});
        }
      } while(!this.take('}'));
      return entries;
    }
    operations() {
      const ops=[],fragments=new Map();
      while(this.at.text) {
        if(this.take('fragment')) {
          const name=this.name();
          if(fragments.has(name)) this.error();
          this.need('on'); const type=this.name();
          this.directives();fragments.set(name,{type,children:this.selection()});
          continue;
        }
        let kind='query', name=null;
        if(this.at.text!=='{') {
          kind=this.name(); if(!Object.hasOwn(rootsDefault,kind)) this.error();
          if(names.test(this.at.text)) name=this.name();
          if(this.take('(')) {
            do {
              this.need('$');this.name();this.need(':');this.type();
              if(this.take('=')) this.value();
              this.directives();
            } while(!this.take(')'));
          }
          this.directives();
        }
        ops.push({kind,name,children:this.selection()});
      }
      if(!ops.length) this.error();
      return {ops,fragments};
    }
  }

  function introspection(src) {
    let data;
    try { data=JSON.parse(src.trim()); } catch { fail('json'); }
    const schema=data?.data?.__schema??data?.__schema??data;
    const types=new Map(), roots={};
    function name(n) {
      if(typeof n!=='string' || n.length>512 || !names.test(n)) fail('json');
      return n;
    }
    function list(x) {
      if(!Array.isArray(x)) fail('json');
      return x;
    }
    function text(x,empty='') {
      if(x==null) return empty;
      if(typeof x!=='string') fail('json');
      return x;
    }
    function type(t,d=0) {
      depth(d);
      if(t?.kind==='NON_NULL') return type(t.ofType,d+1)+'!';
      if(t?.kind==='LIST') return '['+type(t.ofType,d+1)+']';
      return name(t?.name);
    }
    function meta(f) {
      return {name:name(f?.name),type:type(f.type),description:text(f.description),
        deprecated:f.isDeprecated===true || f.deprecationReason!=null,reason:text(f.deprecationReason,null)};
    }
    for(const [op,fallback] of Object.entries(rootsDefault)) {
      const root=schema[op+'Type'];
      roots[op]=root===undefined?fallback:root==null?null:name(root.name);
    }
    for(const t of list(schema.types)) {
      const key=name(t?.name),fields=new Map();
      for(const f of list(t.fields??[])) {
        const info=meta(f);
        const args=list(f.args??[]).map(a=>({...meta(a),defaultValue:text(a.defaultValue,null)}));
        if(fields.has(info.name)) fail('json');
        fields.set(info.name,{...info,args});
      }
      if(types.has(key)) fail('json');
      types.set(key,{fields,description:text(t.description),kind:t.kind||'OBJECT'});
    }
    if(!types.size) fail('json');
    return {types,roots,format:'JSON'};
  }

  function trace(schema, query) {
    if(typeof schema!=='string'||typeof query!=='string') fail('empty');
    if(schema.length>limits.schema || query.length>limits.query) fail('limit');
    if(!schema.trim()||!query.trim()) fail('empty');
    const {types,roots,format}=schema.trimStart().startsWith('{')?introspection(schema):new Parser(schema,'sdl').schema();
    const {ops,fragments}=new Parser(query,'query').operations();
    const rows=[],stack=new Set();
    let visits=0,size=0;
    // Expand each occurrence; different aliases can reach the same fragment.
    function walk(op,children,parent,prefix,ancestors,d) {
      depth(d);
      for(const node of children) {
        if(++visits>8000) fail('limit');
        if(!node.field) {
          const part=node.spread?fragments.get(node.spread):node;
          if(!part || stack.has(part)) fail('fragment',node.line);
          stack.add(part);
          walk(op,part.children,parent?(part.type||parent):null,prefix,ancestors,d+1);
          stack.delete(part);
          continue;
        }
        const {field,alias,start,fieldStart,end,line,given}=node;
        const path=prefix+(alias||field), owner=types.get(parent);
        const def=field==='__typename' && owner && !['enum','scalar','input','SCALAR','ENUM','INPUT_OBJECT'].includes(owner.kind)
          ? {type:'String!',args:[]} : owner?.fields.get(field);
        const type=def?.type??null;
        const base=type?.replace(/[\[\]!]/g,'')||null;
        const args=(def?.args||[]).map(a=>({...a,value:given.get(a.name)??null,
          missing:!given.has(a.name)&&a.defaultValue===null&&a.type.endsWith('!')}));
        const known=new Set(args.map(a=>a.name));
        const unknownArgs=def?[...given.keys()].filter(k=>!known.has(k)):[];
        const row={operation:op.name||op.kind,kind:op.kind,path,ancestors,parent,field,alias,type,
          description:def?.description||'',typeDescription:types.get(base)?.description||'',
          args,unknownArgs,deprecated:def?.deprecated||false,reason:def?.reason??null,
          implicitReason:!!def?.implicitReason,status:def?'ok':owner?'missing':'blocked',line,start,fieldStart,end};
        size+=JSON.stringify(row).length;
        if(size>3000000||rows.length>=limits.fields) fail('limit');
        const index=rows.push(row)-1;
        if(node.children.length) walk(op,node.children,base,path+'.',[...ancestors,index],d+1);
      }
    }
    for(const op of ops) {
      const root=roots[op.kind];
      if(!types.has(root)) fail('root');
      walk(op,op.children,root,'',[],0);
    }
    return {format,rows};
  }

  // Descriptions are escaped paragraphs; argument literals stay in indented code.
  function paragraph(text) {
    return text.replace(/[&<>\\`*_[\]()!#~|+.-]/g,c=>'&#'+c.charCodeAt(0)+';')
      .replace(/[\r\n\u2028\u2029]+/g,'  \n');
  }
  function markdown(doc,lang='en') {
    const t=(en,zh)=>lang==='zh-CN'?zh:en;
    const out=['# LXSchemaVireo · '+t('Query fields','查询字段'),''];
    const line=(label,value)=>out.push('    '+label+'  '+String(value).replace(/[\r\n\u2028\u2029]+/g,'\n    '));
    for(const row of doc.rows) {
      out.push('## '+row.operation+' / '+row.path,'');
      if(row.description) out.push(paragraph(row.description),'');
      line(t('Field','字段'),(row.parent??'?')+'.'+row.field+' → '+(row.type||'?'));
      line(t('Line','行号'),row.line);
      if(row.alias) line(t('Alias','别名'),row.alias);
      if(row.status==='missing') line('!',t('Missing field','缺少字段'));
      if(row.status==='blocked') line('!',t('Parent type unresolved','父类型无法定位'));
      if(row.typeDescription) line(t('Return type','返回类型'),row.typeDescription);
      if(row.deprecated) line(t('Deprecated','已弃用'),row.implicitReason?t('No longer supported','不再支持'):row.reason??'—');
      for(const a of row.args) {
        line(t('Argument','参数'),a.name+': '+a.type);
        if(a.description) line(t('  Description','  说明'),a.description);
        if(a.defaultValue!==null) line(t('  Default','  默认值'),a.defaultValue);
        if(a.value!==null) line(t('  Supplied','  传入值'),a.value);
        if(a.missing) line('  !',t('Required argument missing','缺少必填参数'));
        if(a.deprecated) line(t('  Deprecated','  已弃用'),a.implicitReason?t('No longer supported','不再支持'):a.reason??'—');
      }
      if(row.unknownArgs.length) line(t('Unknown arguments','未知参数'),row.unknownArgs.join(', '));
      out.push('');
    }
    return out.join('\n');
  }
  return {trace,markdown,limits,InputError};
})();
if(typeof module!=='undefined') module.exports=SchemaVireo;
