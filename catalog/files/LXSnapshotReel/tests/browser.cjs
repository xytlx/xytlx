const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {chromium} = require('playwright')

const [file,channel='msedge']=process.argv.slice(2)
assert.ok(file && fs.existsSync(file),'Provide the built HTML file')
const url=pathToFileURL(file).href
const axePath=process.env.AXE_PATH
const capture=process.env.SCREEN_DIR
const pref='LXSnapshotReel.language'
const digest=c=>require('node:crypto').createHash('sha256').update(c.repeat(327680)).digest('hex')
const csvFile=(name,text)=>({name,mimeType:'text/csv',buffer:Buffer.from(text)})
const fromJSON=(name,value)=>csvFile(name,JSON.stringify(value))

function tenLists(){
  const day=i=>'2026-11-'+String(i).padStart(2,'0')
  return Array.from({length:10},(_,i)=>{
    const row=(p,bytes,hash,c)=>['D'+(i+1),day(i+1),p,bytes,bytes?day(1):'',hash?digest(hash):'',c].join(',')
    const mode=i===3?'missing':i===7?'partial':'complete'
    let rows='snapshot,time,path,size,mtime,sha256,coverage\r\n'
    if(i===3) rows+=row('','','',mode)
    else {
      if(i!==6 && i!==7) rows+=row('/Survey/Outline.pdf',i>4?786432:327680,i===0?'a':i<3?'b':'',mode)+'\n'
      rows+=row('/Archive/Outline.pdf',512,'',mode)
    }
    return csvFile('survey-'+day(i+1)+'.csv',rows)
  }).reverse()
}

