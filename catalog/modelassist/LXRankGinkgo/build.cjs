'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').trim();
const values={
  license:read('LICENSE'),
  icon:read('icon.svg'),
  style:read('web/style.css'),
  core:read('adapter/core.cjs'),
  sample:JSON.stringify(JSON.parse(read('web/example.json'))).replaceAll('<','\\u003c'),
  locale:JSON.stringify(JSON.parse(read('web/locale.json'))).replaceAll('<','\\u003c'),
  app:read('web/app.js')
};
const html=read('web/page.html').replace(/\{\{(\w+)\}\}/g,(_,key)=>{
  if(!(key in values)) throw new Error('Unknown template key '+key);
  return values[key];
});
fs.writeFileSync(path.join(__dirname,'LXRankGinkgo.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXRankGinkgo.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
