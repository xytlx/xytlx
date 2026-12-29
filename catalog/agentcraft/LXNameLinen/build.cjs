'use strict';
const fs=require('node:fs');
const read=file=>fs.readFileSync(require('node:path').join(__dirname,file),'utf8');
const paths={
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 15v2',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.3c-1.6 1-2 1.5-2 3 M12 18h.01',
  plus:'M12 5v14M5 12h14',
  book:'M12 6C9 4 6 4 2 5v14q6-2 10 1 4-3 10-1V5q-6-1-10 1v14',
  flask:'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 13h8',
  undo:'M9 5l-6 6 6 6M3 11h11a6 6 0 0 1 6 6v2',
  paper:'M5 2h9l5 5v15H5z M14 2v6h5M9 12h6M9 16h4',
  pencil:'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4',
  shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8.5 11.5l2.5 2.5 4.5-5',
  copy:'M8 8h13v13H8z M16 5V3H3v13h2',
  next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2',
  email:'M2 5h20v14H2z M2 6l10 8L22 6',
  phone:'M4 3h5l2 6-3 2q1 3 5 5l2-3 6 2v5Q6 23 3 5z',
  home:'M2 5h7l3 3h10v12H2z',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6 M12 7h.01',
  eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  check:'M4 12l5 5L20 6',
  close:'M5 5l14 14M19 5L5 19'
};
const data={
  license:read('LICENSE'),
  style:read('web/style.css'),
  logo:read('icon.svg').replace('<svg ','<svg aria-hidden="true" '),
  messages:read('web/messages.json'),
  core:read('adapter/core.cjs'),
  app:read('web/app.js')
};
const html=read('web/page.html').replace(/\{\{(\w+)\}\}/g,(_,k)=>{
  if(Object.hasOwn(data,k)) return data[k];
  if(!paths[k]) throw Error('Unknown icon '+k);
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
});
fs.writeFileSync(require('node:path').join(__dirname,'LXNameLinen.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXNameLinen.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
