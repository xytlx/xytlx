'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=(name,format='utf8')=>fs.readFileSync(path.join(__dirname,name),format);
let page=read('extension/editor.html')
  .replace('<body class="remote">','<body class="offline">')
  .replaceAll('32.png','data:image/png;base64,'+read('extension/32.png','base64'))
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('extension/style.css')+'</style>')
  .replace('<meta charset="utf-8">',`<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src blob: data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">`)
  .replace('<script src="core.js">',()=>'<script>const demoMovie="data:video/webm;base64,'+read('web/sample.webm','base64')+'";</script>\n<script src="core.js">')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,name)=>'<script>\n'+read('extension/'+name)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXSkipMyosotis.html'),page);
