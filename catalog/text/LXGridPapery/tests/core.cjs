'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const file = require('node:path').join(__dirname, '../src/core.js');
const grid = fs.existsSync(file) ? require(file) : {};
const paper = {w:297, h:210, gap:5, margin:10, every:5, minor:0.15, major:0.3, light:'#80bbff', bold:'#0066aa'};
const check = (fn) => {
  assert.equal(typeof grid[fn], 'function', 'Missing geometry API ' + fn);
  return grid[fn];
};

test('A4 whole cells centered with a minimum margin to line centers', () => {
  const s = check('layout')(paper);
  assert.deepEqual([s.cols,s.rows,s.x,s.y], [55,38,11,10]);
  const lines = grid.lines(s);
  assert.equal(lines.length, 95);
  assert.deepEqual(lines[0], [11,10,11,200,true]);
  assert.deepEqual(lines[1], [16,10,16,200,false]);
  assert.deepEqual(lines[5], [36,10,36,200,true]);
  assert.deepEqual(lines.at(-1), [11,200,286,200,false]);
});

test('no major lines when interval is zero, fractional pitch has no cumulative drift', () => {
  const s = check('layout')({...paper, w:25.4, h:50.8, gap:2.54, every:0, margin:0});
  assert.deepEqual([s.cols,s.rows],[10,20]);
  assert.ok(grid.lines(s).every(l => !l[4]));
});

test('invalid numbers, impossible cells and unsafe colors cannot reach a renderer', () => {
  const layout = check('layout');
  for (const bad of [{w:NaN},{h:0},{w:1500},{margin:-1},{margin:103},{gap:0},
    {gap:Infinity},{every:1.2},{minor:-0.1},{major:3},{light:'red'},{bold:'#abc\nx'},{minor:1,gap:1}]) {
    assert.throws(() => layout({...paper,...bad}), RangeError, JSON.stringify(bad));
  }
});

test('physical and board units round trip and raster bounds are explicit', () => {
  assert.equal(check('mm')(1,'in'),25.4);
  assert.equal(grid.mm(96,'px'),25.4);
  assert.equal(grid.units(25.4,'px'),96);
  assert.deepEqual(grid.raster(paper,300), [3508,2480]);
  assert.deepEqual(grid.raster({w:25.4,h:12.7},48), [48,24]);
  assert.throws(() => grid.raster({w:1000,h:100},300), RangeError);
  assert.throws(() => grid.raster({w:500,h:500},300), RangeError);
  assert.throws(() => grid.raster(paper,0), RangeError);
});

test('PDF uses real points, two stroke widths, a vector per line and valid offsets', () => {
  const pdf = check('pdf');
  const bytes = Buffer.from(pdf(grid.layout(paper)));
  const str = bytes.toString('ascii');
  assert.match(str,/^%PDF-1\.[47]/);
  assert.match(str,/\/MediaBox \[0 0 841\.88976\d* 595\.27559\d*\]/);
  const pageSize = str.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/).slice(1);
  assert.deepEqual(pageSize.map(n=>Math.ceil(+n*254/72)), [2970,2100]);
  assert.match(str,/0\.42519\d* w/);
  assert.match(str,/0\.85039\d* w/);
  assert.equal((str.match(/ l\n/g)||[]).length, 95);
  assert.doesNotMatch(str,/\/Image/);
  const x = +str.match(/startxref\n(\d+)/)[1];
  assert.equal(str.slice(x,x+4), 'xref');
  const offsets = [...str.matchAll(/^(\d{10}) 00000 n/gm)];
  assert.ok(offsets.length >= 4);
  offsets.forEach(([_,pos],i) => assert.ok(str.slice(+pos).startsWith((i+1)+' 0 obj')));
  assert.equal(+str.match(/\/Length (\d+)/)[1],str.split('stream\n')[1].split('end')[0].length);
});

test('stored ZIP has proper CRC and a central directory for each file', () => {
  const b = Buffer.from(check('zip')([['a.pdf',Buffer.from('123456789')],['b.png',Buffer.from('abc')]]));
  assert.equal(b.readUInt32LE(0),0x04034b50);
  assert.equal(b.readUInt32LE(14),0xcbf43926);
  assert.equal(b.readUInt32LE(b.length-22),0x06054b50);
  assert.equal(b.readUInt16LE(b.length-12),2);
  assert.equal(b.readUInt32LE(b.readUInt32LE(b.length-6)),0x02014b50);
  assert.ok(b.includes('b.png'));
});
