// Each scan is local. No grammar, module or source is loaded from the page.
(() => {
  'use strict';
  const words = {
    js: 'as async await break case catch class const continue debugger default delete do else export extends false finally for from function get if import in instanceof let new null of return set static super switch this throw true try typeof undefined var void while yield',
    py: 'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case',
    sql: 'add all alter and as asc avg begin between by case cast coalesce commit count create cross database default delete desc distinct drop else end exists false from full group having in index inner insert into is join left like limit max min not null offset on or order outer over partition primary right row select set sum table then true union unique update values when where with'
  };
  const keywords = Object.fromEntries(Object.entries(words).map(([k,v])=>[k,new Set(v.split(' '))]));
  const aliases = new Map(Object.entries({py:'py',python:'py',python3:'py',sql:'sql',sqlite:'sql',postgresql:'sql',mysql:'sql',js:'js',javascript:'js',mjs:'js',json:'js',text:'plain',txt:'plain',plaintext:'plain',plain:'plain'}));
  function detect(text,hint='') {
    const known=aliases.get(hint.toLowerCase());
    if(known) return known;
    if(/^\s*(?:select|with|create\s+table|update|insert\s+into|delete\s+from|alter\s+table)\b/im.test(text))return 'sql';
    if(/^\s*(?:(?:async\s+)?def\s|from\s+\S+\s+import|import\s+\w+\s*$|class\s+\w+.*:|#|print\s*\(|(?:if|for|while)\b.*:)/m.test(text)||/\b(?:True|None|False)\b/.test(text))return 'py';
    if(/\b(?:function|var|let|const|console|document|window|export|true|false|null|async|new|return)\b|=>|\/\/|\/\*|[{};]/.test(text))return 'js';
    return 'plain';
  }
  const language=b=>b.choice && b.choice!=='auto' ? b.choice : b.lang;
  function validate(text) {
    if(text.length>120000 || text.split('\n',4001).length>4000) throw Error('limit');
    if(text.includes('\0'))throw Error('binary');
  }
  // Closing fences match the delimiter and must be at least as long.
  function extract(text,fencesOnly=false) {
    text=text.replace(/\r\n?/g,'\n');
    validate(text);
    const blocks=[], lines=text.split('\n');
    let fence='', hint='', begin=0, found=false;
    for(let i=0;i<lines.length;i++){
      const match=/^[ \t]*(`{3,}|~{3,})(.*)$/.exec(lines[i]);
      if(!match)continue;
      const tail=match[2].trim();
      if(!fence){
        fence=match[1];hint=tail.split(/\s+/)[0];begin=i+1;found=true;
      }else if(match[1].startsWith(fence)&&!tail){
        const s=lines.slice(begin,i).join('\n');
        if(s.trim())blocks.push({text:s,lang:detect(s,hint),begin});
        if(blocks.length>40)throw Error('limit');
        fence='';
      }
    }
    if(fence&&!fencesOnly)throw Error('fence');
    if(!found&&!fencesOnly&&text.trim())blocks.push({text,lang:detect(text)});
    return blocks;
  }
  // Sticky matching keeps the cursor linear even for unterminated strings.
  function lex(text,lang){
    if(!keywords[lang])return [['',text]];
    const number=/(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d+)(?:[eE][+-]?[\d_]+)?)/y;
    const ident=/[$_\p{L}][$_\p{L}\p{N}\p{M}]*/uy;
    const tokens=[];
    const py=lang==='py', sql=lang==='sql', line=py?'#':sql?'--':'//';
    let i=0,raw=0;
    function emit(kind,start){
      if(raw<start)tokens.push(['',text.slice(raw,start)]);
      tokens.push([kind,text.slice(start,i)]);raw=i;
    }
    while(i<text.length){
      const start=i,c=text[i];
      if(text.startsWith(line,i)){
        const end=text.indexOf('\n',i);
        i=end<0?text.length:end; emit('comment',start);
      }else if(!py&&text.startsWith('/*',i)){
        const end=text.indexOf('*/',i+2);
        i=end<0?text.length:end+2; emit('comment',start);
      }else if(c==="'"||c==='"'||(!py&&c==='`')){
        const q=py&&text.startsWith(c.repeat(3),i)?c.repeat(3):c;
        i+=q.length;
        while(i<text.length){
          if(!sql&&text[i]==='\\')i=Math.min(text.length,i+2);
          else if(sql&&text.startsWith(q+q,i))i+=2;
          else if(text.startsWith(q,i)){i+=q.length;break;}
          else if(!sql&&q.length===1&&q!=='`'&&text[i]==='\n')break;
          else i++;
        }
        emit('string',start);
      }else{
        number.lastIndex=ident.lastIndex=i;
        if(number.test(text)){i=number.lastIndex;emit('number',start);continue;}
        const m=ident.exec(text);
        if(!m){i+=text.codePointAt(i)>65535?2:1;continue;}
        i=ident.lastIndex;
        if(keywords[lang].has(sql?m[0].toLowerCase():m[0]))emit('keyword',start);
        else if(text[i]==='(')emit('call',start);
      }
    }
    if(raw<text.length)tokens.push(['',text.slice(raw)]);
    return tokens;
  }
  const api={lex,extract,language,detect,validate};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else globalThis.LXCC=api;
})();
