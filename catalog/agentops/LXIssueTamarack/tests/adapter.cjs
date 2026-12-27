const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const issue={repo:'leaf/api',number:2,title:'修复 · link',state:'open'}
function run(input,...args){
  return spawnSync(process.execPath,[path.resolve(__dirname,'../adapter/main.cjs'),...args],{input,encoding:'utf8',timeout:20000})
}
const packet=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params})
const start=[packet(1,'initialize',{protocolVersion:'future',clientInfo:{name:'fixture',version:'1'},capabilities:{}}),packet(undefined,'notifications/initialized')]
test('CLI reads stdin, help and errors are bilingual, unknown options fail',()=>{
  assert.equal(run('','--help').status,0)
  assert.match(run('','--help','--lang','zh-CN').stdout,/用法/)
  assert.equal(JSON.parse(run(JSON.stringify([issue]),'--cli').stdout).open,1)
  assert.equal(run('','--file','foo').status,2)
  assert.match(run('{}','--cli','--lang','zh-CN').stderr,/输入|数据/)
})
for(const lang of ['en','zh-CN']) test('MCP '+lang+' negotiate, discover, recover and compute',()=>{
  const call=(id,name,args)=>packet(id,'tools/call',{name,arguments:args})
  const s=run([packet(0,'tools/list'),...start,packet(2,'ping'),packet(3,'tools/list'),'{',call(4,'release_progress',{data:'[]'}),
    call(5,'release_gaps',{data:JSON.stringify([issue])}),call(6,'release_progress',{data:'repo,number,title,state\nx/a,1,One,closed'}),
    call(7,'bad',{}),packet(8,'unknown'),call(9,'release_gaps',{data:'x',path:'file'}),
    'z'.repeat(4194305),packet(10,'ping'),''].join('\r\n'),'--lang',lang)
  assert.equal(s.status,0)
  assert.equal(s.stderr,'')
  const a=s.stdout.trim().split('\n').map(x=>JSON.parse(x))
  assert.equal(a.length,13)
  assert(a[0].error)
  assert.equal(a[1].result.protocolVersion,'2025-11-25')
  assert.deepEqual(a[2].result,{})
  assert.equal(a[3].result.tools.length,2)
  assert.equal(a[3].result.tools[0].inputSchema.additionalProperties,false)
  assert.match(a[3].result.tools[0].description,lang==='en'?/release/i:/发布/)
  assert.equal(a[4].error.code,-32700)
  assert(a[5].result.isError)
  assert.equal(JSON.parse(a[6].result.content[0].text).gaps[0].title,issue.title)
  assert.equal(JSON.parse(a[7].result.content[0].text).closed,1)
  for(const i of [8,9,10,11]) assert(a[i].error)
  assert.deepEqual(a[12].result,{})
})

test('live stdio handles fragmented UTF-8 lines before EOF', {timeout:20000},async()=>{
  const child=require('node:child_process').spawn(process.execPath,[path.resolve(__dirname,'../adapter/main.cjs')])
  const lines=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]()
  const receive=async()=>JSON.parse((await lines.next()).value)
  try{
    const init=JSON.parse(start[0])
    init.params.protocolVersion='2025-11-25'
    child.stdin.write(JSON.stringify(init)+'\n')
    assert.equal((await receive()).result.protocolVersion,init.params.protocolVersion)
    child.stdin.write(start[1]+'\n')
    const request=Buffer.from(packet(2,'tools/call',{name:'release_gaps',arguments:{data:JSON.stringify([issue])}})+'\n')
    const split=request.indexOf('修')+1
    child.stdin.write(request.subarray(0,split))
    child.stdin.write(request.subarray(split))
    assert.equal(JSON.parse((await receive()).result.content[0].text).gaps[0].title,issue.title)
  }finally{child.stdin.end()}
})
