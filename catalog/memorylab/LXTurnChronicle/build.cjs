'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const files={
  STYLE:'web/style.css', LOGO:'icon.svg', CORE:'adapter/core.cjs',
  SAMPLE:'web/sample.json', I18N:'web/messages.json', APP:'web/app.js'
}
const page=read('web/shell.html').replace(/<!--([A-Z0-9]+)-->/g,(_,key)=>read(files[key]))
fs.writeFileSync(path.join(__dirname,'LXTurnChronicle.html'),page.replace('<!doctype html>', '<!doctype html>\n<!--\n'+read('LICENSE')+'-->'))
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTurnChronicle.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
