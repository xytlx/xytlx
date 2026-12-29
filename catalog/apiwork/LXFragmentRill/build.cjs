'use strict';
const fs=require('node:fs');
const read=name=>fs.readFileSync(name,'utf8').trimEnd();
const parts={
  icon:read('icon.svg'),
  style:read('src/style.css'),
  code:['core','messages','app'].map(key=>read('src/'+key+'.js')).join('\n')
};
const page=read('src/index.html').replace(/<!--(icon|style|code)-->/g,(_,key)=>parts[key]);
fs.writeFileSync('LXFragmentRill.html',page+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXFragmentRill.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
