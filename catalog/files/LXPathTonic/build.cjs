'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, name),'utf8').replace(/\r\n?/g,'\n');
const icon = read('icon.svg').trim();
const parts = {
  styles:read('src/style.css'), icon, license:read('LICENSE').trim(),
  favicon:'data:image/svg+xml;base64,' + Buffer.from(icon).toString('base64'),
  core:read('src/core.js'), app:read('src/app.js'),
  messages:JSON.stringify(JSON.parse(read('src/messages.json'))).replaceAll('<','\\u003c')
};
const html = read('src/index.html').replace(/@@(\w+)@@/g, (_, k) => {
  if (!Object.hasOwn(parts,k)) throw new Error('Unexpected build token ' + k);
  return parts[k];
});
const destination = path.join(__dirname,'LXPathTonic.html');
fs.writeFileSync(destination,html);
console.log('Built LXPathTonic.html');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPathTonic.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
