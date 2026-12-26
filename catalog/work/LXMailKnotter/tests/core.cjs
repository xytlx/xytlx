const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const mod = path.join(__dirname, '../src/core.js')
const core = fs.existsSync(mod) ? require(mod) : {}
const mail = (headers, name = 'event.eml') => core.parse(headers + '\r\n\r\nBODY', name)

test('standalone HTML embeds the icon, version, license and no remote scripts', () => {
  const read = name => fs.readFileSync(path.join(__dirname, '..', name),'utf8').replace(/\r\n/g,'\n').trim()
  const html = read('LXMailKnotter.html')
  assert.ok(html.includes(read('icon.svg')))
  assert.ok(html.includes('LXMailKnotter 0.1.0'))
  assert.ok(html.includes(read('LICENSE')))
  assert.doesNotMatch(html,/<(?:script|iframe|img)\b[^>]*\bsrc\s*=/i)
  assert.ok(html.includes("connect-src 'none'"))
})

test('folded mixed B/Q words, raw UTF-8, GB and Latin-1', () => {
  const r = mail('SUBJECT: =?UTF-8?B?5Lit5paH?=\r\n =?utf-8?Q?=E4=B8=BB=E9=A2=98?= notes\r\nFrom: =?gb2312?B?1tDOxA==?= <a@example.invalid>')
  assert.equal(r.title, '中文主题 notes')
  assert.equal(r.from, '中文 <a@example.invalid>')
  assert.equal(r.subject, r.title)
  assert.equal(mail('Subject: =?iso-8859-1?Q?cr=E8me_br=FBl=E9e?=').subject, 'crème brûlée')
  assert.equal(mail('Subject: 中文\n\t会议').subject, '中文 会议')
})

test('keeps undecodable MIME for review and flags repeated fields', () => {
  for (const v of ['=?bogus?B?YWJj?=', '=?utf-8?B?*?=', '=?utf-8?Q?=XX?=']) {
    const r = mail('Subject: ' + v + '\nSubject: ignored')
    assert.equal(r.subject, v)
    assert.ok(r.issues.includes('encoding') && r.issues.includes('repeated'))
  }
})

test('retains sender calendar day and offset, validates leap dates', () => {
  assert.equal(mail('Date: Thu, 29 Feb 2024 00:05:17 +0800 (CST)').sent, '2024-02-29 00:05:17 +08:00')
  assert.equal(mail('Date: 5 Jan 2025 22:02 -0330').sent, '2025-01-05 22:02 -03:30')
  assert.equal(mail('Date: 5 Jan 2025 22:02 GMT').sent, '2025-01-05 22:02 +00:00')
  for (const d of ['31 Feb 2024 22:02 +0000', '1 Nov 2025 01:90 +0800', '31 Dec 2024 05:01 +1289', 'unknown']) {
    const r = mail('Date: ' + d)
    assert.equal(r.sent, '')
    assert.ok(r.issues.includes('badDate'))
  }
})

test('missing fields explicit, empty titles unselected', () => {
  const r = mail('Message-ID: <one@example.invalid>')
  for (const issue of ['noSubject','noSender','noDate']) assert.ok(r.issues.includes(issue))
  assert.equal(r.title, '')
  assert.equal(r.checked, false)
  assert.equal(mail('Subject: Calendar').due, '')
  assert.ok(mail('Subject: Calendar').issues.includes('noId'))
  assert.throws(() => mail('not a message'), /invalid/)
})

test('duplicates excluded initially, manual choices preserved, absent IDs independent', () => {
  const rows = ['A@EXAMPLE.invalid','A@example.invalid','a@example.invalid','',''].map(id =>
    mail('Subject: Report\nMessage-ID: <' + id + '>'))
  core.index(rows)
  assert.deepEqual(rows.map(r => r.checked), [true,false,true,true,true])
  assert.equal(rows[1].duplicate, 1)
  rows[1].checked = true
  core.index(rows)
  assert.equal(rows[1].checked, true)
  assert.ok(rows.every(r => !r.thread))
})

