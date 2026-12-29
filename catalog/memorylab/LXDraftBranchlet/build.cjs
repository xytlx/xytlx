'use strict';
const fs=require('node:fs');
const read=name=>fs.readFileSync(require('node:path').join(__dirname,name),'utf8');
const sources={
  style:read('web/style.css'),
  logo:read('icon.svg').replace('<svg ','<svg aria-hidden="true" '),
  favicon:'data:image/svg+xml,'+encodeURIComponent(read('icon.svg')),
  core:read('adapter/core.cjs'),
  copy:read('web/messages.json'),
  app:read('web/app.js')
};
const html=read('web/index.html').replace(/@@(\w+)@@/g,(_,key)=>sources[key]);
fs.writeFileSync(require('node:path').join(__dirname,'LXDraftBranchlet.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXDraftBranchlet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
