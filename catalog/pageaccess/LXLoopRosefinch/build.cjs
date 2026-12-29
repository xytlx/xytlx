'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file));
const ext=file=>read('extension/'+file).toString('utf8').replace(/\r\n/g,'\n');
const scripts=['core.js','player.js','labels.js','ui.js'].map(s=>'<script>\n'+ext(s)+'\n</script>').join('\n');
const icon='data:image/svg+xml;base64,'+read('icon.svg').toString('base64');
const html=ext('popup.html').replace('class="popup"','class="standalone"')
.replace('src="icon48.png"','src="'+icon+'"')
.replace('<link rel="stylesheet" href="ui.css">',()=>'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; media-src data: blob:; img-src data:; base-uri \'none\'; form-action \'none\'">\n<link rel="icon" href="'+icon+'">\n<style>'+ext('ui.css')+'</style>')
.replace(/<script src="core.js"[\s\S]*?<\/body>/,()=>'<script id="movie" type="application/octet-stream">'+read('sample.webm').toString('base64')+'</script>\n'+scripts+'\n</body>');
fs.writeFileSync(path.join(__dirname,'LXLoopRosefinch.html'),html);
