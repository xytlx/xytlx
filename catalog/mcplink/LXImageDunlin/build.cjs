'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const messages=JSON.parse(read('web/messages.json'));
const script=["'use strict';",'const messages='+JSON.stringify(messages)+';',...[
  'adapter/core.cjs','web/sample.js','web/zip.js','web/app.js'
].map(read)].join('\n');
if (/<\/script/i.test(script)) throw new Error('Invalid script boundary');
const values={
  HASH:crypto.createHash('sha256').update(script).digest('base64'),
  ICON:'data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64'),
  CSS:read('web/style.css'),JS:script
};
const html=read('web/index.html').replace(/@(HASH|JS|CSS|ICON)@/g,(_,name)=>values[name]);
fs.writeFileSync(path.join(__dirname,'LXImageDunlin.html'),html);
