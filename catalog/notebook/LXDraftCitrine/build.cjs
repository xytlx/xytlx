'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {page}=require('./extension/page')
fs.copyFileSync(path.join(__dirname,'icon.svg'),path.join(__dirname,'extension/icon.svg'))
fs.writeFileSync(path.join(__dirname,'LXDraftCitrine.html'),page(false))
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXDraftCitrine.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
