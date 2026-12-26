const test=require('node:test'), assert=require('node:assert/strict')
const Lane=require('../src/core.js')
const fixture='title | Desk\nlane | A | Service\nstep | s | start | A | Open\nstep | t | activity | A | Review\nstep | e | end | A | Done\nroute | s | t\nroute | t | e'
test('typed records, lossless round trip, automatic layout',()=>{
  assert.equal(typeof Lane.parse,'function')
  const g=Lane.parse(fixture.replace('Review','检测 <&>'))
  assert.equal(g.nodes[1].label,'检测 <&>')
  assert.deepEqual(Lane.parse(JSON.stringify(g)),g)
  assert.deepEqual(Lane.check(g),[])
  const p=Lane.layout(g).pos
  assert.ok(p.s.x<p.t.x && p.t.x<p.e.x)
})
test('reject malformed references, duplicates, invalid types and limits',()=>{
  assert.ok(Lane.parse)
  for(const txt of ['','{bad',fixture+'\nstep | s | end | A | Repeat',fixture.replace('s | t','s | nope'),fixture.replace('activity','script'),fixture.replace('Review','A'.repeat(81)),fixture+'\nroute | s | t','{"nodes":[]}','x'.repeat(300000)])assert.throws(()=>Lane.parse(txt))
})
test('spot missing start, orphan, unreachable, missing guard and dead loop',()=>{
  assert.ok(Lane.check)
  const g=Lane.parse(fixture.replace('start','activity').replace('activity | A | Review','decision | A | Review').replace('t | e','t | s'))
  const codes=Lane.check(g).map(x=>x.code)
  for(const code of ['noStart','isolated','unreachable','guard','dead'])assert.ok(codes.includes(code),code)
  assert.ok(Lane.layout(g).width>0)
})
test('sample asks for a choice then waits for both parallel branches',()=>{
  assert.ok(Lane.start)
  const g=Lane.sample()
  assert.deepEqual(Lane.check(g),[])
  let t=Lane.start(g)
  const step=choice=>t=Lane.advance(g,t,choice)
  step();step()
  assert.equal(t.queue[0],'stock')
  assert.throws(()=>step())
  const branch=t
  step('split');step()
  assert.deepEqual(t.queue,['pack','bill'])
  step()
  assert.deepEqual(t.queue,['bill'])
  assert.deepEqual(t.wait,['pack>sync'])
  step()
  assert.deepEqual(t.queue,['sync'])
  step();step();step()
  assert.equal(t.status,'done')
  t=branch;step('notify');step();step()
  assert.equal(t.status,'done')
  assert.ok(!t.path.includes('split'))
})
test('a waiting join never reports success; merge accepts either',()=>{
  assert.ok(Lane.advance)
  const g=Lane.parse(fixture.replace('activity','decision').replace('route | t | e','route | t | a | One\nroute | t | b | Two')+
    '\nstep | a | activity | A | One\nstep | b | activity | A | Two\nstep | j | join | A | Together\nroute | a | j\nroute | b | j\nroute | j | e')
  function walk(){
    let t=Lane.start(g)
    for(let i=0;i<6 && t.status==='live';i++)t=Lane.advance(g,t,t.queue[0]==='t'?'a':undefined)
    return t
  }
  assert.equal(walk().status,'blocked')
  g.nodes.at(-1).type='merge'
  assert.equal(walk().status,'done')
})
test('distinct centers, inert SVG with escaped labels',()=>{
  assert.ok(Lane.layout)
  const g=Lane.sample(), {pos}=Lane.layout(g)
  assert.equal(new Set(Object.values(pos).map(p=>p.x+','+p.y)).size,g.nodes.length)
  const draw=require('../src/diagram.js')
  g.nodes[1].label='<script>1</script>'
  const svg=draw(g)
  assert.doesNotMatch(svg,/<script|foreignObject|tabindex|onclick/i)
  assert.match(svg,/&lt;script&gt;/)
})
test('loops stop at the trace limit and a blocked branch cannot finish',()=>{
  const g=Lane.parse(fixture.replace('t | e','t | t'))
  let t=Lane.start(g)
  for(let i=0;i<500;i++)t=Lane.advance(g,t)
  assert.equal(t.status,'stopped')
  assert.equal(t.path.length,500)
  g.edges.pop()
  assert.equal(Lane.advance(g,Lane.advance(g,Lane.start(g))).status,'blocked')
})
test('connections leaving an end cannot make later steps reachable',()=>{
  const g=Lane.parse(fixture+'\nstep | extra | activity | A | Later\nroute | e | extra')
  const list=Lane.check(g)
  assert.ok(list.some(x=>x.code==='direction'&&x.id==='e'))
  assert.ok(list.some(x=>x.code==='unreachable'&&x.id==='extra'))
})
