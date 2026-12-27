const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const file = require('node:path').join(__dirname,'../extension/core.js');
const core = fs.existsSync(file) ? require(file) : {};
test('standalone file contains the license, with no remote code',()=>{
  const html=fs.readFileSync(require('node:path').join(__dirname,'../LXReadShoal.html'),'utf8');
  assert.match(html,/Copyright \(c\) 2026 xytlx/);
  assert.doesNotMatch(html,/<script\b[^>]*src=|<link[^>]+href="https?:/i);
});
test('bilingual endings, quotes, newlines, decimals and titles',()=>{
  assert.deepEqual(core.sentences?.('Dr. Yu saw 2.5 birds. Really?!\n“是吗？”不错。 Next.'),['Dr. Yu saw 2.5 birds.','Really?!','“是吗？”','不错。','Next.']);
});
test('skip fences including incomplete blocks, retain original in full mode',()=>{
  const src = ['One.','~~~js','x = 1;','~~~','Two.','\x60\x60\x60','omit'].join('\n');
  assert.deepEqual(core.sentences?.(src,true),['One.','Two.']);
  assert.equal(core.sentences(src,false)[2],'x = 1;');
  assert.deepEqual(core.sentences('  '),[]);
});
test('large unpunctuated input is chunked safely for speech',()=>{
  const line='海🌊'.repeat(16000);
  const chunks=core.chunks?.(line);
  assert.ok(chunks?.every(v=>v.length<=180 && !/[\uD800-\uDBFF]$/.test(v)));
  assert.equal(chunks.join(''),line);
  assert.throws(()=>core.sentences('a'.repeat(60001)),/large/);
  assert.throws(()=>core.sentences('ok! '.repeat(4000)),/many/);
});
test('strict flag only, language chosen by content',()=>{
  const en={name:'English',lang:'en-US',localService:true};
  const zh={name:'Chinese',lang:'zh-CN',localService:true};
  const voices=[{localService:false},{localService:1},{},en,zh];
  assert.deepEqual(core.local?.(voices),[en,zh]);
  assert.equal(core.choose(voices,'黄昏时。',''),zh);
  assert.equal(core.choose(voices,'Light.',''),en);
  assert.equal(core.choose(voices,'Light.',core.key(zh)),zh);
  assert.equal(core.choose(voices,'Light.','lost'),undefined);
});
function rig(){
  let list=[{localService:true,lang:'en',name:'Test'}];
  const log=[];
  const engine={speak(u){log.push(u)},getVoices:()=>list,cancel(){}};
  const states=[];
  const player=new core.Player(engine,text=>({text}),s=>states.push(s));
  player.load(['Moon over water.','Last line.']);
  return {player,log,states,offline(){list=[{localService:false}]}};
}
test('playback, pause checkpoint, speed, seek, interruption and late events',()=>{
  assert.ok(core.Player);
  const {player:p,log,states}=rig();
  p.toggle();
  assert.equal(log[0].voice.localService,true);
  log[0].onstart(); log[0].onboundary({charIndex:5});
  p.toggle(); assert.equal(p.state,'paused');
  p.toggle(); assert.equal(log[1].text,'over water.');
  log[0].onend(); assert.equal(p.index,0);
  p.configure('',1.6); assert.equal(log.at(-1).rate,1.6);
  p.seek(1); assert.equal(log.at(-1).text,'Last line.');
  const old=log.at(-1);
  p.stop(); old.onerror({error:'interrupted'}); old.onend();
  assert.equal(p.state,'idle'); assert.equal(p.index,0);
  p.toggle(); log.at(-1).onerror({error:'interrupted'});
  assert.equal(states.at(-1),'failed');
  p.toggle(); log.at(-1).onend(); log.at(-1).onend();
  assert.equal(p.state,'done'); assert.equal(p.index,1);
});
test('no implicit default fallback on voice loss, retry, or unload',()=>{
  assert.ok(core.Player);
  const {player:p,log,offline}=rig();
  p.toggle(); offline(); log[0].onend();
  assert.equal(p.state,'silent');
  p.toggle(); assert.equal(log.length,1);
  p.stop(); log[0].onstart(); assert.equal(p.state,'idle');
});
