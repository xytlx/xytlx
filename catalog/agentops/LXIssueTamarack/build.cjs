'use strict'
const fs=require('node:fs')
const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')
const html=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>LXIssueTamarack</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(read('icon.svg'))}">
<style>${read('web/style.css')}</style>
</head>
<body>
<header></header>
<main id="main"></main>
<div role="status" id="status"></div>
<dialog aria-labelledby="modalTitle"></dialog>
<script>
${read('adapter/core.cjs')}
const brand=${JSON.stringify(read('icon.svg'))}
${read('web/sample.js')}
${read('web/app.js')}
</script>
</body>
</html>
`
fs.writeFileSync('LXIssueTamarack.html',html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXIssueTamarack.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
