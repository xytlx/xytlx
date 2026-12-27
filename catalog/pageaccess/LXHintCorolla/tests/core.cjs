const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ext = path.join(__dirname,'../extension')
function api(){
  const file = path.join(ext,'core.js')
  assert.ok(fs.existsSync(file),'Navigation engine is missing')
  return require(file)
}
test('B defaults to the initial post; M moves only the mark, S still returns home',()=>{
  const n = api().reader(['a','b','c'],1)
  for (const [action,at] of [['end',2],['next',2],['back',1],['prev',0],['mark',0],['end',2],['back',0],['start',1],['first',0],['prev',0]]){
    n.move(action)
    assert.equal(n.index,at,action)
  }
})
test('retain node identity across insertions, fail visibly on loss, recover from empty',()=>{
  const a={}, b={}, c={}, d={}
  const n=api().reader([a,b,c])
  n.move('next'); n.move('mark'); n.move('end')
  n.update([d,a,b,c]); n.move('back'); assert.equal(n.index,2)
  n.update([d,a,c]); assert.equal(n.index,2); assert.equal(n.mark,-1)
  assert.equal(n.move('back'),'lost')
  n.update([]); assert.equal(n.index,-1)
  n.update([c]); assert.equal(n.index,0)
  n.move('mark'); assert.equal(n.mark,0)
})
test('no shortcut during IME, held modifier, repeat mark or editing',()=>{
  const {command}=api()
  for (const mod of [{isComposing:true},{keyCode:229},{shiftKey:true},{metaKey:true},{ctrlKey:true},{altKey:true},{defaultPrevented:true}]){
    assert.equal(command({key:'j',...mod}),null)
  }
  assert.equal(command({key:'j'},true),null)
  assert.equal(command({key:'m',repeat:true}),null)
  for(const [key,action] of Object.entries({j:'next',k:'prev',Home:'first',End:'end',m:'mark',b:'back',s:'start',Escape:'close'})) assert.equal(command({key}),action)
  for (const key of ['l','r','Enter','Tab',' ','p','c']) assert.equal(command({key}),null)
})
test('plain text stays literal, blank lines separate paragraphs; bounded input',()=>{
  const {parse}=api()
  assert.deepEqual(parse('  A\r\nB中文\r\n \r\n<a>x</a>  '),['  A\nB中文','<a>x</a>  '])
  assert.deepEqual(parse('A\nB\n\n \nC',true),['A','B','C'])
  assert.throws(()=>parse(' \n  '),/empty/)
  assert.throws(()=>parse('a\0b'),/invalid/)
  assert.throws(()=>parse('x'.repeat(1048577)),/large/)
  assert.throws(()=>parse('x\n'.repeat(501),true),/many/)
})
test('explicit English fallback',()=>{
  const {language}=api()
  for(const l of [undefined,null,'auto','zh','en',{},'fr'])assert.equal(language(l),'en')
  assert.equal(language('zh-CN'),'zh-CN')
})
test('MV3 user action only without ambient site permissions',()=>{
  assert.ok(fs.existsSync(path.join(ext,'manifest.json')),'Missing unpacked extension')
  const m=require(path.join(ext,'manifest.json'))
  assert.equal(m.manifest_version,3)
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting','storage'])
  for(const k of ['host_permissions','content_scripts','commands','externally_connectable'])assert.equal(m[k],undefined)
  assert.ok(m.action.default_title)
  for(const icon of Object.values(m.icons))assert.ok(fs.existsSync(path.join(ext,icon)))
})
