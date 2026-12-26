#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {compose,query,compare,message}=require('./core.cjs');
const args=process.argv.slice(2);
let lang='en';
if(args[0]==='--lang'){
  args.shift();
  if(args.shift()==='zh-CN')lang='zh-CN';
}
const tr=(en,zh)=>lang==='zh-CN'?zh:en;
const help=tr(
  'Usage: node main.cjs [--lang en|zh-CN] COMMAND\n'+
  '  compose FILE...           Write one .editorconfig to stdout\n'+
  '  query PATH FILE...        Show effective keys and source lines as JSON\n'+
  '  compare A B FILE...       Compare two relative paths as JSON\n'+
  '  check PATH KEY=VALUE... -- FILE...   Assert expected keys (unset means absent)\n'+
  'Use local UTF-8 .editorconfig files in order. Later matches win.\n'+
  'Use / in paths. No directory search. Exit 0 OK, 1 differences, 2 invalid input.',
  '用法：node main.cjs [--lang en|zh-CN] 命令\n'+
  '  compose 文件...             向标准输出写入一份 .editorconfig\n'+
  '  query 路径 文件...          输出生效字段和来源行的 JSON\n'+
  '  compare 路径A 路径B 文件... 对照两个相对路径，输出 JSON\n'+
  '  check 路径 键=值... -- 文件... 校验预期值（unset 表示该键应缺失）\n'+
  '按顺序指定本地 UTF-8 .editorconfig 文件，后匹配者优先。\n'+
  '路径使用 /，不扫描目录。退出码 0 成功，1 存在差异，2 输入错误。');
function reject(en,zh){throw new Error(tr(en,zh));}
let bytes=0;
function read(file,i) {
  const name=path.basename(file);
  if(!/\.editorconfig$/i.test(name)||/^[\\/]{2}|^[a-z][\w+.-]*:\/\//i.test(file)||
    /[\0-\x1f]/.test(file)||file.replace(/^[a-z]:[\\/]/i,'').includes(':'))
    reject('Use a local file ending in .editorconfig.','请使用以 .editorconfig 结尾的本地文件。');
  try{
    const s=fs.lstatSync(file);
    if(!s.isFile()||(bytes+=s.size)>524288)throw new Error();
    return {name,text:new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(file))};
  }catch{
    reject('Cannot read fragment '+(i+1)+'. Check file type, UTF-8 and size (512 KiB total).',
      '无法读取片段 '+(i+1)+'。请检查文件类型、UTF-8 编码及大小（共 512 KiB）。');
  }
}
function main(){
  const cmd=args.shift();
  if(!cmd||cmd==='--help'||cmd==='-h'){console.log(help);return;}
  if(!['compose','compare','query','check'].includes(cmd))throw new Error(help);
  const a=cmd!=='compose'?args.shift():null,b=cmd==='compare'?args.shift():null;
  const expectations=new Map();
  if(cmd==='check'){
    const end=args.indexOf('--');
    if(end<1)throw new Error(help);
    for(const arg of args.splice(0,end)){
      const n=arg.indexOf('='),k=arg.slice(0,n).trim().toLowerCase(),v=arg.slice(n+1);
      if(n<=0||!k||expectations.has(k))throw new Error(help);
      expectations.set(k,v==='unset'?null:v);
    }
    args.shift();
  }
  if(!args.length||args.length>64)throw new Error(help);
  const doc=compose(args.map(read));
  if(doc.notes.length){
    const n=doc.notes[0];
    console.error(n.source+':'+n.line+' '+tr('Custom properties retained, first key ','已保留自定义字段，首个键为 ')+n.key);
  }
  if(cmd==='compose'){
    if(doc.roots.length>1)console.error(tr('Multiple roots, last wins.','多条 root 声明，末条优先。'));
    process.stdout.write(doc.text);
    return;
  }
  let report;
  if(cmd==='check'){
    const r=query(doc,a);
    report=[];
    for(const [key,expected] of expectations){
      const actual=key==='root'?String(r.root):(r.values[key]??null);
      if(expected!==actual)report.push({key,expected,actual});
    }
  }else report=cmd==='query'?query(doc,a):compare(doc,a,b);
  console.log(JSON.stringify(report,null,2));
  if(cmd!=='query'&&report.length)process.exitCode=1;
}
try{main();}catch(e){
  console.error((e.source?e.source+':'+(e.line||1)+' ':'')+message(e,lang));
  process.exitCode=2;
}
