'use strict';
const {readFileSync,writeFileSync}=require('node:fs');
const path=require('node:path');
const read=name=>readFileSync(path.join(__dirname,name),'utf8').replaceAll('\r','');
const out=(name,data)=>writeFileSync(path.join(__dirname,name),data+'\n');
const txt=k=>'<span data-t="'+k+'"></span>';
function btn(id,key,cls='',icon='',only=false){
 return '<button id="'+id+'" class="'+cls+'"'+(icon?' data-icon="'+icon+'"':'')+(only?' data-label="'+key+'"':'')+'>'+(only?'':txt(key))+'</button>';
}
function fader(id,key,value){
 return '<div class="row fader"><label for="'+id+'" data-t="'+key+'"></label><span id="'+id+'Value" class="right digits">'+value+'%</span></div><input id="'+id+'" type="range" min="0" max="100" value="'+value+'">';
}
for(const pop of [true,false]){
 const toolbar=`<header><div class="wrap row"><div class="brand">${read('icon.svg')}LXVolumeCrocus</div>
 <div class="right row">${pop?'':'<button class="quiet" id="find" data-icon="search">'+txt('find')+'<kbd>Alt /</kbd></button>'+btn('help','help','quiet','help')}
 <div id="locale" role="group" data-label="lang"><button id="en" lang="en">English</button><button id="zh" lang="zh-CN">简体中文</button></div></div></div></header>`;
 const library=`<div id="manager" ${pop?'hidden':''}>
 <div class="row"><h3>${txt('library')} <span class="digits" id="count"></span></h3>${pop?'':btn('example','examples','link','add')}${btn('clear','clear','link right')}</div>
 ${pop?'':'<small id="exampleLabel" data-t="eg"></small>'}<div id="list"></div>
 ${pop?'<label for="json" class="hint" data-t="box"></label><textarea id="json" maxlength="131072" spellcheck="false"></textarea>':'<input type="file" id="ruleFile" accept=".json,application/json" hidden>'}
 <div class="row stretch">${btn('import','import','','upload')}${btn('export','export','','download')}</div>
 <p class="hint" data-t="${pop?'privacy':'ready'}"></p></div>`;
 const presets=`<section class="presets">
 <div class="row"><${pop?'h1':'h2'} data-icon="globe">${txt(pop?'active':'rules')}</${pop?'h1':'h2'}>${pop?'<span id="saved" class="right hint"></span>':''}</div>
 <label for="site" data-t="site" ${pop?'hidden':''}></label>
 <input id="site" type="text" maxlength="2048" autocomplete="off" spellcheck="false" data-label="site" ${pop?'readonly':'placeholder="https://media.example"'}>
 ${fader('level','level',35)}
 <div class="row stretch">${pop?btn('applyAll','applyAll','primary','volume'):btn('use','use','quiet','wave')}${btn('save','save',pop?'':'primary','save')}</div>
 ${pop?'':btn('test','test','link','volume')+library}</section>`;
 const mixer=`<section class="mixer">
 <div class="row titleBar"><h1 data-t="lab"></h1>${btn('open','open','right primary','folder')}<input id="files" type="file" accept="audio/*,video/*" multiple hidden></div>
 <div class="deck">
 <div class="row"><button class="round" id="play" data-label="play"></button><div class="identity"><small id="type"></small><h2 id="name"></h2></div>
 <div class="digits right clock"><span id="elapsed"></span> / <span id="duration"></span></div></div>
 <div id="players"></div><div id="plot"><canvas id="wave" role="img" data-label="wave"></canvas><span id="fallback"></span><i id="needle"></i></div>
 <input type="range" id="seek" min="0" max="100" step=".01" data-label="seek" value="0">
 <div class="row gainTop"><label for="gain" data-icon="volume">${txt('gain')}</label><span class="digits" id="gainValue"></span>
 <span class="right hint">${txt('original')} <b id="original"></b></span></div>
 <div class="row adjust"><input id="gain" type="range" min="0" max="100">${btn('setGain','set','solid')}${btn('restore','reset','quiet','reset')}</div>
 </div>
 <div class="row shelf"><h2 data-icon="list">${txt('playlist')} <span id="amount" class="digits"></span></h2>${btn('samples','samples','link right','add')}${btn('remove','remove','quiet','close')}</div>
 <div id="tracks"></div>
 </section>`;
 const page=`<div class="wrap">
 <main>${mixer}<aside>${presets}</aside></main>
 <footer class="row"><span data-icon="shield">${txt('guardInfo')}</span><span class="right" data-icon="lock">${txt('local')}</span></footer>
 <dialog id="guide"><h2 data-t="guide"></h2>${[1,2,3,4].map(i=>'<p data-t="guide'+i+'"></p>').join('')}<form method="dialog"><button data-t="close"></button></form></dialog>
 <dialog id="palette"><label for="query" data-t="find"></label><input type="search" id="query" autocomplete="off"><div id="results"></div><p class="hint" data-t="jump"></p></dialog></div>`;
 const panel=`<main>${presets}
 <button id="applyNew" hidden class="link"></button>
 <div class="row shelf"><h2>${txt('media')} <span id="mediaCount" class="digits"></span></h2>${btn('resetAll','resetAll','right quiet','reset')}${btn('scan','scan','','search')}</div>
 <div id="channels"></div><div id="blocked" class="hint"></div>
 <p class="hint" data-t="manual"></p><p class="hint" data-t="guardInfo"></p>
 <button id="manage" data-icon="sliders" aria-expanded="false" aria-controls="manager">${txt('manage')}</button>${library}</main>`;
 const scripts=pop?['core','words','common','media','popup'].map(n=>'<script src="'+n+'.js"></script>').join('\n'):'<script>\n'+['extension/core.js','extension/words.js','extension/common.js','studio.js'].map(read).join('\n')+'</script>';
 out(pop?'extension/popup.html':'LXVolumeCrocus.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8">${pop?'':'<!--\n'+read('LICENSE')+'-->\n'}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LXVolumeCrocus</title>
${pop?'<link rel="stylesheet" href="style.css">':`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; img-src data:; connect-src blob:; base-uri 'none'; form-action 'none'">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(read('icon.svg'))}"><style>${read('extension/style.css')}</style>`}
</head><body class="${pop?'popup':'studio'}">
${toolbar}<div id="storage" role="alert"></div><div id="status" role="status"></div>
${pop?panel:page}
<dialog id="confirm" aria-labelledby="question"><h2 id="question"></h2><p id="explain"></p><ul class="digits" id="changes"></ul>
<form method="dialog" class="row"><button id="cancel" value="cancel" data-t="cancel"></button><button id="yes" value="yes" class="primary" data-t="yes"></button></form></dialog>
${scripts}
</body></html>`);
}
