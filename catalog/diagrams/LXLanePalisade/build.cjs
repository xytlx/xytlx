const fs=require('node:fs')
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8').trim()
const logo=read('icon.svg')
const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LXLanePalisade</title>
<link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(logo).toString('base64')}">
<style>${read('src/style.css')}</style></head>
<body>
<header id="header"></header>
<main>
<div class="studio">
<div id="toolbar"></div>
<section id="board">
<div id="heading"></div>
<div id="viewport" tabindex="0"><div id="canvas"></div></div>
<div id="legend"></div>
</section>
<section id="console" aria-live="polite"></section>
</div>
<aside id="side"></aside>
</main>
<div id="toast" role="status"></div>
<dialog id="dialog" aria-labelledby="modalTitle"></dialog>
<script>
const logo=${JSON.stringify(logo)}, messages=${read('src/messages.json')}
</script>
${['core','diagram','app'].map(f=>'<script>\n'+read('src/'+f+'.js')+'\n</script>').join('\n')}
</body></html>
`
fs.writeFileSync(__dirname+'/LXLanePalisade.html',html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXLanePalisade.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
