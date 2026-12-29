const fs=require("node:fs"), path=require("node:path");
const read=(file,encoding="utf8")=>fs.readFileSync(path.join(__dirname,file),encoding);
const parts={
  LICENSE:read("LICENSE"), ICON:read("icon.svg","base64"), CSS:read("studio/player.css"),
  CORE:read("extension/core.js"), WORDS:read("extension/words.js"),
  FILMS:JSON.stringify([0,1,2].map(index=>read("studio/"+index+".webm","base64"))),
  PLAYER:read("studio/player.js")
};
const html=read("studio/page.html").replace(/@(\w+)@/g,(_,name)=>parts[name]);
fs.writeFileSync(path.join(__dirname,"LXFloatNutmeg.html"),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXFloatNutmeg.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
