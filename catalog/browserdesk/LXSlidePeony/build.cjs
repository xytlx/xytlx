const fs=require('node:fs'), path=require('node:path');
const read=(file,encoding='utf8')=>fs.readFileSync(path.join(__dirname,'extension',file),encoding);
const html=read('desk.html')
  .replace(/<link rel="stylesheet" href="style.css">/,()=>'<style>\n'+read('style.css')+'\n</style>')
  .replace(/(src|href)="(\d+\.png)"/g,(_,attr,name)=>attr+'="data:image/png;base64,'+read(name,'base64')+'"')
  .replace(/<script defer src="(\w+\.js)"><\/script>/g,'')
  .replace('</body>',()=>['core.js','messages.js','art.js','app.js'].map(n=>'<script>\n'+read(n)+'\n</script>').join('\n')+'\n</body>');
fs.writeFileSync(path.join(__dirname,'LXSlidePeony.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSlidePeony.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
