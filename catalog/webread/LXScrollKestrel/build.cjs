const fs=require('node:fs');
const read=file=>fs.readFileSync(file,'utf8').trim();
const html=read('web/index.html').replace(/@@([\w./-]+)@@/g,(_,file)=>read(file));
fs.writeFileSync('LXScrollKestrel.html',html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXScrollKestrel.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
