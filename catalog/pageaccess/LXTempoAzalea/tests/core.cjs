const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const load = () => {
  assert.ok(fs.existsSync('extension/core.js'), 'shared player controller is missing');
  return require('../extension/core.js');
};
function player(rate = 1) {
  return { playbackRate: rate, preservesPitch: true, duration: 20, isConnected: true, paused: true };
}
test('reject non-decimal, imprecise, or out-of-range input', () => {
  const { parse } = load();
  for (const s of ['0','0.24','4.01','-1','1.123','1e0','Infinity','',null,true,'1x','1,2']) assert.equal(parse(s), null);
  for (const s of ['0.25','4.00','1.37',2,'.5']) assert.equal(parse(s), +s);
});
test('nudge from the real rate with no cumulative drift or overrun', () => {
  const p = player(), c = load().session(p);
  for (let i=0;i<9;i++) c.run('step',1);
  assert.equal(p.playbackRate, 1.45);
  c.run('set',3.99); c.run('step',1); assert.equal(p.playbackRate,4);
  c.run('set',0.25); c.run('step',-1); assert.equal(p.playbackRate,0.25);
  assert.equal(p.paused,true);
});
test('hold is idempotent, temporary release differs from original reset', () => {
  const p=player(1.125), c=load().session(p);
  c.run('set',1.37); c.run('pitch',false);
  c.run('hold',2); c.run('hold',3); c.run('step',1);
  assert.equal(p.playbackRate,2);
  c.run('release'); c.run('release');
  assert.equal(p.playbackRate,1.37);
  assert.equal(p.preservesPitch,false);
  c.run('reset');
  assert.equal(p.playbackRate,1.125);
  assert.equal(p.preservesPitch,true);
});
test('detach and cancellation roll back the exact element once', () => {
  const p=player(1.33333), c=load().session(p);
  c.run('hold',2.5); p.isConnected=false;
  assert.equal(c.read().reason,'gone');
  assert.equal(p.playbackRate,1.33333);
  c.run('set',2); assert.equal(p.playbackRate,1.33333);
});
test('reports refused writes and site overrides without fighting either', () => {
  const p=player(), c=load().session(p);
  c.run('set',2); p.playbackRate=0.85;
  assert.equal(c.read().reason,'changed');
  assert.equal(p.playbackRate,0.85);
  Object.freeze(p);
  assert.equal(c.run('set',1.5).reason,'locked');
  assert.equal(c.read().rate,0.85);
});
test('no pitch support, live, invalid speed and insufficient boost', () => {
  const p=player(2), c=load().session(p);
  delete p.preservesPitch;
  assert.equal(c.read().pitch,null);
  assert.equal(c.run('set',9).reason,'invalid');
  assert.equal(c.run('hold',1.5).reason,'higher');
  p.duration=Infinity;
  assert.equal(c.run('set',1).reason,'live');
  assert.equal(p.playbackRate,2);
});
test('original survives reconnection but is unique to the player', () => {
  const a=player(0.75), b=player(), {session}=load();
  session(a).run('set',1.68);
  session(b).run('reset');
  assert.equal(b.playbackRate,1);
  session(a).run('reset');
  assert.equal(a.playbackRate,0.75);
});
test('least privilege and no background page',()=>{
  assert.ok(fs.existsSync('extension/manifest.json'),'missing MV3 extension');
  const m = require('../extension/manifest.json');
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  assert.equal(m.manifest_version,3);
  for(const k of ['host_permissions','background','content_scripts','commands','externally_connectable','optional_permissions','web_accessible_resources']) assert.ok(!(k in m));
});
