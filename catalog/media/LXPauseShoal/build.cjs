'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trimEnd();
const inputs = {
  LICENSE: read('LICENSE'), ICON: read('icon.svg'), CSS: read('src/style.css'),
  MESSAGES: JSON.stringify(JSON.parse(read('src/messages.json'))),
  CORE: read('src/core.js'), APP: read('src/app.js')
};
const html = read('src/index.html').replace(/@@([A-Z]+)@@/g,(_,key)=>{
  if (!(key in inputs)) throw new Error(key);
  return inputs[key];
});
fs.writeFileSync(path.join(__dirname,'LXPauseShoal.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPauseShoal.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
