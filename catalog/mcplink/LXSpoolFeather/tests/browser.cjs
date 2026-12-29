
'use strict'
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')

// Synchronous observations are intentional. Retrying assertions after a dialog
// closes would miss the period when an old callback can affect the next dialog.
async function checkDialogLifetimes(page, paste) {
  const immediate = await page.evaluate(() => {
    const click = id => document.getElementById(id).click()
    const count = () => document.querySelectorAll('#rows .num').length
    click('clear')
    click('cancel')
    const kept = count()
    click('clear')
    click('confirm')
    return { kept, remaining: count(), disabled: document.getElementById('save').disabled }
  })

  await page.reload()
  await paste('keep me\n'.repeat(128))
  const delayed = await page.evaluate(async () => {
    const get = id => document.getElementById(id)
    const box = get('confirmBox')
    get('sample').click()
    const closed = new Promise(resolve => box.addEventListener('close', resolve, { once: true }))
    get('cancel').click()
    get('clear').click()
    await closed // the previous close arrives while the new confirmation is open
    const kept = box.open && get('badge').hidden && get('head').textContent === 'keep me'
    const confirmed = new Promise(resolve => box.addEventListener('close', resolve, { once: true }))
    get('confirm').click()
    const remaining = get('rows').childElementCount
    await confirmed
    return { kept, remaining, settled: get('rows').childElementCount, closed: !box.open }
  })

  await page.reload()
  const draft = await page.evaluate(async () => {
    const get = id => document.getElementById(id)
    const box = get('inputBox')
    const field = get('draft')
    get('paste').click()
    field.value = 'old draft'
    const closed = new Promise(resolve => box.addEventListener('close', resolve, { once: true }))
    get('cancelPaste').click()
    const cleared = field.value === ''
    get('paste').click()
    field.value = 'fresh draft'
    await closed
    return { cleared, fresh: field.value, open: box.open }
  })
  await page.keyboard.press('Escape')
  const escaped = await page.locator('#draft').inputValue()

  const loading = []
  for (const afterPaint of [false, true]) {
    await page.reload()
    loading.push(await page.evaluate(async waitOneFrame => {
      const get = id => document.getElementById(id)
      get('paste').click()
      get('draft').value = 'obsolete input'
      get('load').click()
      const busy = get('load').disabled
      if (waitOneFrame) await new Promise(resolve => requestAnimationFrame(resolve))
      get('cancelPaste').click()
      get('paste').click()
      const ready = !get('load').disabled && !get('draft').readOnly
      get('draft').value = 'new draft'
      // Let both scheduled frames elapse before checking the reopened input.
      for (let i = 0; i < 3; i++) await new Promise(resolve => requestAnimationFrame(resolve))
      return { busy, ready, open: get('inputBox').open, fresh: get('draft').value, sample: !get('badge').hidden }
    }, afterPaint))
  }

  assert.deepEqual({ immediate, delayed, draft, escaped, loading }, {
    immediate: { kept: 64, remaining: 0, disabled: true },
    delayed: { kept: true, remaining: 0, settled: 0, closed: true },
    draft: { cleared: true, fresh: 'fresh draft', open: true },
    escaped: '',
    loading: Array(2).fill({ busy: true, ready: true, open: true, fresh: 'new draft', sample: true })
  })
  await page.reload()
  console.log('PASS same-task cancel/reopen/confirm, queued close, draft and cancelled load')
}

async function checkSearchAccessibility(page, language) {
  const cdp = await page.context().newCDPSession(page)
  try {
    const { root } = await cdp.send('DOM.getDocument')
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#query' })
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
    const [input] = nodes
    const actual = {
      role: input.role?.value, name: input.name?.value, description: input.description?.value,
      iconLabel: await page.locator('[data-icon="search"]').getAttribute('aria-label'),
      violations: []
    }
    // Optional, locally supplied test dependency. Never load a remote script.
    const axe = process.env.AXE_JS
    if (axe) {
      await cdp.send('Runtime.evaluate', { expression: fs.readFileSync(axe, 'utf8') })
      const result = await page.evaluate(async () => {
        const report = await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] }
        })
        return { version: window.axe.version, violations: report.violations.map(v => ({
          id: v.id, targets: v.nodes.map(n => n.target)
        })) }
      })
      actual.violations = result.violations
      console.log('axe', result.version, language, 'violations', result.violations.length)
    }
    const zh = language === 'zh-CN'
    assert.deepEqual(actual, {
      role: 'textbox',
      name: zh ? '在输出中查找' : 'Find in output',
      description: zh ? '区分大小写的字面搜索' : 'Case-sensitive literal search',
      iconLabel: null, violations: []
    })
    console.log('PASS search accessibility tree', language)
  } finally {
    await cdp.detach()
  }
}

