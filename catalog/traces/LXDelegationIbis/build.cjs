'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n')
const messages=JSON.parse(read('ui/messages.json'))
const script=[read('adapter/core.cjs'),'const messages='+JSON.stringify(messages),read('ui/app.js')].join('\n;\n')
if(/<\/script/i.test(script)) throw Error('Unexpected script tag')
const parts={CSS:read('ui/style.css'),ICON:read('icon.svg').replace('<svg ','<svg aria-hidden="true" '),JS:script,HASH:createHash('sha256').update(script).digest('base64')}
const html=read('ui/page.html').replace(/@(CSS|ICON|JS|HASH)@/g,(_,key)=>parts[key])
const license='<!-- LXDelegationIbis 0.1.0\n'+read('LICENSE')+'-->\n'
fs.writeFileSync(path.join(__dirname,'LXDelegationIbis.html'),html.replace('<html lang="en">',()=>license+'<html lang="en">'),'utf8')
