const fs = require('node:fs');
const read = name=>fs.readFileSync(__dirname+'/'+name,'utf8');
const icon = Buffer.from(read('icon.svg')).toString('base64');
const script = read('web/app.js').replace('/*LANGUAGES*/{}',()=>JSON.stringify(JSON.parse(read('web/messages.json'))));
const html = read('web/index.html')
  .replace('<!doctype html>',()=> '<!doctype html>\n<!--\n'+read('LICENSE')+'-->')
  .replace(/@ICON@/g,icon)
  .replace(/@([a-z]\w*)/g,(_,name)=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>')
  .replace('@CSS@',()=>read('web/style.css'))
  .replace('@GUARD@',()=>read('extension/guard.js'))
  .replace('@APP@',()=>script);
fs.writeFileSync(__dirname+'/LXKeyDamson.html',html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXKeyDamson.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
