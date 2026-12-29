const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../extension/core.js');
const rules = {bot:true,auto:true};
const post = (badge, account='@news') => ({account, badge, text:'Bot 自动发布'});
test('only exact declared badges count, never names or text',()=>{
  for (const b of ['','robotics','Not a bot','Verified','Bot!','Auto editor']) {
    assert.equal(core.review(post(b,'@bot'),rules,[]).status,'keep');
  }
  for(const b of ['Bot',' BOT ','机器人','Automated','Automated account','自动发布','自动化账号']) {
    assert.equal(core.review(post(b),rules,[]).status,'match');
  }
});
test('rule families are independent and evidence is unchanged',()=>{
  const input = post(' 机器人 ');
  assert.deepEqual(core.review(input,{bot:false,auto:true},[]),{...input,kind:'bot',status:'keep'});
  assert.equal(core.review(post('Automated'),{bot:false,auto:true},[]).status,'match');
});
test('protection wins on exact handles including instance',()=>{
  assert.equal(core.review(post('Bot','@NeWs@a.example'),rules,['@news@a.example']).status,'safe');
  assert.equal(core.review(post('Bot','@news@b.example'),rules,['@news@a.example']).status,'match');
});
test('TSV keeps blank badges and original text, export JSON can be reopened',()=>{
  const parsed = core.parse('@sky\t\t机器人  \r\n@江\t自动发布\t🌿 <script>');
  assert.deepEqual(parsed,[{account:'@sky',badge:'',text:'机器人  '},{account:'@江',badge:'自动发布',text:'🌿 <script>'}]);
  assert.deepEqual(core.parse(JSON.stringify(parsed.map(row=>core.review(row,rules,[])))),parsed);
});
test('reject malformed and excessive input as a whole',()=>{
  for(const bad of ['','bad','[]','{}','null','@foo\tBot\tgood\nx','[null]',JSON.stringify([post('Bot','Alias')]),'@ok\t\t'+'a'.repeat(4097),'@ok\tBot\tb\n'.repeat(501),'云'.repeat(400000)]) {
    assert.throws(()=>core.parse(bad));
  }
});
test('minimum MV3 permissions and no automatic host access',()=>{
  const m = require('../extension/manifest.json');
  assert.deepEqual([...m.permissions].sort(),['activeTab','scripting']);
  assert.equal(m.manifest_version,3);
  for(const k of ['content_scripts','host_permissions','optional_host_permissions','background']) assert.ok(!m[k]);
});
