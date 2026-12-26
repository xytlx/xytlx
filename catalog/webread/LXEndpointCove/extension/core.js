'use strict';
const Cove = (() => {
  const limit = 16 * 1024 * 1024;
  const object = x => x && typeof x === 'object' && !Array.isArray(x);
  const text = x => typeof x === 'string' ? x : '';
  const strings = x => Array.isArray(x) ? x.filter(s=>text(s)) : [];
  const list = x => Array.isArray(x) ? x : [];
  const entries = x => object(x) ? Object.entries(x) : [];
  const segment = x => encodeURIComponent(x.replaceAll('~','~0').replaceAll('/','~1'));
  const fail = reason => { throw Error(reason); };
  const methods = ['get','put','post','delete','patch','options','head','trace','query'];
  const key = r => JSON.stringify([r.kind || (r.method ? 'op' : 'schema'),r.method || '',r.name]);

  // A pointer is a document location. Never convert it to a guessed site URL.
  function parse(input) {
    if (input.length > limit || new TextEncoder().encode(input).length > limit) fail('size');
    let root;
    try { root = JSON.parse(input.replace(/^\uFEFF/,'')); } catch { fail('invalid'); }
    if (!object(root) || !/^3\.\d+\.\d+(?:[-+].*)?$/.test(text(root.openapi))) fail('version');
    if (root.paths !== undefined && !object(root.paths)) fail('invalid');
    const rows = [];
    let remaining = 250000, bytes = 0, warnings = 0;
    function spend() { if (--remaining < 0) fail('complex'); }
    function resolve(initial) {
      const visited = new Set();
      let item = initial;
      while (object(item) && Object.hasOwn(item,'$ref')) {
        spend();
        const ref = text(item.$ref);
        if (!ref.startsWith('#/') || visited.has(ref) || visited.size >= 64) return null;
        visited.add(ref);
        let parts;
        try { parts = decodeURIComponent(ref.slice(2)).split('/'); } catch { return null; }
        item = root;
        for (const part of parts) {
          spend();
          const k = part.replaceAll('~1','/').replaceAll('~0','~');
          if (!item || typeof item !== 'object' || !Object.hasOwn(item,k)) return null;
          item = item[k];
        }
      }
      return object(item) || typeof item === 'boolean' ? item : null;
    }
    function type(s) {
      if (typeof s === 'boolean') return String(s);
      if (!object(s)) return '';
      if (s.$ref) {
        const ref = text(s.$ref);
        if (!ref.startsWith('#/')) return '$ref';
        const name = ref.split('/').pop();
        try { return decodeURIComponent(name).replaceAll('~1','/').replaceAll('~0','~'); }
        catch { return '$ref'; }
      }
      const base = text(s.type) || strings(s.type).join(' | ') ||
        (s.properties ? 'object' : s.items ? 'array' : ['oneOf','allOf','anyOf'].find(k=>s[k]) || '');
      return base + (s.format && text(s.format) ? ' · '+s.format : '');
    }
    function model(s) {
      const ref=text(s?.$ref);
      if(!/^#\/components\/schemas\/[^/]+$/.test(ref))return '';
      const name=type(s);
      return object(root.components?.schemas) && Object.hasOwn(root.components.schemas,name) ? name : '';
    }
    function inspect(row, schema, prefix='', depth=0) {
      spend();
      if (depth>48 || prefix.length>16384) fail('complex');
      if (!object(schema)) return;
      const field = (name,s,required=false) => {
        spend();
        const kind=type(s);
        bytes += name.length + kind.length + text(s?.description).length;
        if (bytes>48000000) fail('complex');
        if (s?.$ref && resolve(s)===null) row.unresolved=true;
        row.fields.push({name,model:model(s),type:kind,description:text(s?.description),required});
        inspect(row,s,name,depth+1);
      };
      const required = new Set(strings(schema.required));
      for (const [name,val] of entries(schema.properties)) {
        field(prefix ? prefix+'.'+name : name,val,required.has(name));
      }
      if (schema.items !== undefined) field(prefix+'[]',schema.items);
      if (object(schema.additionalProperties)) field(prefix+'.*',schema.additionalProperties);
      for(const tag of ['allOf','oneOf','anyOf']) {
        list(schema[tag]).forEach((s,i)=>field((prefix ? prefix+'.' : '')+tag+'['+i+']',s));
      }
    }
    function base(kind,name,anchor) {
      spend();
      return {kind,name,anchor,method:'',tags:[],params:[],fields:[],responses:[],
        id:'',summary:'',description:'',type:'',unresolved:false,page:false};
    }
    function finish(row) {
      bytes += JSON.stringify(row).length;
      if (bytes>64000000 || rows.length>=50000) fail('complex');
      if (row.unresolved) warnings++;
      row.index = words(row);
      rows.push(row);
    }
    function media(row, data, label) {
      const d = resolve(data);
      if (!d) { row.unresolved=true; return; }
      const content=entries(d.content);
      if (!content.length) content.push(['',{}]);
      for (const [mime,item] of content) {
        spend();
        const schema=item?.schema;
        if (schema?.$ref && resolve(schema)===null) row.unresolved=true;
        row.responses.push({name:label,mime,model:model(schema),type:type(schema),required:d.required===true,description:text(d.description)});
        inspect(row,schema,label);
      }
    }
    function parameters(row, values) {
      const result = new Map();
      for (const raw of values) {
        spend();
        const p = resolve(raw);
        if (!object(p) || !text(p.name)) { row.unresolved=true; continue; }
        const place=text(p.in);
        const id=JSON.stringify([place==='header' ? p.name.toLowerCase() : p.name,place]);
        result.set(id,p);
      }
      for (const p of result.values()) {
        const schema=p.schema ?? entries(p.content)[0]?.[1]?.schema;
        if (schema?.$ref && resolve(schema)===null) row.unresolved=true;
        row.params.push({name:p.name,place:text(p.in),required:p.in==='path'||p.required===true,
          model:model(schema),type:type(schema),description:text(p.description)||text(schema?.description)});
        inspect(row,schema,p.name);
      }
    }
    function pathItem(name, raw, anchor, source, depth=0) {
      spend();
      if (depth>10) fail('complex');
      const path=resolve(raw);
      if (!object(path)) { warnings++; return; }
      const ops=entries(path).filter(([m])=>methods.includes(m));
      for (const [m,o] of entries(path.additionalOperations)) ops.push(['additionalOperations/'+m,o]);
      for (const [m,o] of ops) {
        if (!object(o)) { warnings++; continue; }
        const sub=m.split('/').map(segment).join('/');
        // For referenced path items link to the definition that contains the operation.
        const target = raw.$ref ? definition(raw) : anchor;
        const row=base('op',name,target+'/'+sub);
        row.method=m.startsWith('additionalOperations/') ? m.slice('additionalOperations/'.length) : m.toUpperCase();
        row.source=source;
        row.id=text(o.operationId);
        row.tags=strings(o.tags);
        row.summary=text(o.summary) || text(path.summary);
        row.description=[text(path.description),text(o.description)].filter(Boolean).join('\n');
        row.deprecated=o.deprecated===true;
        parameters(row,[...list(path.parameters),...list(o.parameters)]);
        if (o.requestBody) media(row,o.requestBody,'requestBody');
        for (const [code,res] of entries(o.responses)) if(!code.startsWith('x-')) media(row,res,code);
        finish(row);
        for(const [cb,ref] of entries(o.callbacks)){
          const callback=resolve(ref);
          if(!callback) { warnings++; continue; }
          const at=ref.$ref ? definition(ref) : row.anchor+'/callbacks/'+segment(cb);
          for (const [expr,entry] of entries(callback)) {
            if (!expr.startsWith('x-')) pathItem(expr,entry,at+'/'+segment(expr),'callbacks',depth+1);
          }
        }
      }
    }
    function definition(item) {
      let ref;
      while (item?.$ref) {
        spend();
        ref=item.$ref;
        item=decodeURIComponent(ref.slice(2)).split('/').reduce((o,k)=>o[k.replaceAll('~1','/').replaceAll('~0','~')],root);
      }
      return ref;
    }
    for(const section of ['paths','webhooks']) {
      for(const [name,p] of entries(root[section])) {
        if (section==='paths' && !name.startsWith('/') || name.startsWith('x-')) continue;
        pathItem(name,p,'#/'+section+'/'+segment(name),section);
      }
    }
    for (const [name,s] of entries(root.components?.schemas)) {
      const row=base('schema',name,'#/components/schemas/'+segment(name));
      const schema=resolve(s);
      row.unresolved=schema===null;
      row.summary=text(s?.title)||text(schema?.title);
      row.description=text(s?.description)||text(schema?.description);
      row.type=type(s);
      inspect(row,schema);
      finish(row);
    }
    for (const [name,p] of entries(root.components?.parameters)) {
      const row=base('param',name,'#/components/parameters/'+segment(name));
      parameters(row,[p]);
      finish(row);
    }
    if (!rows.length) fail('empty');
    return {rows,title:text(root.info?.title),version:text(root.info?.version),oas:root.openapi,warnings};
  }
  function words(r) {
    const fields=[...r.params,...r.fields,...r.responses];
    return [r.method,r.name,r.id,r.summary,r.description,r.type,...r.tags,
      ...fields.map(f=>[f.name,f.place,f.type,f.mime,f.description].join(' '))].join(' ').toLowerCase();
  }
  function search(rows,q='',method='',tag='') {
    const terms=q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter(r=>(!method || r.method===method) && (!tag || r.tags.includes(tag))
      && terms.every(t=>(r.index ?? words(r)).includes(t)));
  }
  function combine(rows,visible,strict=true) {
    const counts=new Map(), targets=new Map(), aliases=new Map();
    const eligible = r => (!r.source || r.source==='paths') && r.kind!=='param';
    const local=new Set(rows.filter(eligible).map(key));
    for(const row of rows){
      if(row.kind!=='schema'||!row.summary||row.summary===row.name)continue;
      const alias=key({...row,name:row.summary});
      aliases.set(alias,aliases.has(alias)||local.has(alias)?null:key(row));
    }
    if(strict&&!visible.length)fail('mismatch');
    for(const v of visible){
      const k=key(v);
      const actual=aliases.has(k)?aliases.get(k):k;
      if(strict && !local.has(actual))fail('mismatch');
      counts.set(actual,(counts.get(actual)||0)+1);
      targets.set(actual,v.name);
    }
    return rows.map(r=>{
      const k=key(r);
      return {...r,page:eligible(r) && counts.get(k)===1,target:targets.get(k),
        ambiguous:counts.get(k)>1 || aliases.get(k)===null};
    });
  }
  return {limit,parse,search,combine,key};
})();
if (typeof module!=='undefined') module.exports=Cove;
