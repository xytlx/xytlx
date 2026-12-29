'use strict';
const fs=require('node:fs');
const {join}=require('node:path');
const read=f=>fs.readFileSync(join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const paths={
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2q-2 1-2 3M12 17v.2',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5M12 8v.1',
 upload:'M4 15v5h16v-5M12 15V3M7 8l5-5 5 5',
 download:'M4 15v5h16v-5M12 3v12M7 10l5 5 5-5',
 image:'M3 4h18v16H3zM3 16l6-6 6 6 3-3 3 3M17 8h-.5',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',rotate:'M21 4v6h-6M21 10a9 9 0 1 0-2 8',
 expand:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',restore:'M9 4v5H4M15 4v5h5M4 15h5v5M15 20v-5h5',
 filter:'M3 5h18l-7 8v6l-4 2v-8z',
 ribbon:'M2 6q10 0 14 6V8l6 7-7 5v-4Q9 11 2 11Z',
 source:'M17 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M9 12h13',
 undo:'M4 10h10a6 6 0 0 1 0 12M9 5l-5 5 5 5',
 table:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',
 plus:'M12 4v16M4 12h16',close:'M5 5l14 14M5 19 19 5',arrow:'M3 12h17M15 7l5 5-5 5',
 pen:'M4 16 17 3l4 4L8 20l-5 1Z',
 repeat:'M9 4h11v11H9zM5 9H3v12h11v-2',
 warn:'M12 3 2 21h20ZM12 10v4M12 17v.2'
};
paths.back=paths.reset;
const icons=Object.fromEntries(Object.entries(paths).map(([k,d])=>[k,'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>']));
const logo=read('icon.svg');
const assets={logo,favicon:Buffer.from(logo).toString('base64'),css:read('web/style.css'),
  core:read('adapter/core.cjs'),messages:read('web/messages.json'),icons:JSON.stringify(icons),app:read('web/app.js')};
const html=read('web/index.html').replace(/@(\w+)/g,(_,k)=>icons[k])
  .replace(/~(\w+)/g,(_,k)=>'<span data-t="'+k+'"></span>')
  .replace(/\{\{(\w+)\}\}/g,(_,k)=>assets[k]);
fs.writeFileSync(join(__dirname,'LXOrbitSaxifrage.html'),html);
