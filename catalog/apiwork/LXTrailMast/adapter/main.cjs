#!/usr/bin/env node
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const T=require('./core.cjs')
const messages=require('./messages.cjs')
const {fail}=T
let zh=false
const tr=(en,cn)=>zh?cn:en
const msg=key=>(messages[key]||messages.io)[Number(zh)]
const warn=console.error

function local(arg) {
  if (!arg || /^[/\\]{2}/.test(arg) || /^[a-z]:(?![\\/])/i.test(arg) ||
    arg.replace(/^[a-z]:[\\/]/i,'').split(/[\\/]/).some(k=>k!=='.' &&
      (/[<>:"|?*\x00-\x1f]|[. ]$/.test(k) || /^(?:\.git|aux|nul|prn|con|com\d|lpt\d)(?:\.|$)/i.test(k)))) fail('path')
  const full=path.resolve(arg)
  if (/^[/\\]{2}/.test(full) || /(?:^|[\\/])\.git(?:[\\/]|$)/i.test(full)) fail('path')
  return full
}
// Walk from the root, checking each component before looking below it.
function inspect(full,kind='dir') {
  let dir=path.parse(full).root
  for (const part of full.slice(dir.length).split(path.sep).filter(Boolean)) {
    dir=path.join(dir,part)
    const stat=fs.lstatSync(dir)
    if (stat.isSymbolicLink() || (stat.isFile() && stat.nlink!==1)) fail('link')
    if (dir===full && kind==='file') {
      if (!stat.isFile()) fail('path')
      return stat
    }
    if (!stat.isDirectory()) fail('path')
  }
  if (kind==='file') fail('path')
}
function read(file,max) {
  const stat=inspect(file,'file')
  if (stat.size>max) fail('limit')
  const fd=fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW||0))
  try {
    const opened=fs.fstatSync(fd)
    if (!opened.isFile() || opened.nlink!==1 || stat.ino!==opened.ino || opened.size!==stat.size) fail('link')
    return T.decode(fs.readFileSync(fd))
  } finally { fs.closeSync(fd) }
}
function fresh(file,data) {
  inspect(path.dirname(file))
  if (fs.lstatSync(file,{throwIfNoEntry:false})) fail('exists')
  if (data===undefined) fs.mkdirSync(file,{mode:0o700})
  else fs.writeFileSync(file,data,{flag:'wx',mode:0o600})
}
function choose(args) {
  const file=path.join(__dirname,'.trail-language')
  try { zh=read(file,12)==='zh-CN' } catch {}
  const at=args.indexOf('--lang')
  if (at<0) return
  const lang=args[at+1]
  if (!['zh-CN','en'].includes(lang)) fail('args')
  zh=lang==='zh-CN'
  args.splice(at,2)
  try {
    if (!fs.lstatSync(file,{throwIfNoEntry:false})) fresh(file,lang)
    else {
      inspect(file,'file')
      fs.writeFileSync(file,lang)
    }
  } catch { warn(tr('Language applies once. Preference unavailable.','语言仅本次生效，偏好无法保存。')) }
}
function help() {
  console.log('LXTrailMast 0.1.0\n'+tr('Split, check and rebuild offline. Use new output names.','离线分解、核对并重组。输出需使用新名称。')+
    '\n  node main.cjs split collection.json parts\n  node main.cjs check parts\n  node main.cjs rebuild parts restored.json [--accept-changes]\n  node main.cjs --lang en|zh-CN --help\n'+
    tr('Exit 2 means request drift. Inspect changed paths before accepting.','退出码 2 表示请求有变化。请核对文件后再接受。')+'\n'+msg('privacy'))
}
function readParts(dir) {
  inspect(dir)
  const folder=path.join(dir,'requests')
  for (const name of fs.readdirSync(dir)) if (name!=='index.json' && name!=='requests') fail('extra')
  const parts=new Map()
  let left=T.TOTAL
  function add(k) {
    const body=read(path.join(dir,k),left)
    left-=T.bytes(body).length
    parts.set(k,body)
  }
  add('index.json')
  if (!fs.lstatSync(folder,{throwIfNoEntry:false})) return parts
  inspect(folder)
  for(const name of fs.readdirSync(folder)) {
    if (!T.validPath('requests/'+name)) fail('extra')
    if (parts.size>T.COUNT) fail('limit')
    add('requests/'+name)
  }
  return parts
}
async function main(args) {
  choose(args)
  if (!args.length || (args.length===1 && args[0]==='--help')) return help()
  const [op,source,target,flag]=args
  if (!(op==='check' && args.length===2 || ['split','rebuild'].includes(op) && args.length===3 ||
     op==='rebuild' && args.length===4 && flag==='--accept-changes') ||
      [source,target].some(s=>s?.startsWith('--'))) fail('args')
  if (op!=='check') warn(msg('privacy'))
  const input=local(source)
  const output=target && local(target)
  const doc=op==='split' ? await T.split(read(input,T.MAX)) : await T.check(readParts(input))
  if (doc.duplicates) warn(tr('Duplicate IDs, requests preserved by position','标识重复，按位置保留的请求数'),doc.duplicates)
  if (doc.changes.length) {
    warn(tr('Changed request files','请求文件已变动'),...doc.changes)
    if (!flag) { process.exitCode=2; return }
  }
  if (op==='split') {
    fresh(output)
    fresh(path.join(output,'requests'))
    for (const [key,value] of doc.parts) fresh(path.join(output,key),value)
  }
  if (op==='rebuild') {
    const rel=path.relative(input,output)
    if (!path.isAbsolute(rel) && !rel.startsWith('..'+path.sep)) fail('path')
    fresh(output,doc.text)
  }
  console.log(tr('Done. Requests','完成。请求数'),doc.rows.length)
}
main(process.argv.slice(2)).catch(e=>{
  const code=({ENOENT:'missing',EEXIST:'exists',ELOOP:'link'})[e.code] || e.code
  warn(msg(code),T.validPath(e.path)?e.path:'')
  process.exitCode=1
})
