'use strict'
const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8').trim().replace(/\r\n/g,'\n')
const glyphs = {
  tree:'M9 5h10M9 12h10M15 19h4M4 5v7h2m4 0v7h2',
  layers:'m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
  compare:'M4 7h16l-4-4M20 17H4l4 4M20 7l-4 4M4 17l4-4',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.5 9a2.5 2.5 0 1 1 4 2L12 12.4v1M12 16.7h.01',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5M12 7.5h.01',
  open:'M3 18V6a1 1 0 0 1 1-1h5l2 2h8v2M3 19l3-8h16l-3 8z',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  reset:'M4 5v6h6M4 11a8 8 0 1 1 2 7',
  shield:'m12 2 8 3v6q0 7-8 11-8-4-8-11V5zM8.5 11.5l2.5 2.4 4.5-5',
  fold:'m8 4 4 4 4-4M8 20l4-4 4 4M5 12h14',
  file:'M5 3h10l4 4v14H5zM14 3v6h5M9 13h6M9 17h4',
  folder:'M2 7V5h8l2 2h9v12H2zM2 10h19',
  chevron:'m9 6 6 6-6 6',
  rss:'M5 4a15 15 0 0 1 15 15M5 10a9 9 0 0 1 9 9M7 18a1 1 0 1 1-2 0 1 1 0 0 1 2 0'
}
const icons = {}
for(const [key,d] of Object.entries(glyphs)) {
  icons[key] = '<svg class="glyph '+key+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
}
const parts = { ...icons, logo:read('icon.svg'), favicon:Buffer.from(read('icon.svg')).toString('base64'),
  icons:JSON.stringify(icons), landscape:read('src/terraces.svg'), license:read('LICENSE'),
  css:read('src/style.css'), messages:read('src/messages.json'), core:read('src/core.js'),app:read('src/app.js') }
const html = read('src/index.html').replace(/\[\[(\w+)\]\]/g, (_,key)=>{
  if(!parts[key]) throw Error('Missing component '+key)
  return parts[key]
})
fs.writeFileSync(process.argv[2] || path.join(__dirname,'LXFeedTerrace.html'),require('./workspace.cjs')(html+'\n'))
