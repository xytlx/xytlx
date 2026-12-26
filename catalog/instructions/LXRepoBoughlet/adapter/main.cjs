#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const {caps,validAlias,safePath,compare,exclude,decode,pack} = require('./core.cjs')
const args=process.argv.slice(2)
const langAt=args.indexOf('--lang')
const zh=(langAt<0 ? process.env.LX_REPO_BOUGHLET_LANG : args[langAt+1])==='zh-CN'
const say=(en,cn)=>zh?cn:en
const usage='node main.cjs --repo api=./api --repo ui=./ui --pick api/src/a.js --pick ui/index.html --limit 32000 --format md\n'
const help=say(
  'Build a local context pack. Repeat --repo ALIAS=FOLDER and --pick ALIAS/FILE, or select --all.\n'+
  'Use --format md (default) or json (index only). --limit caps Markdown UTF-8 bytes (default 32000).\n'+
  'Output goes to stdout. Review the index before sharing. No links or host permissions.\n'+
  'Language: --lang en|zh-CN or set LX_REPO_BOUGHLET_LANG for a local default.\n',
  '整理本地上下文。重复 --repo 别名=目录 和 --pick 别名/相对文件，或用 --all 选全部。\n'+
  '--format md（默认）或 json（仅目录）。--limit 限制 Markdown 的 UTF-8 字节数，默认 32000。\n'+
  '结果写入标准输出。分享前先看目录。不跟随链接，不授予宿主权限。\n'+
  '语言可用 --lang en|zh-CN，或设置本地默认值 LX_REPO_BOUGHLET_LANG。\n')
