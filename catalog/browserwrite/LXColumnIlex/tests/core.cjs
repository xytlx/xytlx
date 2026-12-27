const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname,'../extension/core.js');
const core = fs.existsSync(file) ? require(file) : {};
const cut = (s, x, y, u, v, tab=4) => {
  assert.equal(typeof core.layout,'function','A display-cell layout engine is required');
  return core.slice(core.layout(s,tab), {x,y,u,v}).text;
};
test('reverse drag, short and empty lines, CRLF and CR',()=>{
  assert.equal(cut('abcd\r\nX\r\n\r1234',4,4,2,1),'bcd\n   \n   \n234');
});
test('preserve raw input and trailing empty row',()=>{
  const raw='x\t你\r\n';
  assert.equal(cut(raw,2,1,5,2),'   你\n    ');
  assert.equal(core.layout(raw,4).raw,raw);
});
test('tab stops count display cells',()=>{
  assert.equal(cut('中\tB\nABCD\tC',5,1,5,2),'B\n ');
  assert.equal(cut('中\tB\nABCD\tC',9,1,9,2,8),'B\nC');
  assert.equal(cut('A\tB',2,1,2,1,2),' ');
});
test('whole graphemes for both boundaries, including flags, joined emoji and keycaps',()=>{
  for(const glyph of ['文','Ａ','👨‍👩‍👧','🧑🏿‍💻','🇨🇳','1️⃣','☀️','。']){
    const s='X'+glyph+'Z';
    assert.equal(cut(s,3,1,3,1),glyph);
    assert.equal(cut(s,2,1,2,1),glyph);
    assert.equal(cut(s,4,1,4,1),'Z');
  }
  assert.equal(cut('阿北',2,1,3,1),'阿北');
});
test('combining sequences stay intact, without normalizing',()=>{
  assert.equal(cut('Ae\u0301Z\nAéZ',2,1,2,2),'e\u0301\né');
  assert.equal(cut('A♥Z',3,1,3,1),'Z');
});
test('limits protect output and input, no silent truncation',()=>{
  assert.throws(()=>core.layout('A\0B',4),/binary/);
  assert.throws(()=>core.layout('X'.repeat(4097),4),/limit/);
  assert.throws(()=>core.layout('X\n'.repeat(10001),4),/limit/);
  assert.throws(()=>core.layout('X',0),/tab/);
  assert.throws(()=>core.slice(core.layout('a'.repeat(4096)+'\n'.repeat(1000),4),{x:1,y:1,u:4096,v:1000}),/limit/);
});
test('all rectangles match a padded ASCII reference',()=>{
  const lines=['123','4','ABCDE','','5678'];
  for(let a=1;a<=5;a++)for(let b=a;b<=5;b++)for(let c=1;c<=5;c++)
    assert.equal(cut(lines.join('\n'),a,5,b,c),lines.slice(c-1).map(l=>l.padEnd(5).slice(a-1,b)).join('\n'));
});
