'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const icon = read('icon.svg').trim();
const parts = {
  icon, favicon:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  license:read('LICENSE'), style:read('src/style.css'), core:read('src/core.js'),
  strings:JSON.stringify(JSON.parse(read('src/messages.json'))).replace(/</g,'\\u003c'),
  script:read('src/ui.js')
};
const html = read('src/index.html').replace(/\{\{(\w+)\}\}/g,(_,name)=>{
  if (!(name in parts)) throw Error(name);
  return parts[name];
});
const folder = process.argv[2] || __dirname;
fs.mkdirSync(folder,{recursive:true});
fs.writeFileSync(path.join(folder,'LXOwnerBough.html'),require('./workspace.cjs')(html));
