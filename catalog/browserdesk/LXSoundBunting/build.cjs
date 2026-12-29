'use strict';
const fs=require('node:fs'),path=require('node:path');
const file=name=>path.join(__dirname,name);
const read=name=>fs.readFileSync(file(name),'utf8');
const icon='data:image/png;base64,'+fs.readFileSync(file('extension/48.png')).toString('base64');
const html=read('extension/dashboard.html')
  .replace('<title>',`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src blob:; base-uri 'none'; form-action 'none'">
<title>`)
  .replace('32.png',icon).replace('48.png',icon)
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('extension/style.css')+'</style>')
  .replace(/<script src="(\w+\.js)"><\/script>/g,(_,name)=>{
    const js=name==='tabs.js'?read('web/samples.js')+read('web/player.js'):read('extension/'+name);
    return '<script>\n'+js+'</script>';
  });
fs.writeFileSync(file('LXSoundBunting.html'),html.replace('<head>',()=>'<head>\n<!--\n'+read('LICENSE')+'-->'));
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSoundBunting.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
