'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim()
const embed=read('icon.svg')
const app=`<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>LXLabelFieldfare</title>
<link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(embed).toString('base64')}">
<style>${read('web/style.css')}</style>
</head>
<body>
<header><div class="bar frame">
  <div class="brand"><span aria-hidden="true">${embed}</span>LXLabelFieldfare</div>
  <nav id="tabs"></nav>
  <div class="utility"><span id="offline"></span><button id="help"></button><div class="switch"><button id="en" lang="en">English</button><button id="zh" lang="zh-CN">简体中文</button></div></div>
</div></header>
<main class="frame">
  <div class="tools" id="tools"></div>
  <div id="metrics"></div>
  <div id="view"></div>
</main>
<div id="message" role="status"></div>
<dialog id="modal" aria-labelledby="modalTitle"></dialog>
<script>
${read('adapter/core.cjs')}
const sample=${read('adapter/sample.json')}
${read('web/app.js')}
</script>
</body></html>
`
fs.writeFileSync(path.join(__dirname,'LXLabelFieldfare.html'),app)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXLabelFieldfare.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
