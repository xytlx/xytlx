'use strict';

// The browser build uses this same module inside a local closure.
const limits = Object.freeze({files:80, fileBytes:131072, bytes:524288, lines:10000, edges:2048, depth:32});
const encoder = new TextEncoder();
const bytes = s => encoder.encode(s).length;
const record = v => v !== null && typeof v==='object' && !Array.isArray(v) &&
  [Object.prototype,null].includes(Object.getPrototypeOf(v));

function reject(code,target='',trace=[]){
  throw Object.assign(new Error(code),{code,target:String(target).slice(0,240),trace:trace.slice()});
}

// Keys are canonical. Only references may use . and .. within the virtual root.
function pathFor(raw, from='', trace=[]){
  const invalid=()=>reject('path',raw,trace);
  if(!raw || raw.length>240 || !/\.(md|markdown|txt)$/i.test(raw)) invalid();
  const dir=from ? from.split('/').slice(0,-1) : [];
  for(const part of raw.split('/')){
    if(from && part==='.') continue;
    if(from && part==='..' && dir.length){ dir.pop(); continue; }
    if(!/^[\p{L}\p{N}\p{M}_ .()-]+$/u.test(part) || /[. ]$|^ /.test(part) ||
       /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)) invalid();
    dir.push(part);
  }
  const result=dir.join('/');
  if(result.length>240) invalid();
  return result;
}

function validate(files){
  if(!record(files)) reject('input');
  const keys=Object.keys(files);
  if(!keys.length) reject('input');
  if(keys.length>limits.files) reject('limit');
  let total=0;
  const unique=new Map();
  for(const file of keys){
    pathFor(file);
    const key=file.normalize('NFC').toLowerCase();
    if(unique.has(key)) reject('conflict',file);
    unique.set(key,file);
    const text=files[file];
    if(typeof text!=='string'|| /[\0\uD800-\uDFFF]/u.test(text)) reject('input',file);
    const size=bytes(text);
    total+=size;
    if(size>limits.fileBytes || total>limits.bytes ||
       (text.match(/\r\n?|\n/g)||[]).length+Number(!!text&&!/[\r\n]$/.test(text))>limits.lines) reject('limit',file);
  }
}

function parse(text){
  const src=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const lines=src.split('\n');
  if(lines.at(-1)==='') lines.pop();
  let fence='';
  return lines.map((value,i)=>{
    const row={line:i+1,value,literal:!!fence};
    if(fence){
      const close=/^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(value);
      if(close && close[1][0]===fence[0] && close[1].length>=fence.length) fence='';
      return row;
    }
    const open=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(value);
    if(open && (open[1][0]==='~' || !open[2].includes('`'))){
      fence=open[1];
      row.literal=true;
    }else if(/^ {0,3}!include(?:[ \t]|$)/.test(value)){
      const match=/^ {0,3}!include[ \t]+"([^"]+)"[ \t]*$/.exec(value);
      row.ref=match ? match[1] : null;
    }
    return row;
  });
}

function resolve(input){
  if(!record(input) || Object.keys(input).some(k=>!['files','entry','policy'].includes(k))) reject('input');
  const {files,entry,policy='once'}=input;
  if(typeof entry!=='string'||!['once','repeat','error'].includes(policy)) reject('input');
  validate(files);
  pathFor(entry);
  if(!Object.hasOwn(files,entry)) reject('missing',entry);
  const edges=[], ranges=[], output=[], trace=[];
  const active=new Set(), seen=new Set(), parsed=new Map();
  let size=0;

  function visit(file,via){
    if(active.size>=limits.depth) reject('limit',file,trace);
    seen.add(file);
    active.add(file);
    if(!parsed.has(file)) parsed.set(file,parse(files[file]));
    for(const {value,line,ref} of parsed.get(file)){
      if(ref!==undefined){
        trace.push({file,line});
        if(ref===null) reject('syntax',file,trace);
        const to=pathFor(ref,file,trace);
        if(!Object.hasOwn(files,to)) reject('missing',to,trace);
        if(active.has(to)) reject('cycle',to,trace);
        if(seen.has(to)&&policy==='error') reject('duplicate',to,trace);
        if(edges.length>=limits.edges) reject('limit',to,trace);
        const skip=seen.has(to)&&policy==='once';
        const edge={id:edges.length+1,parent:via,from:file,line,to,status:skip?'skipped':'included'};
        edges.push(edge);
        if(!skip) visit(to,edge.id);
        trace.pop();
        continue;
      }
      size+=bytes(value)+Number(output.length>0);
      if(output.length>=limits.lines||size>limits.bytes) reject('limit',file,trace);
      const n=output.push(value);
      const prev=ranges.at(-1);
      if(prev && prev.via===via && prev.source[1]+1===line){
        prev.source[1]=line;
        prev.output[1]=n;
      }else ranges.push({file,via,source:[line,line],output:[n,n]});
    }
    active.delete(file);
  }
  visit(entry,0);
  const tail=output.length && /[\r\n]$/.test(files[entry]) ? '\n' : '';
  if(size+tail.length>limits.bytes) reject('limit',entry);
  return {markdown:output.join('\n')+tail,map:{entry,policy,lines:output.length,ranges,edges}};
}
module.exports={resolve,validate,parse,limits};
