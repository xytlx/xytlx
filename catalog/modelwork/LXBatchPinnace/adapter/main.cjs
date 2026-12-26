#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const B=require('./core.cjs');
const pref=path.join(__dirname,'.lx-language');
let zh=false;
try {zh=fs.lstatSync(pref).isFile()&&fs.statSync(pref).size<16&&fs.readFileSync(pref,'utf8').trim()==='zh-CN';} catch {}
const say=(en,cn)=>zh?cn:en;
function language(value) {
  if(!['en','zh-CN'].includes(value)) {zh=false;B.fail('args');}
  zh=value==='zh-CN';
  try {
    if(fs.existsSync(pref)) {
      const stat=fs.lstatSync(pref);
      if(!stat.isFile()||stat.nlink!==1||stat.size>32) throw Error();
    }
    fs.writeFileSync(pref,value,{flag:fs.existsSync(pref)?'w':'wx'});
  } catch {console.error(say('Language is set for this run only.','本次切换有效，无法保存语言偏好。'));}
}
function read(file) {
  if(!fs.statSync(file).isFile()) B.fail('io');
  try {return new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(file));}
  catch {B.fail('input');}
}
function save(folder,files) {
  if(!folder) B.fail('args');
  fs.mkdirSync(folder);
  for(const [name,text] of Object.entries(files)) fs.writeFileSync(path.join(folder,name),text,{flag:'wx'});
}
function main(args) {
  const flags=Object.create(null), pos=[],retry=[];
  for(let i=0;i<args.length;i++) {
    const arg=args[i];
    if(arg.startsWith('--retry=')&&arg.length>8) {retry.push(arg.slice(8));continue;}
    if(arg==='--help'){pos.push(arg);continue;}
    if(!arg.startsWith('--')) {pos.push(arg);continue;}
    const k=arg.slice(2), v=args[++i];
    if(!v||v.startsWith('--')||Object.hasOwn(flags,k)) B.fail('args');
    if(k==='retry') retry.push(v);
    else if(k==='lang') language(v);
    else flags[k]=v;
  }
  const [cmd,file,...others]=pos;
  if(!cmd||cmd==='--help'||cmd==='help') {
    console.log(say('LXBatchPinnace · Usage (local files only)','LXBatchPinnace · 用法（仅处理本地文件）')+
      '\n  node main.cjs preview data.csv --model MODEL --text prompt [--id id]'+
      '\n  node main.cjs build data.jsonl --model MODEL --text prompt --out pack'+
      '\n  node main.cjs match pack/map.json output.jsonl [errors.jsonl ...] --out report [--retry ID ...]'+
      '\n  --lang en|zh-CN    '+say('Remember this choice beside the program','在程序旁记住语言选择')+
      '\n  --id FIELD         '+say('Omit to generate row IDs','省略时按行自动编号')+
      '\n  --endpoint chat|responses    --limit 50000    --bytes 200000000'+
      '\n'+say('Use UTF-8 CSV or JSONL. Choose a new folder. Repeat --retry ID for each failed ID.',
        '使用 UTF-8 CSV 或 JSONL。输出到新目录，每个失败编号分别指定一次 --retry ID。'));
    return;
  }
  if(!file) B.fail('args');
  if(cmd==='match') {
    if(!others.length||Object.keys(flags).some(k=>k!=='out')||!flags.out) B.fail('args');
    const batch=B.restore(read(file)),m=B.match(batch,others.map(read));
    const files=B.reports(m);
    if(retry.length) Object.assign(files,B.pack(B.retry(batch,m,retry),true));
    save(flags.out,files);
    console.log(say('Success / failed / missing / duplicate IDs / unknown IDs / invalid lines / retries',
      '成功 / 失败 / 缺失 / 重复编号 / 未知编号 / 坏行 / 重试'),
      [m.rows.filter(r=>r.status==='success').length,m.rows.filter(r=>r.status==='failed').length,
        m.missing.length,m.duplicates.length,m.unknown.length,m.invalid.length,retry.length].join(' / '));
    return;
  }
  const allowed=['model','text','id','endpoint','limit','bytes'];
  if(cmd==='build') allowed.push('out');
  if(!['preview','build'].includes(cmd)||retry.length||others.length||Object.keys(flags).some(k=>!allowed.includes(k))) B.fail('args');
  for(const k of ['bytes','limit']) if(k in flags) {
    if(!/^\d+$/.test(flags[k])) B.fail('caps');
    flags[k]=Number(flags[k]);
  }
  const b=B.prepare(B.parse(read(file),path.extname(file).slice(1).toLowerCase()),flags);
  if(cmd==='preview') for(const p of b.parts) process.stdout.write(p.data);
  else save(flags.out,B.pack(b));
  console.error(say('Requests / parts / bytes','请求 / 分包 / 字节'),[b.rows.length,b.parts.length,b.total].join(' / '));
}
try {main(process.argv.slice(2));}
catch(e) {console.error(B.message(e,zh?'zh-CN':'en'));process.exitCode=1;}
