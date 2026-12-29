'use strict';
const fs=require('node:fs'), path=require('node:path');
const read = file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
function flower(x,y,s,angle) {
  // Each whorl has independently rotated sepals, filaments and anthers.
  let svg='<g transform="translate('+x+' '+y+') rotate('+angle+') scale('+s+')">';
  for(let i=0;i<10;i++){
    svg+='<g transform="rotate('+(i*36)+')"><path d="M0 4 Q-19 -15 -11 -37 L-5 -33 L-2 -43 L4 -36 L10 -40 Q18 -16 0 4" fill="'+
      (i%2?'#8580d2':'#aaa9ea')+'" stroke="#585591" stroke-width=".9"/><path d="M0 0 Q-7 -18 -3 -32 M0 0 Q2 -18 7 -31 M0 -7L0 -29" stroke="#4b468b" fill="none" stroke-width=".75"/></g>';
  }
  svg+='<circle r="13" fill="#39356d"/>';
  for(let i=0;i<18;i++)svg+='<g transform="rotate('+(i*20)+')"><path d="M0 -4L0 -19" stroke="#302d55"/><circle cy="-19" r="1.5" fill="#a1bcf3"/></g>';
  return svg+'<circle r="6" fill="#66e5f1"/></g>';
}
function spray(){
  let art='<svg class="spray" aria-hidden="true" viewBox="0 0 340 130"><g stroke="#536b5b" fill="none" stroke-width="1.7"><path d="M0 131Q123 97 224 36 M48 128Q101 98 109 58 M60 129Q182 80 279 88 M155 80Q149 37 171 13 M41 118Q77 82 44 54"/></g>';
  for(const [x,y,deg,len] of [[43,117,-34,1],[57,117,61,.8],[118,93,70,.93],[142,81,-23,.84],[158,71,88,1.13],[227,90,103,1.17],[258,88,51,.87],[95,108,114,.68],[194,58,35,.9],[55,83,-64,.68]]){
    art+='<g transform="translate('+x+' '+y+') rotate('+deg+') scale('+len+')" fill="#617566"><path d="M0 0Q-6 -28 0 -62 Q2 -32 0 0 M0 -5 Q-21 -19 -25 -43Q-12 -24 0 -5M0 -7 Q20 -31 26 -35Q19 -16 0 -7M0 -23 Q13 -45 12 -53Q15 -37 0 -23M0 -25 Q-16 -37 -15 -54Q-11 -41 0 -25"/></g>';
  }
  return art+flower(105,54,.99,-11)+flower(220,42,.84,6)+flower(278,89,.62,-8)+flower(46,58,.4,19)+'</svg>';
}
const ext=file=>read('extension/'+file);
const logo=Buffer.from(read('icon.svg')).toString('base64');
const html=ext('popup.html').replace('<!doctype html>','<!doctype html>\n<!--\n'+read('LICENSE')+'-->').replace('class="popup"','class="offline"')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+ext('style.css')+'</style>')
  .replace('src="48.png"','src="data:image/svg+xml;base64,'+logo+'"')
  .replace('<!-- botanical -->',spray())
  .replace(/<script src="(\w+\.js)"><\/script>/g,(_,name)=>'<script>'+(name==='scan.js'?read('offline.js'):ext(name))+'</script>');
fs.writeFileSync(path.join(__dirname,'LXTagFennelflower.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTagFennelflower.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
