(() => {
  'use strict';
  function read(raw,format){
    if(typeof raw!=='string'||!raw.trim()||raw.includes('\0'))throw Error('empty');
    if(raw.length>2000000||new TextEncoder().encode(raw).length>2000000)throw Error('large');
    let result=[];
    if(format==='json'){
      let obj;
      try{obj=JSON.parse(raw)}catch{throw Error('badJSON')}
      const data=Array.isArray(obj)?obj:obj?.messages;
      if(!Array.isArray(data)||!data.length)throw Error('badJSON');
      if(data.length>2000)throw Error('large');
      result=data.map(m=>{
        if(typeof m?.role!=='string'||typeof m.content!=='string'||!m.content.trim()||
          m.role.length>200||m.role.includes('\0')||m.content.includes('\0'))throw Error('badJSON');
        return {role:m.role,content:m.content};
      });
    }else{
      const lines=raw.split(/\r\n?|\n/);
      if(lines.length>30000)throw Error('large');
      let role='',part=[],fence=false;
      function flush(){
        const content=part.join('\n');
        if(content.trim())result.push({role,content});
        part=[];
      }
      for(let line of lines){
        const who=!fence&&line.match(/^(User|Assistant|System|You|Me|AI|Human|用户|助手|系统|我|你)[：:] ?/i);
        if(who){flush();role=who[1];line=line.slice(who[0].length)}
        if(/^\s*\x60{3}/.test(line))fence=!fence;
        part.push(line);
      }
      flush();
      if(!result.length)result=[{role:'',content:raw}];
    }
    if(result.length>2000||result.reduce((sum,r)=>sum+r.content.split('\n').length,0)>30000)throw Error('large');
    return result;
  }
  function blocks(content){
    const lines=content.replace(/\r\n?/g,'\n').split('\n');
    const out=[];
    const fence=s=>/^\s*\x60{3}/.test(s);
    const cells=s=>s.trim().replace(/^\||\|$/g,'').split('|').map(a=>a.trim());
    let text=[];
    function flush(){
      if(text.length)out.push({type:'text',value:text.join('\n')});
      text=[];
    }
    for(let i=0;i<lines.length;){
      const line=lines[i++];
      if(fence(line)){
        flush();const source=[];
        while(i<lines.length&&!fence(lines[i]))source.push(lines[i++]);
        i++;out.push({type:'code',value:source.join('\n')});
      }else if(line.includes('|')&&lines[i]?.includes('|')&&cells(lines[i]).every(s=>/^:?-{3,}:?$/.test(s))){
        const head=cells(line);
        if(head.length>40||head.length!==cells(lines[i]).length){text.push(line);continue}
        flush();const rows=[head];i++;
        while(lines[i]?.includes('|')&&!fence(lines[i])){
          const row=cells(lines[i]);
          if(row.length!==head.length)break;
          rows.push(row);i++;
        }
        out.push({type:'table',value:rows});
      }else if(line.trim())text.push(line);
      else flush();
    }
    flush();return out;
  }
  const api={read,blocks};
  if(typeof module==='object')module.exports=api;
  else globalThis.FernParse=api;
})();
