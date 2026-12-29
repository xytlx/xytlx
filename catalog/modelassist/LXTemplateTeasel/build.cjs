'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trim();
const locale=require('./web/messages.json');
const shared=require('./adapter/messages.json');
for (const lang of ['en','zh-CN']) Object.assign(locale[lang],shared[lang]);
const script=[
  "(()=>{'use strict';",
  'const messages='+JSON.stringify(locale)+';',
  'const engine=(()=>{const module={};',read('adapter/core.cjs'),'return module.exports;})();',
  read('web/app.js'), '})();'
].join('\n');
if(/<\/script/i.test(script)) throw Error('Unsafe script boundary');
new (require('node:vm').Script)(script,{filename:'inline.js'});
const hash=crypto.createHash('sha256').update(script).digest('base64');
const art=read('icon.svg');
const html=read('web/page.html')
  .replace('<!doctype html>',()=> '<!doctype html>\n<!--\n'+read('LICENSE')+'\n-->')
  .replace('%%HASH%%',hash)
  .replace('%%ICON%%',()=>art)
  .replace('%%FAVICON%%',()=>Buffer.from(art).toString('base64'))
  .replace('%%STYLE%%',()=>read('web/style.css'))
  .replace('%%SCRIPT%%',()=>script);
fs.writeFileSync(path.join(__dirname,'LXTemplateTeasel.html'),html+'\n');
