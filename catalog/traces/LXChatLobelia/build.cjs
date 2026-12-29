'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const js=[read('adapter/core.cjs'),read('web/app.js')].join('\n');
if(/<\/script/i.test(js))throw Error('Unsafe script boundary');
const hash=crypto.createHash('sha256').update(js).digest('base64');
const icon=read('icon.svg');
const parts={
  css:read('web/style.css')+require('./adapter/core.cjs').css,
  icon, data:Buffer.from(icon).toString('base64'),js,hash
};
const html=read('web/index.html').replace(/@@(\w+)@@/g,(_,k)=>parts[k]);
fs.writeFileSync(path.join(__dirname,'LXChatLobelia.html'),html);
