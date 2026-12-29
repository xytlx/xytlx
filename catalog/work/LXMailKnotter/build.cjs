const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim()
const icon = read('icon.svg')
const pieces = {
  favicon: 'data:image/svg+xml,' + encodeURIComponent(icon),
  icon, license:read('LICENSE'), css:read('src/style.css'), core:read('src/core.js'),
  messages:read('src/messages.json'), app:read('src/app.js')
}
const html = read('src/page.html').replace(/\{\{(\w+)\}\}/g, (_,key) => {
  if (!Object.hasOwn(pieces,key)) throw Error(key)
  return pieces[key]
})
fs.writeFileSync(path.join(__dirname,'LXMailKnotter.html'),html+'\n')
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXMailKnotter.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
