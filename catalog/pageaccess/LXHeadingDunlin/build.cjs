const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').trimEnd();
const files=['extension/core.js','extension/common.js','extension/panel.js','reader/sample.js','reader/app.js'];
const styles=read('extension/styles.js').split('`')[1]+read('reader/style.css');
const script=files.map(read).join('\n');
const hash=source=>'sha256-'+require('node:crypto').createHash('sha256').update(source).digest('base64');
const html=read('reader/index.html')
  .replace('/*STYLE*/',()=>styles)
  .replace('<!--LOGO-->',()=>read('icon.svg').replace('<svg','<svg aria-hidden="true"'))
  .replace('<!--PRINT-->',()=>read('reader/print.svg'))
  .replace('/*APP*/',()=>script)
  .replace('HASH_JS',hash(script)).replace('HASH_CSS',hash(styles));
fs.writeFileSync(path.join(__dirname,'LXHeadingDunlin.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXHeadingDunlin.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
