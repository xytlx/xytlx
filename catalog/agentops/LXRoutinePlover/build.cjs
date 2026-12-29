'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8').replace(/\r\n/g,'\n')
const html=`<!doctype html>
<!-- ${read('LICENSE')} -->
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; connect-src 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LXRoutinePlover</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(read('icon.svg'))}">
<style>${read('web.css')}</style></head>
<body><header><div class="wrap bar"><div class="brand">${read('icon.svg')}LXRoutinePlover</div><nav></nav><div id="utility"></div></div></header>
<main class="wrap" id="app"></main>
<div id="notice" role="status"></div><dialog aria-labelledby="heading"></dialog>
<script>${read('adapter/core.cjs')}</script>
<script>${read('web.js')}</script>
<script>${read('controls.js')}</script>
</body></html>\n`
fs.writeFileSync(path.join(__dirname,'LXRoutinePlover.html'),html)
