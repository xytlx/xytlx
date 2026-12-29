import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, existsSync} from 'node:fs'
const path = new URL('../extension/core.mjs',import.meta.url)
const core = existsSync(path) ? await import(path) : {}

test('MV3 only requests the current grant and injection',()=>{
  const p=new URL('../extension/manifest.json',import.meta.url)
  assert.ok(existsSync(p),'missing manifest')
  const m=JSON.parse(readFileSync(p))
  assert.equal(m.manifest_version,3)
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting'])
  for(const k of ['content_scripts','host_permissions','externally_connectable','web_accessible_resources']) assert.ok(!(k in m))
})
test('real offsets in physical pixels cover every row, including a clamped last step',()=>{
  assert.equal(typeof core.strip,'function')
  for(const scale of [1,1.25,1.5,2]){
    const h=553, total=1807, rows=[]
    let end=0
    for(const y of [0,502,1004,1254]){
      const s=core.strip(end,y,h,total,scale)
      assert.equal(s.start,end)
      for(let i=0;i<s.height;i++) rows.push(Math.round(y*scale)+s.skip+i)
      end+=s.height
    }
    assert.deepEqual(rows,Array.from({length:Math.round(total*scale)},(_,i)=>i))
  }
})
test('reject gaps, stalls and impossible outputs',()=>{
  assert.equal(typeof core.strip,'function')
  for(const y of [0,560]) assert.throws(()=>core.strip(553,y,553,955,1),/moved/)
  for(const [w,h] of [[0,1],[9000,100],[2000,80000]]) assert.throws(()=>core.checkSize(w,h),/large/)
})
test('split cropped region without holes, empty files or oversize canvases',()=>{
  assert.equal(typeof core.parts,'function')
  for(const width of [1,700,3000,8192]){
    for(const height of [1,8192,8193,16421]){
      const pieces=core.parts({x:2,y:11,width,height})
      let cursor=11
      for(const p of pieces){
        assert.equal(p.y,cursor)
        assert.ok(p.height>0 && p.height<=8192 && p.width*p.height<=16777216)
        cursor+=p.height
      }
      assert.equal(cursor,11+height)
    }
  }
})
test('bounded crops use integer pixels and reject invalid coordinates',()=>{
  assert.equal(typeof core.valid,'function')
  assert.ok(core.valid({x:3,y:4,width:10,height:20},13,24))
  for(const x of [4,-1,NaN,0.5])assert.ok(!core.valid({x,y:4,width:10,height:20},13,24))
})
