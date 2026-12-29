'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const icons={
  book:'M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 0-4-2-9 0ZM12 6v14',
  window:'M3 4h18v16H3ZM3 9h18M7 6.5h.4M10 6.5h.4M12 9v11',
  grip:'M9 6v12M15 6v12',
  sync:'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
  swap:'M3 8h17l-4-4M21 16H4l4 4',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  file:'M5 3h9l5 5v13H5ZM14 3v6h5M8 13h8M8 17h5',
  folder:'M2 6a2 2 0 0 1 2-2h6l3 3h7a2 2 0 0 1 2 2v10H2ZM2 11h20',
  split:'M2 5h8v14H2ZM14 5h8v14h-8Z',
  pen:'M4 16 16 4a3 3 0 0 1 4 4L8 20l-5 1ZM14 6l4 4M13 20h8',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'
};
const page=n=>read('reader/page.html').replaceAll('X',n).replace('SIDE',n?'B':'A');
const html=read('reader/desk.html').replace('<html lang="en">','<html lang="en">\n<!--\n'+read('LICENSE')+'-->').replace('@@CSS@@',read('reader/desk.css'))
  .replace('@@LEFT@@',page(0)).replace('@@RIGHT@@',page(1))
  .replace('@@LOGO@@',read('icon.svg').replace('<svg ','<svg aria-hidden="true" '))
  .replace(/@@([a-z]+)@@/g,(_,name)=>{
    if(!icons[name])throw Error(name);
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
  })
  .replace('@@JS@@',()=>['extension/core.js','reader/content.js','reader/desk.js'].map(read).join('\n'));
if(html.includes('@@')) throw Error('Missing part');
fs.writeFileSync(path.join(__dirname,'LXPaneCamarine.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPaneCamarine.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
