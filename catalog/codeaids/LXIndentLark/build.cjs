'use strict';
const {readFileSync,writeFileSync}=require('node:fs');
const {join}=require('node:path');
const read=f=>readFileSync(join(__dirname,f),'utf8');
const parts={
  ICON:read('icon.svg'), SYMBOLS:read('web/icons.svg'),
  CSS:read('web/style.css'), SCRIPT:[
    '(()=>{',read('adapter/core.cjs'),
    'const alerts = '+read('adapter/messages.json')+';',
    'const labels = '+read('web/ui.json')+';',
    read('web/app.js'), '})();'
  ].join('\n')
};
const html=read('web/index.html').replace(/@@(\w+)@@/g,(_,name)=>parts[name])
  .replace(/\{icon:(\w+)\}/g,'<svg class="icon" aria-hidden="true"><use href="#i-$1"/></svg>');
writeFileSync(join(__dirname,'LXIndentLark.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXIndentLark.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
