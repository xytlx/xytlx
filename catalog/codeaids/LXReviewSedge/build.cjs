'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const files = {
  license:read('LICENSE').trim(),
  icon:read('icon.svg').trim(),
  favicon:Buffer.from(read('icon.svg')).toString('base64'),
  style:read('web/style.css'),
  core:read('adapter/core.cjs'),
  messages:JSON.stringify(JSON.parse(read('web/messages.json'))),
  sample:JSON.stringify(JSON.parse(read('web/sample.json'))),
  app:read('web/app.js')
};
const html=read('web/page.html').replace(/@@(\w+)@@/g,(_,key)=>files[key]);
fs.writeFileSync(path.join(__dirname,'LXReviewSedge.html'),html);
