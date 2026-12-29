'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n?/g,'\n');
const icons={
 search:'M17 17l5 5 M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.3Q12 12 12 14 M12 17v.3',
 folder:'M2 19V5h7l2 2h10v3M2 19l3-9h18l-3 9H2Z',
 paste:'M8 5H4v16h16V5h-4M8 3h8v4H8ZM8 12h8M8 16h5',
 edit:'M4 16 16 4l4 4L8 20l-5 1ZM13 7l4 4M13 20h8',
 trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
 up:'M6 10l6-6 6 6M12 4v16',down:'M6 14l6 6 6-6M12 20V4',
 single:'M5 3h14v18H5Z',pair:'M2 4h8v16H2ZM14 4h8v16h-8Z',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',
 print:'M6 9V3h12v6M6 17H2V9h20v8h-4M6 14h12v7H6ZM18 11.5h.3',
 save:'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5',
 json:'M9 3H7q-2 0-2 3v3q0 3-3 3 3 0 3 3v3q0 3 2 3h2M15 3h2q2 0 2 3v3q0 3 3 3-3 0-3 3v3q0 3-2 3h-2',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M5 5l14 14M19 5 5 19',
 check:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l4 4 6-8'
};
const JS=[read('adapter/core.cjs'),'const messages='+read('web/messages.json')+';','const samples='+read('web/sample.json')+';',read('web/app.js')].join('\n');
if(/<\/script/i.test(JS))throw Error('Unsafe script boundary');
const values={JS,CSS:read('web/style.css'),HASH:createHash('sha256').update(JS).digest('base64'),ICON:'data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64')};
const output=read('web/shell.html').replace(/{{(\w+)}}/g,(_,key)=>{
  if(Object.hasOwn(values,key))return values[key];
  if(!icons[key])throw Error(key);
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>';
});
fs.writeFileSync(path.join(__dirname,'LXPrintSedgelet.html'),output);
