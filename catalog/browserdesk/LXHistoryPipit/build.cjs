'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const raw=file=>fs.readFileSync(path.join(__dirname,'extension',file));
const source=file=>raw(file).toString('utf8').replace(/\r\n/g,'\n').trim();
const hash=value=>"'sha256-"+createHash('sha256').update(value).digest('base64')+"'";
const css=source('style.css');
const script=['core.js','words.js','app.js'].map(source).join('\n');
const html=source('index.html')
  .replace("script-src 'self'; style-src 'self';","script-src "+hash(script)+"; style-src "+hash(css)+";")
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace(/  <script defer src="core.js">[\s\S]*?<\/script>\s*<\/head>/,'</head>')
  .replace(/icon(32|48)\.png/g,file=>'data:image/png;base64,'+raw(file).toString('base64'))
  .replace('</body>',()=>'<script>'+script+'</script>\n</body>');
fs.writeFileSync(path.join(__dirname,'LXHistoryPipit.html'),html+'\n');
