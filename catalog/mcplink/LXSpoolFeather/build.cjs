
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
function read(name) { return fs.readFileSync(path.join(__dirname, name), 'utf8').replace(/\r\n/g, '\n') }
const code = [
  '/*\n' + read('LICENSE') + '*/',
  "(() => { 'use strict'",
  read('adapter/core.cjs'),
  'const copy = ' + read('web/messages.json'),
  read('web/reader.js'),
  read('web/app.js'),
  '})()'
].join('\n')
if (/<\/script/i.test(code)) throw new Error('Unexpected closing script tag')
const values = {
  CODE: code, HASH: createHash('sha256').update(code).digest('base64'),
  ICON: 'data:image/svg+xml;base64,' + Buffer.from(read('icon.svg')).toString('base64'),
  STYLE: read('web/style.css')
}
const html = read('web/index.html').replace(/\{\{([A-Z]+)\}\}/g, (_, k) => values[k])
fs.writeFileSync(path.join(__dirname, 'LXSpoolFeather.html'), html)
