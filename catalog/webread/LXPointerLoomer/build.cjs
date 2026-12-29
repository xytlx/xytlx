const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
const write=(p,s)=>fs.writeFileSync(p,s);
const js=name=>read('src/'+name+'.js');
const html=read('src/studio.html').replace('<!--MARK-->',read('icon.svg'));
const style=read('src/style.css');
const shared=[js('core'),js('art'),js('words')].join('\n');
const page=['function installLoom(initial,language,messages){',js('core'),js('motion'),js('page'),'}'].join('\n');
write('extension/popup.html',html.replace('MODE','popup').replace('    <!--PAD-->','')
  .replace('<!--STYLE-->','<link rel="stylesheet" href="popup.css">')
  .replace('<!--SCRIPT-->','<script src="popup.js"></script>'));
write('extension/popup.css',style);
write('extension/popup.js',[shared,page,js('app')].join('\n'));
const script=[shared,js('motion'),js('lesson'),js('app')].join('\n');
write('LXPointerLoomer.html',html.replace('MODE','desktop').replace('<!--PAD-->',read('src/pad.html'))
  .replace('<!--STYLE-->','<style>'+style+'</style>')
  .replace('<!--SCRIPT-->',()=>'<script>'+script+'</script>'));
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPointerLoomer.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
