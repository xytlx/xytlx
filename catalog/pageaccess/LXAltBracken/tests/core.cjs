const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const file = require('node:path').join(__dirname, '../extension/core.js');
const api = fs.existsSync(file) ? require(file) : {};
function item(data, refs) {
  assert.equal(typeof api.read, 'function', 'A reader must distinguish declared image text');
  return api.read(data, key => refs?.[key]);
}

test('No declaration, blank, explicitly presentational, uncertain and real alt are distinct', () => {
  const rows = [{}, {alt:'\t '}, {role:'none'}, {title:'a'}, {alt:'z'}].map(x=>item(x));
  assert.deepEqual(rows.map(x=>x.kind), ['missing','empty','decor','unknown','text']);
  assert.deepEqual(rows.map(x=>x.gap), [true,true,false,false,false]);
  assert.equal(item({'aria-hidden':'TRUE',alt:'x'}).kind,'decor');
  assert.equal(item({role:'presentation'}).kind,'decor');
  assert.equal(item({alt:'  X\n图'}).alt,'  X\n图');
});
test('Retain literal alt alongside label, ordered references, description and uncertainty', () => {
  const r = item({alt:'绘本','aria-label':'front','aria-labelledby':'b a lost',
    'aria-description':'blue','aria-describedby':'a'}, {a:'book',b:'green'});
  assert.equal(r.alt,'绘本');
  assert.deepEqual(r.notes, [['aria-label','front'],['aria-labelledby','green book'],
    ['aria-description','blue'],['aria-describedby','book']]);
  assert.equal(r.unresolved,true);
  assert.equal(item({'aria-labelledby':'absent'}).kind,'unknown');
  assert.equal(item({alt:'','aria-description':'mist'}).kind,'text');
  assert.equal(item({'aria-label':'View'}).gap,false);
  assert.equal(item({alt:'',title:'Hint'}).gap,false);
});
test('Folding is opt-in, mixed galleries respect policy, decoration never counts as a gap', () => {
  const a=item({}), b=item({alt:'yes'}), c=item({role:'none'}), d=item({title:'maybe'});
  for(const [list,mode,want] of [[[a],'off',false],[[a,b],'any',true],[[a,b],'all',false],
    [[a,c],'all',true],[[c],'all',false],[[a,d],'all',false],[[],'any',false]]) {
    assert.equal(api.fold(list,mode),want);
  }
});
test('JSON input is typed, capped and grouped without interpreting markup or paths', () => {
  assert.equal(typeof api.list, 'function','A validated description list must be available');
  const rows=api.list([{entry:'A',alt:'<bad>'},{entry:'A',role:'presentation'},{entry:'B'}]);
  assert.equal(rows.length,2);
  assert.equal(rows[0].items[0].alt,'<bad>');
  assert.equal(rows[1].items[0].kind,'missing');
  for(const bad of [null, {}, [1], [null], [{alt:4}], [{entry:[]}], [{src:'ignored'}], Array(501).fill({})])
    assert.throws(()=>api.list(bad));
});
test('Manifest has no persistent site or network access, icons are correctly sized', () => {
  const path=require('node:path'), dir=path.dirname(file);
  assert.ok(fs.existsSync(path.join(dir,'manifest.json')), 'Missing MV3 package');
  const m=require(path.join(dir,'manifest.json'));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting','storage']);
  for(const key of ['content_scripts','host_permissions','commands','web_accessible_resources']) assert.ok(!m[key]);
  for(const size of [16,32,48,128]){
    const b=fs.readFileSync(path.join(dir,m.icons[size]));
    assert.equal(b.readUInt32BE(16),size);
    assert.equal(b.readUInt32BE(20),size);
  }
});
test('No executable or external references in offline resources',()=>{
  const path=require('node:path').join(__dirname,'../LXAltBracken.html');
  assert.ok(fs.existsSync(path),'Missing standalone reader');
  const html=fs.readFileSync(path,'utf8');
  assert.match(html,/default-src 'none'/);
  assert.doesNotMatch(html,/<script\s+src=|<link[^>]+https?:|fetch\(|XMLHttpRequest|new Function\(/i);
});
