const fs=require('node:fs');
const read=f=>fs.readFileSync('extension/'+f,'utf8');
const html=read('popup.html').replace('<!doctype html>',()=>'<!doctype html>\n<!--\n'+fs.readFileSync('LICENSE','utf8')+'-->').replace('class="native"','class="offline"')
  .replace('src="48.png"','src="data:image/png;base64,'+fs.readFileSync('extension/128.png').toString('base64')+'"')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,name)=>'<script>'+read(name)+'</script>');
fs.writeFileSync('LXTabCorsage.html',html);
