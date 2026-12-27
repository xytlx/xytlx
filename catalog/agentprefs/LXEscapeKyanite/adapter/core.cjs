'use strict';

// Shared by the standalone page and the stdio adapter. No I/O.
const Kyanite = (() => {
  const limit = 32768;
  const high = n => n >= 0xd800 && n <= 0xdbff;
  const low = n => n >= 0xdc00 && n <= 0xdfff;
  const code = c => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');

  function location(text, offset) {
    const lines = text.slice(0,offset).split(/\r\n?|\n/);
    return {line:lines.length, column:[...lines.at(-1)].length+1};
  }

  function fail(reason, text, offset) {
    throw Object.assign(new SyntaxError(reason),{reason,offset,...location(text,offset)});
  }

  // Read one UTF-16 unit, retaining the pre-decoding cursor. Pair units before
  // exposing a point, even when their original spellings have different widths.
  function parse(source) {
    if (typeof source !== 'string') fail('type','',0);
    if (source.length > limit) fail('size',source,limit);
    let i=0;
    const strings=[];
    const error=(why,at=i)=>fail(why,source,at);
    const space=()=>{while (i<source.length && ' \t\r\n'.includes(source[i])) i++;};
    const short={'"':'"', '\\':'\\', '/':'/', b:'\b', f:'\f', n:'\n', r:'\r', t:'\t'};
    function unit(){
      const c=source[i++];
      if(c.charCodeAt(0)<32) error('control',i-1);
      if(c!=='\\') return c;
      if(i>=source.length) error('cut');
      const e=source[i++];
      if(e!=='u'){
        if(!Object.hasOwn(short,e)) error('escape',i-1);
        return short[e];
      }
      const start=i;
      for(let k=0;k<4;k++,i++){
        if(i===source.length) error('cut');
        if(!/[A-Fa-f0-9]/.test(source[i])) error('hex');
      }
      return String.fromCharCode(parseInt(source.slice(start,i),16));
    }

    function string(path){
      const start=i++;
      let value='',line=1,column=1,prev='';
      const points=[];
      while(i<source.length && source[i]!=='"'){
        const from=i;
        let char=unit();
        if(high(char.charCodeAt(0))){
          if(i===source.length || source[i]==='"') error('pair',from);
          const next=unit();
          if(!low(next.charCodeAt(0))) error('pair',from);
          char+=next;
        } else if(low(char.charCodeAt(0))) error('pair',from);
        if(path!==undefined) points.push({char,code:code(char),start:from,end:i,line,column});
        if(char==='\n' || char==='\r'){
          if(char!=='\n'||prev!=='\r') line++;
          column=1;
        }else column++;
        prev=char;
        value+=char;
      }
      if(i===source.length) error('cut');
      i++;
      if(path!==undefined){
        if(strings.length>=512) error('many',start);
        strings.push({index:strings.length,path,start,end:i,raw:source.slice(start,i),
          value,points,tail:{line,column},source});
      }
      return value;
    }

    const simple=/(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y;
    function value(path,depth){
      space();
      if(depth>40) error('deep');
      if(path.length>2048) error('path');
      if(i===source.length) error('cut');
      const c=source[i];
      if(c==='"') return string(path);
      if(c!=='{' && c!=='['){
        simple.lastIndex=i;
        if(!simple.test(source)) error('value');
        i=simple.lastIndex;
        return;
      }
      const object=c==='{', end=object?'}':']', seen=new Set();
      i++; space();
      if(source[i]===end){i++;return;}
      let count=0;
      while(true){
        space();
        if(i>=source.length) error('cut');
        let part=String(count++);
        if(object){
          if(source[i]!=='"') error('key');
          const start=i;
          const key=string();
          if(seen.has(key)) error('duplicate',start);
          seen.add(key);
          part=key.replaceAll('~','~0').replaceAll('/','~1');
          space();
          if(source[i]!==':') error('colon');
          i++;
        }
        value(path+'/'+part,depth+1);
        space();
        if(source[i]===end){i++;return;}
        if(i>=source.length) error('cut');
        if(source[i]!==',') error('separator');
        i++;
      }
    }
    value('',0);
    space();
    if(i!==source.length) error('extra');
    return strings;
  }

  // Trim exact edges before alignment. Bound both the table and UI work.
  function diff(node, expected){
    if(typeof expected!=='string') fail('type','',0);
    if(expected.length>limit) fail('size',expected,limit);
    const a=node.points, b=[];
    let offset=0;
    for(const char of expected){
      if(char.length===1 && (high(char.charCodeAt(0))||low(char.charCodeAt(0)))) fail('pair',expected,offset);
      b.push({char,code:code(char),start:offset,end:offset+char.length});
      offset+=char.length;
    }
    let i=0,j=0,m=a.length,n=b.length,first=null,mode='aligned';
    const rows=[], changes=[];
    function push(useA,useB){
      const actual=useA?a[i]:null, target=useB?b[j]:null;
      const changed=actual?.char!==target?.char;
      const anchor=a[i]||node.tail;
      const start=anchor.start??node.end-1;
      const row={actual,expected:target,changed,start,end:actual?.end??start,
        line:anchor.line,column:anchor.column,index:i,expectedIndex:j};
      if(changed){
        if(!first){
          const p=location(node.source,start);
          first={...row,sourceLine:p.line,sourceColumn:p.column};
        }
        changes.push(rows.length);
      }
      rows.push(row);
      if(useA)i++;
      if(useB)j++;
    }
    while(i<m&&j<n&&a[i].char===b[j].char) push(true,true);
    while(m>i&&n>j&&a[m-1].char===b[n-1].char){m--;n--;}
    const width=n-j+1, height=m-i+1, base=i;
    if(width*height>250000){
      mode='position';
      while(i<m||j<n) push(i<m,j<n);
    }else{
      const table=new Uint16Array(width*height);
      for(let x=height-1;x>=0;x--) for(let y=width-1;y>=0;y--){
        const k=x*width+y;
        table[k]=x===height-1 ? width-1-y : y===width-1 ? height-1-x :
          a[base+x].char===b[base+y].char ? table[k+width+1] :
          1+Math.min(table[k+width+1],table[k+width],table[k+1]);
      }
      while(i<m||j<n){
        const k=(i-base)*width+j-base;
        if(i<m&&j<n&&(a[i].char===b[j].char||table[k]===1+table[k+width+1])) push(true,true);
        else if(i<m&&(j===n||table[k]===1+table[k+width])) push(true,false);
        else push(false,true);
      }
    }
    while(i<a.length) push(true,true);
    return {first,rows,changes,count:changes.length,mode};
  }

  function options(node){
    const matches=[];
    const escape=/\\(?:u[dD][89aAbB][\da-fA-F]{2}\\u[dD][c-fC-F][\da-fA-F]{2}|u[\da-fA-F]{4}|["\\/bfnrt])/gu;
    let last=0, index=0;
    for(const match of node.value.matchAll(escape)){
      index+=[...node.value.slice(last,match.index)].length;
      const before=match[0],after=JSON.parse('"'+before+'"');
      last=match.index+before.length;
      const start=node.points[index].start;
      const from=index;
      index+=before.length;
      if(after.length===1&&(high(after.charCodeAt(0))||low(after.charCodeAt(0)))) continue;
      matches.push({index:from,start,end:node.points[index-1].end,before,after});
    }
    return matches;
  }

  function apply(source,candidate){
    const item=parse(source).find(x=>x.start<candidate.start && x.end>candidate.end);
    if(!item || !options(item).some(x=>Object.keys(x).every(k=>x[k]===candidate[k]))) throw new Error('stale');
    const changed=source.slice(0,candidate.start)+JSON.stringify(candidate.after).slice(1,-1)+source.slice(candidate.end);
    parse(changed);
    return changed;
  }
  return {parse,diff,options,apply,location,code,limit};
})();
if(typeof module!=='undefined') module.exports=Kyanite;
