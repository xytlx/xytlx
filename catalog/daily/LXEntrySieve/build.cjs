'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const read = file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trimEnd();
const icon=read('icon.svg');
const js = [
  read('src/core.js'),
  'const messages = '+read('src/messages.json')+';',
  read('src/app.js')
].join('\n');
const digest = createHash('sha256').update(js).digest('base64');
const html = `<!doctype html>
<!-- LXEntrySieve 0.1.1
${read('LICENSE')}
-->
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${digest}'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LXEntrySieve</title>
<link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(icon).toString('base64')}">
<style>
${read('src/style.css')}
</style>
</head>
<body>
<header><div class="wrap bar">
<div class="brand"><span aria-hidden="true">${icon}</span>LXEntrySieve</div>
<span id="offline"></span>
<button id="help"></button>
<div class="language"><button lang="en" id="en">English</button><button lang="zh-CN" id="zh">简体中文</button></div>
</div></header>
<main class="wrap" aria-busy="false"></main>
<dialog aria-labelledby="modalTitle"></dialog>
<input id="newFiles" type="file" accept=".csv,.tsv,text/csv" multiple hidden>
<input id="oldFiles" type="file" accept=".csv,.tsv,text/csv" multiple hidden>
<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(__dirname,'LXEntrySieve.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXEntrySieve.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
