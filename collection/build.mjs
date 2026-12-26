/**
 * Rebuild Open.html in an extracted copy of the matching offline collection.
 * No downloads, project code execution or writes to the original files.
 * Node.js 20 or newer. No external dependencies.
 */
import {readFileSync, writeFileSync, realpathSync, lstatSync} from 'node:fs';
import {join, resolve, sep} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const load = name => readFileSync(new URL('./'+name,import.meta.url),'utf8').replaceAll('\r\n','\n');
const records = JSON.parse(load('apps.json'));
const {rows,groups} = records;
const digest = b => createHash('sha256').update(b).digest('hex');
if (!process.argv[2]) throw new Error('Supply the folder containing Open.html as the first argument.');
const root = realpathSync(resolve(process.argv[2]));
function verify(file, sha) {
 const p=join(root,file);
 assert(realpathSync(p).startsWith(root+sep) && lstatSync(p).isFile(),'Invalid collection member '+file);
 const b=readFileSync(p);
 assert(b.length>0);
 if(sha) assert.equal(digest(b),sha,'File changed: '+file);
 return b;
}
assert.deepEqual(rows.map(t=>t.number), Array.from({length:50},(_,i)=>i+1));
assert.equal(new Set(rows.map(t=>t.id)).size, rows.length);
for (const t of rows) {
 assert.match(t.id,/^LX[A-Za-z0-9]+$/);
 assert.match(t.group,/^[a-z]+$/);
 assert(Object.hasOwn(groups,t.group));
 assert.equal(t.target,t.id+(t.win?'.exe':'.html'));
 const dir = t.group+'/'+t.id+'/';
 verify(dir+t.target,t.sha);
 verify(dir+'Preview.png',t.preview);
 for (const name of ['LICENSE','Guide.txt','Guide.zh-CN.txt','icon.svg',t.id+'-Source.zip']) verify(dir+name);
}
const result = load('template.html')
 .replace('@@RECORDS@@',()=>JSON.stringify(records).replaceAll('<','\\u003c'))
 .replace('@@LOGIC@@',()=>load('library.js'));
const existing = verify('Open.html');
assert.equal(digest(result),digest(existing),'The launcher differs from the extracted version.');
if (process.argv[3]) writeFileSync(resolve(process.argv[3]),result,{flag:'wx'});
console.log('Verified',rows.length,'tools. Open.html SHA-256',digest(result));
