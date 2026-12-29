'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8').replace(/\r\n/g,'\n').trim()
const data=p=>JSON.stringify(JSON.parse(read(p))).replaceAll('<','\\u003c')
const script=read('adapter/core.js')+'\n;(()=>{\nconst messages='+data('web/messages.json')+', sample='+data('web/example.json')+'\n'+read('web/app.js')+'\n})()'
if(/<\/script/i.test(script))throw Error('Unexpected closing tag')
const html=`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>LXBoundBittern</title><link rel="icon" href="data:image/svg+xml,${encodeURIComponent(read('icon.svg'))}">
<style>${read('web/style.css')}</style></head>
<body>
<header><div class="brand"><span aria-hidden="true">${read('icon.svg')}</span>LXBoundBittern</div><nav></nav><div id="actions"></div></header>
<main></main>
<dialog aria-labelledby="caption"></dialog>
<div id="toast" role="status"></div>
<script>${script}</script></body></html>
`
fs.writeFileSync(path.join(__dirname,'LXBoundBittern.html'),html)
