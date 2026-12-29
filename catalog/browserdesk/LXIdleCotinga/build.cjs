const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname,'extension',f),'utf8');
const icon = fs.readFileSync(path.join(__dirname,'extension','bird48.png')).toString('base64');
const license = fs.readFileSync(path.join(__dirname,'LICENSE'),'utf8');
const html = read('index.html')
  .replace('<head>','<head>\n<!--\n'+license+'-->')
  .replaceAll('bird48.png','data:image/png;base64,'+icon)
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script defer src="([a-z]+\.js)"><\/script>/g,'')
  .replace('</body>',()=>['core.js','words.js','offline.js','app.js'].map(f=>'<script>\n'+(f==='offline.js'?fs.readFileSync(path.join(__dirname,f),'utf8'):read(f))+'</script>').join('\n')+'\n</body>');
fs.writeFileSync(path.join(__dirname,'LXIdleCotinga.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXIdleCotinga.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
