const test=require('node:test'), a=require('node:assert/strict')
const {png,uri}=require('./png.cjs')
const {inspect,groups}=require('../adapter/core.js')
test('inline output preserves bytes and corrects actual WxH, MIME, spelling and theme',async()=>{
  const raw=png(27,15)
  const result=await inspect([{SRC:uri(raw).replace('image/png','IMAGE/JPEG'),MimeType:'image/jpg',Sizes:['8X8'],Theme:'DARK'}])
  a.deepEqual(result.icons,[{src:uri(raw),mimeType:'image/png',sizes:['27x15'],theme:'dark'}])
  a.equal(result.ok,true)
  for(const code of ['case','mime','sizes','themeCase','rectangle']) a.ok(result.report[0].codes.includes(code),code)
})
test('server and tools are selectable without leaking other fields',async()=>{
  const icon={src:uri(png())}
  const g=groups({result:{tools:[{name:'雪',icons:[icon]},{name:'two',icons:[{src:'file:x'}]}]}})
  a.equal(g.length,2);a.equal(g[0].name,'雪')
  a.deepEqual((await inspect(groups({serverInfo:{icons:[icon]}})[0].items)).icons[0].sizes,['32x32'])
  a.equal(groups([icon])[0].items[0].src,icon.src)
  a.throws(()=>groups({icons:[],Icons:[]}))
})
test('invalid PNG, broken deflate, CRC, filter, tails, remote URLs and unsafe values stay out',async()=>{
  const good=png(),bad=Buffer.from(good);bad[18]^=1
  const cases=[bad,good.subarray(0,-1),Buffer.concat([good,good]),png(1025,1),png(4,4,{filter:8}),png(4,4,{data:Buffer.from('xyz')}),Buffer.from('text'),Buffer.alloc(262145)]
  const result=await inspect([...cases.map(b=>({src:uri(b)})),{src:'https://example.invalid/i.png'},{src:'data:image/png;base64,####'},null,{src:uri(good),theme:'night'},{src:uri(good),SRC:uri(good)}])
  a.equal(result.ok,false);a.equal(result.icons.length,0);a.equal(result.report.length,13)
  a.ok(result.report.every(x=>x.status==='error'))
})
test('separate themes allowed, collision is explicit and correction is idempotent',async()=>{
  const i={base64:png().toString('base64')}
  const r=await inspect([{...i,theme:'dark'},{...i,theme:'light'}])
  a.ok(r.ok);a.deepEqual((await inspect(r.icons)).icons,r.icons)
  a.equal((await inspect([i,i])).ok,false)
  await a.rejects(inspect(Array(25).fill(i)))
  await a.rejects(inspect([]))
})
test('indexed PNG palette, scanline bounds, metadata, animation and reserved chunks',async()=>{
  const {chunk}=require('./png.cjs')
  const {deflateSync}=require('node:zlib')
  const file=(row,extra=[],interlace=0)=>{
    const header=Buffer.from([0,0,0,1,0,0,0,1,1,3,0,0,interlace])
    return {src:uri(Buffer.concat([png().subarray(0,8),chunk('IHDR',header),
      chunk('PLTE',Buffer.from([1,3,5])),...extra,
      chunk('IDAT',deflateSync(row)),chunk('IEND',Buffer.alloc(0))]))}
  }
  const one=Buffer.from([0,0])
  a.ok((await inspect([file(one)])).ok)
  const meta=await inspect([file(one,[chunk('tEXt',Buffer.from([65,0,66]))])])
  a.ok(meta.report[0].codes.includes('metadata'))
  for(const icon of [file(Buffer.from([0,128])),file(Buffer.alloc(90000)),file(one,[],1),
    file(one,[chunk('acTL',Buffer.alloc(8))]),file(one,[chunk('ABCD',one)])]){
    a.equal((await inspect([icon])).ok,false)
  }
})
test('large JSON and malformed inline declarations fail without returning partial icons',async()=>{
  await a.rejects(inspect([{base64:'A'.repeat(2097152)}]),/large/)
  const r=await inspect([{src:uri(png())},{src:'data:image/png;base64,wA='}])
  a.deepEqual(r.icons,[]);a.equal(r.report[0].status,'ok')
  a.deepEqual(r.report[1].codes,['base64'])
  const doc={result:{ServerInfo:{ICONS:[{Src:uri(png(1))}]}}}
  const [g]=groups(doc)
  const out=await inspect(g.items,'zh-CN',g.codes)
  a.equal(out.icons[0].sizes[0],'1x1')
  a.match(out.report[0].messages[0],/大小写/)
})
