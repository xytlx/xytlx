'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,'extension',name),'utf8');
const html = read('popup.html')
  .replace('<!doctype html>', () => '<!doctype html>\n<!--\n'+read('LICENSE')+'-->')
  .replace('class="popup"', 'class="offline"')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n'+read('style.css')+'</style>')
  .replace('src="48.png"', () => 'src="data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'extension','48.png')).toString('base64')+'"')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g, (_,name)=>'<script>\n'+read(name)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXStripQuince.html'),html);
