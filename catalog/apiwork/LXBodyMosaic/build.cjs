'use strict';
const fs=require('node:fs'),path=require('node:path');
const load=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const messages=Object.fromEntries(['en','zh-CN'].map(k=>[k,JSON.parse(load(k+'.json'))]));
const script=load('core.js')+'\nconst strings='+JSON.stringify(messages)+';\n'+load('app.js');
if(/<\/script/i.test(script)) throw Error('Unexpected script terminator');
const html=load('layout.html').replace('<!doctype html>',()=> '<!doctype html>\n<!-- LXBodyMosaic 0.1.1\n'+load('LICENSE')+'-->').replaceAll('ICON_DATA',()=>Buffer.from(load('icon.svg')).toString('base64'))
 .replace('/*THEME*/',()=>load('style.css')).replace('/*APP*/',()=>script);
fs.writeFileSync(path.join(__dirname,'LXBodyMosaic.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXBodyMosaic.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
