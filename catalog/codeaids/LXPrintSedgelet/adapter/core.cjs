'use strict';
// The build embeds this same module in the offline app. No DOM or file access.
const Sedge = (() => {
  const settings = {paper:'A4',size:12,numbers:true,wrap:true,separate:true,header:'',lang:'en'};
  const dimensions = {A4:[210,297], Letter:[215.9,279.4]};
  const segmenter = new Intl.Segmenter('en',{granularity:'grapheme'});
  const clean = s => typeof s==='string' && s.isWellFormed() && !s.includes('\0');
  const label = (s,max) => clean(s) && s.length<=max && !/[\p{Cc}\u2028\u2029]/u.test(s);
  const allowed = (o,keys) => o!==null && typeof o==='object' && !Array.isArray(o) &&
    Object.keys(o).every(k=>keys.includes(k));
  const escape = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function select(lines,start,ranges,invalid){
    const end=start+lines.length-1;
    if(!ranges.trim())return [[start,end]];
    let last=start-1;
    return ranges.split(',').map(part=>{
      const m=/^(\d+)(?:\s*-\s*(\d+))?$/.exec(part.trim());
      if(!m)invalid();
      const a=Number(m[1]), b=Number(m[2]??m[1]);
      if(a<=last || b<a || b>end)invalid();
      last=b;
      return [a,b];
    });
  }

  // Emoji fallback fonts can exceed two monospace cells. Account for
  // joined components even on systems without the composite glyph.
  function cellWidth(ch){
    if(ch.length===1&&ch.charCodeAt(0)<128)return 1;
    const symbols=ch.match(/[\p{Extended_Pictographic}\p{Regional_Indicator}]/gu);
    if(symbols)return Math.max(3,symbols.length*2);
    return 2;
  }

  // Preserve raw slices for lossless line reassembly, including tabs.
  function* splitLine(text,columns,overflow){
    let raw='', display='', cells=0, part=0;
    const ascii=/^[\x00-\x7f]*$/.test(text);
    const units=ascii?text:segmenter.segment(text);
    for(const unit of units){
      const ch=ascii?unit:unit.segment;
      let width=ch==='\t'?4-cells%4:cellWidth(ch);
      if(cells+width>columns){
        overflow();
        yield {raw,display,cells,part:part++};
        raw=display='';cells=0;
        if(ch==='\t')width=4;
      }
      raw+=ch;
      display+=ch==='\t'?' '.repeat(width):ch.replace(/[\p{Cc}\u2028\u2029]/gu,'\uFFFD');
      cells+=width;
    }
    yield {raw,display,cells,part};
  }

  function paginate(input){
    const zh=input?.lang==='zh-CN';
    const fail=(en,cn)=>{throw new Error(zh?cn:en);};
    if(!allowed(input,[...Object.keys(settings),'files']))fail('Check the option names.','请检查选项名称。');
    const cfg={...settings,...input};
    const {files,paper,size,numbers,wrap,separate,lang,header}=cfg;
    if(!['en','zh-CN'].includes(lang)||!['A4','Letter'].includes(paper)||
       !Number.isInteger(size)||size<9||size>14||
       ![numbers,wrap,separate].every(x=>typeof x==='boolean')||!label(header,80))
      fail('Check paper, font, language and header (one line, up to 80 characters).','请检查纸张、字号、语言和页眉（单行，最多 80 个字符）。');
    if(!Array.isArray(files)||!files.length||files.length>20)
      fail('Choose 1–20 files.','请选择 1–20 个文件。');
    const [width,height]=dimensions[paper];
    const capacity=Math.floor((height-54)*72/25.4/(size*1.4));
    const columns=Math.floor((width-30-(numbers?24:0))*72/25.4/(size*0.64));
    const pages=[],index=[],sources=[];
    let lineCount=0,total=0,page,spans;
    files.forEach((f,file)=>{
      const id='#'+(file+1);
      if(!allowed(f,['name','text','ranges','start'])||!label(f.name,255)||!f.name.trim())
        fail(id+' Enter a file name (1–255 characters).',id+' 请输入文件名（1–255 个字符）。');
      const {name,text,start=1,ranges=''}=f;
      if(typeof text!=='string'||!text.length||(total+=text.length)>200000||!clean(text))
        fail(id+' Use nonempty text without NUL, up to 200,000 characters in total.',id+' 请输入非空文本，不能有空字符，合计不超过 200,000 个字符。');
      if(!Number.isInteger(start)||start<1||start>10000000)
        fail(id+' First line must be 1–10000000.',id+' 首行行号应在 1–10000000 之间。');
      const lines=text.split(/\r\n?|\n/);
      const end=start+lines.length-1;
      const invalid=()=>fail(id+' Use ascending line ranges within '+start+'–'+end+' without overlap.',id+' 请在 '+start+'–'+end+' 行内按升序选择行段，不可重叠。');
      if(!label(ranges,256))invalid();
      const selected=select(lines,start,ranges,invalid);
      sources.push({name,start,end,ranges,selected});
      let first=true;
      for(const [a,b] of selected){
        for(let line=a;line<=b;line++){
          lineCount++;
          const overflow=()=>{if(!wrap)fail(id+' Line '+line+' is too wide. Enable wrapping or reduce the font size.',id+' 第 '+line+' 行过长。请启用折行或减小字号。');};
          for(const piece of splitLine(lines[line-start],columns,overflow)){
            if(!page||page.rows.length+(first?2:1)>capacity||(first&&separate)){
              if(pages.length===200)fail('Over 200 pages. Select fewer lines.','超过 200 页，请缩小行段。');
              page={number:pages.length+1,rows:[]};
              pages.push(page);spans=[];
              index.push({page:page.number,spans});
            }
            if(!page.rows.length||first)page.rows.push({kind:'file',file,continued:!first});
            first=false;
            page.rows.push({kind:'code',file,line,...piece});
            const prev=spans.at(-1);
            if(prev&&prev.file===file&&line<=prev.to+1){
              prev.to=line;prev.lastPart=piece.part;
            }else spans.push({file,from:line,to:line,firstPart:piece.part,lastPart:piece.part});
          }
        }
      }
    });
    return {...cfg,files:sources,width,height,capacity,columns,lineCount,pages,index};
  }

  // Lightweight reading cues only. Escape every token, including unmatched text.
  function ink(s){
    const tokens=/\/\/.*|#.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:as|async|await|break|class|const|continue|def|elif|else|export|false|for|from|function|if|import|in|let|new|null|of|return|throw|true|var|while|yield|None|True|False)\b|\b\d+(?:\.\d+)?\b|[a-zA-Z_]\w*(?=\()/g;
    let out='',at=0;
    // Skip heuristics for complex grapheme clusters.
    if(s.length>512)return escape(s);
    for(const m of s.matchAll(tokens)){
      const v=m[0],c=/^[#/]/.test(v)?'note':/^['"]/.test(v)?'str':/^\d/.test(v)?'num':s[m.index+v.length]==='('?'fn':'kw';
      out+=escape(s.slice(at,m.index))+'<span class="'+c+'">'+escape(v)+'</span>';
      at=m.index+v.length;
    }
    return out+escape(s.slice(at));
  }
  function sheet(job,page){
    const zh=job.lang==='zh-CN', no=String(page.number).padStart(2,'0');
    const title=job.header||(zh?'源码清单':'Source listing');
    const spans=job.index[page.number-1].spans;
    const range=spans.map(s=>'L'+s.from+(s.to===s.from?'':'–'+s.to)).join('  /  ');
    let body='';
    for(const [i,row] of page.rows.entries()){
      if(row.kind==='file'){
        const name=escape(job.files[row.file].name);
        body+='<div class="fileline"><b>'+String(row.file+1).padStart(2,'0')+'</b><strong title="'+name+'">'+name+'</strong>'+(row.continued?'<i>'+(zh?'续页':'continued')+'</i>':'')+'</div>';
      }else{
        const num=job.numbers?'<span class="gutter">'+(row.part&&i>1?'↳':row.line)+'</span>':'';
        body+='<div class="printrow">'+num+'<code>'+ink(row.display)+'</code></div>';
      }
    }
    return '<article class="sheet" lang="'+job.lang+'"><div class="paperhead"><strong>'+escape(title)+'</strong><b>'+no+'</b></div>'+
      body+'<div class="paperfoot"><span>'+escape(range)+'</span><b>'+(zh?'第 '+page.number+' / '+job.pages.length+' 页':'Page '+page.number+' of '+job.pages.length)+'</b></div></article>';
  }
  function style(j){
    return '@page{size:'+j.width+'mm '+j.height+'mm;margin:0}'+
      '.sheet{box-sizing:border-box;position:relative;background:white;color:#132744;width:'+j.width+'mm;height:'+j.height+'mm;padding:11mm 14mm 10mm;font:11pt "Segoe UI",Arial,sans-serif;text-align:left;overflow:hidden;break-after:page;break-inside:avoid;print-color-adjust:exact}'+
      '.sheet:last-child{break-after:auto}.sheet *{box-sizing:border-box}'+
      '.paperhead,.paperfoot,.fileline,.printrow{display:flex;align-items:center}.paperhead{height:15mm;border-bottom:1.6pt solid #193766;margin-bottom:4mm;gap:5mm}'+
      '.paperhead strong{font-size:17pt;letter-spacing:-.02em}.paperhead b{font:700 21pt Consolas,monospace;color:#245bd3;margin-left:auto}'+
      '.paperfoot{position:absolute;bottom:10mm;left:14mm;right:14mm;height:9mm;border-top:.6pt solid #afc1dc;color:#465b78;font-size:10pt;gap:5mm}.paperfoot b{margin-left:auto;white-space:nowrap}'+
      '.fileline{background:#e9f1ff;color:#113d85;gap:3mm;font-weight:600}.fileline b{display:block;min-width:10mm;background:#2152bc;color:white;text-align:center;font:inherit}.fileline i{margin-left:auto;padding-right:2mm;font-style:normal;font-size:9pt}'+
      '.paperhead strong,.paperfoot span,.fileline strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;unicode-bidi:isolate}'+
      '.printrow,.fileline{height:'+j.size*1.4+'pt;font:'+j.size+'pt/'+j.size*1.4+'pt Consolas,"Liberation Mono","Courier New",monospace;white-space:pre;font-variant-ligatures:none}'+
      '.printrow code{font:inherit;unicode-bidi:isolate;min-width:0}.gutter{width:22mm;flex:none;border-right:.6pt solid #d8e1f0;text-align:right;padding-right:3mm;margin-right:3mm;color:#536b88;font-size:9pt}'+
      '.sheet .kw{color:#6334ad}.sheet .fn{color:#134eb7}.sheet .num{color:#234bc2}.sheet .str{color:#006749}.sheet .note{color:#376879}';
  }
  function html(j){
    return '<!doctype html><html lang="'+j.lang+'"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';base-uri \'none\';form-action \'none\'">'+
      '<title>'+escape(j.header||(j.lang==='zh-CN'?'源码清单':'Source listing'))+'</title><style>body{margin:0}'+style(j)+
      '@media screen{body{background:#dae5f7;padding:16px}.sheet{margin:0 auto 18px;box-shadow:0 4px 16px #15274425}}</style><body>'+
      j.pages.map(p=>sheet(j,p)).join('')+'</body></html>';
  }
  return {paginate,html,style,sheet,settings};
})();
if(typeof module!=='undefined')module.exports=Sedge;
