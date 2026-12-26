'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const url=pathToFileURL(process.argv[2]||'LXRunVellum.html').href
const channel=process.argv[3]||'msedge'
const example=(name,...rows)=>({name,mimeType:'application/json',buffer:Buffer.from(rows.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n'))})
const meta={type:'session_meta',payload:{id:'alpha',cwd:'/specimen/tidal',git:{branch:'estuary'}}}
const one={type:'event_msg',timestamp:'2026-02-02T12:01:00Z',payload:{type:'user_message',message:'Find delta <img src=x onerror=alert(1)>'}}
const two={type:'event_msg',timestamp:'2026-02-02T12:04:00Z',payload:{type:'agent_message',message:'Keep channel 4.'}}
const second={type:'assistant',sessionId:'beta',cwd:'/west/tidal',timestamp:'2026-02-01T01:00:00Z',message:{content:'Delta 第二处'}}
const a=example('log.jsonl',meta,two,'{oops',one,{type:'compacted',timestamp:'2026-02-02T12:02:00Z',payload:{}})
const b=example('log.jsonl',second,{...second,sessionId:'gamma',cwd:'',message:{content:'Untitled'}})
function chineseArchive(){
  const sessions=[
    ['海岸线标注如何避开航道？','/demo/海图','map/labels',[
      '北岸有三处标注与航道重叠。保留港口位置，把两个小海湾的名称沿岸线向东移。',
      '把渡口也保留下来，这一段只有一个换乘点。',
      null,
      '渡口和主港口现在同级。缩小地图时，两个海湾的名称会先让出位置。',
      '把这个规则限制在沿海图层，内陆地图沿用原来的标注规则。',
      '已限制在沿海图层。内陆地图的标注顺序保持不变。'
    ]],
    ['核对等深线图例','/demo/海图','main',['图例只保留浅水、中等水深和深水三档。','保留线上的水深数字。']],
    ['检查潮汐表的时区','/demo/潮汐','time/utc',['两座潮位站都已转换为 UTC。']],
    ['补齐盐沼样方的编号','/demo/野外笔记','fix/index',['第三个样方缺少前缀。',null,'先检查原始编号。']],
    ['校准旧版图册的页边距','/proof/海图','print',['装订线偏移了六毫米。']],
    ['整理返航路线','', 'main',['需要标注渡口。']]
  ]
  return sessions.map(([title,cwd,branch,rest],i)=>{
    const codex=i%2===0
    const rows=codex?[{type:'session_meta',payload:{id:'demo-'+i,cwd,git:{branch}}}]:[]
    let role='user'
    ;[title,...rest].forEach((text,j)=>{
      const timestamp=new Date(Date.UTC(2026,5,18-Math.floor(i/2),14-4*(i%2),6+j*3)).toISOString()
      if(codex)rows.push(text===null?{type:'compacted',timestamp}:
        {type:'event_msg',timestamp,payload:{type:role==='user'?'user_message':'agent_message',message:text}})
      else rows.push({sessionId:'demo-'+i,cwd,gitBranch:branch,timestamp,...(text===null?
        {type:'system',subtype:'compact_boundary'}:{type:role,message:{content:text}})})
      if(text!==null)role=role==='user'?'assistant':'user'
    })
    return example('demo-'+i+'.jsonl',...rows)
  })
}
const errors=[]
async function run(browser){
  const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900},acceptDownloads:true})
  const p=await ctx.newPage()
  p.setDefaultTimeout(5500)
  const $=sel=>p.locator(sel)
  const click=sel=>$(sel).first().click()
  const lang=()=>p.locator('html').getAttribute('lang')
  const shot=async name=>{
    if(process.env.SHOTS) {
      await p.mouse.move(2,2)
      await p.waitForTimeout(190)
      await p.screenshot({path:path.join(process.env.SHOTS,name+'.png')})
    }
  }
  async function audit(){
    if(!process.env.AXE_PATH)return
    await p.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'))
    const issues=await p.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]))
    assert.deepEqual(issues,[])
  }
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network request')})
  await p.goto(url)
  await $('.turn').first().waitFor()
  assert.equal(await lang(),'en')
  assert.equal(await p.evaluate(()=>localStorage.length),0)
  assert.ok(await $('.session').count()>=6)
  await shot('en')
  await audit()
  assert.match(await $('body').ariaSnapshot(),/searchbox "Search across conversations"/)
  await $('#repo').selectOption('tide-atlas')
  assert.equal(await $('.session').count(),3)
  await $('.project').last().click()
  assert.equal(await $('.session').count(),1)
  assert.match(await $('.location').innerText(),/editions/)
  await click('#filterReset')
  await click('#jump')
  assert.ok(await $('.boundary.current').count())
  await click('.break button:last-child')
  assert.match(await $('.turn.current').innerText(),/priority/)
  await click('.crumbs button')
  assert.match(await $('#content').innerText(),/archive-401/)
  await p.keyboard.press('Escape')
  await click('.pick')
  await p.keyboard.press('Control+k')
  assert.ok(await $('#query').evaluate(el=>el===document.activeElement))
  await $('#query').fill('harbor')
  await $('.hit').first().waitFor()
  assert.ok(await $('.hit').count()>=2)
  await $('.hit').nth(1).click()
  const saved=await $('#readerTitle').textContent()
  await shot('action')
  await click('#zh')
  assert.equal(await lang(),'zh-CN')
  assert.equal(await $('#query').inputValue(),'harbor')
  assert.equal(await $('#readerTitle').textContent(),saved)
  assert.match(await $('#review').innerText(),/1/)
  await $('#query').fill('')
  await $('.session').nth(1).click()
  await audit()
  await p.reload()
  await $('.turn').first().waitFor()
  assert.equal(await lang(),'zh-CN')
  const reopened=await ctx.newPage()
  await reopened.goto(url)
  await reopened.locator('.turn').first().waitFor()
  assert.equal(await reopened.locator('html').getAttribute('lang'),'zh-CN')
  await reopened.close()
  await click('#en')
  await p.evaluate(()=>localStorage.setItem('LXRunVellum.lang','fr'))
  await p.reload()
  await $('.turn').first().waitFor()
  assert.equal(await lang(),'en')
  const input=async files=>{
    const chosen=p.waitForEvent('filechooser')
    await click('#import')
    await (await chosen).setFiles(files)
    await $('#report').waitFor()
  }
  const close=()=>p.keyboard.press('Escape')
  await input([example('empty.jsonl','{')])
  assert.match(await $('#report').innerText(),/No readable/)
  await close()
  await input([a,b])
  assert.match(await $('#report').innerText(),/1.*(invalid|skipped)/i)
  await audit()
  await close()
  assert.equal(await $('.session').count(),3)
  assert.equal(await $('#stream img').count(),0)
  assert.match(await $('#stream').innerText(),/<img src=x/)
  await p.evaluate(()=>{
    const transfer=new DataTransfer()
    const row=JSON.stringify({type:'user',message:{content:'long file'}})+'\n'
    transfer.items.add(new File([row.repeat(38000)],'cancel.jsonl'))
    const input=document.getElementById('files')
    input.files=transfer.files
    input.dispatchEvent(new Event('change'))
    if(!document.querySelector('progress'))throw Error('Missing busy state')
    document.querySelector('#actions button').click()
  })
  await p.waitForTimeout(140)
  assert.equal(await $('.session').count(),3)
  assert.equal(await $('dialog').isVisible(),false)
  await input([a])
  assert.match(await $('#report').innerText(),/duplicate/i)
  await close()
  assert.equal(await $('.session').count(),3)
  await $('#path').fill('west')
  assert.equal(await $('.session').count(),1)
  await $('#path').fill('')
  await $('#query').fill('delta')
  await $('.hit').first().waitFor()
  assert.equal(await $('.hit').count(),2)
  await click('.hit')
  await $('.pick').first().focus()
  await p.keyboard.press('Space')
  await $('.hit').nth(1).click()
  await click('.pick')
  await click('#review')
  assert.equal(await $('.excerpt').count(),2)
  const event=p.waitForEvent('download')
  await click('#download')
  const download=await event
  assert.equal(download.suggestedFilename(),'LXRunVellum.md')
  const data=fs.readFileSync(await download.path(),'utf8')
  assert.match(data,/Find delta/)
  assert.match(data,/第二处/)
  assert.doesNotMatch(data,/Keep channel|specimen|estuary/)
  await close()
  await $('#query').fill('no-results')
  await $('#reset').waitFor()
  await click('#reset')
  await click('#clear')
  await click('#confirm')
  assert.equal(await $('.session').count(),0)
  await click('#sample')
  await $('.turn').first().waitFor()
  for(const width of [960,1280,1440]){
    await p.setViewportSize({width,height:850})
    for(const zoom of [1,1.25,2]){
      await p.evaluate(z=>document.documentElement.style.zoom=z,zoom)
      await p.waitForTimeout(70)
      const overflow=await p.evaluate(()=>['html','header','main','#stream','#list','#sidebar'].filter(sel=>{
        const el=document.querySelector(sel)
        return el.scrollWidth>el.clientWidth+2
      }))
      assert.deepEqual(overflow,[],width+' at '+zoom+'x '+overflow)
      await click('#help')
      await close()
    }
  }
  await p.evaluate(()=>document.documentElement.style.zoom=1)
  await p.setViewportSize({width:1440,height:900})
  const huge=example('large.jsonl',meta,...Array.from({length:310},(_,i)=>({...one,payload:{...one.payload,message:'w'.repeat(420)+' '+i}})))
  await input([huge]); await close()
  await $('#query').fill(' 309')
  await click('.hit')
  assert.match(await $('#stream').innerText(),/309/)
  await click('#clear')
  await click('#confirm')
  const fork=example('fork.jsonl',{...second,uuid:'p',message:{content:'first reply'}},
    {...second,uuid:'r1',parentUuid:'p'},{...second,uuid:'r2',parentUuid:'p',message:{content:'alternate'}})
  await input([fork]);await close()
  assert.equal(await $('.sibling').count(),2)
  await click('.sibling')
  assert.match(await $('.current').innerText(),/alternate/)
  await p.evaluate(()=>{
    const transfer=new DataTransfer()
    transfer.items.add(new File([new Uint8Array(65*1024*1024)],'oversize.jsonl'))
    const input=document.getElementById('files')
    input.files=transfer.files
    input.dispatchEvent(new Event('change'))
  })
  assert.match(await $('#report').innerText(),/64 MiB/)
  await close()
  assert.equal(await $('.sibling').count(),2)
  await click('#clear')
  await click('#confirm')
  await click('#zh')
  await input(chineseArchive());await close()
  await $('.pick').nth(1).click()
  await $('.pick').nth(3).click()
  await shot('zh')
  await audit()
  await click('#review')
  await click('.excerpt button')
  assert.equal(await $('.excerpt').count(),1)
  await close()
  await click('#en')
  assert.match(await $('#stream').innerText(),/渡口/)
  await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}))
  await p.reload()
  await $('.turn').first().waitFor()
  assert.equal(await lang(),'en')
  await click('#zh')
  assert.equal(await lang(),'zh-CN')
  await click('#en')
  assert.equal(await lang(),'en')
  assert.deepEqual(errors,[])
  console.log(channel,browser.version(),'offline sample, file selection, malformed data, context, download, keyboard, locales, widths and zoom passed')
  await ctx.close()
}
;(async()=>{const browser=await chromium.launch({channel})
  try {await run(browser)} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
