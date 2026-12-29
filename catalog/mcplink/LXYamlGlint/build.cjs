'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n?/g,'\n').trimEnd();
const glyphs={
 shield:'M12 3 4 6v5c0 5 4 8 8 10 4-2 8-5 8-10V6z M8.5 11.5l2.4 2.5 4.6-5',
 book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
 folder:'M3 10V6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v1 M2 11h20l-2 9H4z',
 flask:'M9 3h6 M10 3v6L4 18q-1.5 3 2 3h12q3.5 0 2-3l-6-9V3 M8 14h8',
 undo:'M9 5 3 11l6 6 M3 11h11q7 0 7 8',
 bin:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
 swap:'M4 8h16l-4-4 M20 16H4l4 4',
 copy:'M9 9h12v12H9z M15 6V3H3v12h3',
 download:'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',
 check:'M21 12a9 9 0 1 1-9-9q3 0 5 1.5 M8 11l4 4 9-10',
 alert:'M10.5 4q1.5-2.5 3 0l8 14q1 2-1.5 2H4q-2.5 0-1.5-2z M12 9v4 M12 16.5v.2',
 layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
 yaml:'M5 4h5 M5 4v14h5 M5 11h5 M14 4h5 M14 11h5 M14 18h5',
 json:'M9 3q-4 0-3 5 1 4-3 4 4 0 3 4-1 5 3 5 M15 3q4 0 3 5-1 4 3 4-4 0-3 4 1 5-3 5'
};
const svg=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[name]+'"/></svg>';
const icon=read('icon.svg');
const files={icon,license:read('LICENSE'),favicon:encodeURIComponent(icon),css:read('web/style.css'),core:read('adapter/core.cjs'),
 messages:JSON.stringify(JSON.parse(read('web/messages.json'))),js:'const marks='+JSON.stringify({yaml:svg('yaml'),json:svg('json')})+';\n'+read('web/app.js')};
const html=read('web/index.html').replace(/@@(\w+)@@/g,(_,name)=>{
 if(Object.hasOwn(files,name))return files[name];
 if(!Object.hasOwn(glyphs,name))throw Error(name);
 return svg(name);
});
fs.writeFileSync(path.join(__dirname,'LXYamlGlint.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXYamlGlint.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
