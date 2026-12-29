// Optional browser regression. A local HTTP double supplies deterministic
// responses. The adapter itself runs from the reviewed release.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {createServer}=require('node:http')
const {join,resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const {once}=require('node:events')

async function main(){
  const [dir,channel='chrome']=process.argv.slice(2)
  if(!dir)throw Error('Use node bench/browser.cjs <adapters> [chrome|msedge]')
  const {serve}=await import(pathToFileURL(join(__dirname,'..','server.mjs')))
  let chats=0
  const http=createServer(async(req,res)=>{
    for await(const _ of req){}
    const json=x=>res.end(JSON.stringify(x)+'\n')
    if(req.url==='/api/tags')return json({models:[{name:'fixture'}]})
    if(req.url==='/api/show')return json({capabilities:['tools']})
    chats++
    if(chats===1)return setTimeout(()=>json({done:true,message:{tool_calls:[
      {function:{name:'ordersorrel_compare',arguments:{left:'A',right:'B'}}}
    ]}}),1000)
    if(chats===2){res.statusCode=503;return res.end()}
    json({done:true,message:{content:'One changed field.'}})
  })
  http.listen(0,'127.0.0.1')
  await once(http,'listening')
  const host=await serve(0,'http://127.0.0.1:'+http.address().port)
  let browser
  try{
    browser=await chromium.launch({channel,headless:true})
    const p=await browser.newPage({locale:'zh-CN'})
    p.setDefaultTimeout(7000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(host.url)
    await p.waitForSelector('#go')
    assert.equal(await p.getAttribute('html','lang'),'en')
    await p.click('#LXOrderSorrel')
    await p.fill('#path',resolve(dir,'LXOrderSorrel','main.cjs'))
    await p.click('#connect')
    await p.waitForSelector('#LXOrderSorrel[data-on=true]')
    await p.selectOption('#sample','compare')
    const task=await p.inputValue('#task')
    await p.click('#go')
    await p.waitForSelector('body[data-phase=planning]')
    await p.reload()
    await p.waitForSelector('body[data-phase=pending]')
    assert.equal(await p.inputValue('#task'),task)
    await p.click('#zh')
    assert.equal(await p.inputValue('#task'),task)
    await p.click('#allow')
    await p.waitForSelector('body[data-phase=failed]')
    await p.click('#feed .event:last-child button')
    await p.waitForSelector('body[data-phase=done]')
    assert.equal(chats,3)
    assert.match(await p.textContent('#feed'),/One changed field/)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({browser:browser.version(),channel,simulatedModel:true,restored:true,retry:true,chats}))
  }finally{await browser?.close();host.close();http.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
