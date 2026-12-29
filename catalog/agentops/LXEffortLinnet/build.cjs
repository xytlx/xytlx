'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8').replace(/\r\n/g,'\n');
const icon=read('icon.svg').trim();
const page=`<!doctype html>
<!--
${read('LICENSE')}-->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>LXEffortLinnet</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<style>
${read('web/style.css')}</style>
</head>
<body>
<header><div class="wrap top"><div class="brand"><span aria-hidden="true">${icon}</span>LXEffortLinnet</div><div id="menu"></div></div></header>
<main id="main" class="wrap"></main>
<dialog id="panel" aria-labelledby="heading"></dialog>
<div role="status" id="notice"></div>
<script>
${read('adapter/core.cjs')}
${read('web/workspace.js')}
${read('web/panels.js')}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(__dirname,'LXEffortLinnet.html'),page);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXEffortLinnet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
