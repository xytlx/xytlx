'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const icons={
 search:'M16 16l5 5 M18 10a8 8 0 11-16 0 8 8 0 0116 0',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 12l3 3 5-6',
 info:'M22 12a10 10 0 11-20 0 10 10 0 0120 0 M9 9a3 3 0 116 0c0 3-3 2-3 5 M12 17h.01',
 blind:'M3 3l18 18 M10 5Q17 3 22 12l-3 4 M6 6q-3 2-4 6 5 9 15 6 M10 10a3 3 0 004 4',
 compare:'M3 4h18v16H3zM11 4v16',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 share:'M12 15V2m0 0L7 7m5-5 5 5M5 10H3v11h18V10h-2',
 clear:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6',
 reset:'M3 11a9 9 0 119 10q-6 0-8-5m-1-5V4m0 7h7',
 code:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 4l-4 16',
 close:'M5 5l14 14M5 19L19 5',
 save:'M12 2v13m-5-5 5 5 5-5M3 15v5h18v-5',
 copy:'M8 8h13v13H8zM4 16H3V3h13v1'
};
function forest(n,x,w,y,h){
  return Array.from({length:n},(_,i)=>{
    const t=i/n,a=x+t*w,b=y-39*t+Math.sin(i*1.3)*6,size=.32+h*(.5+.5*Math.cos(i*7.32))*t;
    return '<use href="#pine" transform="translate('+a.toFixed(1)+' '+(b-size*37).toFixed(1)+') scale('+size.toFixed(2)+')"/>';
  }).join('');
}
const coast=read('web/shore.svg')
  .replace('{{pinesBack}}',forest(26,633,150,128,.95))
  .replace('{{pinesFront}}',forest(14,642,155,161,2.28));
const scripts=['extension/rules.js','web/input.js','web/reader.js'].map(read).join('\n');
const page=read('web/desk.html')
 .replace(/@(\w+)/g,(_,k)=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>')
 .replaceAll('{{icon}}',Buffer.from(read('icon.svg')).toString('base64'))
 .replace('{{coast}}',()=>coast)
 .replace('{{css}}',()=>read('web/style.css'))
 .replace('{{js}}',()=>'globalThis.QuietWords='+read('web/messages.json')+';\n'+scripts);
fs.writeFileSync(path.join(__dirname,'LXQuietCress.html'),page);