async function run() {
  const [, , html, channel] = process.argv
  assert.ok(path.isAbsolute(html) && fs.existsSync(html), 'A built offline reader is required')
  assert.ok(['msedge','chrome'].includes(channel))
  const browser = await chromium.launch({ channel, headless: true, args: ['--disable-background-networking'] })
  try {
    console.log(process.platform, process.version, channel, browser.version())
    const ctx = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1440, height: 900 },
      offline: true, acceptDownloads: true })
    const page = await ctx.newPage()
    page.setDefaultTimeout(45000)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push('unexpected network') })
    const el = id => page.locator('#' + id)
    const click = id => el(id).click()
    const value = id => el(id).inputValue()
    const lang = () => page.locator('html').getAttribute('lang')
    const active = () => page.evaluate(() => document.activeElement.id)
    const shot = async name => {
      console.log('Checked', name)
      if (process.env.SPOOL_SHOTS) await page.screenshot({ path: path.join(process.env.SPOOL_SHOTS, name + '.png') })
    }
    const fits = async () => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      const overflow = await page.locator('button:not(.num)').evaluateAll(nodes =>
        nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 2).map(n => n.id))
      assert.deepEqual(overflow, [])
    }
    // Send an actual paste event with a controlled clipboard payload without
    // reading or changing the system clipboard.
    const sendPaste = data => el('draft').evaluate((field, data) => {
      const clip = new DataTransfer()
      clip.setData('text/plain', data)
      field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clip, bubbles: true, cancelable: true }))
    }, data)
    const paste = async text => {
      await click('paste')
      await sendPaste(text)
      if (text.length > 32768) assert.ok((await value('draft')).length < 2048)
      await click('load')
      await el('inputBox').waitFor({ state: 'hidden' })
    }
    const download = async expected => {
      const pending = page.waitForEvent('download')
      await click('save')
      const file = await pending
      assert.deepEqual(fs.readFileSync(await file.path()), Buffer.from(expected))
      await file.delete()
    }
    await page.goto(pathToFileURL(html).href)
    assert.equal(await lang(), 'en')
    assert.equal(await page.evaluate(() => localStorage.length), 0)
    await el('rows').locator('.num').first().waitFor()
    assert.ok(await el('rows').locator('.num').count() <= 64)
    await fits()
    await shot('en')
    await checkSearchAccessibility(page, 'en')
    await checkDialogLifetimes(page, paste)
    await click('nextPage')
    assert.equal(await value('page'), '2')
    await click('lastPage')
    await click('firstPage')
    await el('map').click({ position: { x: 20, y: 140 } })
    assert.ok(Number(await value('page')) > 1)
    await el('query').focus()
    await page.keyboard.press('Alt+/')
    await el('actionQuery').fill('Export')
    await page.keyboard.press('Escape')
    assert.equal(await active(), 'query')
    await page.keyboard.press('Alt+/')
    await el('actionQuery').fill('Paste')
    await page.keyboard.press('Enter')
    assert.equal(await active(), 'paste')
    await el('query').fill('retry')
    await el('query').press('Enter')
    await el('rows').locator('mark').first().waitFor()
    await click('prevHit')
    await click('nextHit')
    await click('useHit')
    await el('query').focus()
    assert.deepEqual([await value('from'), await value('to')], ['92', '96'])
    await shot('action')
    const before = [await value('from'), await value('to'), await value('page')]
    await click('zh')
    assert.equal(await lang(), 'zh-CN')
    assert.deepEqual([await value('from'), await value('to'), await value('page')], before)
    assert.equal(await value('query'), 'retry')
    await fits()
    await click('endJump')
    await click('usePage')
    await el('query').fill('')
    await el('query').blur()
    await shot('zh')
    await checkSearchAccessibility(page, 'zh-CN')
    await page.reload()
    assert.equal(await lang(), 'zh-CN')
    await click('en')
    await page.reload()
    assert.equal(await lang(), 'en')
    await click('paste')
    await click('load')
    assert.match(await el('inputError').innerText(), /text/i)
    await sendPaste('x\n'.repeat(200001))
    assert.match(await el('inputError').innerText(), /200,000/)
    assert.equal(await value('draft'), '')
    await shot('error')
    await sendPaste('界'.repeat(1400000))
    assert.match(await el('inputError').innerText(), /4 MiB/)
    await click('cancelPaste')
    const rows = Array.from({ length: 20000 }, (_, i) => 'Output ' + (i + 1))
    rows[10000] = '甲 <img src=x onerror=alert(1)> target😀'
    rows[10001] = '  target  '
    await paste(rows.join('\n'))
    await el('query').fill('target')
    await el('query').press('Enter')
    assert.equal(await el('rows').locator('img').count(), 0)
    assert.ok((await el('rows').innerText()).includes('甲 <img'))
    assert.ok(await el('rows').locator('.num').count() <= 64)
    await click('useHit')
    await click('zh')
    assert.equal(await value('query'), 'target')
    await el('from').fill('10001')
    await el('to').fill('10002')
    await download(rows[10000] + '\n  target  \n')
    await el('to').fill('3')
    assert.ok(await el('save').isDisabled())
    await el('to').fill('10002')
    await click('clear')
    await page.keyboard.press('Escape')
    assert.equal(await value('to'), '10002')
    await click('sample')
    await page.keyboard.press('Escape')
    assert.equal(await value('from'), '10001')
    await click('clear')
    await click('confirm')
    assert.equal(await el('rows').locator('.num').count(), 0)
    assert.ok(await el('save').isDisabled())
    assert.equal(await value('draft'), '')
    assert.equal(await value('query'), '')
    await shot('empty')
    await click('en')
    await paste('a\n'.repeat(199999) + 'end')
    await el('jump').fill('200000')
    await el('jump').press('Enter')
    assert.equal(await value('page'), '3125')
    assert.ok((await el('rows').innerText()).includes('end'))
    await el('from').fill('199999')
    await el('to').fill('200000')
    await download('a\nend')
    await click('clear')
    await click('confirm')
    await el('empty').waitFor()
    const long = '😀'.repeat(30000) + 'needle'
    await paste(long)
    await el('query').fill('needle')
    await el('query').press('Enter')
    assert.ok(Number(await value('page')) > 1)
    assert.equal(await el('rows').locator('mark').innerText(), 'needle')
    await download(long)
    await click('clear')
    await click('confirm')
    await el('empty').waitFor()
    const split = 'x'.repeat(15358) + 'cross-page' + 'y'.repeat(20) + '\r\nz\r'
    await paste(split)
    await el('query').fill('cross-page')
    assert.equal(await el('rows').locator('mark').innerText(), 'cr')
    await click('nextPage')
    assert.equal(await el('rows').locator('mark').innerText(), 'oss-page')
    await click('all')
    await download(split)
    await click('paste')
    await el('draft').fill('New content')
    await click('load')
    await el('confirmBox').waitFor()
    await page.keyboard.press('Escape')
    assert.ok(await el('inputBox').isVisible())
    assert.equal(await value('draft'), 'New content')
    assert.equal(await value('query'), 'cross-page')
    await click('load')
    await el('confirmBox').waitFor()
    await click('confirm')
    await download('New content')
    await click('sample')
    await click('confirm')
    await page.locator('#badge').waitFor()
    await page.keyboard.press('Control+f')
    assert.equal(await active(), 'query')
    await el('jump').fill('2700')
    await click('go')
    assert.match(await el('status').innerText(), /2,048/)
    await el('jump').fill('7')
    await click('go')
    await el('rows').locator('.num').nth(2).click()
    await el('rows').locator('.num').nth(8).click({ modifiers:['Shift'] })
    assert.deepEqual([await value('from'), await value('to')], ['3', '9'])
    await page.evaluate(() => { document.body.style.zoom = '2' })
    await fits()
    await page.evaluate(() => { document.body.style.zoom = '' })
    await page.setViewportSize({ width: 960, height: 700 })
    await fits()
    await click('zh')
    await fits()
    await page.evaluate(() => { localStorage.setItem(localStorage.key(0), 'bad') })
    await page.reload()
    assert.equal(await lang(), 'en')
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked') } })
    })
    await page.reload()
    assert.equal(await lang(), 'en')
    await click('zh')
    await paste('中文\n测试')
    assert.equal(await lang(), 'zh-CN')
    await download('中文\n测试')
    assert.deepEqual(errors, [])
    await ctx.close()
    console.log('PASS offline UI, language, keyboard, paging, search, export, recovery, clearing')
  } finally { await browser.close() }
}
run().catch(e => { console.error(e); process.exitCode = 1 })
