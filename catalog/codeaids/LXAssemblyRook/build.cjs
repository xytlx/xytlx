'use strict';
const fs=require('node:fs');
const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
const page=`<!doctype html>
<!--
${read('LICENSE')}-->
<html lang="en"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(read('icon.svg')).toString('base64')}">
<title>LXAssemblyRook</title><style>
${read('web/style.css')}</style></head>
<body><div id="app"></div>
<dialog id="dialog" aria-labelledby="dialogTitle"></dialog>
<div id="toast" role="status" aria-live="polite"></div>
<script>
${read('adapter/core.cjs')}
const logo=${JSON.stringify(read('icon.svg'))};
${read('web/sample.js')}
${read('web/app.js')}</script></body></html>
`;
fs.writeFileSync('LXAssemblyRook.html',page);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXAssemblyRook.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
