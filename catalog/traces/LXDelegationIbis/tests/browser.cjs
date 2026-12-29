'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const [, , file,channel]=process.argv
const url=pathToFileURL(file).href
const key='LXDelegationIbis.language'
const data=[
  {type:'root',id:'R-01',agent:'Editor',task:'Review the revised field guide.'},
  {type:'delegate',id:'R-02',parent:'R-01',agent:'Layout',by:'Editor',task:'Check figure numbering.'},
  {type:'delegate',id:'R-03',parent:'R-02',agent:'Proofs',by:'Layout',task:'Match captions to the five figures.'},
  {type:'return',id:'R-03',result:'Figure 4 has two captions.'},
  {type:'delegate',id:'R-04',parent:'R-09',agent:'Verifier',by:'Index',task:'Confirm references.'},
  {type:'return',id:'R-05',result:'One loose note.'},
  {type:'delegate',id:'R-06',parent:'R-07',agent:'Maps',task:'Check labels.'},
  {type:'delegate',id:'R-07',parent:'R-06',agent:'Labels',task:'Check maps.'},
  {type:'followup',id:'R-02',by:'Editor',message:'Include the appendix.'},
  {type:'return',id:'R-02',result:'Captions need revision.'},
  {type:'return',id:'R-01',result:'Revision requested.'},
  {type:'return',id:'R-04',encrypted:true,result:'DO_NOT_EXPOSE'}
].map(x=>JSON.stringify(x)).join('\n')
async function main(){
  const errors=[],remote=[]
  const browser=await chromium.launch({channel,headless:true})
  try {
    const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true,acceptDownloads:true})
    const page=await ctx.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())})
    page.setDefaultTimeout(15000)
    const $=s=>page.locator(s),click=s=>$(s).click()
    const shot=async name=>{
      if(process.env.IBIS_SHOTS)await page.screenshot({path:path.join(process.env.IBIS_SHOTS,name+'.png')})
    }
    const lang=()=>$('html').getAttribute('lang')
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    const download=async s=>{
      const [d]=await Promise.all([page.waitForEvent('download'),click(s)])
      return fs.readFileSync(await d.path(),'utf8')
    }
    await page.goto(url);await $('#rows button[data-index]').first().waitFor()
    assert.match(fs.readFileSync(file,'utf8'),/MIT License/)
    assert.equal(await lang(),'en')
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null)
    await fits();await shot('en')
    await click('#chart button[data-index="3"]');await click('#raw')
    assert.match(await $('#inspector').textContent(),/oldest survey/)
    assert.equal(await $('#inspector').getAttribute('tabindex'),'0')
    await click('#raw')
    await click('#flagTab')
    assert.equal(await $('#rows button[data-index]').count(),2)
    await click('#treeTab')
    await click('#guide');await page.keyboard.press('Escape')
    await click('#lang');assert.equal(await lang(),'zh-CN')
    await click('#rows button[data-index="1"]')
    await page.mouse.move(2,2);await shot('zh')
    await page.reload();assert.equal(await lang(),'zh-CN')
    await click('#lang');await $('#load').focus()
    await page.keyboard.press('Alt+/');await $('#find').fill('export')
    await page.keyboard.press('Escape');assert.ok(await $('#load').evaluate(e=>e===document.activeElement))
    await page.keyboard.press('Alt+/');await $('#find').fill('export')
    await page.keyboard.press('Enter');assert.ok(await $('#export').evaluate(e=>e===document.activeElement))
    await click('#load');await $('#source').fill('  ');await click('#run')
    await $('#notice:not(:empty)').waitFor()
    await $('#source').fill(data);await click('#draftLang')
    assert.equal(await $('#source').inputValue(),data);await click('#draftLang')
    await click('#run');await $('#importBox').waitFor({state:'hidden'})
    assert.equal(await $('#rows button[data-index]').count(),7)
    await click('#rows button[data-index="2"]')
    assert.match(await $('#inspector').textContent(),/Figure 4/)
    await click('#export');await page.mouse.move(1,1);await shot('action')
    const out=JSON.parse(await download('#json'))
    assert.equal(out.summary.total,7);assert.equal(out.gaps[0].line,12)
    assert.ok(out.nodes.some(n=>n.flags.includes('cycle')))
    assert.doesNotMatch(JSON.stringify(out),/DO_NOT_EXPOSE/)
    assert.match(await download('#txt'),/Figure 4/)
    await page.keyboard.press('Escape')
    await click('#gapTab');assert.match(await $('#rows').textContent(),/protected/)
    await click('#treeTab');await $('#search').fill('caption')
    await click('#lang');assert.equal(await $('#search').inputValue(),'caption')
    assert.match(await $('#inspector').textContent(),/Figure 4/)
    await $('#search').fill('qwerty_no_hits');assert.equal(await $('#rows button[data-index]').count(),0)
    await $('#search').fill('')
    await click('#load');await $('#source').fill('')
    await $('#file').setInputFiles({name:'invalid.jsonl',mimeType:'text/plain',buffer:Buffer.from([0xff,0xff])})
    await page.waitForFunction(()=>document.getElementById('notice').textContent.includes('UTF-8'))
    await $('#file').setInputFiles({name:'large.jsonl',mimeType:'text/plain',buffer:Buffer.alloc(2097153)})
    await page.waitForFunction(()=>document.getElementById('notice').textContent.includes('2 MiB'))
    await $('#file').setInputFiles({name:'测试 记录.jsonl',mimeType:'text/plain',buffer:Buffer.from('{"type":"root","id":"z","task":"<img src=x onerror=alert(1)>"}\n{bad')})
    await page.waitForFunction(()=>document.getElementById('source').value.includes('img'))
    await click('#run');await $('#importBox').waitFor({state:'hidden'})
    assert.equal(await $('#inspector img').count(),0);assert.match(await $('#inspector').textContent(),/<img/)
    await page.setViewportSize({width:1024,height:768});await fits()
    await page.evaluate(()=>document.body.style.zoom='1.25');await fits()
    await page.evaluate(k=>localStorage.setItem(k,'invalid'),key);await page.reload();assert.equal(await lang(),'en')
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}))
    await page.reload();assert.equal(await lang(),'en');await click('#lang');assert.equal(await lang(),'zh-CN')
    await click('#load');await $('#source').fill('{bad');await click('#run')
    await $('#importBox').waitFor({state:'hidden'})
    assert.match(await $('#rows').textContent(),/JSON/)
    await click('#load');await $('#source').fill(data);await click('#run')
    await $('#importBox').waitFor({state:'hidden'})
    assert.equal(await $('#rows button[data-index]').count(),7)
    await click('#export');assert.match(await download('#txt'),/原始任务/)
    await page.keyboard.press('Escape')
    await click('#load')
    page.once('dialog',d=>d.accept())
    await click('#demo')
    assert.equal(await $('#rows button[data-index]').count(),8)
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[])
    console.log('PASS',os.platform(),os.release(),channel,browser.version(),'offline, languages, import, gaps, selection, export, recovery')
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
