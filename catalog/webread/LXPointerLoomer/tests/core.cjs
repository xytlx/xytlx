const {test} = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js')();

test('threshold boundaries, dead zone and change of direction', () => {
  const add = core.stroke(0, 0, 32);
  assert.equal(add(31, 0), '');
  assert.equal(add(32, 0), 'R');
  assert.equal(add(280, 2), 'R');
  assert.equal(add(280, 33), 'R');
  assert.equal(add(280, 34), 'RD');
  assert.equal(add(280, 1), 'RDU');
  assert.equal(add(242, 1), 'RDUL');
  assert.equal(add(285, 1), '!');
  assert.equal(add(320, 1), '!');
  assert.equal(core.stroke(0,0,24)(39,39), '');
});
test('strict settings accept prefixes but reject collisions, invalid values and extra actions', () => {
  const good = core.defaults();
  assert.deepEqual(core.check(good), good);
  for (const threshold of [11,97,null,1.5,'32',NaN]) assert.throws(()=>core.check({...good,threshold}));
  assert.throws(()=>core.check({...good,modifier:'Control'}));
  assert.throws(()=>core.check({...good,other:1}));
  for (const back of ['U','DD','RURUL','',5,'url','L\n']) {
    assert.throws(()=>core.check({...good,map:{...good.map,back}}));
  }
  assert.throws(()=>core.check({...good,map:{...good.map,click:'LR'}}));
  assert.throws(()=>core.check({...good,map:{}}));
  const prefix = core.check({...good,map:{...good.map,back:'R'}});
  assert.equal(core.match(prefix,'R'),'back');
  assert.equal(core.match(prefix,'RD'),'end');
  assert.equal(core.match(prefix,'!'),undefined);
});
test('reversible vertical moves clamp at boundaries and do not save no-ops', () => {
  let pos=0;
  const run = core.navigator(()=>pos,()=>1100,()=>500,y=>pos=y);
  assert.equal(run('back'),'empty');
  assert.equal(run('top'),'edge');
  assert.equal(run('down'),'down');
  assert.equal(pos,400);
  run('up'); assert.equal(pos,0);
  run('end'); assert.equal(pos,1100);
  assert.equal(run('end'),'edge');
  run('back'); assert.equal(pos,0);
  run('back'); assert.equal(pos,400);
  assert.equal(run('unknown'),'unknown');
  assert.equal(pos,400);
  for(let i=0;i<50;i++) run(i%2?'end':'top');
  for(let i=0;i<32;i++) assert.equal(run('back'),'back');
  assert.equal(run('back'),'empty');
});
test('slow corner takes a full second segment', () => {
  const add=core.stroke(0,0,32);
  for(let i=1;i<=160;i++) add(i,Math.round(i/80));
  for(let i=3;i<34;i++) assert.equal(add(160,i),'R');
  assert.equal(add(160,34),'RD');
});
