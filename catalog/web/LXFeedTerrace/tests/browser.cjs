'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
const url = pathToFileURL(path.resolve(process.argv[2] || 'LXFeedTerrace.html')).href
const channel = process.argv[3] || 'msedge'
const pref = 'LXFeedTerrace.language'
const folder = (text, items) => '<outline text="' + text + '">' + items + '</outline>'
const entry = (title, id) => '<outline type="rss" text="' + title + '" xmlUrl="https://example.invalid/' + id + '"/>'
const xml = data => '<opml version="2.0"><head/><body>' + data + '</body></opml>'
const file = (name, data) => ({name,mimeType:'text/xml',buffer:Buffer.from(data)})
const branch = text => folder('层 &amp; Bay',folder('Shelf',folder('Tides',
  entry(text,'x?a=1&amp;b=2') + entry('Sea',text))))
const batch = [file('a.opml',xml(branch('A'))),file('b.xml',xml(branch('B')))]

async function main() {
  const browser = await chromium.launch({channel,headless:true})
  const context = await browser.newContext({offline:true,locale:'zh-CN',acceptDownloads:true})
  const errors = [], requests = []
  // Edge's own download UI also emits requests in this context.
  context.on('request', r => {
    if (!/^(file:|blob:|data:|edge:|chrome:)/.test(r.url())) requests.push(r.url())
  })
  const page = await context.newPage()
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(12000)
  page.on('filechooser', () => {}) // Enable interception before the first keyboard shortcut.
  const el = selector => page.locator(selector)
  const lang = () => el('html').getAttribute('lang')
  const click = s => el(s).click()
  async function pick(input, files) {
    await el(input).setInputFiles(files)
    await page.waitForFunction(()=>!document.querySelector('main').hasAttribute('aria-busy'))
  }
  async function download() {
    const event = page.waitForEvent('download')
    await el('#save').focus()
    await page.keyboard.press('Enter')
    const dl = await event
    assert.match(dl.suggestedFilename(),/\.opml$/)
    return fs.readFile(await dl.path(),'utf8')
  }
  async function fit() {
    const issues = await page.evaluate(()=>Array.from(document.querySelectorAll('html,body,main,section,header,button,select,.row,.controls,.branch,.tree,.preview'))
      .filter(n => n.clientWidth && n.scrollWidth > n.clientWidth+2)
      .map(n=>[n.tagName,n.id,n.className,n.clientWidth,n.scrollWidth]))
    assert.deepEqual(issues,[])
  }
  async function axe() {
    if (!await page.evaluate(()=>Boolean(window.axe))) {
      let axePath = process.env.AXE_PATH
      if (!axePath) {
        try { axePath = require.resolve('axe-core/axe.min.js') }
        catch { if (process.env.REQUIRE_AXE) throw Error('Set AXE_PATH')
          console.log('axe-core unavailable, audit skipped'); return }
      }
      await page.addScriptTag({content:await fs.readFile(axePath,'utf8')})
    }
    const result=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>
      [v.id, v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]))
    assert.deepEqual(result,[])
    console.log('axe',await lang(),await page.evaluate(()=>window.axe.version),'0 violations')
  }
  try {
    console.log(channel,browser.version(),process.platform)
    await page.setViewportSize({width:1440,height:1000})
    await page.goto(url)
    assert.match(await page.title(),/LXFeedTerrace/)
    assert.equal(await lang(),'en')
    assert.equal(await page.evaluate(()=>localStorage.length),0)
    assert.ok(await el('.row').count()>=5)
    await click('#toggle')
    assert.equal(await el('.sub:visible').count(),0)
    await click('#toggle')
    assert.ok(await el('.sub:visible').count()>0)
    assert.match(await el('main').ariaSnapshot(), /button "Export OPML"/)
    await axe()
    const sample=await download()
    assert.match(sample,/type="rss"/)
    await pick('#checkFile',file('sample.opml',sample))
    await el('#report[data-result="match"]').waitFor()
    await click('#dismiss')
    await click('#help')
    await el('dialog[open]').waitFor()
    await page.keyboard.press('Escape')
    await el('#zh').focus()
    await page.keyboard.press('Space')
    assert.equal(await lang(),'zh-CN')
    await axe()
    const reopened = await context.newPage()
    await reopened.goto(url)
    assert.equal(await reopened.getAttribute('html','lang'),'zh-CN')
    await reopened.close()
    await page.evaluate(key=>localStorage.setItem(key,'de'),pref)
    await page.reload()
    assert.equal(await lang(),'en')
    for (const [width,height] of [[960,800],[1280,850],[1440,1000],[720,500]]) {
      await page.setViewportSize({width,height})
      await fit()
      await click('#zh')
      await fit()
      await click('#en')
      console.log('layout',width,height,'both languages')
    }
    await page.bringToFront()
    await el('#open').focus()
    const chooser = page.waitForEvent('filechooser')
    await page.keyboard.press('Enter')
    await (await chooser).setFiles(batch)
    await el('.row').first().filter({hasText:'层 & Bay'}).waitFor()
    assert.equal(await el('.row').count(),2)
    await el('#sep').selectOption('arrow')
    await el('#suffix').selectOption('hash')
    await el('.row').last().click()
    await click('#zh')
    assert.equal(await el('#sep').inputValue(),'arrow')
    assert.match(await el('.row').last().innerText(),/层 & Bay › Shelf › Tides #2/)
    assert.match(await el('.detail').innerText(),/b\.xml/)
    await fit()
    const output = await download()
    assert.equal((output.match(/xmlUrl=/g)||[]).length,4)
    assert.equal((output.match(/x\?a=1&amp;b=2/g)||[]).length,2)
    assert.match(output,/层 &amp; Bay › Shelf › Tides #2/)
    await pick('#checkFile',file('copy.opml',output))
    await el('#report[data-result="match"]').waitFor()
    await fit()
    await pick('#checkFile',file('changed.opml',output.replace(/<outline type="rss"[^>]+\/>/,'')))
    await el('#report[data-result="diff"]').waitFor()
    assert.match(await el('#report').innerText(),/example.invalid/)
    await axe()
    await click('#en')
    await click('#dismiss')
    assert.equal(await el('#report').textContent(),'')
    await pick('#files',file('copy.opml',output))
    assert.equal(await download(),output)
    assert.equal(await el('#toggle').isVisible(),false)
    const malicious = [
      ['<!DOCTYPE opml [<!ENTITY x SYSTEM "file:///secret">]>'+xml(entry('&x;','test')),'directive'],
      ['<?xml-stylesheet href="https://example.invalid/style"?>'+xml(branch('c')),'directive'],
      ['<opml><body></opml>','invalid'],[xml(''),'empty'],
      [xml('<outline text="x" xmlUrl="javascript:1"/>'),'unsafe'],
      [xml('<outline text="x" xmlUrl="https://127.0.0.1/"/>'),'unsafe'],
      [xml('<outline text="x" type="rss"/>'),'invalid'],
      [xml('<outline text="x" xmlurl="https://example.invalid/x"/>'),'invalid'],
      [xml('<outline text="x" xmlUrl="https://example.invalid/x" htmlUrl="file:///bad"/>'),'unsafe'],
      [xml('<outline type="include" url="https://example.invalid"/>'),'directive'],
      [Buffer.from([255,241,33]),'encoding'],
      [xml('<outline text="a">'.repeat(33)+entry('X','x')+'</outline>'.repeat(33)),'limit']
    ]
    for (const [bad,reason] of malicious) {
      await pick('#files',[batch[0],file('bad.opml',bad)])
      assert.equal(await el('#error').getAttribute('data-error'),reason)
      assert.equal(await download(),output)
    }
    const long = 'Wide'.repeat(55)
    await pick('#files',file(long+'.opml',xml(folder(long,entry('&lt;img src=x&gt;',long))+entry('独立','test'))))
    await el('.row').last().click()
    await fit()
    assert.equal(await el('main img').count(),0)
    assert.match(await download(),/&lt;img src=x&gt;/)
    await page.setViewportSize({width:960,height:800})
    const deep = '<outline text="archipelago">'.repeat(32)+entry('Deep','deep')+'</outline>'.repeat(32)
    await pick('#files',file('deep.opml',xml(deep)))
    await fit()
    await click('.folderButton.leaf')
    assert.match(await el('.detail').innerText(),/Deep/)
    await page.evaluate(text => {
      const dt = new DataTransfer()
      dt.items.add(new File([text],'dragged.opml'))
      document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt}))
    },xml(entry('Dragged','drag')))
    await el('#source').filter({hasText:'dragged.opml'}).waitFor()
    assert.match(await download(),/Dragged/)
    await click('#reset')
    assert.equal(await download(),sample)
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}))
    await page.reload()
    assert.equal(await lang(),'en')
    await click('#zh')
    assert.equal(await lang(),'zh-CN')
    assert.equal(await download(),sample)
    await page.reload()
    assert.equal(await lang(),'en')
    assert.deepEqual(errors,[])
    assert.deepEqual(requests,[])
    console.log('PASS offline sample, batch, comparison, recovery, keyboard, storage and no outbound requests')
  } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})
