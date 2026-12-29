'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const parts={
  icon:Buffer.from(read('icon.svg')).toString('base64'),
  css:read('web/style.css'), bird:read('web/bird.svg'),
  js:['adapter/core.cjs','adapter/messages.cjs','web/sample.cjs','web/words.cjs','web/ui.js'].map(read).join('\n')
};
const html=read('web/shell.html').replace(/@@(\w+)@@/g,(_,key)=>parts[key]);
fs.writeFileSync(path.join(__dirname,'LXToolGannet.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXToolGannet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
