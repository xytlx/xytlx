'use strict'
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const [file,channel] = process.argv.slice(2)
assert.ok(file && path.isAbsolute(file) && fs.existsSync(file), 'Pass an absolute path to the built HTML')
assert.ok(['chrome','msedge'].includes(channel))
const url = pathToFileURL(file).href
const ics = (name,body) => ({name,mimeType:'text/calendar',buffer:Buffer.from(body)})
const entry = (id,props) => ['BEGIN:VEVENT','UID:'+id,...props,'END:VEVENT'].join('\n')
const cal = (...body) => ['BEGIN:VCALENDAR','VERSION:2.0',...body,'END:VCALENDAR'].join('\n')
const batch = [
  ics('北庭.ics',cal(
    entry('1',['SUMMARY:Review <b>9</b>','DTSTART:20260105T090000Z','DTEND:20260105T100000Z']),
    entry('2',['SUMMARY:会议一','DTSTART;TZID=Asia/Shanghai:20260105T173000','DURATION:PT30M']),
    entry('3',['DTSTART:20260105T100000Z','DURATION:PT30M']),
    entry('4',['STATUS:CANCELLED','DTSTART:20260105T090000Z','DURATION:PT30M']))),
  ics('Studio.ics',cal(entry('other',['SUMMARY:=check','DTSTART:20260105T090000Z','DURATION:PT30M','RRULE:FREQ=DAILY;COUNT=2'])))
]
async function test() {
  const browser = await chromium.launch({channel,headless:true})
  try {
    console.log(channel,browser.version())
    const ctx = await browser.newContext({offline:true,locale:'zh-CN',timezoneId:'America/Denver',acceptDownloads:true})
    let page = await ctx.newPage()
    const errors = []
    ctx.on('request',r=>{ if(/^https?:/.test(r.url())) errors.push(r.url()) })
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
    page.on('pageerror',e=>errors.push(e.message))
    const $ = s => page.locator(s)
    const click = s => $(s).click()
    const lang = async s => assert.equal(await $('html').getAttribute('lang'),s)
    const sized = async () => {
      const problems = await page.evaluate(()=>{
        const list = [...document.querySelectorAll('button,input,select,h1,h2,td,th,.name,.row,.controls,aside,.board,body')]
        return list.filter(e=>e.clientWidth && (e.scrollWidth > e.clientWidth+2 ||
          e.getBoundingClientRect().right > innerWidth+1)).map(e=>[e.id||e.className||e.tagName,e.scrollWidth,e.clientWidth])
      })
      assert.deepEqual(problems,[])
    }
    async function axe() {
      if (!process.env.AXE_PATH) return
      if (!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({path:process.env.AXE_PATH})
      const result = await page.evaluate(async()=> {
        const r = await window.axe.run(document)
        return {version:window.axe.version,violations:r.violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])])}
      })
      assert.deepEqual(result.violations,[])
      console.log('axe',result.version,await $('html').getAttribute('lang'),'0 violations')
    }
    const shot = async name => {
      if (process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')})
    }
    async function load(files) {
      await $('#files').setInputFiles(files)
      await page.waitForFunction(()=>document.querySelector('main').getAttribute('aria-busy')==='false' &&
        !document.querySelector('#sample').hidden)
    }
    async function download() {
      const result = page.waitForEvent('download')
      await click('#export')
      const download = await result
      assert.match(download.suggestedFilename(),/\.csv$/)
      return fs.readFileSync(await download.path(),'utf8')
    }
    await page.setViewportSize({width:1440,height:1000})
    await page.goto(url)
    await lang('en')
    assert.match(await page.title(),/LXRoomRibbon/)
    assert.equal(await $('.lane').count(),5)
    assert.equal(await $('.clash').count(),2)
    const pattern = selector => $(selector).first().evaluate(n=>getComputedStyle(n).backgroundImage)
    assert.equal(await pattern('.mini i'),await pattern('.clash'))
    assert.match(await pattern('.mini i'),/repeating-linear-gradient/)
    await shot('en')
    await axe()
    assert.match(await page.locator('body').ariaSnapshot(),/button "Import ICS"/)
    await $('.clash').last().focus()
    await page.keyboard.press('Enter')
    assert.match(await $('#lens').innerText(),/Alder/)
    await click('#prevConflict')
    await click('#nextConflict')
    await click('#gaps')
    await $('#zh').focus()
    await page.keyboard.press('Enter')
    await lang('zh-CN')
    assert.equal(await $('#gaps').getAttribute('aria-pressed'),'true')
    await click('#bookings')
    await shot('zh')
    await axe()
    await page.close()
    page = await ctx.newPage()
    await page.goto(url)
    await lang('zh-CN')
    await click('#en')
    await page.reload()
    await lang('en')
    await page.evaluate(()=>localStorage.setItem('LXRoomRibbon.language','de'))
    await page.reload()
    await lang('en')
    const showcase = [
      ['Oak Hall',['0830','1030','Planning'],['1200','1330','Finance'],['1430','1630','Roundtable']],
      ['Pine Hall',['0930','1130','Forecast'],['1045','1230','Brand review'],['1300','1530','Studio']],
      ['Garden',['0800','1000','Design'],['1100','1230','Drafts'],['1330','1630','Workshop'],['1700','1800','Q&A']],
      ['Rooftop',['0900','1030','Sales'],['1200','1400','Retreat'],['1430','1700','Photo call']]
    ].map(([name,...slots])=>ics(name+'.ics',cal(...slots.map(([a,b,subject],i)=>
      entry(String(i),['DTSTART:20260922T'+a+'00Z','DTEND:20260922T'+b+'00Z','SUMMARY:'+subject])))))
    await page.setViewportSize({width:1440,height:1050})
    await load(showcase)
    await $('#hours').selectOption('8')
    await $('#coverage').check()
    await click('#gaps')
    assert.ok((await $('#rows tbody tr').count())>=6)
    assert.match(await $('#verify').innerText(),/Coverage confirmed/)
    await page.evaluate(()=>scrollTo(0,0))
    await shot('action')
    await click('#sample')
    const dstFile = ics('Orchard.ics',cal(
      entry('t',['DTSTART:20261101T053000Z','DTEND:20261101T063000Z']),
      entry('u',['DTSTART:20261101T052000Z','DTEND:20261101T064000Z'])))
    await load([dstFile])
    await $('#zone').selectOption('America/New_York')
    assert.match(await $('#lens').innerText(),/01:30.*04:00.*01:30.*05:00/s)
    await click('#sample')
    for (const width of [1440,1280,960,720]) {
      await page.setViewportSize({width,height:width===720?500:900})
      await sized()
      await click('#zh')
      await sized()
      await click('#en')
      await click('#help')
      assert.equal(await $('dialog').isVisible(),true)
      await page.keyboard.press('Escape')
      await load(batch)
      await sized()
      assert.equal(await $('.lane').count(),2)
      assert.equal(await $('.clash').count(),1)
      assert.match(await $('#lens').innerText(),/09:30/)
      assert.equal(await $('#lens b b').count(),0)
      await click('#gaps')
      assert.equal(await $('#rows tbody tr').count(),0)
      await $('#coverage').check()
      assert.equal(await $('#rows tbody tr').count(),4)
      await click('#zh')
      await lang('zh-CN')
      assert.equal(await $('#coverage').isChecked(),true)
      assert.match(await $('#rows').innerText(),/北庭/)
      await sized()
      if (width===720) {
        await axe()
        await shot('zoom')
      }
      const report = await download()
      assert.match(report,/冲突/)
      assert.match(report,/空档/)
      assert.match(report,/北庭\.ics/)
      assert.match(report,/'=check/)
      assert.match(report,/会议一/)
      assert.match(report,/Studio.ics/)
      assert.match(report,/2026-01-05T09:30:00.000Z/)
      assert.match(report,/2026-01-05T10:00:00.000Z/)
      await $('#to').fill('2026-01-06')
      assert.equal(await $('#coverage').isChecked(),false)
      await click('#nextDay')
      assert.equal(await $('.clash').count(),0)
      await $('#zone').selectOption('Asia/Shanghai')
      await click('#en')
      assert.equal(await $('#zone').inputValue(),'Asia/Shanghai')
      await $('#to').fill('2026-02-28')
      assert.equal(await $('#export').isDisabled(),true)
      await $('#to').fill('2026-01-05')
      assert.equal(await $('#export').isDisabled(),false)
      await load([ics('x'.repeat(120)+'.ics','not calendar')])
      await page.waitForFunction(()=>!document.querySelector('#problems').hidden)
      await sized()
      assert.match(await $('#problems').innerText(),/incomplete/i)
      assert.doesNotMatch(await download(),/"Gap"/)
      await click('#sample')
      assert.equal(await $('.lane').count(),5)
      await $('#nextDay').focus()
      await page.keyboard.press('Enter')
      assert.equal(await $('.clash').count(),0)
      await click('#prevDay')
      assert.equal(await $('.clash').count(),2)
      if (width===720) await shot('compact')
      console.log('Passed',width)
    }
    await load([batch[0],batch[0]])
    assert.match(await $('#rows').innerText(),/Repeated room name/)
    await $('#coverage').check()
    assert.doesNotMatch(await download(),/"Gap"/)
    await $('#files').setInputFiles(ics('large.ics','x'.repeat(2097153)))
    assert.match(await $('#message').innerText(),/2 MiB/)
    assert.equal(await $('.lane').count(),2)
    await load([ics('East.ics',cal(entry('z',['DTSTART:20260105T230000Z','DURATION:PT2H']))),batch[1]])
    await $('#to').fill('2026-01-06')
    await click('#bookings')
    assert.equal(await $('#rows tbody tr').count(),4)
    await click('#nextDay')
    await $('#coverage').check()
    assert.match(await $('#viewDate').innerText(),/Jan 6/)
    await click('#sample')
    await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}))
    await page.reload()
    await lang('en')
    await click('#zh')
    await lang('zh-CN')
    await load(batch)
    await click('#en')
    await lang('en')
    assert.match(await download(),/Conflict/)
    assert.deepEqual(errors,[])
    console.log('Offline flow passed.')
  } finally { await browser.close() }
}
test().catch(e=>{console.error(e);process.exitCode=1})
