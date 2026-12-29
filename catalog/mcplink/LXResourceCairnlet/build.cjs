'use strict';
const fs=require('node:fs');
const path=require('node:path');
const get=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n').trim();
const parts={
  LICENSE:get('LICENSE'),ICON:get('icon.svg'), FAV:Buffer.from(get('icon.svg')).toString('base64'),
  STYLE:get('web/style.css'), CORE:get('adapter/core.cjs'),
  MESSAGES:get('web/messages.json'), SAMPLE:get('adapter/sample.json'), APP:get('web/app.js')
};
const html=get('web/index.html').replace(/@@([A-Z]+)@@/g,(_,key)=>parts[key])+'\n';
fs.writeFileSync(path.join(__dirname,'LXResourceCairnlet.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXResourceCairnlet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
