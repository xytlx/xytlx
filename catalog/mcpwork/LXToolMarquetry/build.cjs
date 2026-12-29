'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim()
const logo=read('icon.svg')
// Radial bookmatched veneers. Each leaf has two halves cut along its grain.
function inlay() {
  const colors=['#7560ad','#464479','#8f91d9','#544aa0','#5874b0','#354477','#a0b6e4','#5871a1']
  const patterns=colors.map((color,i)=>{
    let grain=''
    for(let j=0;j<21;j++) {
      const y=1.5*j,x=8*Math.cos(j*7+i)
      grain+='<path d="M-2 '+y+' q17 '+x/4+' 36 0t36 0" stroke="'+(j%2?'#120f29':'#dce6fc')+'" stroke-width="'+(0.25+j%3/5)+'" opacity=".32" fill="none"/>'
    }
    return '<pattern id="g'+i+'" width="72" height="30" patternUnits="userSpaceOnUse" patternTransform="rotate('+(i%2?68:-68)+')"><rect width="72" height="30" fill="'+color+'"/>'+grain+'</pattern>'
  }).join('')
  let petals=''
  for(let i=0;i<8;i++){
    const pair=(d,c)=>'<path d="'+d+'" fill="url(#g'+c+')"/><path transform="scale(-1 1)" d="'+d+'" fill="url(#g'+(c+1)+')"/>'
    petals+='<g transform="rotate('+i*45+')">'+pair('M0 0 0 -88 22 -53Z',i%2?0:2)+
      pair('M0 -88 0 -113 37 -89 22 -53Z',4)+pair('M0 0 0 -40 10 -24Z',6)+
      '<path d="M0 -88 22 -53 37 -89Z" fill="url(#g'+(i%2?3:5)+')"/></g>'
  }
  return '<svg viewBox="-130 -130 260 260" xmlns="http://www.w3.org/2000/svg"><defs>'+patterns+'</defs><g stroke="#1a192b" stroke-width="1.3">'+petals+'</g></svg>'
}
const parts={logo,art:inlay(),favicon:'data:image/svg+xml,'+encodeURIComponent(logo),style:read('web/style.css'),
  core:read('adapter/core.cjs'),messages:read('web/messages.json'),app:read('web/app.js')}
const html=read('web/index.html').replace(/@@(\w+)@@/g,(_,k)=>parts[k])+'\n'
fs.writeFileSync(path.join(__dirname,'LXToolMarquetry.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXToolMarquetry.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
