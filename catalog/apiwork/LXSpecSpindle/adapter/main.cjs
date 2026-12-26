#!/usr/bin/env node
'use strict'
const fs=require('node:fs'),path=require('node:path')
const engine=require('./core.cjs'),demo=require('./sample.cjs'),message=require('./errors.cjs')
const pref=path.join(__dirname,'.spindle-language')
let lang='en'
try{if(fs.lstatSync(pref).isFile()&&fs.statSync(pref).size===5&&fs.readFileSync(pref,'utf8')==='zh-CN')lang='zh-CN'}catch{}
function fail(code){throw new Error(code)}
function read(file){
 let bytes
 try{
  if(!fs.statSync(file).isFile())fail('READ')
  if(fs.statSync(file).size>engine.maxBytes)fail('LIMIT')
  bytes=fs.readFileSync(file)
 }catch(e){fail(e.message==='LIMIT'?'LIMIT':'READ')}
 let text
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{fail('JSON')}
 return engine.parse(text)
}
function help(){
 const usage='node main.cjs (--demo | --spec FILE [--base FILE])\n  [--strategy smart|local|spec | --plan FILE] [--hold-conflicts]\n  [--report] [--out FILE] [--lang en|zh-CN] [--help]\n'
 return lang==='zh-CN'?'用法\n'+usage+
 '用 --demo 体验，或用 --spec 读取合成 OpenAPI 3.0/3.1 JSON，--base 指定旧集合。\n默认输出集合 JSON。--report 查看差异，--out 只写新文件。--lang 在此目录记住选择。\nsmart 保留手改样例，local 优先旧值，spec 采用规范。--plan 重放网页方案。\n移除项默认保留。--hold-conflicts 跳过冲突操作，保留受影响的旧请求。仅离线处理。\n':
 'Usage\n'+usage+
 'Try --demo or supply synthetic OpenAPI 3.0/3.1 JSON and an optional old collection.\nPrint collection JSON or use --report for a diff. --out creates a new file only.\nsmart keeps edits, local prefers old examples, spec uses incoming values. --plan replays a browser plan.\nOld-only items stay by default. --hold-conflicts skips ambiguous imports and retains old requests.\nOffline only. --lang remembers your choice in this directory.\n'
}
function main(args){
 const opt=new Map()
 for(let i=0;i<args.length;i++){
  const key=args[i]
  if(opt.has(key))fail('ARGS')
  if(['--help','--demo','--hold-conflicts','--report'].includes(key))opt.set(key,true)
  else if(['--spec','--base','--plan','--out','--lang','--strategy'].includes(key)&&args[i+1]&&!args[i+1].startsWith('--'))opt.set(key,args[++i])
  else fail('ARGS')
 }
 if(opt.has('--lang')){
  lang=opt.get('--lang')
  if(!['en','zh-CN'].includes(lang))fail('ARGS')
  try{
   if(fs.existsSync(pref)&&(!fs.lstatSync(pref).isFile()||fs.statSync(pref).nlink!==1))fail('WRITE')
   fs.writeFileSync(pref,lang,{flag:fs.existsSync(pref)?'w':'wx'})
  }catch{console.error(lang==='en'?'Language applies to this run only.':'本次语言选择仅在当前运行生效。')}
 }
 if(!args.length||opt.has('--help')||opt.size===1&&opt.has('--lang'))return process.stdout.write(help())
 if(opt.has('--demo')===opt.has('--spec')||opt.has('--demo')&&opt.has('--base')||opt.has('--plan')&&opt.has('--strategy'))fail('ARGS')
 const {spec,base}=opt.has('--demo')?demo(engine):{spec:read(opt.get('--spec')),base:opt.has('--base')?read(opt.get('--base')):undefined}
 const plan=opt.has('--plan')?read(opt.get('--plan')):{strategy:opt.get('--strategy')||'smart'}
 if(!plan||typeof plan!=='object'||Array.isArray(plan))fail('PLAN')
 if(opt.has('--hold-conflicts'))plan.hold=true
 const result=engine.review(spec,base,plan)
 if(!result.collection&&!opt.has('--report'))fail('CONFLICT')
 const output=engine.print(opt.has('--report')?{conflicts:result.conflicts,rows:result.rows}:result.collection)
 if(opt.has('--out')){
  try{fs.writeFileSync(opt.get('--out'),output,{flag:'wx'})}catch{fail('WRITE')}
 }else process.stdout.write(output)
}
try{main(process.argv.slice(2))}catch(error){console.error(message(error.message,lang));process.exitCode=1}
