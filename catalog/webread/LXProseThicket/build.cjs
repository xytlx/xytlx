'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const icon=Buffer.from(read('icon.svg')).toString('base64');
require('./extension/style.js');
const css=[LXStyle,LXMarks,read('web/sheet.css')].join('\n');
const js=['extension/core.js','extension/ui.js','web/app.js'].map(read).join('\n');
const page=read('web/shell.html').replaceAll('{{ICON}}',icon).replace('{{CSS}}',()=>css).replace('{{JS}}',()=>js);
fs.writeFileSync(path.join(__dirname,'LXProseThicket.html'),page);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXProseThicket.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
