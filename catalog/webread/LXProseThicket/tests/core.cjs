const {test} = require('node:test');
const assert = require('node:assert/strict');
const {scan,report} = require('../extension/core.js');
const texts = list=>list.map(g=>g.text.toLowerCase());
test('English casing, inline spaces, end offsets and maximal phrase',()=>{
  const a=['We found sea  glass today.', 'Carry SEA GLASS today!'];
  const g=scan(a);
  assert.equal(g.length,1);
  assert.equal(g[0].type,'phrase');
  assert.deepEqual(g[0].hits.map(h=>a[h.p].slice(h.a,h.b)),['sea  glass today','SEA GLASS today']);
});
test('shared openings with different endings and punctuation',()=>{
  const g=scan(['“We saw rain.” We saw snow.']);
  assert.deepEqual(texts(g),['we saw']);
  assert.equal(g[0].type,'opening');
});
test('Han uses code points, not UTF-16 slices, and no English bridge',()=>{
  const a=['岸边的𠀀色玻璃，折光。','捡到了𠀀色玻璃。'];
  const [g]=scan(a);
  assert.equal(g.text,'𠀀色玻璃');
  assert.equal(g.hits.length,2);
  assert.deepEqual(scan(['only one. Two here! one','two']),[]);
  assert.equal(scan(['沿着小路走。沿着小路看。'])[0].type,'opening');
});
test('transitions take precedence and respect sentence boundaries',()=>{
  const g=scan(['However, they left. However, we stayed.','然而，山风吹来。然而，小舟停了。']);
  assert.deepEqual(g.map(x=>x.type),['transition','transition']);
  assert.deepEqual(texts(g),['however','然而']);
  assert.deepEqual(texts(scan(['On the other hand, fog. On the other hand, clouds.'])),['on the other hand']);
});
test('overlapping occurrences never inflate counts',()=>{
  assert.deepEqual(scan(['blue blue blue']),[]);
  assert.equal(scan(['blue blue blue blue'])[0].hits.length,2);
  assert.deepEqual(scan(['看看看看']),[]);
});
test('a shorter phrase survives additional independent evidence',()=>{
  const g=scan(['A dark blue bay. In dark blue bay. More blue bay.']);
  assert.ok(texts(g).includes('blue bay'));
  assert.deepEqual(texts(scan(['A dark blue bay. In dark blue bay. More blue bay.'],3)),['blue bay']);
});
test('ignore is literal, normalized, hides nested fragments',()=>{
  const a=['Fresh SALT water flows. Try salt water flows.'];
  assert.equal(scan(a,2,[' salt   WATER flows ']).length,0);
  assert.equal(scan(a,2,['.*']).length,1);
  assert.equal(scan(a,3).length,0);
});
test('compact report has locations, local headings and no surrounding prose',()=>{
  const g=scan(['Synthetic mint tea.','Taste mint tea!']);
  const en=report(g,2,'en'), zh=report(g,2,'zh-CN');
  assert.match(en,/mint tea/);assert.match(en,/P1.*P2/);
  assert.match(zh,/第 1 段/);assert.doesNotMatch(en+zh,/Synthetic/);
});
test('input bounds and empty states',()=>{
  assert.deepEqual(scan(['',' ']),[]);
  assert.throws(()=>scan(['甲'.repeat(30001)]),RangeError);
  assert.throws(()=>scan(['a'],1),RangeError);
  assert.ok(scan(['潮'.repeat(30000)])[0].hits.length>2);
});
test('article variants collapse, and long repeated spans join across windows',()=>{
  assert.deepEqual(texts(scan(['A cedar ladder. Pack the cedar ladder. Move the cedar ladder.'])),['cedar ladder']);
  assert.deepEqual(texts(scan(['We bring a box of sea glass back home.','We bring a box of sea glass back home.'])),['we bring a box of sea glass back home']);
  assert.deepEqual(texts(scan(['夜里我们沿着长长的木栈桥向东走。','夜里我们沿着长长的木栈桥向东走。'])),['夜里我们沿着长长的木栈桥向东走']);
});
test('suppress uninformative pairs of English function words in mid-sentence',()=>{
  assert.deepEqual(texts(scan(['Birds on the shore. Light on the water.'])),[]);
  assert.equal(scan(['On the shore. On the mountain.'])[0].type,'opening');
});
