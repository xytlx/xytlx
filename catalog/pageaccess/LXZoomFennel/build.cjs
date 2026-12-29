const fs=require('node:fs');
const path=require('node:path');
const sources=['extension/core.js','extension/style.js','extension/ui.js','extension/viewer.js','offline/art.js','offline/app.js'];
const code=sources.map(p=>fs.readFileSync(path.join(__dirname,p),'utf8').replace(/\r\n/g,'\n')).join('\n');
if (/<\/script/i.test(code)) throw Error('Unexpected script terminator');
const digest=source=>require('node:crypto').createHash('sha256').update(source).digest('base64');
const program='\n'+code+'\n';
const css='html,body{height:100%;margin:0;background:#191c1e}';
const license=fs.readFileSync(path.join(__dirname,'LICENSE'),'utf8').replace(/\r\n/g,'\n');
const html=`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${digest(program)}'; style-src 'sha256-${digest(css)}'; img-src blob: data:; base-uri 'none'; form-action 'none'">
<title>LXZoomFennel</title>
<!--
${license}-->
<style>${css}</style>
</head><body><main class="lx"></main><script>${program}</script></body></html>
`;
fs.writeFileSync(path.join(__dirname,'LXZoomFennel.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXZoomFennel.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
