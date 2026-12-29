'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8').replace(/\r\n/g,'\n');
const inject={
  LOGO:read('icon.svg').replace('<svg ','<svg aria-hidden="true" '),
  FAVICON:'data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64'),
  CSS:read('web/style.css'),
  CORE:read('adapter/core.cjs'),
  I18N:JSON.stringify(JSON.parse(read('web/messages.json'))),
  UI:read('web/app.js')
};
const html=read('web/index.html').replace(/@@([A-Z0-9]+)@@/g,(_,key)=>{
  if(!Object.hasOwn(inject,key)) throw new Error('Unknown field '+key);
  return inject[key];
});
new (require('node:vm').Script)(html.split('<script>')[1].split('</script>')[0]);
fs.writeFileSync(path.join(__dirname,'LXRefLilac.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXRefLilac.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
