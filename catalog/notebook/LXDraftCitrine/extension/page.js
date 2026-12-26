'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
exports.page=host=>{
  const nonce=host?require('node:crypto').randomBytes(18).toString('base64'):''
  const allow=host?"'nonce-"+nonce+"'":"'unsafe-inline'"
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${allow}; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>LXDraftCitrine</title>
<style>${read('style.css')}</style></head>
<body class="${host?'host':'offline'}">
<header><div class="brand">${read('icon.svg')}<h1>LXDraftCitrine</h1></div><nav id="menu"></nav><div id="locale"></div></header>
<main><section id="left" aria-labelledby="sourceHeading"></section><section id="right" aria-labelledby="draftHeading"></section></main>
<footer><span id="status" role="status"></span><span id="privacy"></span></footer>
<dialog aria-labelledby="question"></dialog>
<script nonce="${nonce}">${read('core.js')}
${read('ui.js')}</script></body></html>
`
}
