'use strict';
const path = require('node:path');
const fs = require('node:fs/promises');
const limit = 1024 * 1024;
const windows = process.platform === 'win32';
const key = s => windows ? s.toLowerCase() : s;

function check(condition, message = 'invalid') {
  if (!condition) throw new Error(message);
}
function text(s, n = 80) {
  return typeof s === 'string' && s.length <= n && s.trim() === s &&
    !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(s);
}
function segment(s) {
  return text(s,255) && s.length && !/[. ]$|[<>:"/\\|?*]/.test(s) &&
    !/^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]|conin\$|conout\$) *(?:\.|$)/i.test(s);
}
function local(file) {
  check(typeof file === 'string' && file.length <= 4096 &&
    path.isAbsolute(file) && !/^[\\/]{2}/.test(file) &&
    (!windows || /^[a-z]:\\/i.test(file)) && path.normalize(file) === file, 'unsafe');
  const root = path.parse(file).root;
  check(file === root || file.slice(root.length).split(path.sep).every(segment), 'unsafe');
  return file;
}
function relative(root, file) {
  const name = path.relative(root,file);
  return name && !path.isAbsolute(name) && name !== '..' && !name.startsWith('..'+path.sep) ? name : '';
}

// Inspect each component before descending. Reject junctions and symlinks even
// when they happen to remain inside a previously approved directory.
async function inspect(file, folder = false) {
  let current = path.parse(local(file)).root;
  for (const part of file.slice(current.length).split(path.sep).filter(Boolean)) {
    current = path.join(current,part);
    const stat = await fs.lstat(current);
    check(!stat.isSymbolicLink(), 'link');
    check((current === file && !folder) ? stat.isFile() : stat.isDirectory(),'unsafe');
  }
  check(folder || current !== path.parse(file).root,'unsafe');
  return file;
}
async function read(file) {
  const handle = await fs.open(await inspect(file),'r');
  try {
    const stat = await handle.stat();
    check(stat.isFile() && stat.size <= limit,'size');
    const buffer = Buffer.alloc(stat.size);
    let pos=0;
    while (pos < buffer.length) {
      const {bytesRead} = await handle.read(buffer,pos,buffer.length-pos,pos);
      check(bytesRead);
      pos += bytesRead;
    }
    return new TextDecoder('utf8',{fatal:true}).decode(buffer);
  } finally { await handle.close(); }
}
async function writeNew(file,data) {
  check(/\.json$/i.test(local(file)), 'jsonOnly');
  await inspect(path.dirname(file), true);
  await fs.writeFile(file,data,{flag:'wx', mode:0o600});
}
function fields(obj, keys) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length && keys.every(k=>Object.hasOwn(obj,k)));
}
function list(items,max,min=0) {
  check(Array.isArray(items) && items.length >= min && items.length <= max);
}
function count(n,max=2147483647) {
  return Number.isSafeInteger(n) && n >= 0 && n <= max;
}
function views(items) {
  list(items,9);
  const columns = new Set();
  for (const v of items) {
    fields(v,['column','top','selections']);
    check(count(v.column,9) && v.column && !columns.has(v.column) && count(v.top));
    columns.add(v.column);
    list(v.selections,500,1);
    for (const s of v.selections) {
      list(s,4,4);
      check(s.every(n=>count(n)));
    }
  }
  return items;
}
function validate(rows) {
  list(rows,500);
  const seen = new Set();
  for (const row of rows) {
    fields(row,['file','group','views']);
    const k=key(local(row.file));
    check(!seen.has(k),'duplicate');
    seen.add(k);
    check(text(row.group));
    views(row.views);
  }
  return rows;
}
function state(value) {
  fields(value,['index','sets']);
  list(value.sets,40,1);
  check(count(value.index,value.sets.length-1));
  for (const set of value.sets) {
    fields(set,['name','rows']);
    check(text(set.name));
    validate(set.rows);
  }
  return value;
}

