// Run with Node, with no installed packages. Keep the offline page independent of extension APIs.
const fs=require('node:fs'),path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,'extension',name))
const html=read('pane.html').toString()
  .replace('<link rel="stylesheet" href="style.css">',()=>'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'">\n<style>'+read('style.css')+'</style>')
  .replace(/icon(32|48)\.png/g,name=>'data:image/png;base64,'+read(name).toString('base64'))
  .replace(/<script src="([\w.]+)"><\/script>/g,(_,name)=>name==='live.js'?'':'<script>\n'+read(name)+'</script>')
fs.writeFileSync(path.join(__dirname,'LXBranchPane.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXBranchPane.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
