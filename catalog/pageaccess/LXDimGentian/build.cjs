'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8').replace(/\r\n/g,'\n');
const icon=read('icon.svg').trim();
const icons={
  import:'M3 17v4h18v-4 M12 16V3 M6 9l6-6 6 6',
  export:'M3 17v4h18v-4 M12 3v13 M6 10l6 6 6-6',
  search:'M16 16l5 5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
  help:'M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3 M12 17h.01 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  reset:'M3 4v6h6 M4 9a8.5 8.5 0 1 1 1 9',
  eye:'M2 12q10-16 20 0-10 16-20 0 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  split:'M12 2v20 M9 5H3v14h6 M15 5h6v14h-6',
  screen:'M2 4h20v14H2z M8 22h8 M12 18v4',
  image:'M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M15 8h1',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  cross:'M6 6l12 12M18 6 6 18',
  levels:'M3 7h4m4 0h10M3 17h10m4 0h4 M7 4h4v6H7z M13 14h4v6h-4z'
};
const html=read('web/shell.html')
  .replace('<!--icon-->',()=>icon)
  .replace(/@([a-z]+)@/g,(_,name)=>{
    if(!icons[name])throw Error(name);
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>';
  })
  .replace('/*style*/',()=>read('web/style.css'))
  .replace('/*code*/',()=>read('extension/core.js')+'\nconst plates='+JSON.stringify(require('./web/art.cjs'))+';\n'+read('web/app.js'));
fs.writeFileSync(path.join(__dirname,'LXDimGentian.html'),html);
