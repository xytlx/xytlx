'use strict';
const fs=require('node:fs'),path=require('node:path'),coast=require('./coast.cjs');
const file=name=>path.join(__dirname,name);
const read=name=>fs.readFileSync(file(name),'utf8').replace(/\r\n/g,'\n');
const output=(name,data)=>fs.writeFileSync(file(name),data);
const icons={
  find:'M16.3 16.3L21 21 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  paste:'M9 5H6q-2 0-2 2v13h16V7q0-2-2-2h-3M9 3h6v4H9zM8 12h8m-8 4h6',
  book:'M6 3h12v18l-6-4-6 4z', plus:'M12 5v14M5 12h14',
  help:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0 M9 9a3 3 0 1 1 4 2.8q-1 .3-1 2.2M12 17v.2',
  reset:'M4 4v6h6M4 10a8 8 0 1 1 1.3 7',
  filters:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 0-4 0 2 2 0 1 0 4 0M17 17a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  img:'M3 4h18v16H3zM3 17l5-5 3 3 5-5 5 5M10 8a1.3 1.3 0 1 0-2.6 0 1.3 1.3 0 1 0 2.6 0',
  view:'M6 18L18 6M7 6h11v11',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
  x:'M6 6l12 12M6 18L18 6',sort:'M7 20V4L3 8M7 4l4 4M17 4v16l-4-4M17 20l4-4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  feed:'M6 5h14M6 12h14M6 19h14M2 5h.4M2 12h.4M2 19h.4',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 20q1-6 8-6t8 6',
  quote:'M4 11h6v6H4v-6q0-5 5-6M14 11h6v6h-6v-6q0-5 5-6',
  minus:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12h8',
  command:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M6 9h.5M10 9h.5M14 9h.5M18 9h.5M6 12h.5M10 12h.5M14 12h.5M18 12h.5M8 15h8'
};
const svg=k=>'<svg aria-hidden="true" class="ic" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
const t=key=>'<span data-i="'+key+'"></span>';
const btn=(id,key,icon='',cls='',attrs='')=>'<button type="button" '+(id?'id="'+id+'" ':'')+'class="'+cls+'" '+attrs+'>'+(icon?svg(icon):'')+(key?t(key):'')+'</button>';
const x=()=>btn('','','x','close square','data-label="close"');
const field=(id,hint,icon)=>'<label>'+t(id)+'<span class="input">'+(icon?svg(icon):'')+'<input autocomplete="off" id="'+id+'" maxlength="'+(hint?240:10)+'" '+(hint?'data-hint="'+hint+'"':'placeholder="YYYY-MM-DD" inputmode="text"')+'></span></label>';
const dialogs=`<dialog id="library" aria-labelledby="library-title"><div class="row"><h2 id="library-title" data-i="saved"></h2>${x()}</div><p data-i="privacy"></p><div id="entries"></div></dialog>`;
const msgs='const messages='+read('messages.json').trim()+';\n';
output('extension/messages.js',msgs);
for(const web of [true,false]){
  const head=web?`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><style>${read('extension/style.css')}</style>`:'<link rel="stylesheet" href="style.css">';
  const script=web?'<script>\n'+[msgs,read('extension/core.js'),read('sample.js'),read('extension/app.js')].join('\n')+'\n</script>':['messages','core','page','app'].map(k=>'<script src="'+k+'.js"></script>').join('\n');
  const brand=web?read('icon.svg').replace('<svg ','<svg class="logo" aria-hidden="true" '):'<img src="icon48.png" width="28" height="28" alt="">';
  const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LXPostMeadowsweet</title>${head}</head>
<body class="${web?'web':'popup'}">
<header><div class="wrap row"><div class="brand">${brand}LXPostMeadowsweet</div>
<nav>${web?btn('actions','','command','quiet','data-label="actions"').replace('</button>','<kbd>Alt + /</kbd></button>'):''}
${btn('saved','saved','book','quiet').replace('</button>','<b id="badge" hidden></b></button>')}
${btn('help','','help','square','data-label="help"')}
<div class="lang" role="group" data-label="lang"><button id="en" lang="en">English</button><button id="zh" lang="zh-CN">简体中文</button></div></nav></div></header>
<main class="wrap">
<section class="banner">
${web?coast():''}
<div class="intro"><h1 data-i="title"></h1><span id="source"></span></div>
<div class="bar"><div class="search">${svg('find')}<input id="words" data-label="words" data-hint="hint" maxlength="240" autocomplete="off" spellcheck="false">${btn('clear','','x','square','data-label="clear" hidden')}</div>
${web?btn('paste','paste','paste','primary'):btn('scan','scan','find','primary')}</div></section>
<div id="memory" role="status"></div>
<div id="notice" role="status"></div>
<div class="work">
<aside><div class="row title"><h2>${svg('filters')}${t('filters')}</h2>${btn('reset','reset','reset','quiet')}</div>
<div class="fields">
${field('author','anyone','person')}
<div class="dates">${field('from')}${field('to')}</div>
${field('phrase','ph','quote')}${field('exclude','ex','minus')}
<label class="with">${svg('img')}${t('images')}<input id="images" type="checkbox"></label>
</div>
<div class="summary"><strong data-i="preview"></strong><div id="preview"></div></div>
${btn('save','save','book','outline')}
</aside>
<section class="list"><div class="row title"><h2><span data-i="thread"></span> <span id="count" role="status"></span></h2>
<div class="sort">${svg('sort')}<select id="order" data-label="order"><option value="source" data-i="source"></option><option value="newest" data-i="newest"></option><option value="oldest" data-i="oldest"></option></select></div></div>
<div id="error" role="alert"></div>
<div id="results"></div>${btn('more','more','plus','outline','hidden')}</section>
</div>
<footer>${svg('lock')}${t('local')} · ${t('privacy')}</footer>
</main>
<template id="post"><article class="post"><div class="avatar" aria-hidden="true"></div><div class="content"><div class="meta"><b></b><time></time><span class="tag">${svg('img')}${t('image')}</span></div><p></p></div>${btn('',web?'open':'jump','view','view')}</article></template>
${dialogs}
<dialog id="tips" aria-labelledby="help-title"><div class="row"><h2 id="help-title" data-i="tips"></h2>${x()}</div>
<p data-i="tip1"></p><p data-i="tip2"></p><p data-i="${web?'tip4':'tip3'}"></p><p data-i="privacy"></p></dialog>
${web?`<dialog id="editor" aria-labelledby="paste-title"><div class="row"><h2 id="paste-title" data-i="paste"></h2>${x()}</div>
<p data-i="pasteInfo"></p><code>Mira Chen | 2026-06-18 | First light [image]</code>
<textarea id="input" data-label="label" rows="8" spellcheck="false" autocomplete="off"></textarea>
<p data-i="replace"></p><div id="problem" role="alert"></div>
<div class="end">${btn('','cancel','','close quiet')}${btn('import','import','','primary')}</div></dialog>
<dialog id="reader" aria-labelledby="read-title"><div class="row"><h2 id="read-title" data-i="original"></h2>${x()}</div><div id="art"></div><pre id="original"></pre><div class="row">${btn('prev','previous','left','outline')}<span id="pos"></span>${btn('next','next','right','outline')}</div></dialog>
<dialog id="palette" aria-labelledby="action-title"><div class="row"><h2 id="action-title" data-i="actions"></h2>${x()}</div>
<input id="command" autocomplete="off" data-label="actions" data-hint="actions"><div id="options"></div></dialog>`:''}
${script}
</body></html>
`;
  output(web?'LXPostMeadowsweet.html':'extension/popup.html',html);
}
