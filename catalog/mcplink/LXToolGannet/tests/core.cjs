'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const C=require('../adapter/core.cjs');
const tool=(name,description='蓝色 ocean chart')=>({name,description,inputSchema:{type:'object',properties:{x:{type:'number'}}}});
const p=(cursor,nextCursor,tools=[],source='sea')=>({source,cursor,nextCursor,tools});
const data={pages:[p('end',undefined,[tool('finish')]),p(undefined,'end',[tool('start')]),p(undefined,undefined,[tool('start','alt')],'bay')]};

test('unordered pages and same names from two sources are independently addressable',()=>{
 const idx=C.index(data);
 a.equal(idx.count,3);
 a.equal(idx.shared,1);
 a.deepEqual(idx.get('sea','finish'),tool('finish'));
 a.equal(idx.get('bay','start').description,'alt');
 a.throws(()=>idx.get('SEA','start'),/UNKNOWN/);
 const out=idx.search({query:'OCEAN 蓝色',source:'sea',limit:1});
 a.equal(out.total,2);
 a.equal(out.nextOffset,1);
 a.equal(out.items[0].inputSchema,undefined);
 a.equal(idx.search({query:'bay start'}).total,1);
 a.equal(idx.search({name:'FIN'}).total,1);
 a.equal(idx.search({query:'查无'}).total,0);
});
test('selection export preserves metadata, including arbitrary JSON keys',()=>{
 const raw=JSON.parse('{"__proto__":{"flag":23},"name":"find","inputSchema":{"type":"object"},"outputSchema":{"type":"object"}}');
 const idx=C.index({source:'__proto__',result:{tools:[raw]}});
 const copy=C.index(JSON.parse(JSON.stringify(idx.export([{source:'__proto__',name:'find'}]))));
 a.deepEqual(copy.get('__proto__','find'),raw);
 a.equal({}.flag,undefined);
 a.equal(C.index(C.index(data).export([{source:'bay',name:'start'}])).count,1);
});
for(const [label,pages,code] of [
 ['gap',[p(undefined,'gone')],'MISSING'],
 ['missing start',[p('b')],'MISSING'],
 ['orphan',[p(),p('b')],'ORPHAN'],
 ['cycle',[p(undefined,'b'),p('b','c'),p('c','b')],'CYCLE'],
 ['repeated cursor',[p(),p()],'PAGE'],
 ['same source collision',[p(undefined,'b',[tool('x')]),p('b',undefined,[tool('x')])],'DUPLICATE'],
 ['bad schema',[p(undefined,undefined,[{name:'x'}])],'TOOL'],
 ['empty name',[p(undefined,undefined,[tool(' ')])],'TOOL'],
 ['number cursor',[p(23)],'CURSOR'],
 ['oversize definition',[p(undefined,undefined,[tool('x','z'.repeat(66000))])],'SIZE']
]) test(label,()=>a.throws(()=>C.index({pages}),new RegExp(code)));
test('realistic scale, capped summaries and page traversal',()=>{
 const tools=Array.from({length:3642},(_,i)=>tool('t'+i,'x'.repeat(220)));
 const idx=C.index({pages:[p(undefined,'2',tools.slice(0,1000)),p('2',undefined,tools.slice(1000))]});
 a.equal(idx.search({query:'t3641'}).items[0].name,'t3641');
 a.equal(idx.search({offset:3640}).items.length,2);
 a.ok(idx.search({}).items[0].description.length<=160);
 for(const q of [{limit:21},{limit:0},{query:9},{offset:-1},{path:'bad'},{source:[]}])a.throws(()=>idx.search(q),/ARGS/);
});
test('raw responses can be labeled and merged, preserving opaque cursors',()=>{
 const pages=C.pages({result:{tools:[tool('a')],nextCursor:'==x=='}},'one');
 a.equal(C.index({pages:[...pages,{cursor:'==x==',source:'one',result:{tools:[tool('b')]}}]}).count,2);
 a.equal(C.index({source:'a',tools:[]}).count,0);
 a.throws(()=>C.index({tools:[]}),/SOURCE/);
 a.throws(()=>C.parse('{"x":1e999}'),/JSON/);
 a.throws(()=>C.parse('['.repeat(60)+']'.repeat(60)),/DEPTH/);
});
test('name order sorts before taking a page and leaves original order intact',()=>{
 const i=C.index(data);
 a.equal(i.search({limit:1},true).items[0].name,'finish');
 a.equal(i.search({limit:1}).items[0].name,'start');
});
test('shared-name filter finds both sources even if definitions differ',()=>{
 const i=C.index(data);
 a.equal(i.search({},false,true).total,2);
 a.equal(i.search({source:'sea'},false,true).total,1);
});