function groups(rows) {
  return [...new Set(rows.map(r=>r.group))];
}
function ordered(rows,names=groups(rows)) {
  return names.flatMap(name=>rows.filter(r=>r.group===name));
}
function add(rows,files,name) {
  const seen=new Set(rows.map(r=>key(r.file)));
  const result=rows.slice();
  for (const file of files) {
    if (!seen.has(key(file))) result.push({file, group:name, views:[]});
    seen.add(key(file));
  }
  check(result.length<=500,'capacity');
  return ordered(validate(result));
}
function shift(items,i,delta) {
  const j=i+delta;
  if (i >= 0 && j >= 0 && j < items.length) [items[i],items[j]]=[items[j],items[i]];
  return items;
}
function moveGroup(rows,name,delta) {
  const names=groups(rows);
  return ordered(rows,shift(names,names.indexOf(name),delta));
}
function move(rows,file,delta) {
  const i=rows.findIndex(r=>r.file===file);
  return rows[i+delta]?.group===rows[i]?.group ? shift(rows.slice(),i,delta) : rows;
}
function group(rows,file,name) {
  const target=rows.find(r=>r.file===file);
  check(target && text(name));
  if (target.group===name) return rows;
  return ordered([...rows.filter(r=>r!==target),{...target,group:name}]);
}
function redirect(rows,from,to) {
  return validate(rows.map(r=>r.file===from ? {...r,file:to} : r));
}
function remap(rows,from,to) {
  local(from); local(to);
  return validate(rows.map(row=>{
    const sub=relative(from,row.file);
    return sub ? {...row,file:path.join(to,sub)} : row;
  }));
}

// A root label is only a hint. The importer must supply every absolute root.
function parse(json) {
  check(Buffer.byteLength(json)<=limit,'size');
  const data=JSON.parse(json);
  fields(data,['version','name','roots','rows']);
  check(data.version===1 && text(data.name));
  list(data.roots,500,1);
  check(data.roots.every(segment));
  list(data.rows,500,1);
  const seen=new Set(), used=new Set();
  for (const row of data.rows) {
    fields(row,['root','path','group','views']);
    check(count(row.root,data.roots.length-1) && text(row.path,4096) &&
      row.path.split('/').every(segment) && text(row.group));
    views(row.views);
    const id=row.root+'/'+key(row.path);
    check(!seen.has(id),'duplicate');
    seen.add(id);
    used.add(row.root);
  }
  check(used.size===data.roots.length);
  return data;
}
function encode(set,folders) {
  const bases=[];
  const rows=validate(set.rows).map(({file,group,views})=>{
    const base=folders.filter(f=>relative(f,file)).sort((a,b)=>b.length-a.length)[0] || path.dirname(file);
    let root=bases.findIndex(b=>key(b)===key(base));
    if (root<0) root=bases.push(base)-1;
    return {root,path:relative(base,file).split(path.sep).join('/'),group,views};
  });
  const roots=bases.map((b,i)=>path.basename(b)||'Root '+(i+1));
  const json=JSON.stringify({version:1,name:set.name,roots,rows},null,2)+'\n';
  parse(json);
  return json;
}
function bind(manifest,folders) {
  check(folders.length===manifest.roots.length);
  const rows=manifest.rows.map(row=>{
    const folder=local(folders[row.root]);
    const file=local(path.join(folder,...row.path.split('/')));
    check(relative(folder,file),'unsafe');
    return {file,group:row.group,views:row.views};
  });
  return {name:manifest.name,rows:ordered(validate(rows))};
}

function language(value) { return value==='zh-CN' ? value : 'en'; }
function load(storage,id,defaultValue,onFailure) {
  try { return storage.get(id) ?? defaultValue; }
  catch { onFailure(); return defaultValue; }
}
async function persist(storage,id,value) {
  try { await storage.update(id,value); return true; }
  catch { return false; }
}

module.exports = { key, text, local, relative, inspect, read, writeNew, views, state,
  groups, ordered, add, moveGroup, move, group, redirect, remap, parse, encode, bind,
  language, load, persist };
