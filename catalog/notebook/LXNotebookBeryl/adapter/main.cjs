#!/usr/bin/env node
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {convert,decode,explain,limit,fail}=require('./core.cjs')
const pref=path.join(__dirname,'.beryl-language')
let zh=false
try {
  const info=fs.lstatSync(pref)
  zh=info.isFile() && info.size===5 && fs.readFileSync(pref,'utf8')==='zh-CN'
} catch {}
function language(lang) {
  if (!['en','zh-CN'].includes(lang)) fail('args')
  zh=lang==='zh-CN'
  // Change only a portable preference created by this app. Read-only copies still work.
  try {
    if (fs.existsSync(pref)) {
      const info=fs.lstatSync(pref)
      if (!info.isFile() || info.nlink!==1 || info.size>5 ||
          !['en','zh-CN'].includes(fs.readFileSync(pref,'utf8'))) return
      const tmp=pref+'.'+crypto.randomUUID()
      fs.writeFileSync(tmp,lang,{flag:'wx',mode:0o600})
      try { fs.renameSync(tmp,pref) } finally { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) }
    } else fs.writeFileSync(pref,lang,{flag:'wx',mode:0o600})
  } catch {}
}
function help() {
  console.log(zh ?
    '用法  node main.cjs 输入 输出 [--map 映射.json] [--clear-outputs] [--lang en|zh-CN]\n'+
    '  .ipynb → .py 时新建可选映射，.py → .ipynb 时读取映射。\n'+
    '  --clear-outputs 在重建时清除全部输出。映射含原始数据，请私下保管。\n'+
    '  仅处理本地 UTF-8 文本，不执行代码，不覆盖文件。语言选择保存在程序目录。' :
    'Usage  node main.cjs INPUT OUTPUT [--map FILE.json] [--clear-outputs] [--lang en|zh-CN]\n'+
    '  .ipynb → .py writes a new optional map. .py → .ipynb reads it.\n'+
    '  --clear-outputs drops all results on rebuild. Maps contain original data. Keep them private.\n'+
    '  Local UTF-8 only. No execution or replacement. Language choice is stored beside this program.')
}
function read(name) {
  const info=fs.statSync(name)
  if (!info.isFile()) fail('io')
  if (info.size>limit) fail('size')
  return decode(fs.readFileSync(name))
}
function save(files) {
  const opened=[]
  try {
    for (const [name,text] of files) {
      const fd=fs.openSync(name,'wx',0o600)
      opened.push({name,fd,text})
    }
    for (const {fd,text} of opened) fs.writeFileSync(fd,text,'utf8')
  } catch {
    for (const entry of opened) {
      const {fd,name}=entry
      const own=fs.fstatSync(fd)
      fs.closeSync(fd)
      entry.fd=null
      const current=fs.lstatSync(name,{throwIfNoEntry:false})
      if (current && current.ino===own.ino && current.dev===own.dev) fs.unlinkSync(name)
    }
    fail('write')
  } finally {
    for (const {fd} of opened) if (fd!==null) fs.closeSync(fd)
  }
}
function main(args) {
  const files=[], flags=new Map()
  for (let i=0;i<args.length;i++) {
    const flag=args[i]
    if (!flag.startsWith('-')) { files.push(flag); continue }
    if (flags.has(flag)) fail('args')
    if (['--map','--lang'].includes(flag)) {
      const val=args[++i]
      if (!val || val.startsWith('-')) fail('args')
      flags.set(flag,val)
    } else if (['--help','-h','--clear-outputs'].includes(flag)) flags.set(flag,true)
    else fail('args')
  }
  if (flags.has('--lang')) language(flags.get('--lang'))
  if (flags.has('--help') || flags.has('-h') || !args.length) return help()
  const [input,output]=files
  const map=flags.get('--map'), clear=flags.has('--clear-outputs')
  const toPy=/\.ipynb$/i.test(input)
  if (files.length!==2 || !/\.(ipynb|py)$/i.test(input) ||
      !(toPy ? /\.py$/i : /\.ipynb$/i).test(output) ||
      (map && !/\.json$/i.test(map)) || (toPy && clear)) fail('args')
  const result=convert(input,read(input),map && !toPy ? read(map) : null,clear)
  const writes=[[output,result.text]]
  if (toPy && map) writes.push([map,result.map])
  if (writes.some(([,v])=>Buffer.byteLength(v)>limit)) fail('size')
  save(writes)
  const {rows,stats,prior}=result
  const counts=['outputs','attachments','metadata'].map(k=>
    (prior ? prior[k]+' → ' : '')+stats[k])
  console.log(zh ?
    '已写入 '+rows.length+' 个单元。输出 '+counts[0]+'，附件 '+counts[1]+'，元数据字段 '+counts[2]+'。' :
    'Wrote '+rows.length+' cells. Outputs '+counts[0]+', attachments '+counts[1]+', metadata fields '+counts[2]+'.')
  if (toPy) console.log(map ? (zh?'这些数据仅保存在私有映射中。':'These details are saved only in the private map.') :
    (zh?'脚本不含这些数据。使用 --map 可另存。':'The script omits these details. Add --map to save them separately.'))
  else if (map) console.log(zh?'代码有变化时，从变化处起清空输出。':'Results are cleared from the first code change onward.')
  if (result.ignored) console.log(zh?'丢弃标题或额外选项的分隔行数为 '+result.ignored+'。':
    'Cell markers with discarded titles or extra options: '+result.ignored+'.')
}
try { main(process.argv.slice(2)) }
catch (error) { console.error(explain(error,zh)); process.exitCode=1 }
