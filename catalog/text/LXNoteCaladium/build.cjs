'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trimEnd();
const icon=read('icon.svg');
const script="(()=>{\n'use strict';\nconst module={};\n"+read('adapter/core.cjs')+
  '\nconst messages='+read('web/messages.json')+';\n'+read('web/app.js')+'\n})();';
const hash=crypto.createHash('sha256').update(script).digest('base64');
const tide=Array.from({length:15},(_,i)=>{
  const y=i*3;
  return '<path d="M0 '+(60+y*0.55)+' C100 '+(2+y*1.5)+' 142 '+(98-y*0.55)+' 216 '+(56-y*0.58)+
    ' S340 '+(100-y*2.1)+' 440 '+(25+y*1.2)+'"/>';
}).join('');
const parts={ICON:Buffer.from(icon).toString('base64'),LOGO:icon.replace('<svg ','<svg aria-hidden="true" '),
  TIDE:'<svg width="100%" height="100%" viewBox="0 0 440 116" fill="none" stroke="currentColor" stroke-width="1">'+tide+'</svg>',
  CSS:read('web/style.css'),HASH:hash,SCRIPT:script};
const html=read('web/page.html').replace(/@([A-Z]+)@/g,(_,k)=>parts[k])+'\n';
fs.writeFileSync(path.join(__dirname,'LXNoteCaladium.html'),html);
