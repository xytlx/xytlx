const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=path.join(__dirname,'../extension');
const C=require('../extension/core.js');
const url='https://github.com/One/river';
const a={url,tags:['web','资料']},b={url:url+'2',tags:['资料']},c={url:url+'3',tags:[]};
const rows=[a,b,c];
test('only safe repository roots, never query credentials or navigation',()=>{
  assert.equal(C.clean(url+'.git/?x=2#key'),url);
  for(const v of ['http://github.com/a/b','https://github.com.evil/a/b','https://a@github.com/a/b','https://github.com/topics/ml','https://github.com/stars/someone',url+'/issues',url+'/../x','https://github.com/one/..','https://github.com/a/a%20b',{},77]) assert.equal(C.clean(v),null);
});
test('review input, identify bad lines and deduplicate case variants',()=>{
  assert.deepEqual(C.parse([url,'bad',url.toLowerCase(),url+'2'].join('\n')),{items:[{url,tags:[]},{url:b.url,tags:[]}],bad:[2],duplicates:1});
});
test('AND, OR, text and untagged',()=>{
  assert.deepEqual(C.filter(rows,['web','资料'],'all',''),[a]);
  assert.deepEqual(C.filter(rows,['web','资料'],'any','ONE'),[a,b]);
  assert.deepEqual(C.filter(rows,[],'any','river2'),[b]);
  assert.deepEqual(C.filter(rows,[],'all','',true),[c]);
});
test('merge is additive, immutable, case insensitive for URLs',()=>{
  const out=C.merge(rows,[{url:url.toUpperCase(),tags:['web','WEB','Lab tools']}]);
  assert.deepEqual(out[0],{url,tags:['web','资料','WEB','Lab tools']});
  assert.equal(a.tags.length,2);
  assert.deepEqual(C.parse(C.encode(out)).items,out);
});
test('add, remove and delete only selected rows',()=>{
 const targets=new Set([url,b.url]);
 const updated=C.change(rows,targets,'add',['web','tool']);
 assert.deepEqual(updated[1].tags,['资料','web','tool']);
 assert.deepEqual(C.change(updated,targets,'remove',['资料','tool'])[0].tags,['web']);
 assert.deepEqual(C.change(updated,targets,'delete',[]),[c]);
 assert.equal(b.tags.length,1);
});
test('reject invalid backups and limits without partial results',()=>{
 for(const v of ['[]','{}','{',JSON.stringify({version:2,items:[]}),JSON.stringify({version:1,items:[a,{url:'data:,foo',tags:[]}]}),'a'.repeat(2097153)]) assert.throws(()=>C.parse(v));
 for(const tags of [[''],['x'.repeat(41)],['a,b'],[true],Array.from({length:25},(_,i)=>String(i))])assert.throws(()=>C.merge([],[{url,tags}]));
 assert.throws(()=>C.merge([],Array.from({length:2001},(_,i)=>({url:url+i,tags:[]}))));
});
test('permissions limited to a one-shot read',()=>{
 const m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
 assert.equal(m.manifest_version,3);assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
 for(const k of ['content_scripts','host_permissions','optional_host_permissions','optional_permissions','externally_connectable'])assert.ok(!(k in m));
});
