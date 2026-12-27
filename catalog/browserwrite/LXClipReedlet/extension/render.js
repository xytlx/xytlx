'use strict';
// All input is presented as text in a small set of inert elements.
function element(name,content='',className=''){
  const el=document.createElement(name);
  if(className)el.className=className;
  if(content)el.textContent=content;
  return el;
}
function showArticle(root,trim,target,base){
  const tags=new Set('p ul ol li strong em i b blockquote hr br pre code figure figcaption table tbody thead tfoot th td tr caption del s section div dt dd dl'.split(' '));
  function append(parent,node){
    if(typeof node==='string'){parent.append(node);return;}
    if(trim && node.extra)return;
    const tag=node.tag;
    if(tag==='img'){
      if(node.alt)parent.append(element('span',node.alt,'caption'));
      return;
    }
    const heading=/^h[1-6]$/.test(tag);
    const name=heading?'h'+Math.min(6,+tag[1]+1):tags.has(tag)?tag==='section'?'div':tag:'span';
    const out=element(name,'',tag==='a'&&Reedlet.url(node.href,base)?'reference':tag==='h1'?'lead':'');
    if(node.start)out.start=node.start;
    for(const ch of node.kids)append(out,ch);
    parent.append(out);
  }
  const content=document.createDocumentFragment();
  for(const node of root.tag==='article'||root.tag==='main'||root.tag==='div'?root.kids:[root])append(content,node);
  target.replaceChildren(content);
}
function paint(text,pre){
  const out=document.createDocumentFragment();
  for(const line of text.split('\n')){
    const type=/^#{1,6} /.test(line)?'heading':/^>/.test(line)?'quote':
      /^(\s*[-+] |\s*\d+\. |\||```)/.test(line)?'syntax':'';
    if(type)out.append(element('span',line,type));
    else{
      const parts=line.split(/(\[[^\]\n[]*\]\(https?:\/\/[^)\n]*\)|\*\*[^*\n]+\*\*|`[^`\n]+`)/g);
      for(let i=0;i<parts.length;i++)out.append(i%2?element('span',parts[i],'link'):parts[i]);
    }
    out.append('\n');
  }
  pre.replaceChildren(out);
}
function proofread(text,target){
  const out=document.createDocumentFragment();
  const lines=text.split('\n');
  function inline(parent,str){
    const patterns=/\\.|`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|~~[^~\n]+~~|\[[^\]\n[]+\]\(https?:\/\/[^)\n]+\)|&(?:amp|lt|gt);/g;
    let i=0;
    for(const match of str.matchAll(patterns)){
      const s=match[0],first=s[0];
      parent.append(str.slice(i,match.index));
      if(first==='\\')parent.append(s.slice(1));
      else if(first==='&')parent.append({'&amp;':'&','&lt;':'<','&gt;':'>'}[s]);
      else if(first==='[')parent.append(element('span',s.slice(1,s.indexOf('](')),'reference'));
      else{
        const wide=s.startsWith('**')||first==='~'?2:1;
        parent.append(element(first==='`'?'code':first==='~'?'del':wide===2?'strong':'em',s.slice(wide,-wide)));
      }
      i=match.index+s.length;
    }
    parent.append(str.slice(i));
  }
  let lists=[],lastLevel=1;
  for(let i=0;i<lines.length;i++){
    const line=lines[i], item=line.match(/^(\s*)(-|\d+\.) (.*)$/);
    if(item){
      const indent=item[1].length,tag=item[2]==='-'?'ul':'ol';
      while(lists.length && lists.at(-1).indent>indent)lists.pop();
      if(lists.at(-1)?.indent===indent && lists.at(-1).tag!==tag)lists.pop();
      if(lists.at(-1)?.indent!==indent){
        const list=element(tag);
        if(tag==='ol')list.start=parseInt(item[2],10);
        (lists.at(-1)?.list.lastElementChild||out).append(list);
        lists.push({indent,tag,list});
      }
      const li=element('li');inline(li,item[3]);lists.at(-1).list.append(li);continue;
    }
    lists=[];
    if(!line.trim())continue;
    if(/^`{3,}/.test(line)){
      const fence=line.match(/^`+/)[0],code=[];
      while(++i<lines.length && lines[i]!==fence)code.push(lines[i]);
      out.append(element('pre',code.join('\n')));continue;
    }
    if(line.startsWith('|') && /^\|[\s|:-]+$/.test(lines[i+1]||'')){
      const table=element('table');let header=true;
      for(;i<lines.length && lines[i].startsWith('|');i++){
        const row=element('tr');
        for(const cell of lines[i].slice(1,-1).split(/(?<!\\)\|/)){
          const td=element(header?'th':'td');inline(td,cell.trim());row.append(td);
        }
        table.append(row);if(header){i++;header=false;}
      }
      out.append(table);i--;continue;
    }
    if(line==='---'){out.append(element('hr'));continue;}
    const h=line.match(/^(#{1,6}) (.*)$/);
    if(h)lastLevel=Math.min(6,lastLevel+1,h[1].length+1);
    const el=element(h?'h'+lastLevel:line.startsWith('> ')?'blockquote':'p');
    inline(el,h?h[2]:line.replace(/^> /,''));out.append(el);
  }
  target.replaceChildren(out);
}
