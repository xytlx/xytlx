'use strict';
const Reedlet = (() => {
  function url(value, base) {
    const raw=String(value||'').trim();
    if (!raw || raw.length>4096 || /[\x00-\x1f\\]/.test(raw)) return '';
    try {
      const u=new URL(raw,base||undefined);
      if (!/^https?:$/.test(u.protocol) || u.username || u.password) return '';
      if (/(?:^|\/)(?:reset|token|auth|password|session|secret|login|sign-in|oauth|invite|verify)(?:[./;=]|$)|[a-z0-9_-]{48,}/i.test(decodeURIComponent(u.pathname))) return '';
      u.hash=''; u.search='';
      return u.href.replace(/[()*_`]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
    } catch { return ''; }
  }

  function filename(value) {
    let name=Array.from(value.replace(/[\x00-\x1f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g,'-').trim())
      .slice(0,85).join('').replace(/[. ]+$/g,'');
    if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(name)) name='_'+name;
    return (name||'note')+'.md';
  }

  function clean(text) {
    return text.replace(/\b(?:authorization|proxy-authorization|cookie|set-cookie)\s*[:=][^\r\n]*/gi,'•••')
      .replace(/\b(?:password|passwd|api[_-]?key|access[_-]?token|secret|sessionid|token)\s*[:=]\s*(?:"[^"\n]*"|'[^'\n]*'|\S+)|\bbearer\s+\S+/gi,'•••')
      .replace(/https?:\/\/[^\s<>"']+/gi,s=>url(s)||'•••')
      .replace(/[\u202a-\u202e\u2066-\u2069]/g,'');
  }
  const escape = text => clean(text).replace(/\\/g,'\\\\').replace(/([*_[\]`~])/g,'\\$1')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/^(\s*)([#+-]|\d+[.)])(?=\s|$)/,'$1\\$2');
  function plain(node) {
    if(typeof node==='string')return node;
    return node.tag==='br'?'\n':node.kids.map(plain).join('');
  }
  function fence(value,min) {
    let width=min;
    for(const chunk of value.matchAll(/`+/g))width=Math.max(width,chunk[0].length+1);
    return '`'.repeat(width);
  }
  function markdown(root,base='',trim=true,omit=null) {
    const hidden=node=>node===omit || (trim && node.extra);
    function children(node) {return node.kids.map(render).join('');}
    function block(text) {return text.trim()?'\n\n'+text.trim()+'\n\n':'';}
    function tidy(text) {return text.trim().replace(/\n(?:[ \t]*\n){2,}/g,'\n\n');}
    function list(node) {
      let i=node.start||1;
      return node.kids.filter(x=>x.tag==='li'&&!hidden(x)).map(item=>{
        const prefix=node.tag==='ol'?(i++)+'. ':'- ';
        const parts=item.kids.filter(x=>!hidden(x)).map(x=>
          ['ul','ol'].includes(x.tag)?'\n'+list(x)+'\n':render(x));
        const content=tidy(parts.join('')).replace(/\n\n/g,'\n');
        return content?prefix+content.replace(/\n/g,'\n'+' '.repeat(prefix.length)):'';
      }).filter(Boolean).join('\n');
    }
    function table(node) {
      const rows=[];
      function collect(group) {
        for(const row of group.kids) {
          if(hidden(row))continue;
          if(['thead','tbody','tfoot'].includes(row.tag))collect(row);
          if(row.tag==='tr'){
            const cells=row.kids.filter(c=>/^(td|th)$/.test(c.tag)&&!hidden(c));
            if(cells.length)rows.push(cells.map(c=>children(c).trim().replace(/\n+/g,' ').replace(/\|/g,'\\|')));
          }
        }
      }
      collect(node);
      if(!rows.length)return '';
      const w=rows.reduce((a,r)=>Math.max(a,r.length),0);
      if(w*rows.length>50000)throw Error('large');
      rows.splice(1,0,Array(w).fill('---'));
      return block(rows.map(r=>'| '+r.concat(Array(w-r.length).fill('')).join(' | ')+' |').join('\n'));
    }
    const code=[];
    function render(node) {
      if(hidden(node))return '';
      if(typeof node==='string')return escape(node.replace(/\0/g,'').replace(/\s+/g,' '));
      const {tag}=node;
      if(tag==='br')return '  \n';
      if(tag==='hr')return block('---');
      if(tag==='img')return node.alt?'*'+escape(node.alt)+'*':'';
      if(tag==='pre'||tag==='code'){
        const raw=clean(plain(node)).replace(/\r\n?/g,'\n').replace(/\n$/,'').replace(/\0/g,'');
        const mark=fence(raw,tag==='pre'?3:1);
        if(tag==='pre'){
          const lang=/^[\w+-]{1,25}$/.test(node.lang||'')?node.lang:'';
          code.push(mark+lang+'\n'+raw+'\n'+mark);
          return block('\0'+(code.length-1)+'\0');
        }
        const pad=/^`|`$/.test(raw)?' ':'';
        return mark+pad+raw.replace(/\n/g,' ')+pad+mark;
      }
      if(tag==='ul'||tag==='ol')return block(list(node));
      if(tag==='table')return table(node);
      const body=children(node),v=body.trim();
      if(!v)return body;
      if(/^h[1-6]$/.test(tag))return block('#'.repeat(Number(tag[1]))+' '+v.replace(/\n+/g,' '));
      if(tag==='blockquote')return block(tidy(v).split('\n').map(x=>'> '+x).join('\n'));
      if(tag==='a'){
        const href=url(node.href,base);
        return href?'['+v+']('+href+')':body;
      }
      if(['strong','b','em','i','del','s'].includes(tag)){
        const mark=['strong','b'].includes(tag)?'**':['del','s'].includes(tag)?'~~':'*';
        return body.replace(v,()=>mark+v+mark);
      }
      if(tag==='figcaption')return block('*'+v+'*');
      if(['p','div','article','section','main','header','figure','caption','li','dt','dd'].includes(tag))return block(v);
      return body;
    }
    return tidy(render(root)).replace(/^([> ]*)\0(\d+)\0/gm,(_,indent,i)=>code[i].split('\n').map(x=>indent+x).join('\n'));
  }
  return {url,filename,clean,escape,plain,markdown};
})();
if(typeof module!=='undefined')module.exports=Reedlet;
