'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const core=path.join(__dirname,'../core.js')
const C=fs.existsSync(core)?require(core):{}
const src='sequenceDiagram\n%% demo\nactor A as 顾客\nparticipant B as Store\nA->>B: 一件商品\nB->>B: Validate\nB-->>A: done'
test('declared and implicit lanes, actor, self, return and left syntax',()=>{
  const m=C.parse(src+'\nB<<--C: reverse\nA<-B: open')
  assert.deepEqual(m.nodes.map(n=>n.name),['顾客','Store','C'])
  assert.equal(m.nodes[0].actor,true)
  assert.deepEqual(m.messages.map(r=>[r.from,r.to]),[['A','B'],['B','B'],['B','A'],['C','B'],['B','A']])
  assert.equal(m.messages[2].dash,'dashed')
  assert.equal(m.messages[4].head,'open')
  assert.equal(m.messages[0].line,5)
})
test('invalid input has precise diagnostics, data is bounded',()=>{
  for(const [text,line] of [['bad',1],['sequenceDiagram\nloop 5',2],[src+'\nactor A',8],[src+'\nA->B:',8],[src+'\nA->>B: \u0001',8],[src+'\nA->B: '+'x'.repeat(501),8]])
    assert.throws(()=>C.parse(text),e=>e.line===line)
  assert.equal(C.parse('sequenceDiagram').nodes.length,0)
  assert.throws(()=>C.parse('sequenceDiagram\n'+Array.from({length:33},(_,i)=>'actor a'+i).join('\n')))
})
test('one style survives insertion and editing, no neighbor is changed',()=>{
  const before=C.parse(src), after=C.parse(src.replace('A->>B','A->>B: Extra\nA->>B'))
  const style={m1:{stroke:'#BB4400',bold:true},'p.A':{fill:'#CCDDFF'}}
  const next=C.remap(before,after,style)
  assert.deepEqual(next,{m2:style.m1,'p.A':style['p.A']})
  assert.deepEqual(C.remap(after,C.parse(after.source.replace('Validate','check')),next),next)
  assert.deepEqual(C.remap(before,C.parse(src.replace('B->>B: Validate\n','')),style),{'p.A':style['p.A']})
})
test('portable project preserves source and rejects invalid styles or versions',()=>{
  const d={source:src,styles:{m0:{stroke:'#AA6600',width:3,head:'open',dash:'dotted',text:'#332211',bold:true},'p.B':{fill:'#BBEECC'}}}
  assert.deepEqual(C.unpack(C.pack(d)),d)
  for(const styles of [{m0:{stroke:'url(bad)'}},{m0:{width:400}},{m99:{}},{m0:{head:'bad'}},JSON.parse('{"__proto__":{}}'),{m1:{bold:'false'}}]){
    assert.throws(()=>C.unpack(JSON.stringify({...JSON.parse(C.pack(d)),styles})))
  }
  assert.throws(()=>C.unpack('{"version":10}'))
})
test('SVG escapes untrusted labels and never references resources or selection UI',()=>{
  const m=C.parse('sequenceDiagram\nactor A as <img />\nA->>B: </text><script> & "x"')
  const {svg}=C.draw(m,{m0:{stroke:'#AA6600'}})
  assert.match(svg,/&lt;/)
  assert.match(svg,/#AA6600/i)
  assert.doesNotMatch(svg,/<script|<img|href=|url\(|foreignObject|data-key|tabindex|onload=/i)
})
test('wraps multilingual messages and expands for many participants and last self loop',()=>{
  const m=C.parse('sequenceDiagram\n'+Array.from({length:16},(_,i)=>'participant n'+i+' as '+'测量'.repeat(12)).join('\n')+'\nn15->>n15: '+'🌿長abc'.repeat(60))
  const a=C.draw(m,{}), b=C.draw(C.parse(src),{})
  assert.ok(a.w>b.w*2 && a.h>b.h)
  assert.ok(a.svg.includes('🌿') && !a.svg.includes('\uFFFD'))
  assert.equal((a.svg.match(/🌿/gu)||[]).length,60)
})
test('a long-range message masks intermediate lifelines behind the label',()=>{
  const model=C.parse('sequenceDiagram\nparticipant A\nparticipant B\nparticipant C\nA->>C: Cross middle lane')
  const {svg}=C.draw(model,{})
  assert.match(svg,/<rect [^>]*fill="#FBF8EF"[^>]*\/><rect [^>]*fill="#C64428"/)
})
test('exact document boundaries and Unicode IDs',()=>{
  const nodes=Array.from({length:32},(_,i)=>'participant 人'+i).join('\n')
  const msg='人0-->>人31: '+ 'x'.repeat(360)
  const text=['sequenceDiagram',nodes,...Array(160).fill(msg)].join('\n')
  const m=C.parse(text)
  assert.equal(m.nodes.length,32)
  assert.equal(m.messages.length,160)
  assert.throws(()=>C.parse(text+'\n'+msg),e=>e.code==='limit')
  assert.throws(()=>C.parse('sequenceDiagram\n%%'+'x'.repeat(64000)),e=>e.code==='limit')
  assert.deepEqual(C.unpack(C.pack({source:text,styles:{}})).source,text)
})
test('all arrow and stroke overrides work without changing other styles',()=>{
  const m=C.parse(src)
  const styles={'p.A':{stroke:'#111111',fill:'#DDDDEE'},m1:{head:'none',text:'#234567',width:4,dash:'dotted'}}
  const {svg}=C.draw(m,styles)
  assert.ok(svg.includes('fill="#DDDDEE"')&&svg.includes('stroke="#111111"'))
  assert.ok(svg.includes('fill="#234567"')&&svg.includes('stroke-dasharray="1 6"'))
  assert.equal(C.look(m.messages[0],styles).head,'filled')
  assert.equal(C.look(m.messages[1],styles).head,'none')
})
