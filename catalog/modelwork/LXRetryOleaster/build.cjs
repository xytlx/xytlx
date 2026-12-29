'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const logo=read('icon.svg').trim();
const code=[read('adapter/core.cjs'),`const logo=${JSON.stringify(logo)}, messages=${read('web/messages.json')};`,
  read('web/app.js')].join('\n');
const hash=crypto.createHash('sha256').update(code).digest('base64');
const html=`<!doctype html>
<!--
${read('LICENSE').trim()}
-->
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>LXRetryOleaster</title>
<link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(logo).toString('base64')}">
<style>${read('web/style.css')}</style>
</head>
<body><header></header><main></main><dialog aria-labelledby="dialogTitle"></dialog><div id="note" role="status"></div>
<script>${code}</script></body>
</html>
`;
fs.writeFileSync(path.join(__dirname,'LXRetryOleaster.html'),html);
