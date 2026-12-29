'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n?/g,'\n');
const icon = read('icon.svg').trim();
const script = [
  read('src/core.js'),
  'const messages = ' + read('src/messages.json').trim() + ';',
  read('src/app.js')
].join('\n');
if (/<\/script/i.test(script)) throw Error('Unexpected script end');
const parts = {
  LICENSE:read('LICENSE').trim(),
  HASH:createHash('sha256').update(script).digest('base64'),
  ICON:icon, FAVICON:Buffer.from(icon).toString('base64'),
  SCRIPT:script, STYLE:read('src/style.css')
};
const result = read('src/page.html').replace(/@([A-Z]+)@/g, (_,name) => parts[name]);
fs.writeFileSync(path.join(__dirname,'LXBookmarkWeft.html'), result);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXBookmarkWeft.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
