const fs = require('node:fs');
const path = require('node:path');
const get = name=>fs.readFileSync(path.join(__dirname,'extension',name),'utf8');
const html = get('reader.html')
  .replace('<!doctype html>',()=> '<!doctype html>\n<!--\n'+fs.readFileSync(path.join(__dirname,'LICENSE'),'utf8')+'-->')
  .replace('<link rel="icon" href="icon48.png">',()=>'<link rel="icon" href="data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'extension/icon48.png')).toString('base64')+'">')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+get('style.css')+'</style>')
  .replace(/<script src="(\w+\.js)"><\/script>/g,(_,file)=>'<script>\n'+get(file)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXReadShoal.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXReadShoal.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
