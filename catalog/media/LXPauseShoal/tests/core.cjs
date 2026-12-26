'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = path.join(__dirname, '../src/core.js');
const c = fs.existsSync(api) ? require(api) : {};
test('standalone file retains the license, version and original icon', () => {
  const shipped=fs.readFileSync(path.join(__dirname,'../LXPauseShoal.html'),'utf8');
  for (const asset of ['LICENSE','icon.svg'])
    assert.ok(shipped.includes(fs.readFileSync(path.join(__dirname,'..',asset),'utf8').trim()),asset);
  assert.ok(shipped.includes('LXPauseShoal 0.1.0'));
});
const signal = (...parts) => Float32Array.from(parts.flatMap(([n, amplitude]) => Array(n).fill(amplitude)));
const ranges = (...channels) => c.find(c.analyze(channels, 1000), -40, 0.5);
const bounds = a => a.map(({start, end}) => [start, end]);

test('analysis entry points', () => {
  for (const key of ['analyze','find','context','plan','decide','undo','csv','example','time'])
    assert.equal(typeof c[key], 'function', key);
});
test('exact minimum, partial final frame and leading silence', () => {
  const a = signal([500,0],[90,0.2],[499,0]);
  assert.deepEqual(bounds(ranges(a)), [[0,0.5]]);
  assert.deepEqual(bounds(ranges(new Float32Array(551))), [[0,0.551]]);
  assert.deepEqual(ranges(new Float32Array(499)), []);
});
test('quiet syllable, breathing noise and opposing channels veto windows', () => {
  const a = signal([610,0.001],[50,0.013],[710,0],[10,0.022],[630,0.002]);
  const b = a.map(v => -v);
  assert.deepEqual(bounds(ranges(a,b)), [[0,.61],[.66,1.37],[1.38,2.01]]);
  assert.deepEqual(bounds(ranges(new Float32Array(a.length), b)), bounds(ranges(a)));
  assert.deepEqual(ranges(signal([1500,.016])), []);
  assert.ok(Math.abs(ranges(a)[0].db + 60) < .001);
});
test('single impulse, threshold equality, malformed samples fail closed', () => {
  const a = new Float32Array(1000);
  a[510] = 0.3;
  assert.deepEqual(bounds(ranges(a)), [[0,.51]]);
  assert.deepEqual(c.find(c.analyze([signal([1000,0.5])],1000),20*Math.log10(.5),.5), []);
  a[510] = NaN;
  assert.throws(() => ranges(a));
  assert.throws(() => c.analyze([a,new Float32Array(3)],1000));
});
test('preview includes both two-second margins and never crosses file bounds', () => {
  assert.deepEqual(c.context({start:4,end:7},10), [2,9]);
  assert.deepEqual(c.context({start:0,end:7},8), [0,8]);
});
test('only completed reviews can authorize skipping, undo restores prior decisions', () => {
  const file = {rows:ranges(new Float32Array(1000)), history:[]};
  assert.equal(c.decide(file,0,'skip'),false);
  assert.equal(file.rows[0].choice,'pending');
  file.rows[0].heard = true;
  assert.equal(c.decide(file,0,'skip'),true);
  c.decide(file,0,'keep');
  assert.equal(file.rows[0].choice,'keep');
  c.undo(file);
  assert.equal(file.rows[0].choice,'skip');
  c.undo(file);
  assert.equal(file.rows[0].choice,'pending');
  assert.equal(file.history.length,0);
});
test('playback plan respects source clock, mid-skip seeking, original and all skipped', () => {
  const rows = [[0,1,'skip'],[2,3,'keep'],[4,5,'skip'],[6,7,'pending'],[7,8,'skip']]
    .map(([start,end,choice])=>({start,end,choice,heard:choice==='skip'}));
  assert.deepEqual(c.plan(rows,.4,8,true), [[1,4],[5,7]]);
  assert.deepEqual(c.plan(rows,4.2,8,true), [[5,7]]);
  assert.deepEqual(c.plan(rows,0,8,false), [[0,8]]);
  assert.deepEqual(c.plan(rows,7,8,true), []);
  rows[2].heard = false;
  assert.deepEqual(c.plan(rows,1,8,true), [[1,7]]);
});
test('sample is reproducible, dual channel and includes usable low peaks', () => {
  const a = c.example(24000);
  assert.equal(a.length,2);
  assert.deepEqual(a[0],c.example(24000)[0]);
  assert.notDeepEqual(a[0],a[1]);
  const rows = c.find(c.analyze(a,24000), -42,.8);
  assert.equal(rows.length,4);
  assert.ok(rows.every(r=>r.db < -42 && r.choice==='pending'));
});
test('time labels round through hours without a 60 second field', () => {
  assert.equal(c.time(3599.9999), '1:00:00.000');
  assert.equal(c.time(0.125), '00:00.125');
});
test('batch CSV quotes names, neutralizes formulas, and keeps no-match files', () => {
  const name = '=A"声,1.wav';
  const output = c.csv([{name, rows:ranges(new Float32Array(555)),duration:.555,db:-40,min:.5},
    {name:'ok.wav',rows:[],duration:2,db:-42,min:.8}],{
      columns:'file,track,start,end,length,peak,status,limit,minimum,total',pending:'Pending',empty:'None',silent:'Silent'});
  assert.ok(output.includes('"\'=A""声,1.wav"'));
  assert.ok(output.includes('0.555'));
  assert.match(output,/ok.wav.*None/);
  assert.equal(output.trim().split('\n').length,3);
});
