const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n')
const parts={STYLE:read('web/style.css'),LOGO:read('icon.svg'),WORDS:read('web/messages.json'),CORE:read('adapter/core.js'),APP:read('web/app.js')}
const html=read('web/index.html').replace(/%%(\w+)%%/g,(_,key)=>parts[key])
fs.writeFileSync(path.join(__dirname,'LXIconWaxbill.html'),html)
