// The same UI runs as a standalone document with bundled resources.
const fs = require('node:fs');
const path = require('node:path');
const get = name => fs.readFileSync(path.join(__dirname,'extension',name),'utf8');
const icon = fs.readFileSync(path.join(__dirname,'extension/icon48.png')).toString('base64');
const html = get('index.html')
  .replace('<html lang="en">',()=>'<html lang="en">\n<!--\n'+get('LICENSE')+'-->\n')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+get('style.css')+'</style>')
  .replace('src="icon48.png"','src="data:image/png;base64,'+icon+'"')
  .replace(/<script src="([\w.]+)"><\/script>/g,(_,name)=>'<script>\n'+get(name)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXEndpointCove.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXEndpointCove.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
