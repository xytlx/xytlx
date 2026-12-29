'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const inline=name=>'<script>\n'+read('extension/'+name).replace(/<\/script/ig,'<\\/script')+'\n</script>';
const liveBlock=/<!--input-->[\s\S]*?<\/section>/;
const html=read('extension/popup.html')
  .replace('class="live"','class="offline"')
  .replace(liveBlock,()=>read('input.html'))
  .replace(/^ *<option value="currentSrc">currentSrc<\/option>\r?\n/m,'')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('extension/style.css')+'</style>')
  .replace('<meta charset="utf-8">',"$&\n<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">")
  .replace('src="48.png"',()=> 'src="data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64')+'"')
  .replace('<script src="core.js"></script>',()=>inline('core.js'))
  .replace('<script src="app.js"></script>',()=>inline('app.js'));
fs.writeFileSync(path.join(__dirname,'LXImageYarrow.html'),html);
