const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parse,plan,stamp,session,serialize}=require('../extension/core.js');
const draft='00:02 - 00:06 once\n4 8 always\n9 10.125 once';
const rows=()=>parse(draft,12000);
test('normalized text round trip, exact durations and hours',()=>{
  assert.equal(stamp(3601001),'01:00:01.001');
  assert.equal(stamp(60500),'01:00.5');
  assert.deepEqual(parse(serialize(rows()),12000),rows());
  assert.equal(parse('01:01:01.007 3662',3700000)[0].a,3661007);
  assert.equal(plan(rows()).saved,7125);
  assert.equal(plan(rows()).blocks.length,2);
  assert.equal(plan(rows().filter(r=>r.mode==='always')).saved,4000);
});
test('invalid or unsafe input is rejected with line number, no clamping',()=>{
  for(const line of ['9 9','9 8','0 12.001','x 9','00:61 62','-1 4','0 1 <img>','0.0001 1','1 4 sometimes','1e1 11','00:2 9']){
    assert.throws(()=>parse('1 2\n'+line,12000),e=>e.line===2);
  }
  assert.throws(()=>parse('a'.repeat(65537),5000));
  assert.throws(()=>parse('1 2\n'.repeat(501),5000));
  assert.deepEqual(parse('',12000),[]);
});
test('once retires after a merged skip, restore permits a complete viewing, off is reversible',()=>{
  const s=session(rows());
  assert.equal(s.at(2500),8000);
  assert.equal(s.at(3000),null);
  assert.equal(s.at(4000),8000);
  assert.equal(s.restore(),4000);
  assert.equal(s.at(4200),null);
  assert.equal(s.at(8000),null);
  assert.equal(s.at(4100),8000);
  s.enable(false);assert.equal(s.at(9500),null);
  s.enable(true);assert.equal(s.at(9500),10125);
  assert.equal(s.at(9500),null);
});
test('unseekable destination cannot consume a once or create a false restore',()=>{
  const s=session(rows());
  assert.equal(s.at(2200,()=>false),null);
  assert.equal(s.restore(),null);
  assert.equal(s.at(2200),8000);
  assert.equal(s.restore(),2000);
  assert.equal(s.restore(),null);
});
test('transitive overlaps merge, adjacent intervals stay independent',()=>{
  const s=session(parse('3 5 once\n1 3 always\n4 7 once\n6 8 always',10000));
  assert.equal(s.at(1500),3000);
  assert.equal(s.at(3000),8000);
  assert.equal(s.at(3000),null);
  assert.equal(s.at(6500),8000);
});
test('randomized preview equals integer reference timeline',()=>{
  for(let i=1;i<=60;i++){
    const list=Array.from({length:15},(_,j)=>({a:(j*i)%21,b:(j*i)%21+j+1,mode:'once'}));
    const expected=Array.from({length:40},(_,t)=>list.some(r=>t>=r.a&&t<r.b)).filter(Boolean).length;
    assert.equal(plan(list).saved,expected);
  }
});
