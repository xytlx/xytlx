const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim()
const sources = {
  license: "<!--\n"+read("LICENSE")+"\n-->",
  icon: read('icon.svg'),
  favicon: encodeURIComponent(read('icon.svg')),
  messages: JSON.stringify(JSON.parse(read('src/messages.json'))).replace(/</g,'\\u003c'),
  style: read('src/style.css'), core: read('src/core.js'), app: read('src/app.js')
}
const html=read('src/index.html').replace(/<!--:(\w+)-->/g,(_,name)=>{
  if (!sources[name]) throw new Error(name)
  return sources[name]
})
fs.writeFileSync(path.join(__dirname,'LXSnapshotReel.html'),html+'\n')
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSnapshotReel.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
