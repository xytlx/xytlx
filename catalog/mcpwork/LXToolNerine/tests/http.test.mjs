import test from 'node:test'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { cases } from '../bench/cases.mjs'
import { resolve } from '../lib/catalog.mjs'

test('twenty fixed tasks with independent expected payloads',()=>{
  assert.equal(cases.length,20)
  assert.equal(new Set(cases.map(c=>c.task)).size,20)
  for(const c of cases)assert.deepEqual(resolve({name:c.name,arguments:c.refs},c.sources),c.expected)
})
test('UI is public, data and actions require exact origin, host and secret',async t=>{
  const session=await serve(0)
  t.after(()=>session.close())
  const {origin,token}=session
  assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/)
  const post=(headers,body={op:'state'})=>fetch(origin+'/api',{method:'POST',headers,body:JSON.stringify(body)})
  const headers={origin,authorization:'Bearer '+token,'content-type':'application/json'}
  assert.equal((await post({...headers,origin:'https://example.org'})).status,403)
  assert.equal((await post({...headers,authorization:'Bearer x'})).status,403)
  assert.equal((await post({...headers,'content-type':'text/plain'})).status,403)
  assert.equal((await post(headers,{op:'connect',app:'LXOrderSorrel'})).status,400)
  assert.equal((await post(headers,{op:'models',url:'https://example.org'})).status,400)
  assert.equal((await post(headers)).status,200)
  const ui=await fetch(origin)
  assert.match(ui.headers.get('content-security-policy'),/frame-ancestors 'none'/)
  assert.doesNotMatch(await ui.text(),new RegExp(token))
  assert.equal((await fetch(origin+'/lib/model.mjs')).status,404)
})
