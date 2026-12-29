const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = s => path.join(__dirname, '..', s);
const core = fs.existsSync(file('extension/core.js')) ? require(file('extension/core.js')) : {};
const source = '# A\ntext\n#### Hill\n## Hill\nH6: Path\nPlain\n---\n';
test('ATX, labels and setext preserve order and skip code', () => {
  assert.ok(core.parse, 'provide a text parser');
  const rows = core.parse(source + '    # indented\n~~~js\n# fake\n~~~~\n```\n## fake\n```\n# End ##').filter(x=>x.level);
  assert.deepEqual(rows.map(x=>[x.level,x.title]),[[1,'A'],[4,'Hill'],[2,'Hill'],[6,'Path'],[2,'Plain'],[1,'End']]);
});
test('unclosed, mixed and nested fences stay literal',()=>{
  assert.ok(core.parse);
  assert.deepEqual(core.parse('````\n```\n# Hidden\n~~~\n# Still hidden').filter(x=>x.level),[]);
  assert.equal(core.parse('# A\r\n# B').length,2);
  assert.throws(()=>core.parse('x'.repeat(1048577)), /limit/);
  assert.throws(()=>core.parse('# H\n'.repeat(501)), /limit/);
});
test('nearest ancestor, stable occurrences, filter through folds',()=>{
  assert.ok(core.tree, 'provide a heading tree');
  const rows=core.tree(core.parse(source).filter(x=>x.level));
  assert.deepEqual(rows.map(x=>x.depth), [0,1,1,2,1]);
  assert.deepEqual(rows.map(x=>x.parent), [-1,0,0,2,0]);
  const folded = new Set([0,2]);
  assert.deepEqual(core.view(rows,folded,''),[0]);
  assert.deepEqual(core.view(rows,folded,'pAtH'),[0,2,3]);
  assert.deepEqual(core.view(rows,folded,'hill'),[0,1,2]);
  assert.deepEqual(core.view(rows,folded,'xyz'),[]);
  assert.deepEqual([...folded],[0,2]);
});
test('only opt-in unambiguous links, no credentials, parameters or route fragments',()=>{
  assert.ok(core.link);
  const url='https://page.invalid/notes';
  assert.equal(core.link(url+'#old','潮',1),url+'#%E6%BD%AE');
  for(const id of ['',' ','a b','a#:~:text=x','/route','a\n']) assert.equal(core.link(url,id,1),'');
  for(const u of ['file:///a','https://a:b@host/','https://host/?id=4',url+'#/route',url+'#!route','bad']) assert.equal(core.link(u,'a',1),'');
  assert.equal(core.link(url,'a',2),'');
});
test('plain text stays literal and Markdown escapes markup and keeps the tree',()=>{
  assert.ok(core.output);
  const rows=core.tree([{level:2,title:'A [x](y)'},{level:5,title:'<img>'}]);
  assert.equal(core.output(rows,'txt'), 'A [x](y)\n  <img>');
  assert.equal(core.output(rows,'md', i=>i?'':'https://a/#id'), '- [A \\[x\\]\\(y\\)](https://a/#id)\n  - \\<img\\>');
});
test('manifest has only gesture, scripting and local preference capabilities',()=>{
  assert.ok(fs.existsSync(file('extension/manifest.json')),'provide MV3');
  const m = JSON.parse(fs.readFileSync(file('extension/manifest.json')));
  assert.equal(m.manifest_version,3);
  assert.equal(m.version,'0.1.1');
  assert.deepEqual(m.permissions.slice().sort(),['activeTab','scripting','storage']);
  for(const key of ['host_permissions','optional_host_permissions','content_scripts','background','commands','externally_connectable','web_accessible_resources']) assert.ok(!(key in m));
  for(const [size,p] of Object.entries(m.icons)){
    const b=fs.readFileSync(file('extension/'+p));
    assert.equal(b.readUInt32BE(16),Number(size)); assert.equal(b.readUInt32BE(20),Number(size));
  }
});
test('portable build exists, local resources only',()=>{
  assert.ok(fs.existsSync(file('LXHeadingDunlin.html')), 'provide standalone reader');
  const h=fs.readFileSync(file('LXHeadingDunlin.html'),'utf8');
  assert.doesNotMatch(h,/<script[^>]+src=|<link[^>]+href=|https?:\/\/(?!www.w3.org)/i);
  assert.match(h,/<title>LXHeadingDunlin/);
  assert.doesNotMatch(h,/unsafe-inline|unsafe-eval/);
});
