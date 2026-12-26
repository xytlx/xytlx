const {test} = require('node:test');
const assert = require('node:assert/strict');
const k = require('../extension/core.js');
const profile = {speed:2,line:22,smooth:0};
test('pixels, lines and pages use separate scales',()=>{
  assert.equal(k.distance(80,0,profile,680),160);
  assert.equal(k.distance(-1.5,1,profile,680),-66);
  assert.equal(k.distance(.5,2,profile,680),680);
  assert.equal(k.distance(.125,0,profile,680),.25);
});
test('portable profiles have a strict version, range and grid',()=>{
  for(const p of [profile,k.defaults,{speed:.25,line:8,smooth:400},{speed:4,line:64,smooth:0}])
    assert.deepEqual(k.parse(k.code(p)),p);
  for(const code of ['SK2/1/22/0','SK1/1/22/20/','SK1/2.05/12/0','SK1/NaN/12/0','SK1/5/20/0','SK1/1/0/10','SK1/1/22/500','SK1/1/22/5','', 'text'])
    assert.equal(k.parse(code),null);
});
test('only available ordinary vertical input can be handled',()=>{
  const e={deltaMode:0,deltaY:1,deltaX:0,cancelable:true};
  assert.ok(k.ordinary(e));
  for(const v of [{deltaX:1},{deltaMode:4},{deltaY:0},{deltaY:NaN},{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true},{defaultPrevented:true},{cancelable:false}])
    assert.ok(!k.ordinary({...e,...v}));
});
test('subpixels accumulate, limits and direction reversals clear residue',()=>{
  let to=0, pos=0;
  for(let i=0;i<80;i++){ to=k.target(pos,to,.125,150);pos=Math.round(to); }
  assert.equal(pos,10);
  assert.equal(k.target(145,148,9,150),150);
  assert.equal(k.target(130,145,-10,150),120);
  assert.equal(k.target(10,8,-45,150),0);
});
test('only an explicit supported choice overrides English',()=>{
  for(const x of [null,'','zh','de','undefined',false,'en'])assert.equal(k.locale(x),'en');
  assert.equal(k.locale('zh-CN'),'zh-CN');
});
test('smoothing makes progress when wheel events arrive just before every repaint',()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 let now=0,paint;
 const stub={addEventListener(){},removeEventListener(){}};
 const env={performance:{now:()=>now},matchMedia:()=>stub,
   requestAnimationFrame:fn=>{paint=fn;return 42},cancelAnimationFrame:()=>{paint=null}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../extension/core.js'),'utf8'),env);
 const scroll=env.ScrollKestrel.scroller(stub,()=>null);
 const box={isConnected:true,scrollTop:0,scrollHeight:1200,clientHeight:300,scrollTo({top}){this.scrollTop=Math.round(top)}};
 for(let i=0;i<12;i++){
   now+=16;
   scroll.move(box,5,0,{speed:1,line:20,smooth:120});
   paint(now);
 }
 assert.ok(box.scrollTop>20,'motion stalled at '+box.scrollTop);
 paint(now+150);
 assert.equal(box.scrollTop,60);
 scroll.destroy();
});
