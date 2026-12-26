const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = fs.existsSync(__dirname + '/../extension/core.js') ? require('../extension/core.js') : {};
test('installation and profile startup enable only a registered toolbar handler without accessing tabs',async()=>{
  const handlers={};
  const events=[];
  const listen=key=>({addListener(fn){handlers[key]=fn;}});
  const chrome={
    action:{onClicked:listen('click'),async enable(){events.push(typeof handlers.click);}},
    runtime:{onStartup:listen('startup')}
  };
  const self={addEventListener(key,fn){handlers[key]=fn;}};
  // Exercise our bundled listener code only, with no page or scripting API supplied.
  const worker=fs.readFileSync(__dirname+'/../extension/worker.js','utf8');
  require('node:vm').runInNewContext(worker,{chrome,self});
  assert.deepEqual(events,[]);
  let installed;
  handlers.activate({waitUntil(promise){installed=promise;}});
  assert.ok(installed);
  await installed;
  await handlers.startup();
  assert.deepEqual(events,['function','function']);
});
const link = name => ({ $ref: '#/components/schemas/' + name });
test('schema aliases match a unique title without confusing duplicate names',()=>{
  const rows=read({openapi:'3.1.0',components:{schemas:{SeaState:{title:'Water level'}}}}).rows;
  assert.equal(core.combine(rows,[{kind:'schema',name:'Water level'}])[0].target,'Water level');
});
test('shared path items preserve the definition pointer',()=>{
  const doc=read({openapi:'3.1.0',paths:{'/sea':{$ref:'#/components/pathItems/Coast'}},
    components:{pathItems:{Coast:{get:{summary:'Coastal view'}}}}});
  assert.equal(doc.rows[0].anchor,'#/components/pathItems/Coast/get');
});
test('an ambiguous title cannot silently attach a different model',()=>{
  const rows=read({openapi:'3.1.0',components:{schemas:{X:{title:'Gauge'},Y:{title:'Gauge'}}}}).rows;
  assert.throws(()=>core.combine(rows,[{kind:'schema',name:'Gauge'}]),/mismatch/);
});
test('fields from request parameters are local and only actual model references become links',()=>{
  const op=read().rows[0];
  assert.equal(op.responses[0].model,'Buoy');
  assert.equal(op.params[0].model,'');
});
const api = {
  openapi: '3.1.0', info: {title:'Beacon', version:'2'},
  paths: {'/a~b/{id}': {
    parameters:[{name:'id', in:'path', schema:{type:'integer'}},{name:'near',in:'query'}],
    get: {operationId:'getBuoy',summary:'Read buoy',description:'Latest tidal level',tags:['Sea','Dock'],
      parameters:[{$ref:'#/components/parameters/Near'}],
      responses:{200:{description:'Found',content:{'application/json':{schema:link('Buoy')}}}}},
    post:{tags:['Sea'],requestBody:{content:{'application/json':{schema:link('Buoy')}}}}
  }},
  components: {
    parameters:{Near:{name:'near',in:'query',description:'Site radius',schema:{type:'number'}}},
    schemas:{Buoy:{type:'object',properties:{point:{type:'object',properties:{latitude:{type:'number'}}},related:link('Buoy')}},
      'A/B ~':{description:'Hidden model', type:'string'}, Loop:link('Loop')}
  }
};
function read(obj=api){
  assert.equal(typeof core.parse,'function','Needs a local OpenAPI index');
  return core.parse(JSON.stringify(obj));
}
test('one result for all terms across path, secondary tag, description and referenced parameter',()=>{
  const doc = read();
  assert.equal(doc.rows.length,6);
  const [hit] = core.search(doc.rows,'/A~b TiDal RADIUS','GET','Dock');
  assert.equal(hit.id,'getBuoy');
  assert.equal(hit.params.length,2);
  assert.equal(hit.params[0].required,true);
  assert.equal(hit.params[1].type,'number');
  assert.equal(hit.responses[0].type,'Buoy');
  assert.equal(core.search(doc.rows,'tidal','POST').length,0);
  assert.equal(core.search(doc.rows,'','GET','unknown').length,0);
  assert.equal(core.search(doc.rows,'getBuoy GET')[0].name,'/a~b/{id}');
});
test('URI fragments are pointers with escaped tokens and named nested schema fields',()=>{
  const doc=read();
  assert.equal(doc.rows[0].anchor,'#/paths/~1a~0b~1%7Bid%7D/get');
  assert.equal(core.search(doc.rows,'hidden model')[0].anchor,'#/components/schemas/A~1B%20~0');
  const a = core.search(doc.rows,'latitude').find(x=>x.name==='Buoy');
  assert.ok(a.fields.some(f=>f.name==='point.latitude'));
  assert.ok(core.search(doc.rows,'Buoy','POST').length);
});
test('page presence requires a unique target, reject cross-document mixtures',()=>{
  const doc = read();
  const onPage = {method:'GET',name:'/a~b/{id}',tags:['Dock'],anchor:'#a',summary:'Buoy'};
  const rows = core.combine(doc.rows,[onPage]);
  assert.equal(rows.length,6);
  assert.equal(rows[0].page,true);
  assert.equal(rows[1].page,false);
  assert.equal(core.combine(doc.rows,[onPage,onPage])[0].page,false);
  for (const part of [[],[{...onPage,method:'PUT'}],[onPage,{...onPage,name:'/a~b/{ID}'}]]) {
    assert.throws(()=>core.combine(doc.rows,part),/mismatch/);
  }
});
test('no external resolution, credential values or inherited object keys',()=>{
  const obj=structuredClone(api);
  obj.components.schemas.Remote={$ref:'https://remote.invalid/ignored.json'};
  obj.components.schemas.Unknown={$ref:'#/constructor'};
  obj.components.securitySchemes={unused:{description:'not-a-doc-field'}};
  const doc=read(obj);
  assert.equal(core.search(doc.rows,'not-a-doc-field').length,0);
  assert.ok(doc.rows.find(x=>x.name==='Remote').unresolved);
  assert.ok(doc.rows.find(x=>x.name==='Loop').unresolved);
  assert.ok(doc.rows.find(x=>x.name==='Unknown').unresolved);
});
test('invalid or incompatible input fails closed',()=>{
  assert.equal(typeof core.parse,'function');
  for(const s of ['{','null','[]','{}','{"openapi":"3.1.0","paths":[]}',JSON.stringify({...api,openapi:'2.0'})]){
    assert.throws(()=>core.parse(s),/invalid|version|empty/);
  }
});
test('last of 3000 operations is searchable independently of visible rows',()=>{
  const paths=Object.fromEntries(Array.from({length:3000},(_,i)=>['/reading/'+i,{get:{summary:'Gauge'}}]));
  const doc=read({openapi:'3.0.3',paths});
  assert.equal(core.search(doc.rows,'gauge 2999').length,1);
});

test('standalone reusable parameters and inline request fields remain discoverable',()=>{
  const obj=structuredClone(api);
  obj.paths['/a~b/{id}'].post.requestBody.content['application/json'].schema={properties:{depthBelow:{type:'number'}}};
  const rows=read(obj).rows;
  assert.equal(core.search(rows,'radius').find(r=>r.kind==='param').anchor,'#/components/parameters/Near');
  assert.equal(core.search(rows,'depthBelow')[0].method,'POST');
});
