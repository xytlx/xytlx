'use strict';
const fs=require('node:fs');
const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8');
const files={'icon':'icon.svg','style':'src/style.css','core':'src/core.js','demo':'src/demo.js','app':'src/app.js'};
const html=read('src/index.html').replace(/<!--:(\w+)-->/g,(_,name)=>read(files[name]));
fs.writeFileSync(__dirname+'/LXTraceCanoe.html',html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTraceCanoe.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
