// Inline the exact same local editor, excluding the page bridge.
const fs = require('node:fs');
const path = require('node:path');
const read = rel=>fs.readFileSync(path.join(__dirname,'extension',rel),'utf8');
const icon = fs.readFileSync(path.join(__dirname,'icon.svg')).toString('base64');
const html = read('editor.html')
  .replace('<!DOCTYPE html>',()=>'<!DOCTYPE html>\n<!--\n'+read('LICENSE')+'-->')
  .replaceAll(/icon-(32|48)\.png/g, 'data:image/svg+xml;base64,'+icon)
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'</style>')
  .replace(/<script src="([\w.]+)"><\/script>/g, (_,file)=>
    file==='bridge.js'?'':'<script>\n'+read(file).replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace('<meta name="referrer"',()=>'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'">\n<meta name="referrer"');
fs.writeFileSync(path.join(__dirname,'LXPromptFurl.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPromptFurl.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
