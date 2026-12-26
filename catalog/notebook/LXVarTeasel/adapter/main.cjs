'use strict';
const fs = require('node:fs');
const {limit,parse,compare} = require('./core.cjs');

function read(file) {
  const info = fs.statSync(file);
  if (!info.isFile() || info.size > limit) throw Error('file');
  const fd = fs.openSync(file,'r');
  try {
    const data = Buffer.alloc(info.size+1);
    let pos=0;
    while (pos < data.length) {
      const n=fs.readSync(fd,data,pos,data.length-pos,null);
      if (!n) break;
      pos+=n;
    }
    if (pos!==info.size) throw Error('changed');
    return parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,pos)));
  } finally { fs.closeSync(fd); }
}

const args = process.argv.slice(2);
const lang = args[0] === '--lang' ? args.splice(0,2)[1] : 'en';
const zh = lang === 'zh-CN';
const usage = (zh ? '用法' : 'Usage') + '  node main.cjs [--lang en|zh-CN] A.json B.json\n' +
  (zh ? '比较两份快照。标准输出为全部差异 JSON，摘要写入标准错误。每份最多 8 MiB、10000 项。' :
    'Compare two snapshots. All changes go to stdout as JSON and a summary to stderr. Up to 8 MiB and 10000 entries each.');
if ((zh || lang==='en') && args.length===1 && args[0]==='--help') {
  console.log(usage);
} else if ((!zh && lang!=='en') || args.length!==2 || args.some(s=>s.startsWith('--'))) {
  console.error(usage);
  process.exitCode=2;
} else {
  let side='A';
  try {
    const a=read(args[0]);
    side='B';
    const b=read(args[1]);
    const result=compare(a,b);
    const {changed,added,removed,same}=result.counts;
    const skipped=result.skipped.join('/');
    console.log(JSON.stringify(result));
    console.error(zh ? '变化 '+changed+' · 新增 '+added+' · 移除 '+removed+' · 相同 '+same+' · 跳过 A/B '+skipped :
      'Changed '+changed+' · Added '+added+' · Removed '+removed+' · Same '+same+' · Skipped A/B '+skipped);
  } catch {
    console.error(side+(zh ? ' 文件无法读取或格式无效。请选择 snapshot.py 生成的 UTF-8 JSON，最多 8 MiB、10000 项。' :
      ' is unreadable or invalid. Choose UTF-8 JSON from snapshot.py, up to 8 MiB and 10000 entries.'));
    process.exitCode=1;
  }
}
