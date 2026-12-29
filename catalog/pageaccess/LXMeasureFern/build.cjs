const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').trimEnd();
const icons={
  find:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  dark:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.1',
  open:'M3 8V5h7l2 2h8v3M2 10h20l-3 9H4Z',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  tune:'M3 6h9m4 0h5M3 17h4m4 0h10M16 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  reset:'M3 5v6h6M4 10a8 8 0 1 1 1 7',
  save:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  load:'M12 15V3m-5 5 5-5 5 5M3 15v5h18v-5',
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
  close:'M5 5l14 14M5 19 19 5',
  lock:'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3m-4 4v3',
  ruler:'M2 6h20v12H2Zm4 0v5m4-5v3m4-3v5m4-5v3',
  length:'M3 6v12M21 6v12M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3',
  cap:'M3 5h18v14H3Zm5 0v14m8-14v14',
  spacing:'M5 3v18M2 6l3-3 3 3M2 18l3 3 3-3m3-13h10M11 12h10m-10 7h10',
  check:'M4 12l5 5 11-11'
};
const presets=['focus','balanced','wide'].map((key,i)=>'<button id="'+key+'"><i class="lines l'+i+'" aria-hidden="true"></i><span data-t="'+key+'"></span></button>').join('');
const ranges=['length','cap','spacing'].map(k=>'<div class="control"><div class="row"><label for="'+k+'">@'+k+'@ <span data-t="'+k+'"></span></label><span class="reading" id="'+k+'Value"></span></div><input type="range" id="'+k+'"></div>').join('');
let html=read('web/index.html').replace('PRESETS',presets).replace('RANGES',ranges)
  .replace(/@(\w+)@/g,(_,i)=>'<svg aria-hidden="true" class="symbol" width="20" height="20" viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>')
  .replace('MARK',read('icon.svg').replace('<svg ','<svg aria-hidden="true" class="logo" '))
  .replace('SHEET',()=>read('web/style.css'))
  .replace('LOGIC',()=>['extension/layout.js','web/parse.js','web/reader.js'].map(read).join('\n'));
fs.writeFileSync(path.join(__dirname,'LXMeasureFern.html'),'<!--\n'+read('LICENSE')+'\n-->\n'+html+'\n');
