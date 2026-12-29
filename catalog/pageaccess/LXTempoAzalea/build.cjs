// Build the standalone file using only the built-in Node.js file API.
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const encode=file=>fs.readFileSync(path.join(__dirname,file)).toString('base64');
const popup=read('extension/popup.html');
const block=name=>popup.split('<!--'+name+'-->')[1].split('<!--/'+name+'-->')[0];
const parts={
  languages:block('languages'),controls:block('controls'),icon:encode('icon.svg'),
  css:read('extension/ui.css')+read('studio/studio.css'),
  js:['extension/core.js','extension/words.js','extension/ui.js','studio/local.js']
    .map(read).join('\n').replace('@@video@@',encode('studio/dusk.webm'))
};
const sha=data=>require('node:crypto').createHash('sha256').update(data).digest('base64');
parts.scriptHash=sha(parts.js);
parts.styleHash=sha(parts.css);
const html=read('studio/template.html').replace(/@@(\w+)@@/g,(_,id)=>parts[id]);
fs.writeFileSync(path.join(__dirname,'LXTempoAzalea.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTempoAzalea.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
