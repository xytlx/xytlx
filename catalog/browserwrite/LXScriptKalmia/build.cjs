const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').trim();
const files=['studio/core.js','studio/messages.js','extension/locale.js','studio/app.js'];
const script=files.map(read).join('\n');
const style=read('studio/style.css');
const digest=body=>'sha256-'+require('node:crypto').createHash('sha256').update(body).digest('base64');
const doc=read('studio/index.html')
  .replace('{{license}}',()=>read('LICENSE'))
  .replace('{{icon}}',()=>read('icon.svg'))
  .replace('{{styleKey}}',digest(style))
  .replace('{{scriptKey}}',digest(script))
  .replace('{{style}}',()=>style)
  .replace('{{script}}',()=>script);
fs.writeFileSync(path.join(__dirname,'LXScriptKalmia.html'),doc+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXScriptKalmia.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
