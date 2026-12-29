'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const {render, graphemes} = require('../adapter/core.cjs');

test('literal overlap, ordinal, priority and reversible project', () => {
  const r = render({text:'banana banana',marks:[
    {phrase:'ana',color:'teal'}, {phrase:'ana',occurrence:2,color:'violet'},
    {start:5,end:5,color:'blue'}
  ]});
  a.deepEqual(r.counts,[4,1,1]);
  a.equal(r.overlap,4);
  a.match(r.svg,/>an<\/text>/);
  a.match(r.svg,/>n<\/text>/);
  a.equal(render(JSON.parse(JSON.stringify(r.project))).svg,r.svg);
});
test('grapheme positions, hard breaks, wrap whole words, preserve source', () => {
  const text = '中👩‍🔬e\u0301\r\n\nsmall stars shine beyond the distant horizon. 夜空中闪亮的星。';
  const r = render({text,width:240,size:24,marks:[{start:2,end:3}]});
  a.equal(graphemes(text)[1],'👩‍🔬');
  a.match(r.svg,/>👩‍🔬é<\/text>/);
  a.equal(r.lines[1],'');
  a.equal(r.lines.join(''),text.replace(/\r?\n/g,''));
  a.ok(r.lines.includes('small ') || r.lines.some(x=>x.includes('small stars')));
  a.ok(r.lines.length>4);
  a.equal(r.project.text,text);
});
test('one rectangle per wrapped fragment and scalable native SVG', () => {
  const text='潮'.repeat(45);
  const r=render({text,width:240,size:34,paper:'clear',marks:[{phrase:text}]});
  a.ok(r.lines.length>5);
  a.equal(r.svg.match(/<rect /g).length,r.lines.length);
  a.equal(r.svg.match(/<text /g).length,r.lines.length);
  a.match(r.svg,/viewBox="0 0 240 /);
  a.doesNotMatch(r.svg,/foreignObject|@font|href|<image|<script/);
});
test('escape text, reject unsafe and oversized input, report missing rules', () => {
  const r=render({text:'</text><script>& "',marks:[{phrase:'?'}]});
  a.match(r.svg,/&lt;script&gt;&amp;/);
  a.doesNotMatch(r.svg,/<script/);
  a.deepEqual(r.counts,[0]);
  for(const p of [{text:''},{text:1},{text:'x'.repeat(8001)},{text:'x\0'},
      {text:'x\n'.repeat(600)},{text:'\ud800'},{width:10},{face:'url(f)'},{size:NaN},
      {marks:[{phrase:'x',color:'red" onload="'}]},{marks:[{start:0,end:1}]},
      {marks:[{phrase:'a',occurrence:0}]},{marks:[{start:2,end:1}]},
      {marks:[{start:1,end:2,phrase:'a'}]},{marks:Array(65).fill({phrase:'a'})}]){
    a.throws(()=>render({text:'ab',...p}));
  }
});
test('maximum plain input and dense overlaps finish without losing any matches',()=>{
  const r=render({text:'a'.repeat(8000),marks:Array(64).fill({phrase:'a'.repeat(128)})});
  a.equal(r.counts[63],7873);
  a.equal(r.overlap,8000);
});
