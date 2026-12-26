const fs=require('node:fs');
const read=file=>fs.readFileSync(file,'utf8').trim();
const bundle=read('extension/popup.html')
  .replace('</head>',()=>'<!--\n'+read('LICENSE')+'\n-->\n</head>')
  .replace('<body class="popup">','<body class="studio">')
  .replace('<img width="38" height="38" src="icon48.png" alt="">',read('icon.svg').replace('<svg ','<svg aria-hidden="true" '))
  .replace('<!-- edition -->','<span class="edition" data-t="edition"></span>')
  .replace('<!-- install -->','<button id="install"><i data-icon="puzzle"></i><span data-t="install"></span></button>')
  .replace('<!-- paper -->',read('studio/paper.html'))
  .replace('<!-- coast -->',read('studio/coast.svg'))
  .replace('<!-- dialogs -->',read('studio/dialogs.html'))
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('extension/style.css')+'\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read('extension/'+file)+'\n</script>');
fs.writeFileSync('LXQuoteSextant.html',bundle+'\n');
