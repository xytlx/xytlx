'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n?/g,'\n');
const icon = read('icon.svg').trim();
const paths = {
  folder:'M3 18V6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v2 M3 19l2-8h17l-2 8a1 1 0 0 1-1 1H4Z',
  archive:'M4 9h16v11H4z M3 4h18v5H3z M10 13h4',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9.4 9a2.7 2.7 0 1 1 4 2.3Q12 12 12 13.5 M12 17h.01',
  calendar:'M4 5h16v15H4z M4 10h16 M8 3v4 M16 3v4 M8 14h.5 M12 14h.5 M16 14h.5 M8 17h.5 M12 17h.5',
  left:'M15 6l-6 6 6 6', right:'M9 6l6 6-6 6', down:'M6 9l6 6 6-6', close:'M6 6l12 12M18 6 6 18',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  missing:'M20 10V5H4v15h7 M4 10h16 M8 3v4 M16 3v4 M14 17h7',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3',
  leaf:'M20 3C21 14 18 21 8 18 1 10 10 5 20 3ZM4 21l11-11',
  sort:'M6 5v14l-3-3m3 3 3-3M11 6h10m-10 5h7m-7 5h4',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  file:'M6 3h8l5 5v13H6z M14 3v6h5 M9 13h7m-7 4h5'
};
const parts = {
  license:read('LICENSE'),
  favicon:Buffer.from(icon).toString('base64'),icon:icon.replace('<svg ','<svg aria-hidden="true" '),
  style:read('src/style.css'),core:read('src/core.js'),app:read('src/app.js'),
  messages:read('src/messages.json').trim(),shore:read('src/shore.svg'),
  sample:JSON.stringify(read('src/sample.ics').replaceAll('\n','\r\n')).replaceAll('<','\\u003c')
};
for (const [name,d] of Object.entries(paths)) {
  parts['i:'+name]='<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
}
const html=read('src/shell.html').replace(/\{\{([\w:]+)\}\}/g,(_,key)=>{
  if (!Object.hasOwn(parts,key)) throw Error('Unknown template token '+key);
  return parts[key];
});
fs.writeFileSync(path.join(__dirname,'LXDiaryQuay.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXDiaryQuay.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