test('threads follow references across order, missing parents and changing subjects', () => {
  const rows = [
    mail('Subject: Revised\nIn-Reply-To: <b@t>\nMessage-ID: <c@t>'),
    mail('Subject: Re: Work\nMessage-ID: <b@t>\nReferences: <a@t>'),
    mail('Subject: Work\nMessage-ID: <a@t>'),
    mail('Subject: Work\nMessage-ID: <d@t>'),
    mail('Subject: Note\nReferences: <z@t>\n <a@t>'),
    mail('Subject: Follow-up\nIn-Reply-To: <z@t>')
  ]
  core.index(rows)
  assert.deepEqual(rows.map(r => r.thread), [1,1,1,0,1,1])
  assert.equal(rows[0].title, 'Revised')
  assert.ok(rows.every(r => r.checked))
})

test('scan stops at the block containing the separator, even across chunk boundaries', async () => {
  for (const sep of ['\r\n\r\n','\n\n','\r\r']) {
    const head = 'Subject: 会议' + sep.slice(0, sep.length / 2) + 'X-Long: '
    const file = new File([head, 'x'.repeat(4095 - Buffer.byteLength(head)), sep,
      'From: body\n<img src="//example.invalid/secret">', 'b'.repeat(500000)], 'test.EML')
    const end = []
    const slice = file.slice.bind(file)
    file.slice = (start, stop) => { end.push(stop); return slice(start, stop) }
    const r = await core.read(file)
    assert.equal(r.subject, '会议')
    assert.equal(r.from, '')
    assert.ok(!JSON.stringify(r).includes('secret'))
    assert.ok(Math.max(...end) <= 8192)
  }
})

test('rejects wrong type, empty, oversized and malformed messages', async () => {
  for (const [data,name,error] of [['Subject: Hi','x.msg',/wrong/], ['', 'x.eml', /invalid/],
    ['Subject: ' + 'a'.repeat(270000), 'big.eml', /large/], ['<html>bad</html>', 'q.eml', /invalid/]]) {
    await assert.rejects(core.read(new File([data], name)), error)
  }
  assert.equal((await core.read(new File(['Subject: Hello'], 'x.eml'))).title, 'Hello')
  assert.equal((await core.read(new File(['Subject: Hello\r\n'], 'x.eml'))).title, 'Hello')
})

test('CSV checks selection, formula prefixes, escaping and translated headings', () => {
  for (const risk of ['=SUM(2,3)','+1','-1','@x','＝cmd','\u200b =cmd','\t@a']) {
    const r = mail('Subject: Example\nFrom: +1', '-report.eml')
    r.title = risk
    r.due = '2027-02-01'
    const csv = core.output([r, {...r, checked:false, title:'SKIP'}], 'csv', 'en')
    assert.ok(csv.startsWith('\ufeff"Task"'))
    assert.ok(csv.includes('"\'' + risk.trim() + '"'), csv)
    assert.match(csv, /"'\+1"/)
    assert.match(csv, /"'-report.eml"/)
    assert.ok(csv.includes('"2027-02-01"') && !csv.includes('SKIP'))
  }
  assert.match(core.output([mail('Subject: A "quote", B')], 'csv', 'zh-CN'), /"任务".*"截止日期"[\s\S]*"A ""quote"", B"/)
})

test('Markdown keeps delimiters, links, HTML and line breaks literal', () => {
  const row = mail('Subject: Hi')
  row.title = '\x60\x60 \x60 ![x](https://example.invalid) <script> \n- [ ] new'
  row.due = '2028-09-03'
  const text = core.output([row], 'md', 'zh-CN')
  assert.match(text, /- \[ \] \x60{3} /)
  assert.match(text, /截止日期.*2028-09-03/)
  assert.equal(text.match(/^- \[ \]/gm).length, 1)
  assert.ok(!text.includes('BODY'))
})
