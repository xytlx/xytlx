const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(__dirname,'extension',name),'utf8')
const result = read('popup.html')
  .replace('<head>',()=>'<head>\n<!--\n'+read('LICENSE')+'-->')
  .replace('<body class="popup">','<body class="editor">')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'</style>')
  .replace(/<script src="([\w.]+)"><\/script>/g,(_,file)=>
    file==='native.js'?'':'<script>\n'+read(file)+'</script>')
  .replaceAll('\n  \n','\n\n')
  .replaceAll('128.png','data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'extension/128.png')).toString('base64'))
fs.writeFileSync(path.join(__dirname,'LXPinEgret.html'),result)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPinEgret.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
