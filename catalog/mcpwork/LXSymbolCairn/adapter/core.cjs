'use strict';
// Shared, side-effect-free snapshot reader for all three entry points.
const SymbolIndex = (() => {
  const kinds = ('File Module Namespace Package Class Method Property Field Constructor Enum ' +
    'Interface Function Variable Constant String Number Boolean Array Object Key Null EnumMember Struct Event Operator TypeParameter').split(' ');
  const maxBytes = 8 * 1024 * 1024;
  const object = x => x && typeof x === 'object' && !Array.isArray(x);
  function check(ok) { if (!ok) throw new Error('Invalid snapshot'); }
  function clean(s, max=256) {
    check(typeof s === 'string' && s.trim() && s.length <= max &&
      !/[\x00-\x1F\x7F-\x9F\u2028\u2029\u202a-\u202e\u2066-\u2069]/.test(s));
    return s;
  }
  function label(s) {
    check(!/(?:[a-z]:[\\/]|file:|\\|(?:^|[\s("'=])\/\S)/i.test(clean(s)));
    return s;
  }
  function path(s) {
    check(!/[:\\?#]/.test(clean(s,512)) &&
      s.split('/').every(part => part.trim() && !['.','..'].includes(part.trim())));
    return s;
  }
  function point(p) {
    check(object(p) && [p.line,p.character].every(x => Number.isInteger(x) && x >= 0 && x <= 2147483647));
    return {line:p.line,character:p.character};
  }
  const cmp = (a,b) => a.line-b.line || a.character-b.character;
  function extent(r, outer) {
    check(object(r));
    const start=point(r.start), end=point(r.end);
    check(cmp(start,end)<=0 && (!outer || (cmp(outer.start,start)<=0 && cmp(end,outer.end)<=0)));
    return {start,end};
  }
  function freshness(index) {
    if (!index.generatedAt) return 'unknown';
    const age = Date.now()-Date.parse(index.generatedAt);
    return age > 86400000 ? 'old' : age < -300000 ? 'future' : 'recent';
  }
  function parse(input) {
    if (object(input) && 'result' in input && !('files' in input)) input=input.result;
    const generatedAt = input?.generatedAt ?? null;
    if (generatedAt !== null) check(typeof generatedAt === 'string' &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(generatedAt) &&
      Number.isFinite(Date.parse(generatedAt)));
    const files=[], rows=[], seen=new Set(), aliases=new Map();
    function fileLabel(uri) {
      clean(uri,4096);
      if (!/^file:\/\//i.test(uri)) return path(uri);
      if (!aliases.has(uri)) {
        const base=decodeURIComponent(new URL(uri).pathname.split('/').pop());
        check(!/[\\/]/.test(base));
        aliases.set(uri,path('file-'+(aliases.size+1)+'/'+base));
      }
      return aliases.get(uri);
    }
    let docs;
    if (Array.isArray(input)) {
      if (input[0]?.location) {
        const groups=new Map();
        for (const symbol of input) {
          const uri=symbol?.location?.uri;
          if(!groups.has(uri)) groups.set(uri,{path:fileLabel(uri),symbols:[]});
          groups.get(uri).symbols.push(symbol);
        }
        docs=[...groups.values()];
      } else docs=input.length ? [{path:'document',symbols:input}] : [];
    } else {
      check(object(input));
      docs='files' in input ? input.files : [input];
    }
    check(Array.isArray(docs) && docs.length<=1000);
    for(const doc of docs) {
      check(object(doc) && Array.isArray(doc.symbols));
      const file=path(doc.path);
      check(!seen.has(file));
      seen.add(file);
      const first=rows.length;
      const flat=!!doc.symbols[0]?.location;
      function visit(s,parent,depth) {
        check(object(s) && depth<=32 && rows.length<10000 && !!s.location===flat);
        const name=label(s.name), kind=s.kind;
        check(Number.isInteger(kind) && kind>=1 && kind<=26);
        if (flat) {
          check(s.location.uri===doc.symbols[0].location.uri && !s.children);
          fileLabel(s.location.uri);
        }
        const range=extent(flat?s.location.range:s.range,parent?.range);
        const selectionRange=flat ? range : extent(s.selectionRange,range);
        const container=flat && s.containerName ? label(s.containerName) : '';
        const prefix=parent?.qualified || container;
        const qualified=prefix ? prefix+'.'+name : name;
        check(qualified.length<=1024);
        const {line,character}=selectionRange.start;
        const row={id:rows.length+1,file,name,kind,kindName:kinds[kind-1],qualified,container,
          parent:parent?.id ?? null,children:[],depth,flat,range,selectionRange,
          ref:file+':'+(line+1)+':'+(character+1)};
        rows.push(row);
        if(parent) parent.children.push(row.id);
        if(s.children!==undefined) {
          check(Array.isArray(s.children));
          for(const child of s.children) visit(child,row,depth+1);
        }
      }
      for(const s of doc.symbols) visit(s,null,0);
      files.push({path:file,count:rows.length-first});
    }
    return {generatedAt,files,rows};
  }
  function at(index,file,line,character) {
    const p=point({line,character});
    return index.rows.filter(r=>r.file===file && cmp(r.range.start,p)<=0 &&
      (cmp(p,r.range.end)<0 || (cmp(r.range.start,r.range.end)===0 && !cmp(p,r.range.start))))
      .sort((a,b)=>b.depth-a.depth);
  }
  function match(row,query) {
    return (row.qualified+' '+row.file).toLowerCase().includes(query.trim().toLowerCase());
  }
  return {parse,path,kinds,maxBytes,freshness,at,match};
})();
if (typeof module !== 'undefined') module.exports=SymbolIndex;
