'use strict';
// Keep this module portable. build.cjs embeds the same parser in the offline page.
const AsideMallow = (() => {
  const text = {
    size:['Use up to 256 KiB, 12,000 lines and 500 blocks.','最多支持 256 KiB、12,000 行和 500 个提示块。'],
    input:['Provide UTF-8 Markdown text without NUL characters.','请输入不含空字符的 UTF-8 Markdown 文本。'],
    target:['Choose GitHub, Obsidian or MkDocs.','请选择 GitHub、Obsidian 或 MkDocs。'],
    ids:['Choose distinct block numbers from this document.','请从当前文稿选择不重复的提示块编号。'],
    unknown:['Unknown type. Left unchanged.','类型未知，已保留原文。'],
    metadata:['Unsupported header fields. Left unchanged.','含不支持的标头字段，已保留原文。'],
    indent:['Indent exceeds 64 characters. Left unchanged.','缩进超过 64 个字符，已保留原文。'],
    nested:['Nested blocks. The whole region is preserved.','检测到嵌套，已保留整段。'],
    open:['Unclosed code fence. Left unchanged.','代码围栏未闭合，已保留原文。'],
    type:['The type was mapped to a supported style.','已映射为目标支持的类型。'],
    title:['The title becomes the first line of the body.','自定义标题移至正文首行。'],
    hidden:['The target cannot suppress the default title.','目标格式无法隐藏默认标题。'],
    fold:['The target cannot retain the fold setting.','目标格式无法保留折叠状态。']
  };
  const msg=(key,lang)=>text[key][lang==='zh-CN'?1:0];
  const common = new Set(['note','tip','important','warning','caution']);
  // Group aliases by their closest available target, keeping the source in the report.
  const types = new Map();
  for (const [aliases, github, obsidian, mkdocs] of [
    ['note','note','note','note'],['tip hint','tip','tip','tip'],
    ['important','important','important','warning'],['warning attention','warning','warning','warning'],
    ['caution','caution','caution','caution'],['danger error','caution','danger','danger'],
    ['failure fail missing','caution','failure','failure'],['bug','caution','bug','bug'],
    ['abstract summary tldr','note','abstract','abstract'],['info todo','note','info','info'],
    ['success check done','tip','success','success'],['question help faq','note','question','question'],
    ['example','note','example','example'],['quote cite','note','quote','quote']
  ]) for(const key of aliases.split(' ')) types.set(key,{github,obsidian,mkdocs});
  function header(line) {
    const quote=/^([ \t]*)>[ \t]?\[!([^\]\r\n]+)\]([+-]?)(.*)$/.exec(line);
    if (quote) {
      const [,indent,tag,fold,tail]=quote;
      const type=tag.split('|')[0], lower=type.toLowerCase(), title=tail.trim()||null;
      const source=common.has(lower)&&tag===lower.toUpperCase()&&!title&&!fold?'github':'obsidian';
      return {source,indent,type,title,fold,metadata:tag.includes('|')};
    }
    const mk=/^([ \t]*)(!!!|\?\?\?\+?)[ \t]+([^ \t]+)(.*)$/.exec(line);
    if (!mk) return null;
    const [,indent,marker,type,tail]=mk, rest=tail.trim();
    const title=/^"(.*)"$/.exec(rest);
    return {source:'mkdocs',indent,type,title:title?title[1]:null,
      fold:marker==='!!!'?'':marker==='???' ? '-' : '+', metadata:!!rest&&!title};
  }
  function fenceStart(line) {
    const m=/^([ \t>]*)(`{3,}|~{3,})(.*)$/.exec(line);
    if (!m || (m[2][0]==='`'&&m[3].includes('`'))) return null;
    return {mark:m[2][0],length:m[2].length,quotes:m[1].split('>').length-1};
  }
  function fenceEnd(line,f) {
    const m=/^([ \t>]*)(`{3,}|~{3,})[ \t]*$/.exec(line);
    return !!m && m[2][0]===f.mark && m[2].length>=f.length && m[1].split('>').length-1===f.quotes;
  }
  function detect(lines,lang) {
    const blocks=[], fences=[];
    let active=null;
    function protect(value,i) {
      if(active){
        if(fenceEnd(value,active)) {
          Object.assign(fences.at(-1),{end:i+1,closed:true});
          active=null;
        }
        return true;
      }
      active=fenceStart(value);
      if(active) fences.push({start:i+1,end:lines.length,closed:false});
      return !!active;
    }
    for(let i=0;i<lines.length;){
      const value=lines[i].s;
      if(protect(value,i)){i++;continue;}
      let h=header(value);
      let insideQuote=false;
      if(!h && /^[ \t]*>/.test(value)){
        const inner=value.replace(/^[ \t>]+/,'');
        const nested=header(inner)||(/^\[!/.test(inner)&&header('> '+inner));
        if(nested){
          insideQuote=true;
          h={...nested,indent:value.match(/^[ \t]*/)[0]};
        }
      }
      if(!h){ i++; continue; }
      if(blocks.length===500) throw Error(msg('size',lang));
      const start=i++, body=[];
      let reason=h.metadata?'metadata':types.has(h.type.toLowerCase())?null:'unknown';
      if(insideQuote) reason='nested';
      if(h.indent.length>64) reason='indent';
      const mk=h.source==='mkdocs'&&!insideQuote;
      let bodyEnd=i;
      while(i<lines.length) {
        let payload=lines[i].s;
        if(mk && !payload.trim()){
          body.push({s:payload.slice(h.indent.length+4),e:lines[i].e});
          i++;
          continue;
        }
        if(!payload.startsWith(h.indent)) break;
        payload=payload.slice(h.indent.length);
        if(mk){
          if(payload.startsWith('    ')) payload=payload.slice(4);
          else if(payload.startsWith('\t')) payload=payload.slice(1);
          else break;
        }else{
          if(!active && /^[ \t]+>[ \t>]*(?:\[!|!!!|\?\?\?)/.test(payload)) {
            reason='nested';
            payload=payload.trimStart();
          }
          if(!payload.startsWith('>') || (!active && header(payload))) break;
          payload=payload.slice(1).replace(/^[ \t]/,'');
        }
        if(!protect(payload,i)){
          const inner=payload.replace(/^[ \t>]+/,'');
          if(header(payload)||/^\[![^\]]+\]/.test(inner)||/^(?:!!!|\?\?\?\+?)\s/.test(inner)) reason='nested';
        }
        body.push({s:payload,e:lines[i++].e});
        bodyEnd=i;
      }
      // Trailing unindented blanks belong to the document, not the block.
      i=bodyEnd;
      body.length=i-start-1;
      if(active){
        reason='open';
        fences.at(-1).end=i;
        active=null;
      }
      blocks.push({...h,id:blocks.length+1,start:start+1,end:i,reason,body});
    }
    return {blocks,fences};
  }
  function run({markdown,target,ids,lang='en'}) {
    const fail=key=>{throw Error(msg(key,lang))};
    if(typeof markdown!=='string'||markdown.includes('\0')||!markdown.isWellFormed()) fail('input');
    if(markdown.length>262144||new TextEncoder().encode(markdown).length>262144) fail('size');
    if(target!==undefined && !['obsidian','github','mkdocs'].includes(target)) fail('target');
    const bom=markdown.startsWith('\uFEFF')?'\uFEFF':'';
    const lines=[];
    for(const m of markdown.slice(bom.length).matchAll(/([^\r\n]*)(\r\n?|\n|$)/g)){
      if(!m[0]) break;
      if(lines.length===12000) fail('size');
      lines.push({s:m[1],e:m[2]});
    }
    const {blocks,fences}=detect(lines,lang);
    if(ids!==undefined && (!Array.isArray(ids)||ids.length>blocks.length||
      ids.some(n=>!Number.isInteger(n)||n<1||n>blocks.length)||new Set(ids).size!==ids.length)) fail('ids');
    const selected=ids===undefined?null:new Set(ids);
    const losses=[], report=[], output=[bom];
    const defaultEol=lines[0]?.e||'\n';
    let cursor=0,changed=0;
    function copyTo(end){
      while(cursor<end){
        const line=lines[cursor++];
        output.push(line.s,line.e);
      }
    }
    for(const {body,indent,metadata,...b} of blocks){
      b.notice=b.reason?msg(b.reason,lang):'';
      b.selected=!!target&&!b.reason&&(!selected||selected.has(b.id));
      b.changed=b.selected&&b.source!==target;
      report.push(b);
      if(!b.changed) continue;
      changed++;
      copyTo(b.start-1);
      const lower=b.type.toLowerCase();
      const type=types.get(lower)[target];
      b.toType=target==='github'?type.toUpperCase():type;
      const loss=code=>losses.push({id:b.id,line:b.start,code,message:msg(code,lang),
        from:b.type,to:b.toType,title:b.title,fold:b.fold});
      if(type!==lower) loss('type');
      let title=b.title;
      let heading;
      const move=title && (target==='github' || (target==='mkdocs' && title.includes('"')));
      if(title==='' && target!=='mkdocs') loss('hidden');
      if(move){loss('title');title=null;}
      if(b.fold&&target==='github') loss('fold');
      if(target==='mkdocs'){
        const prefix=b.fold==='+'?'???+':b.fold==='-'?'???':'!!!';
        heading=prefix+' '+type+(title?' "'+title+'"':'');
      }else{
        heading='> [!'+b.toType+']'+(target==='github'?'':b.fold)+(title?' '+title:'');
      }
      const first=lines[b.start-1], eol=first.e||defaultEol;
      output.push(indent,heading,move?eol:first.e);
      if(move){
        if(body.length) body.unshift({s:'',e:eol});
        body.unshift({s:b.title,e:first.e});
      }
      for(const {s,e} of body) {
        if(target==='mkdocs') output.push(s?indent+'    '+s:'',e);
        else output.push(indent+(s?'> '+s:'>'),e);
      }
      cursor=b.end;
    }
    copyTo(lines.length);
    return {blocks:report,fences,losses,changed,...(target?{target,markdown:output.join('')}:{})};
  }
  return {run};
})();
if (typeof module!=='undefined') module.exports=AsideMallow;