async function main(){
  const browser=await chromium.launch({channel,headless:true})
  const errors=[]
  try {
    const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:1000}})
    function monitor(p){
      p.on('pageerror',err=>errors.push(String(err)))
      p.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())})
      p.setDefaultTimeout(6000)
    }
    const page=await context.newPage()
    monitor(page)
    const find=s=>page.locator(s)
    const click=s=>find(s).click()
    const text=s=>find(s).textContent()
    const keyboard=async s=>{await find(s).focus(); await page.keyboard.press('Enter')}
    const screenshot=async name=>{
      if(capture) await page.screenshot({path:path.join(capture,name+'.png')})
    }
    const lang=async expected=>assert.equal(await find('html').getAttribute('lang'),expected)
    const fit=async label=>{
      const issues=await page.evaluate(()=>{
        const bad=[]
        const nodes=document.querySelectorAll('body,header,.tools,.lang,aside,main,#snapshots,#chart,.plot,.tick,.list-head,.pathbar,summary,.measure,.description,.filename,dl,dd,dialog[open],dialog[open] #panel,button:not([data-row])')
        for(const el of nodes) {
          if(el.clientWidth && el.scrollWidth>el.clientWidth+2) bad.push([el.id||el.className||el.tagName,el.scrollWidth,el.clientWidth])
        }
        return bad
      })
      assert.deepEqual(issues,[],label+' overflow '+JSON.stringify(issues))
    }
    let audits=0
    const audit=async label=>{
      if(!axePath) return
      if(!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({path:axePath})
      const violations=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target,v.nodes[0].failureSummary]))
      assert.deepEqual(violations,[],label+' '+JSON.stringify(violations))
      audits++
    }
    const download=async selector=>{
      const [d]=await Promise.all([page.waitForEvent('download'),click(selector)])
      assert.equal(await d.failure(),null)
      return fs.readFileSync(await d.path(),'utf8')
    }
    const importFiles=async(inputs,confirm=false)=>{
      await keyboard('#import')
      if(confirm) await click('#confirm')
      const [chooser]=await Promise.all([page.waitForEvent('filechooser'),keyboard('#pick')])
      assert.equal(chooser.isMultiple(),true)
      await chooser.setFiles(inputs)
      await find('dialog').waitFor({state:'hidden'})
      await fit('after import')
    }
    await page.goto(url)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.match(await page.title(),/LXSnapshotReel/)
    await lang('en')
    assert.equal(await find('#history details').count(),10)
    assert.equal(await text('#name'),'Field notes.pdf')
    assert.equal(await page.evaluate(()=>localStorage.length),0)
    await screenshot('en')
    await audit('en sample')
    await keyboard('#history details:nth-child(2) summary')
    await find('details.active').waitFor()
    await audit('en selected')
    await keyboard('#zh')
    await lang('zh-CN')
    assert.equal(await find('details[open]').count(),1)
    assert.match(await text('details[open]'),/内容变化/)
    await audit('zh selected')
    await click('#sort')
    assert.match(await text('details:first-child'),/2026年9月11日/)
    await screenshot('zh')
    await page.reload()
    await lang('zh-CN')
    const reopened=await context.newPage()
    monitor(reopened)
    await reopened.goto(url)
    assert.equal(await reopened.locator('html').getAttribute('lang'),'zh-CN')
    await reopened.close()
    await page.evaluate(k=>localStorage.setItem(k,'de'),pref)
    await page.reload()
    await lang('en')
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(()=>document.activeElement.id),'skip')
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(()=>document.activeElement.id),'choose')
    await keyboard('#help')
    await audit('guide')
    const example=await download('#template')
    assert.ok(example.includes('missing'))
    await page.keyboard.press('Escape')
    await importFiles([csvFile('example.csv',example)])
    assert.equal(await find('details').count(),10)
    await click('#reset')
    await click('#cancel')
    assert.ok(await find('#sample').isHidden())
    await click('#reset')
    await click('#replace')
    assert.ok(await find('#sample').isVisible())

    for(const [width,height] of [[1440,1000],[1280,850],[960,720],[720,500]]) {
      await page.setViewportSize({width,height})
      for(const language of ['en','zh']) {
        await click('#'+language)
        await fit(width+language)
        await click('#choose')
        await fit('picker')
        await find('#search').fill('no match 123')
        assert.equal(await find('#choices button').count(),0)
        await find('#search').fill('Site map')
        await page.keyboard.press('Enter')
        assert.equal(await text('#path'),'/Studio/Atlas/Site map.svg')
        await keyboard('#snapshots button:nth-child(7)')
        assert.equal(await find('details[open][data-id="6"]').count(),1)
        await fit('active')
        await click('#choose')
        await find('#search').fill('Atlas/Field')
        await page.keyboard.press('Enter')
      }
      if(width===720) {
        await audit('zoom zh')
        await click('#import')
        await fit('import')
        await audit('zoom import')
        await page.keyboard.press('Escape')
        await importFiles(tenLists())
        await keyboard('#choose')
        await find('#search').fill('Survey')
        await page.keyboard.press('Enter')
        await keyboard('#export')
        await fit('zoom export')
        const report=JSON.parse(await download('#json'))
        assert.equal(report.rows.length,10)
        assert.equal(report.rows[3].event,'missing')
        assert.equal(report.rows[6].event,'disappeared')
        assert.equal(report.rows[7].event,'unknown')
        assert.equal(report.rows[8].event,'returned')
      }
    }
    await page.setViewportSize({width:1440,height:1000})
    await click('#en')
    assert.equal(await text('#path'),'/Survey/Outline.pdf')
    await click('#history details:nth-child(2) summary')
    await find('details.active').waitFor()
    assert.ok((await text('details.active')).includes(digest('a')))
    await screenshot('action')
    await audit('imported')
    await click('#export')
    await audit('export')
    const report=JSON.parse(await download('#json'))
    assert.equal(report.rows[1].source,'survey-2026-11-02.csv')
    assert.equal(report.rows[1].file.sha256,digest('b'))
    assert.equal(report.rows[1].event,'changed')
    await click('#import')
    await find('#files').setInputFiles([tenLists()[0],csvFile('bad.csv','broken\nx')])
    await find('#result').filter({hasText:'bad.csv'}).waitFor()
    await audit('error')
    assert.equal(await text('#path'),'/Survey/Outline.pdf')
    await find('#files').setInputFiles([{name:'bad.csv',buffer:Buffer.from([255]),mimeType:'text/csv'}])
    await find('#result').filter({hasText:'UTF-8'}).waitFor()
    await find('#files').setInputFiles([csvFile('bad.csv','')])
    await find('#result').filter({hasText:'no records'}).waitFor()
    await page.keyboard.press('Escape')

    const snaps=[1,2,3].map(n=>({time:'2026-02-0'+n+'T13:00:00+01:00',id:String(n).repeat(64),hostname:'lab',paths:['/'] }))
    const longPath='=sheet/清单'+('a'.repeat(340))+'<b>.txt'
    const list=(i,p,host='lab')=>csvFile(i+'.jsonl',[
      {...snaps[i],hostname:host,struct_type:'snapshot'},
      {message_type:'node',type:'file',size:0,path:p,mtime:'2026-01-01T00:00:00Z'}
    ].map(r=>JSON.stringify(r)).join('\n'))
    const restic=[fromJSON('index.json',snaps),list(0,longPath),list(2,'z')]
    await page.setViewportSize({width:720,height:500})
    await importFiles(restic)
    assert.equal(await text('#path'),longPath)
    assert.equal(await find('#path b').count(),0)
    assert.ok(await find('details.unknown').count())
    await click('#export')
    await fit('long export')
    const csv=await download('#csv')
    assert.ok(csv.includes('"\'=sheet/清单'))
    await importFiles(restic,true)
    assert.ok(await find('details.disappeared').count())
    assert.ok(await find('details.missing').count())
    await click('#zh')
    await click('#export')
    const localized=JSON.parse(await download('#json'))
    assert.equal(localized.path,longPath)
    assert.equal(localized.rows[2].label,'已消失')
    await importFiles([list(0,longPath),list(2,'z','other')],true)
    assert.ok(await find('details.unknown').count())
    const many = Array.from({length:40},(_,i)=>'n'+i+','+new Date(Date.UTC(2026,11,1,i)).toISOString()+',/Log.txt,0').join('\n')
    await importFiles([csvFile('many.csv','snapshot,time,path,size\n'+many)])
    await fit('40 captures')
    await click('#chart button:nth-child(15)')
    assert.equal(await find('details[open][data-id="14"]').count(),1)
    await importFiles([restic[0]])
    assert.ok(await find('#export').isDisabled())
    await audit('index only')
    await click('#reset')
    await click('#replace')
    assert.equal(await text('#name'),'Field notes.pdf')
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[pref])

    await context.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('denied')}}))
    await page.reload()
    await lang('en')
    await click('#zh')
    await lang('zh-CN')
    await keyboard('#choose')
    await page.keyboard.press('Escape')
    await page.reload()
    await lang('en')
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({channel,version:browser.version(),offline:true,viewports:[1440,1280,960,720],audits,errors,result:'PASS'}))
    await context.close()
  } finally { await browser.close() }
}
main().catch(error=>{ console.error(error);process.exitCode=1 })
