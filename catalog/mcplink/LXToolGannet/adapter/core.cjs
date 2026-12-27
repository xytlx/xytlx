'use strict';
// Shared by the browser build and the local adapter. No file or network access here.
const Gannet = (() => {
  const MAX=4*1024*1024, encoder=new TextEncoder();
  const bytes=s=>encoder.encode(s).length;
  const object=v=>v!==null && typeof v==='object' && !Array.isArray(v);
  const label=(v,max=128)=>typeof v==='string' && v.length>0 && v.length<=max &&
    v.trim()===v && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v);
  function check(ok,code,where=''){
    if(!ok) throw Object.assign(new Error(code),{code,where});
  }
  function bounded(v,depth=0){
    check(depth<=48,'DEPTH');
    if(typeof v==='number') check(Number.isFinite(v) && (!Number.isInteger(v)||Number.isSafeInteger(v)),'JSON');
    if(v && typeof v==='object') for(const k of Object.keys(v)) bounded(v[k],depth+1);
  }
  function parse(s){
    check(typeof s==='string' && s.length<=MAX && bytes(s)<=MAX,'SIZE');
    let v;
    try{v=JSON.parse(s.replace(/^\uFEFF/,''));}catch{check(false,'JSON');}
    bounded(v);
    return v;
  }
  function pages(doc,fallback){
    const list=Array.isArray(doc)?doc:object(doc)&&Object.hasOwn(doc,'pages')?doc.pages:[doc];
    check(Array.isArray(list) && list.length<=1024,'FORMAT');
    return list.map((page,i)=>{
      const where='#'+(i+1);
      check(object(page),'FORMAT',where);
      const source=page.source===undefined?fallback:page.source;
      check(label(source,80),'SOURCE',where);
      const body=Object.hasOwn(page,'result')?page.result:page;
      check(object(body) && Array.isArray(body.tools),'FORMAT',where);
      const cursor=page.cursor, nextCursor=body.nextCursor;
      for(const c of [cursor,nextCursor])check(c===undefined || (typeof c==='string' && c.length>0 && c.length<=2048),'CURSOR',where);
      return {source,cursor,nextCursor,tools:body.tools};
    });
  }
  function index(doc){
    bounded(doc);
    check(bytes(JSON.stringify(doc))<=MAX,'SIZE');
    const input=pages(doc), chains=new Map(), sources=new Map(), rows=[], names=new Map();
    for(const page of input){
      if(!chains.has(page.source)) chains.set(page.source,new Map());
      const chain=chains.get(page.source);
      check(!chain.has(page.cursor),'PAGE',page.source);
      chain.set(page.cursor,page);
    }
    check(chains.size<=128,'SIZE');
    for(const [source,chain] of chains){
      const seen=new Set(), entries=new Map();
      sources.set(source,entries);
      let cursor;
      do{
        check(!seen.has(cursor),'CYCLE',source);
        seen.add(cursor);
        const page=chain.get(cursor);
        check(page,'MISSING',source);
        for(const [i,t] of page.tools.entries()){
          const where=source+' · '+seen.size+' / '+(i+1);
          check(object(t) && label(t.name) && object(t.inputSchema) && t.inputSchema.type==='object' &&
            (t.inputSchema.properties===undefined || object(t.inputSchema.properties)) &&
            (t.description===undefined || typeof t.description==='string'),'TOOL',where);
          check(!entries.has(t.name),'DUPLICATE',source+' / '+t.name);
          check(rows.length<10000 && bytes(JSON.stringify(t))<=65536,'SIZE',where);
          entries.set(t.name,t);
          names.set(t.name,(names.get(t.name)||0)+1);
          const desc=t.description||'';
          const short=desc.length<=160?desc:desc.slice(0,159).replace(/[\ud800-\udbff]$/,'')+'…';
          rows.push({source,name:t.name,description:short,text:(t.name+'\n'+source+'\n'+desc).toLowerCase()});
        }
        cursor=page.nextCursor;
      }while(cursor!==undefined);
      check(seen.size===chain.size,'ORPHAN',source);
    }
    function get(source,name){
      check(label(source,80)&&label(name),'ARGS');
      const tool=sources.get(source)?.get(name);
      check(tool,'UNKNOWN');
      return tool;
    }
    function search(args={},alpha=false,sharedOnly=false){
      check(object(args) && Object.keys(args).every(k=>['query','source','name','limit','offset'].includes(k)),'ARGS');
      const {query='',source,name='',offset=0,limit=10}=args;
      check(typeof query==='string' && query.length<=256 && typeof name==='string' && name.length<=128 &&
        (source===undefined || label(source,80)) && Number.isInteger(limit) && limit>0 && limit<=20 &&
        Number.isInteger(offset) && offset>=0 && offset<=10000,'ARGS');
      const words=query.toLowerCase().split(/\s+/u).filter(Boolean);
      const hits=rows.filter(row=>(!sharedOnly||names.get(row.name)>1) && (source===undefined||row.source===source) &&
        row.name.toLowerCase().includes(name.toLowerCase()) && words.every(w=>row.text.includes(w)));
      if(alpha)hits.sort((a,b)=>a.name.localeCompare(b.name,'en'));
      const items=hits.slice(offset,offset+limit).map(({source,name,description})=>({source,name,description,shared:names.get(name)>1}));
      return {total:hits.length,items,nextOffset:offset+limit<hits.length?offset+limit:null};
    }
    function pack(selected){
      const groups=new Map();
      if(selected===undefined)for(const key of sources.keys())groups.set(key,[]);
      for(const {source,name} of selected??rows){
        if(!groups.has(source))groups.set(source,[]);
        groups.get(source).push(get(source,name));
      }
      const catalog={pages:Array.from(groups,([source,tools])=>({source,tools}))};
      check(bytes(JSON.stringify(catalog))<=MAX,'SIZE');
      return catalog;
    }
    pack();
    return {count:rows.length,pageCount:input.length,shared:[...names.values()].filter(n=>n>1).length,
      sources:[...sources].map(([source,m])=>({source,count:m.size})),search,get,export:pack};
  }
  return {index,parse,pages,MAX,object,check,bytes};
})();
if(typeof module!=='undefined') module.exports=Gannet;
