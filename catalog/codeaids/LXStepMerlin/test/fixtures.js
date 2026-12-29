'use strict';
// Standalone oracle. Deliberately independent of the extension and its parser.
const fs = require('node:fs');
const path = require('node:path');
if (!process.argv[2]) throw Error('Pass a new output directory.');
const root = path.resolve(process.argv[2]);
fs.mkdirSync(root);
const original = [], result = [];
for (let i = 1; i <= 10000; i++) {
  const indent = ['', '\t', '  ', ' \t'][i % 4];
  const id = 'S' + String(i).padStart(5,'0');
  const tag = ['Orion','岩芯🌊','Delta','岩芯🌊','Nova','Aster','Helix'][i % 7];
  const val = i % 13 === 0 ? tag : (i * 0.17 + 5).toFixed(2);
  let raw;
  if (i % 37 === 0) raw = '';
  else if (i % 11 === 0) raw = indent + 'LOG:' + id + '|' + tag;
  else if (i % 17 === 0) raw = indent + 'LOG:' + id + '||' + val;
  else if (i % 19 === 0) raw = indent + 'BAD:' + id + '|' + tag + '|' + val;
  if (raw === undefined) {
    original.push(indent + 'LOG:' + [id,tag,val].join('|'));
    result.push(indent + [tag,id,val].join('\t'));
  } else {
    original.push(raw);
    result.push(raw);
  }
}
for (const [suffix, eol] of [['LF','\n'],['CRLF','\r\n']]) {
  for (const file of ['input','before','after']) {
    const sample = file === 'input' ? 'LOG:oak|ash|elm' : 'ash\toak\telm';
    const rows = file === 'after' ? result : original;
    fs.writeFileSync(path.join(root, file + '-' + suffix + '.txt'), [sample,...rows,'OUTSIDE'].join(eol));
  }
}
