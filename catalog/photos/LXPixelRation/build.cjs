const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const target = path.resolve(process.argv[2] || 'LXPixelRation.html')
const icon = read('icon.svg').trim()
const blocks = {
  icon, favicon:'data:image/svg+xml;base64,' + Buffer.from(icon).toString('base64'),
  css:read('src/style.css'),
  js:['const messages = ' + read('src/messages.json'),...['core','samples','app'].map(n=>read('src/'+n+'.js'))].join('\n;\n'),
  license:read('LICENSE')
}
const output = read('src/layout.html').replace(/@@(\w+)@@/g, (_,id)=>blocks[id])
fs.writeFileSync(target,require('./workspace.cjs')( output))
console.log('Built', path.basename(target), Buffer.byteLength(output), 'bytes')