const messages={
  syntax:say('Check arguments, aliases and byte limit.','请检查参数、别名和字节上限。'),
  root:say('Use a readable local directory without links, including its parents.','请使用可读的本地目录，确保各级父目录均无链接。'),
  missing:say('A requested file was not found. Check the alias, spelling and exclusions.','找不到指定文件。请检查别名、拼写和排除规则。'),
  entries:say('Over 5,000 entries in one root. Choose a smaller directory.','单个目录超过 5,000 项，请选更小的目录。'),
  read:say('Could not scan the folder. Check access and retry on a stable copy.','无法扫描目录，请检查权限后使用静止副本重试。')
}
function fail(code='syntax'){throw new Error(code)}
function parse(){
  const roots=[], picks=new Set(), options=new Map()
  for(let i=0;i<args.length;i++){
    const flag=args[i]
    if(options.has(flag)) fail()
    if(['--all','--help','-h'].includes(flag)){options.set(flag,true);continue}
    const value=args[++i]
    if(!value||value.startsWith('--')) fail()
    if(flag==='--repo'){
      const cut=value.indexOf('='), alias=value.slice(0,cut), input=value.slice(cut+1)
      if(cut<1||!validAlias(alias)||!input||roots.length>=caps.roots||
        roots.some(r=>r.alias.toLowerCase()===alias.toLowerCase())) fail()
      roots.push({alias,input,files:[]})
    } else if(flag==='--pick'){
      if(!safePath(value)||!value.includes('/')||picks.has(value)) fail()
      picks.add(value)
    } else if(['--format','--limit','--lang'].includes(flag)) options.set(flag,value)
    else fail()
  }
  if(options.get('--help')||options.get('-h')||!args.length) return null
  const all=options.has('--all'), format=options.get('--format')||'md', raw=options.get('--limit')||'32000'
  if(!roots.length||all===!!picks.size||!['md','json'].includes(format)||!/^[1-9]\d*$/.test(raw)||Number(raw)>caps.limit) fail()
  return {roots,picks,all,format,limit:Number(raw)}
}
const windows=process.platform==='win32'
function samePath(a,b) {
  return windows ? a.toLowerCase()===b.toLowerCase() : a===b
}
function localRoot(raw){
  if(windows && (/^[\\/]{2}/.test(raw)||/^[a-z]:(?![\\/])/i.test(raw)||raw.replace(/^[a-z]:/i,'').includes(':'))) fail('root')
  const abs=path.resolve(raw), drive=path.parse(abs).root
  if(windows && !/^[a-z]:\\$/i.test(drive)) fail('root')
  if(!path.basename(abs)||exclude(path.basename(abs))) fail('root')
  let current=drive
  try {
    for(const part of abs.slice(drive.length).split(path.sep).filter(Boolean)){
      current=path.join(current,part)
      const st=fs.lstatSync(current)
      if(st.isSymbolicLink()||!st.isDirectory()) fail('root')
    }
    if(!samePath(fs.realpathSync.native(abs),abs)) fail('root')
    return abs
  } catch {fail('root')}
}
// Check the open descriptor before reading a bounded snapshot. Do not read
// names from a manifest as filesystem paths. Picks are exact membership tests.
function readFile(file,st){
  const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0))
  try {
    const now=fs.fstatSync(fd)
    if(!now.isFile()||now.nlink!==1||now.dev!==st.dev||now.ino!==st.ino||now.size!==st.size) return {reason:'changed'}
    const buf=Buffer.alloc(now.size)
    let read=0
    while(read<buf.length){
      const n=fs.readSync(fd,buf,read,buf.length-read,null)
      if(!n) return {reason:'changed'}
      read+=n
    }
    const end=fs.fstatSync(fd)
    if(end.size!==now.size||end.mtimeMs!==now.mtimeMs) return {reason:'changed'}
    return decode(buf)
  } finally {fs.closeSync(fd)}
}
function scan(root,config,space){
  const base=localRoot(root.input)
  const device=fs.lstatSync(base).dev
  let visited=0
  function walk(dir,prefix){
    if(!samePath(fs.realpathSync.native(dir),dir)) fail('root')
    const names=[]
    const handle=fs.opendirSync(dir)
    try {
      let entry
      while((entry=handle.readSync())!==null){
        if(++visited>caps.entries) fail('entries')
        names.push(entry.name)
      }
    }finally {handle.closeSync()}
    for(const name of names.sort(compare)){
      const rel=prefix+name, selected=config.picks.delete(root.alias+'/'+rel)||config.all
      const skip=reason=>root.files.push({path:rel,reason})
      const reason=exclude(rel)
      if(reason){skip(reason);continue}
      const full=path.join(dir,name)
      if(path.relative(base,full)!==rel.split('/').join(path.sep)) {skip('unsafe');continue}
      let st
      try {
        st=fs.lstatSync(full)
        if(st.isSymbolicLink()||st.dev!==device||!samePath(fs.realpathSync.native(full),full)){
          skip('link');continue
        }
      }catch{skip('read');continue}
      if(st.isDirectory()){
        if(selected&&!config.all) fail('missing')
        walk(full,rel+'/')
      }else if(!st.isFile()||st.nlink!==1) skip('link')
      else if(!selected) skip('unselected')
      else if(st.size>caps.file) skip('large')
      else if(st.size>space.left) skip('capacity')
      else {
        space.left-=st.size
        try {
          const record=readFile(full,st)
          if(record.text?.includes(base)) skip('secret')
          else root.files.push({path:rel,selected,...record})
        }
        catch {skip('read')}
      }
    }
  }
  walk(base,'')
}
function main(){
  const config=parse()
  if(!config){process.stdout.write(help+usage);return}
  const space={left:caps.total}
  for(const root of config.roots) scan(root,config,space)
  if(config.picks.size) fail('missing')
  const {markdown,index}=pack(config.roots,config.limit)
  process.stdout.write(config.format==='json'?JSON.stringify(index,null,2)+'\n':markdown)
  const skipped=index.files.filter(f=>!['included','unselected'].includes(f.status)).length
  if(config.format==='md'&&skipped) process.stderr.write(say('Skipped '+skipped+' entries. Review --format json.\n','已跳过 '+skipped+' 项，请用 --format json 核对。\n'))
}
try {main()} catch(err){
  process.stderr.write((Object.hasOwn(messages,err.message)?messages[err.message]:messages.read)+'\n'+usage)
  process.exitCode=2
}
