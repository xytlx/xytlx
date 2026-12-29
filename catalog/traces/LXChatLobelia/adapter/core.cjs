'use strict';
// Only these fixed tags and the fixed drawing below enter the output as markup.
const Lobelia = (() => {
  const MAX = 2 * 1024 * 1024;
  const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const label = (x,n=80) => typeof x==='string' && x.trim() && x.length<=n && !/[\x00-\x1f\x7f\u2028\u2029]/.test(x);
  const bytes = x => new TextEncoder().encode(x).length;
  const tr = (lang,en,zh) => lang==='zh-CN'?zh:en;
  const esc = x => String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  // Neutralize markup and indentation without hiding ordinary prose punctuation.
  const entity=c=>'&#'+c.charCodeAt(0)+';';
  const md = x => String(x).split('\n').map(line=>line.replace(/[&<>\\\[\]`*_~|#$]/g,entity)
    .replace(/^[-+=]/,entity).replace(/^(\d{1,9})([.)])(?=\s)/,(_,n,c)=>n+entity(c))
    .replace(/^[ \t]+/,s=>s.replaceAll(' ','&#32;').replaceAll('\t','&#9;'))).join('  \n');
  function fail(lang,en,zh){throw new Error(tr(lang,en,zh))}
  function checkSize(x,lang){
    if(typeof x!=='string'||!x.trim())fail(lang,'Paste a conversation or choose a file.','请粘贴对话或选择文件。');
    if(x.length>MAX||bytes(x)>MAX)fail(lang,'Use a file or text up to 2 MiB.','请使用不超过 2 MiB 的文件或文本。');
  }
  function fenceStart(line){
    const m=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    return m && {char:m[1][0],len:m[1].length,info:m[2].trim()};
  }
  function closes(line,f){
    const s=line.trim();
    return s.length>=f.len&&s[0]===f.char&&/^(?:`+|~+)$/.test(s);
  }
  function pasted(text){
    const messages=[];
    let lines=[],role='',fence;
    function flush(){
      if(role||lines.some(line=>line.trim()))messages.push({role:role||'Text',content:lines.join('\n')});
      lines=[];
    }
    for(let line of text.split('\n')){
      const m=!fence&&/^([\p{L}\p{N}_][\p{L}\p{N}_ .-]{0,48})[:：][ \t]?(.*)$/u.exec(line);
      if(m&&!/^\/\//.test(m[2])&&!/^\d+$/.test(m[1])){
        flush();role=m[1].trim();line=m[2];
      }
      if(fence){if(closes(line,fence))fence=null}
      else fence=fenceStart(line);
      lines.push(line);
    }
    flush();return messages;
  }
  function parse(source,lang='en'){
    checkSize(source,lang);
    const text=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    let rows;
    if(/^\s*[[{]/.test(text)){
      let data;
      try{data=JSON.parse(text)}
      catch {
        data=[];
        for(const [i,line] of text.split('\n').entries()){
          if(!line.trim())continue;
          try{data.push(JSON.parse(line))}
          catch{fail(lang,'Invalid JSON. Check the file or JSONL line '+(i+1)+'.','JSON 格式错误。请检查文件或 JSONL 第 '+(i+1)+' 行。')}
        }
      }
      rows=Array.isArray(data)?data:(data.messages??[data]);
    }else rows=pasted(text);
    if(!Array.isArray(rows)||!rows.length||rows.length>2000)fail(lang,'Provide 1–2,000 messages.','请提供 1 至 2000 条消息。');
    let count=0;
    return rows.map((r,i)=>{
      const bad=()=>fail(lang,'Check role and text content in message '+(i+1)+'.','请检查第 '+(i+1)+' 条消息的角色和文本内容。');
      if(!plain(r)||!label(r.role))bad();
      let content=r.content??r.text, calls='';
      if(r.tool_calls!==undefined){
        if(!Array.isArray(r.tool_calls))bad();
        if(r.tool_calls.length){
          try{calls=JSON.stringify(r.tool_calls)}catch{bad()}
          content??='';
        }
      }
      if(isTool(r.role)&&plain(content)){
        try{content=JSON.stringify(content)}catch{bad()}
      }
      if(Array.isArray(content)){
        if(!content.length)bad();
        content=content.map(part=>{
          if(typeof part==='string')return part;
          if(plain(part)&&typeof part.text==='string')return part.text;
          return bad();
        }).join('\n');
      }
      const model=r.model??r.model_name??'';
      if(typeof content!=='string'||(!content.trim()&&!calls)||(model!==''&&!label(model,120)))bad();
      content=content.replace(/\r\n?/g,'\n');
      count+=content.split('\n').length;
      if(count>25000)fail(lang,'Split the transcript into fewer than 25,001 lines.','请将对话拆分为不超过 25000 行的文稿。');
      return {role:r.role,model,content,calls};
    });
  }
  function settings(rows,o){
    const {selected,aliases={},title,foldCode=false,foldTools=true,lang='en'}=o;
    const bad=()=>fail(lang,'Check title, labels, language and fold options.','请检查标题、角色名、语言与折叠选项。');
    if(!['en','zh-CN'].includes(lang)||typeof foldCode!=='boolean'||typeof foldTools!=='boolean'||
       !plain(aliases)||(title!==undefined&&!label(title,160))||Object.keys(aliases).length>2000||
       Object.entries(aliases).some(([k,v])=>!label(k)||!label(v)))bad();
    if(selected!==undefined&&(!Array.isArray(selected)||!selected.length||selected.length>rows.length||
      selected.some(i=>!Number.isInteger(i)||i<1||i>rows.length)||new Set(selected).size!==selected.length))
      fail(lang,'Select one or more distinct message numbers.','请选择至少一个有效且不重复的消息序号。');
    const ids=selected&&new Set(selected);
    const list=rows.map((r,i)=>({...r,id:i+1,name:Object.hasOwn(aliases,r.role)?aliases[r.role]:r.role}))
      .filter(r=>!ids||ids.has(r.id));
    return {list,lang,foldCode,foldTools,title:title??tr(lang,'Conversation','对话记录')};
  }
  function cells(s){
    s=s.trim();
    if(!s.includes('|')||s.includes('\\|')||s.length>4096)return [];
    return s.replace(/^\|/,'').replace(/\|$/,'').split('|').map(x=>x.trim());
  }
  function blocks(content){
    const lines=content.split('\n'),parts=[];
    let text=[];
    function flush(){if(text.length){parts.push({type:'text',value:text.join('\n')});text=[]}}
    for(let i=0;i<lines.length;i++){
      const fence=fenceStart(lines[i]);
      if(fence){
        flush();const start=++i;
        while(i<lines.length&&!closes(lines[i],fence))i++;
        parts.push({type:'code',info:fence.info,value:lines.slice(start,i).join('\n')});continue;
      }
      if(i+1<lines.length&&lines[i+1].includes('---')){
        const head=cells(lines[i]),sep=cells(lines[i+1]);
        if(head.length>=2&&head.length<=16&&sep.length===head.length&&sep.every(c=>/^:?-{3,}:?$/.test(c))){
          flush();i++;
          const grid=[head];
          while(i+1<lines.length){
            const next=cells(lines[i+1]);if(next.length!==head.length)break;
            grid.push(next);i++;
          }
          parts.push({type:'table',grid});continue;
        }
      }
      text.push(lines[i]);
    }
    flush();return parts;
  }
  const isTool=role=>/^(tool|function|tool_result|tool_call|工具|工具结果)$/i.test(role);
  function body(row,o,html){
    const tool=tr(o.lang,'Tool record','工具记录'),code=tr(o.lang,'Code','代码');
    function folded(s,caption,closed){
      const header='<details'+(closed?'':' open')+'><summary>'+(html?esc(caption):md(caption))+'</summary>';
      return html?header+s+'</details>':header+'\n\n'+s+'\n\n</details>';
    }
    function literal(s,info=''){
      if(html)return '<pre><code>'+esc(s)+'</code></pre>';
      let longest=2;
      for(const run of s.matchAll(/`+/g))longest=Math.max(longest,run[0].length);
      const ticks='`'.repeat(longest+1);
      // Never opt a third-party reader into a diagram engine or an executable cell.
      return ticks+'\n'+s+'\n'+ticks;
    }
    const rendered=blocks(row.content).map(b=>{
      if(b.type==='code')return folded(literal(b.value,b.info),code+(b.info?' · '+b.info:''),o.foldCode);
      if(b.type==='table'){
        if(html)return '<div class="grid"><table>'+b.grid.map((r,i)=>{
          const el=i?'td':'th';return '<tr>'+r.map(c=>'<'+el+'>'+esc(c)+'</'+el+'>').join('')+'</tr>';
        }).join('')+'</table></div>';
        const rows=b.grid.map(r=>'| '+r.map(md).join(' | ')+' |');
        rows.splice(1,0,'| '+'--- | '.repeat(b.grid[0].length).trim());return rows.join('\n');
      }
      return html?'<div class="prose">'+esc(b.value)+'</div>':md(b.value);
    });
    if(row.calls)rendered.push(folded(literal(row.calls,'json'),tool,o.foldTools));
    const inside=rendered.join(html?'':'\n\n');
    return isTool(row.role)?folded(inside,tool,o.foldTools):inside;
  }
  // Decorative interference pattern. No content or statistics are encoded.
  const wave=(()=>{
    const curves=[];
    for(let k=0;k<27;k++){
      const t=k/26, a=10+58*t,b=90-58*t;
      curves.push('<path stroke="'+(k<14?'#305ee5':'#009f94')+'" d="M0 56 C45 56 46 '+a+' 80 '+a+' S125 '+b+' 162 '+b+' S210 '+(t*110-6)+' 247 '+(t*110-6)+' S303 56 344 56"/>');
    }
    return '<svg aria-hidden="true" viewBox="0 -8 344 122" fill="none" stroke-width="1.25">'+curves.join('')+'</svg>';
  })();
  function paper(o,standalone=false){
    const {lang,list,title}=o;
    const people=new Set(list.map(r=>r.name)).size;
    const label=tr(lang,'Transcript','对话稿');
    const meta=tr(lang,list.length+(list.length===1?' turn':' turns')+'   ·   '+people+(people===1?' role':' roles'),list.length+' 条消息   ·   '+people+' 个角色');
    return '<header><section><span class="folio">'+label+'</span><h1>'+esc(title)+'</h1><div class="meta">'+meta+'</div></section>'+wave+'</header>'+
      list.map((r,i)=>{
        const tone=isTool(r.role)?'purple':/^(assistant|ai|助手)$/i.test(r.role)?'green':/^(user|用户)$/i.test(r.role)?'blue':i%2?'green':'blue';
        return '<article id="turn-'+(standalone?i+1:r.id)+'" class="'+tone+'"><h2><span>'+esc(r.name)+'</span>'+
          (r.model?'<small>'+esc(r.model)+'</small>':'')+'<b>'+String(i+1).padStart(2,'0')+'</b></h2>'+body(r,o,true)+'</article>';
      }).join('');
  }
  function markdown(o){
    return '# '+md(o.title)+'\n\n'+o.list.map(r=>'## '+md(r.name)+(r.model?' · '+md(r.model):'')+'\n\n'+body(r,o,false)).join('\n\n')+'\n';
  }
  const css=`
  .paper{color:#14263f;background:#fff;font:16px/1.65 "Segoe UI",Arial,"Microsoft YaHei",sans-serif;overflow-wrap:anywhere}
  .paper header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 0 1.6em;border-bottom:1px solid #cedae7}
  .paper header section{min-width:0;flex:1}.paper header svg{width:34%;max-width:270px;flex:none}
  .paper .folio{font-size:.71em;letter-spacing:.19em;font-weight:700;text-transform:uppercase;color:#2456bd;display:flex;align-items:center;gap:10px}
  .paper .folio:before{content:"";width:25px;border-top:2px solid}
  .paper h1{margin:.25em 0 .26em;font:600 2.45em/1.12 Georgia,"Times New Roman","SimSun",serif;letter-spacing:-.035em;color:#10213c}
  .paper .meta{font-size:.84em;color:#51637a;white-space:pre-wrap}
  .paper article{--mark:#2059c4;position:relative;padding:1.55em 0 0 1.6em}
  .paper .green{--mark:#007767}.paper .purple{--mark:#6545ae}
  .paper article:before{content:"";position:absolute;left:0;top:1.98em;background:var(--mark);width:.62em;height:.62em;border-radius:50%}
  .paper article:not(:last-child):after{content:"";position:absolute;left:.28em;top:3em;bottom:-1.5em;border-left:1px solid #d6e1eb}
  .paper h2{margin:0 0 .35em;color:var(--mark);font:650 .95em/1.5 "Segoe UI",Arial,sans-serif;display:flex;align-items:baseline;gap:.75em;break-after:avoid}
  .paper h2 small,.paper h2 b{font-size:.82em;color:#5c6e86;font-weight:400}.paper h2 b{margin-left:auto;font-family:Consolas,monospace}
  .paper .prose{white-space:pre-wrap}.paper details,.paper .grid{margin:.8em 0 0}
  .paper details{border:1px solid #d5e0ed;border-radius:8px;background:#f5f8fc}
  .paper summary{cursor:pointer;padding:.65em 1em;font-size:.85em;font-weight:600;color:#384f71;white-space:pre-wrap}
  .paper details>.prose,.paper details>details,.paper details>.grid{margin:0 .85em .85em}
  .paper summary:focus-visible{outline:3px solid #205aca}
  .paper pre{margin:0;background:#10213b;color:#d9f9fc;border-radius:0 0 7px 7px;padding:1em 1.2em;white-space:pre-wrap;font: .88em/1.65 Consolas,monospace}
  .paper table{border-collapse:collapse;width:100%;font-size:.9em}
  .paper th,.paper td{border:1px solid #cedbe8;padding:.4em .7em;text-align:left}.paper th{background:#f0f5fa}
  @media print{
    @page{margin:17mm}
    .paper{margin:0!important;width:100%!important;max-width:none!important;padding:0!important;box-shadow:none!important;border:0!important;font-size:11pt!important}
    .paper pre{color:black;background:white}.paper summary{break-after:avoid}.paper tr,.paper header{break-inside:avoid}
    .paper details::details-content{content-visibility:visible!important;display:block!important}
  }`;
  function output(rows,options){
    const o=settings(rows,options);
    if(options.format==='markdown')return markdown(o);
    if(options.format!=='html')fail(o.lang,'Choose HTML or Markdown.','请选择 HTML 或 Markdown。');
    return '<!doctype html><html lang="'+o.lang+'"><head><meta charset="utf-8">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+
      '<title>'+esc(o.title)+'</title><style>body{margin:0 auto;max-width:760px;padding:5% 6%}'+css+'</style></head><body><main class="paper">'+paper(o,true)+'</main></body></html>\n';
  }
  function convert(options){
    if(!plain(options))fail('en','Expected options.','请输入选项。');
    return output(parse(options.source,options.lang),options);
  }
  return {parse,settings,convert,output,paper,markdown,css,esc,MAX,isTool};
})();
if(typeof module!=='undefined')module.exports=Lobelia;
