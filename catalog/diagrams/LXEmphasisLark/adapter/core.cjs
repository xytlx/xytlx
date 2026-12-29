'use strict';

// One renderer for the offline page and the stdio service.
const colors = {teal:'#39D4C3', violet:'#AB8AFB', blue:'#65ADFF', green:'#6AD997'};
const segmenter = new Intl.Segmenter('en',{granularity:'grapheme'});
const graphemes = s => Array.from(segmenter.segment(s), x => x.segment);
const valid = (ok,code='format') => { if (!ok) throw new Error(code) };
const object = (v,keys) => valid(v && typeof v==='object' && !Array.isArray(v)
  && Object.keys(v).every(k=>keys.includes(k)));
const string = (s,max) => typeof s==='string' && s.length<=max*2 && [...s].length<=max
  && s.trim().length>0 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff\ud800-\udfff]/u.test(s);
const integer = (n,lo,hi) => Number.isInteger(n) && n>=lo && n<=hi;
const escapeXML = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const round = n => Math.round(n*100)/100;

function normalize(data) {
  object(data,['text','marks','width','size','leading','face','paper']);
  const {text,marks=[],width=760,size=32,leading=1.65,face='serif',paper='white'}=data;
  valid(string(text,8000),'text');
  valid(Array.isArray(marks) && marks.length<=64,'marks');
  valid(integer(width,240,1800) && integer(size,14,64) && Number.isFinite(leading)
    && leading>=1.2 && leading<=2.4 && ['serif','sans','mono'].includes(face)
    && ['white','clear'].includes(paper),'layout');
  const rules=marks.map(m=>{
    object(m,['phrase','occurrence','start','end','color']);
    const {color='teal',phrase,occurrence,start,end}=m;
    valid(typeof color==='string' && Object.hasOwn(colors,color));
    if (Object.hasOwn(m,'phrase')) {
      valid(string(phrase,500) && start===undefined && end===undefined,'phrase');
      valid(occurrence===undefined || integer(occurrence,1,8000),'ordinal');
      return occurrence===undefined ? {phrase,color} : {phrase,occurrence,color};
    }
    valid(occurrence===undefined && integer(start,1,8000) && integer(end,start,8000),'range');
    return {start,end,color};
  });
  return {text,marks:rules,width,size,leading,face,paper};
}

// Match overlapping substrings at grapheme boundaries only. Difference arrays
// keep nested hits linear in the number of positions per rule.
function locate({text,marks},glyphs) {
  const boundary=new Map([[0,0]]);
  let offset=0;
  glyphs.forEach((s,i)=>boundary.set(offset+=s.length,i+1));
  const paint=new Int16Array(glyphs.length).fill(-1);
  const hits=new Int32Array(glyphs.length);
  const counts=marks.map((m,index)=>{
    const diff=new Int32Array(glyphs.length+1);
    let count=0;
    const hit=(a,b)=>{diff[a]++;diff[b]--;count++};
    if (m.phrase) {
      let n=0;
      for (let i=text.indexOf(m.phrase);i>=0;i=text.indexOf(m.phrase,i+1)){
        const a=boundary.get(i), b=boundary.get(i+m.phrase.length);
        if (a===undefined || b===undefined) continue;
        if (!m.occurrence || m.occurrence===++n) {
          hit(a,b);
          if(m.occurrence) break;
        }
      }
    } else if (m.end<=glyphs.length) hit(m.start-1,m.end);
    let active=0;
    for(let i=0;i<glyphs.length;i++){
      active+=diff[i];
      if(active){hits[i]+=active;paint[i]=index}
    }
    return count;
  });
  return {counts,paint,overlap:hits.filter(n=>n>1).length};
}

// Approximate advance widths in em. textLength fixes each run to its
// allocated span, including when a viewer substitutes a local typeface.
function advance(g,face) {
  if(g==='\t') return 4*advance(' ',face);
  if(/[\p{Script=Han}\p{Script=Kana}\p{Script=Hiragana}\p{Script=Hangul}\p{Extended_Pictographic}\u3000-\u303f\uff01-\uff60]/u.test(g)) return 1;
  if(face==='mono') return .60;
  const sans=face==='sans';
  if(g===' ') return .28;
  if("ijlIft.,:;!'|()[]".includes(g)) return .30;
  if('mwMW@%'.includes(g)) return .86;
  if(/[A-Z]/.test(g)) return .68;
  if(/[0-9]/.test(g)) return .56;
  if('rs-'.includes(g)) return .40;
  return sans ? .55 : .51;
}

function wrap(chars,widths,limit) {
  const lines=[];
  let start=0;
  const br=g=>/^[\r\n\u2028\u2029]/u.test(g);
  while(start<chars.length) {
    valid(lines.length<512,'lines');
    let i=start,total=0,soft=start;
    while (i<chars.length && !br(chars[i])) {
      if (total+widths[i]>limit && i>start) {
        if(soft>start) i=soft;
        break;
      }
      total+=widths[i++];
      const prev=chars[i-1],next=chars[i] || '';
      if (/[\s\-/]/u.test(prev) ||
          (/[\p{Script=Han}\p{Script=Kana}\p{Script=Hiragana}\p{Script=Hangul}\u3000-\u303f\uff01-\uff60]/u.test(prev+next)
          && !/[（《「“]/u.test(prev) && !/[，、。；：！？）》」”]/u.test(next))) soft=i;
    }
    lines.push([start,i]);
    start=i;
    if(i<chars.length && br(chars[i])) {
      start++;
      if(start===chars.length) lines.push([start,start]);
    }
  }
  valid(lines.length<=512,'lines');
  return lines;
}

function render(input) {
  const project=normalize(input);
  const {text,marks,width,size,leading,face,paper}=project;
  const chars=graphemes(text);
  const {counts,paint,overlap}=locate(project,chars);
  const pad=Math.min(48,Math.round(width*.065));
  const widths=chars.map(g=>Math.min(width-pad*2,advance(g,face)*size));
  const rows=wrap(chars,widths,width-pad*2);
  const step=size*leading, height=Math.ceil(2*pad+rows.length*step);
  const font={serif:'Georgia, serif',sans:'Arial, sans-serif',mono:'monospace'}[face];
  const back=[],front=[];
  if(paper==='white') back.push(`<rect width="100%" height="100%" fill="white"/>`);
  const lines=rows.map(([a,b],line)=>{
    const y=pad+line*step+step/2;
    let left=pad;
    for(let i=a;i<b;) {
      const mark=paint[i], first=i;
      let span=0;
      while(i<b && mark===paint[i]) span+=widths[i++];
      const run=escapeXML(chars.slice(first,i).join('').replaceAll('\t','    '));
      if(mark!==-1) {
        const fill=colors[marks[mark].color];
        back.push(`<rect data-mark="${mark}" x="${round(left)}" y="${round(y-size*.52)}" width="${round(span)}" height="${round(size*1.08)}" rx="${round(size*.10)}" fill="${fill}" fill-opacity=".50"/>`);
      }
      front.push(`<text style="white-space:pre" x="${round(left)}" y="${round(y+size*.345)}" textLength="${round(span)}" lengthAdjust="spacingAndGlyphs">${run}</text>`);
      left+=span;
    }
    return chars.slice(a,b).join('');
  });
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${back.join('')}<g font-family="${font}" font-size="${size}" fill="#14243D" xml:space="preserve" style="white-space:pre">${front.join('')}</g></svg>`;
  return {project,svg,counts,overlap,lines,height};
}
if(typeof module!=='undefined') module.exports={render,graphemes,colors};
