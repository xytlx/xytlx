'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n')
const html='<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>LXFolderPuffin</title><link rel="icon" href="data:image/svg+xml,'+encodeURIComponent(read('icon.svg'))+'"><style>'+read('web/style.css')+'</style><style id="bookStyle"></style></head><body><div id="root"></div><dialog id="modal" aria-labelledby="dialogTitle"></dialog><script>\n'+read('adapter/core.cjs')+'\nconst messages='+read('web/messages.json')+'\nconst logo='+JSON.stringify(read('icon.svg'))+'\n'+read('web/app.js')+'\n</script></body></html>\n'
fs.writeFileSync(path.join(__dirname,'LXFolderPuffin.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXFolderPuffin.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
