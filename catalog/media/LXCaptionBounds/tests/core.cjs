const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = '../src/core.cjs';
const core = fs.existsSync(require('node:path').join(__dirname, source)) ? require(source) : {};
const cues = '\uFEFF42\r\n00:00:03,000 --> 00:00:07,010\r\n  Morning\r\n海边  \r\n\r\n9\r\n00:00:07,010 --> 00:00:08,009\r\nNext';
test('SRT numbers are independent from physical text lines', () => {
  assert.equal(typeof core.parse,'function');
  const list=core.parse(cues);
  assert.deepEqual(list[0],{id:'42',source:3,start:3000,end:7010,lines:['  Morning','海边  '],overlap:null});
  assert.equal(list[1].source,8);
  assert.equal(list[1].overlap,null);
});
test('unsorted, nested, identical and touching intervals retain a witness line',()=>{
  const list=core.parse([[2,3],[0,9],[3,4],[3,4],[9,10]].map(([a,b],i)=>
    i+'\n00:00:'+String(a).padStart(2,'0')+',000 --> 00:00:'+String(b).padStart(2,'0')+',000\nLine').join('\n\n'));
  assert.deepEqual(list.map(x=>x.overlap),[7,3,7,7,null]);
});
test('invalid files cannot return a partial pass',()=>{
  for(const input of ['', '   ', cues+'\n\nnot srt', cues.replace('03,000','60,000'),
    cues.replace('03,000','07,010'),cues.replace('Morning','\0'),cues.replace('Next',' '),
    cues.replace('\r\n\r\n9','\r\n9'),cues.replace('Next','a'.repeat(4097))]){
    assert.throws(()=>core.parse(input),e=>Boolean(e.code && e.line>=1));
  }
});
test('timestamp spacing can vary and malformed timing fails quickly',()=>{
  assert.equal(core.parse(cues.replace(' --> ','\t-->\t'))[0].end,7010);
  const start=performance.now();
  assert.throws(()=>core.parse('1\n00:00:00,000'+' '.repeat(30000)+'x\ncaption'),e=>e.code==='timing');
  assert.ok(performance.now()-start<300,'Invalid timing should not stall input');
});
test('markup remains plain data and line endings normalize',()=>{
  assert.equal(core.parse(cues.replace(/\r\n/g,'\r').replace('Next','<img onerror=1>'))[1].lines[0],'<img onerror=1>');
});
const style={size:20,outline:0,opacity:0,margin:10,bottom:10,wrap:'keep'};
const metrics=s=>({width:Array.from(s).length*10,actualBoundingBoxLeft:0,actualBoundingBoxRight:Array.from(s).length*10,actualBoundingBoxAscent:15,actualBoundingBoxDescent:5});
const layout=(lines,changes={},w=100,h=100)=>core.layout({lines,source:3},{w,h},{...style,...changes},metrics);
test('exact safe width, outside safe, outside frame and source rows',()=>{
  assert.equal(typeof core.layout,'function');
  assert.equal(layout(['12345678']).unsafe,false);
  const v=layout(['a','123456789']);
  assert.equal(v.unsafe,true);
  assert.equal(v.wide,false);
  assert.equal(v.rows[1].source,4);
  assert.equal(layout(['12345678901']).wide,true);
  assert.equal(layout(['12345678901'],{},200).unsafe,false);
});
test('outline, plate, overhang, height and inset contribute to bounds',()=>{
  assert.equal(layout(['12345678'],{outline:1}).width,82);
  assert.ok(layout(['12345678'],{opacity:40}).width>80);
  assert.ok(layout(['a','b','c','d','e']).unsafe);
  assert.ok(layout(['a'],{bottom:5}).unsafe);
  assert.equal(layout(['a'],{bottom:15}).unsafe,false);
  const v=core.layout({lines:['a'],source:3},{w:100,h:200},style,s=>({...metrics(s),actualBoundingBoxLeft:5,actualBoundingBoxRight:105}));
  assert.ok(v.wide);
});
test('wrapping respects manual breaks, CJK and grapheme clusters',()=>{
  const v=layout(['12345 67890','春夏秋冬春夏秋冬春'],{wrap:'word'});
  assert.deepEqual(v.rows.map(r=>r.source),[3,3,4,4]);
  assert.equal(v.wide,false);
  assert.equal(layout(['abcdefghijklmnop'],{wrap:'word'}).wide,true);
  const w=layout(['abcdefghijklmnop'],{wrap:'any'});
  assert.deepEqual(w.rows.map(r=>r.text),['abcdefgh','ijklmnop']);
  const emoji='👨‍👧';
  assert.equal(layout([emoji.repeat(3)],{wrap:'any'}).rows.map(r=>r.text).join('|'),emoji.repeat(2)+'|'+emoji);
});
test('report includes dimensions, all statuses, errors and no cue text',()=>{
  assert.equal(typeof core.summary,'function');
  const v=core.summary(layout(['private words']));
  assert.deepEqual(v.wideLines,[3]);
  assert.deepEqual(v.unsafeLines,[3]);
  assert.equal(v.rows,1);
  assert.doesNotMatch(JSON.stringify(v),/private/);
});
