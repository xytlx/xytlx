const fs = require('node:fs')
const read = f=>fs.readFileSync(f,'utf8').trim()
const files = {'STYLE':'reader/styles.css','CORE':'reader/core.js','COPY':'reader/copy.js','APP':'reader/app.js','ICON':'icon.svg','RIDGE':'reader/ridge.svg'}
const html = read('reader/index.html').replace(/@@(\w+)@@/g,(_,k)=>read(files[k]))
fs.writeFileSync('LXFoldHickory.html',html+'\n')
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXFoldHickory.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
