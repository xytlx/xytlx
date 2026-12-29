'use strict';
const fs = require('node:fs');
const path = require('node:path');
function read(name) {
  return fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n?/g,'\n');
}
function json(name) {
  return JSON.stringify(JSON.parse(read(name))).replaceAll('<','\\u003c');
}
const icon = read('icon.svg');
const content = {
  LICENSE:read('LICENSE').trim(),
  ICON:icon,
  FAVICON:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  STYLE:read('src/style.css'),
  SCRIPT:[read('src/core.js'), read('src/xml.js'),
    'const messages = '+json('src/messages.json')+';',
    'const sample = '+json('src/sample.json')+';',
    read('src/app.js')].join('\n')
};
const html = read('src/index.html').replace(/\{\{([A-Z]+)\}\}/g,(_,key) => {
  if (!Object.hasOwn(content,key)) throw Error(key);
  return content[key];
});
fs.writeFileSync(path.join(__dirname,'LXPlaceQuill.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPlaceQuill.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
