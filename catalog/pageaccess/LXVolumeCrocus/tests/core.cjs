const test=require('node:test'), assert=require('node:assert/strict');
const {site, parse, merge, pack, delta, locale}=require('../extension/core.js');
const sample={site:'https://media.example',volume:35};
test('site key excludes paths and keeps scheme and port',()=>{
 assert.equal(site(' HTTPS://MEDIA.example:443/play?id=7 '),sample.site);
 assert.equal(site('http://Media.example:8071'),'http://media.example:8071');
 assert.equal(site('media.example'),'https://media.example');
 for(const s of ['file:///tmp','javascript:0','data:text/html,a','https://u@a.test','https://x:pwd@host','', 'bad site','//test','https:/a','http://a\\test'])assert.throws(()=>site(s),s);
});
test('strict, portable rule format including zero',()=>{
 const rules=[sample,{site:'http://a.test:82',volume:0}];
 assert.deepEqual(parse(pack(rules)),rules);
 for(const volume of [101,-1,1.2,'50',null,true,{}])assert.throws(()=>pack([{...sample,volume}]));
 for(const bad of [{version:2,rules}, {version:1,rules,extra:2}, {}, [],{version:1,rules:[{...sample,site:'https://media.example/path'}]}])assert.throws(()=>parse(JSON.stringify(bad)));
 for(const r of [[sample,sample],[{...sample,other:1}],Array.from({length:201},(_,i)=>({site:'https://a'+i+'.test',volume:i%100}))])assert.throws(()=>pack(r));
 assert.throws(()=>parse(' '.repeat(300000)+pack([])));
});
test('review can be cancelled without changing previous rules',()=>{
 let original=[sample];
 assert.deepEqual(merge(original,[{...sample,volume:0}]),[{...sample,volume:0}]);
 assert.equal(original[0].volume,35);
});
test('increases include reset to precise original, zero preserved',()=>{
 const rows=[{id:1,volume:.456,original:.991},{id:2,volume:.8,original:0}];
 assert.deepEqual(delta(rows,0).map(r=>r.target),[0,0]);
 assert.deepEqual(delta(rows,null).map(r=>r.target),[.991,0]);
 assert.deepEqual(delta(rows,46).map(r=>r.raise),[true,false]);
 assert.throws(()=>delta(rows,200));
});
test('explicit locale only',()=>{
 assert.equal(locale('zh-CN'),'zh-CN');
 for(const value of ['zh','auto',null,undefined,'en','fr'])assert.equal(locale(value),'en');
});
