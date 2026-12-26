// Pure parsing and geometry. The browser supplies its own Canvas measurements.
const CaptionCore = (() => {
  const time = /^(\d{2,3}):([0-5]\d):([0-5]\d)[,.](\d{3})$/;
  function millis(value){
    const m=time.exec(value);
    return m ? ((+m[1]*60 + +m[2])*60 + +m[3])*1000 + +m[4] : NaN;
  }
  function fail(code,line){
    throw Object.assign(new Error(code),{code,line});
  }
  function parse(input){
    const data=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
    let i=0;
    const cues=[];
    while(i<data.length){
      if(!data[i].trim()){ i++; continue; }
      const id=data[i++].trim();
      if(!/^\d{1,12}$/.test(id))fail('syntax',i);
      const parts=(data[i++]||'').split('-->',3).map(part=>part.trim());
      const start=millis(parts[0]), end=millis(parts[1]);
      if(parts.length!==2 || !(start<end))fail('timing',i);
      const source=i+1, lines=[];
      let length=0;
      while(i<data.length && data[i].trim()){
        if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]|^\s*\d+:\d+:\d+[,.]\d+\s*-->/.test(data[i]))fail('syntax',i+1);
        length+=data[i].length;
        if(length>4096 || lines.length>=60)fail('long',i+1);
        lines.push(data[i++]);
      }
      if(!lines.length)fail('syntax',source);
      if(cues.length>=5000)fail('many',source);
      cues.push({id,source,start,end,lines,overlap:null});
    }
    if(!cues.length)fail('syntax',1);
    // The longest active interval is sufficient to witness every collision.
    let latest;
    for(const c of [...cues].sort((a,b)=>a.start-b.start || a.source-b.source)){
      if(latest && c.start<latest.end){
        latest.overlap ??= c.source;
        c.overlap=latest.source;
      }
      if(!latest || c.end>latest.end)latest=c;
    }
    return cues;
  }
  const graphemes=new Intl.Segmenter('en',{granularity:'grapheme'});
  function split(text,mode,fits){
    if(mode==='keep'||fits(text))return [text];
    const units=[];
    let token='';
    // Keep Latin words intact unless the user explicitly permits character breaks.
    for(const {segment} of graphemes.segment(text)){
      if(mode==='any'||/[\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff01-\uff65]/u.test(segment)){
        if(token)units.push(token);
        token='';
        units.push(segment);
      }else token+=segment;
    }
    if(token)units.push(token);
    const rows=[];
    let part='';
    for(const unit of units){
      if(part && !fits(part+unit)){
        if(part.trim())rows.push(part.trimEnd());
        part=unit.trimStart();
      }else part+=unit;
    }
    if(part.trim())rows.push(part.trimEnd());
    return rows.length?rows:[text];
  }
  function layout(cue,frame,style,measure){
    const {w,h}=frame;
    const insetX=w*style.margin/100, insetY=h*style.margin/100;
    const padX=style.outline+(style.opacity?Math.ceil(style.size*.24):0);
    const padY=style.outline+(style.opacity?Math.ceil(style.size*.11):0);
    const gap=Math.ceil(style.size*.16);
    function box(text){
      const m=measure(text);
      const ink=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
      const width=Math.max(0,ink)+2*padX;
      const height=Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)+2*padY;
      return {text,width,height,x:(w-width)/2,origin:(w-ink)/2+m.actualBoundingBoxLeft,
        ascent:m.actualBoundingBoxAscent+padY};
    }
    const rows=[];
    cue.lines.forEach((line,index)=>{
      for(const text of split(line,style.wrap,t=>box(t).width<=w-2*insetX)){
        rows.push({...box(text),source:cue.source+index});
      }
    });
    let cursor=h*(1-style.bottom/100),width=0;
    for(let i=rows.length-1;i>=0;i--){
      const row=rows[i];
      row.y=cursor-row.height;
      row.baseline=row.y+row.ascent;
      row.wide=row.width>w;
      row.unsafe=row.x<insetX-1e-6 || row.y<insetY-1e-6 || cursor>h-insetY+1e-6;
      cursor=row.y-gap;
      width=Math.max(width,row.width);
    }
    return {w,h,insetX,insetY,rows,width,height:h*(1-style.bottom/100)-rows[0].y,
      wide:rows.some(r=>r.wide),unsafe:rows.some(r=>r.unsafe)};
  }
  function summary(v){
    const affected=key=>[...new Set(v.rows.filter(r=>r[key]).map(r=>r.source))];
    return {resolution:v.w+'x'+v.h,width:Math.ceil(v.width),height:Math.ceil(v.height),
      rows:v.rows.length,wideLines:affected('wide'),unsafeLines:affected('unsafe')};
  }
  return {parse,layout,summary};
})();
if(typeof module==='object')module.exports=CaptionCore;
