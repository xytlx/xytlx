'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trimEnd();
const labels=JSON.parse(read('web/labels.json')), common=JSON.parse(read('adapter/messages.json'));
for(const k of Object.keys(labels)) Object.assign(labels[k],common[k]);
const icon=read('icon.svg');
const editor=(id,key,letter)=>'<section class="editor '+id+'"><div class="edHead">'+
  '<span class="tag">'+letter+'</span><h2 id="'+id+'Label" data-i="'+key+'"></h2><span class="filename" id="'+id+'Name"></span>'+
  '<input hidden type="file" accept=".json,application/json,text/plain" id="file'+(id==='left'?'Left':'Right')+'">'+
  '<button class="plain" id="'+id+'Open" data-icon="folder" data-i="open"></button></div>'+
  '<div class="code"><div class="paper" aria-hidden="true" id="'+id+'Paper"></div>'+
  '<textarea id="'+id+'" spellcheck="false" wrap="off" aria-labelledby="'+id+'Label" autocomplete="off" autocorrect="off" autocapitalize="off" data-ph="paste"></textarea></div></section>';
const html=read('web/index.html').replace('/*STYLE*/',()=>read('web/style.css'))
 .replace('<!--ICON-->',()=>icon).replace('<!--EDITORS-->',()=>editor('left','base','A')+editor('right','next','B'))
 .replace('/*SCRIPT*/',()=>read('adapter/core.cjs')+'\nconst labels='+JSON.stringify(labels)+';\n'+read('web/app.js'))
 .replace('<!--LICENSE-->',()=>'<!--\n'+read('LICENSE')+'\n-->')+'\n';
fs.writeFileSync(path.join(__dirname,'LXOrderSorrel.html'),html);
