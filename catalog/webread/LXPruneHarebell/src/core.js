const Harebell=(()=>{
  function lang(value){return value==='zh-CN'?'zh-CN':'en'}
  function check(raw){
    if(raw.length>1048576 || new TextEncoder().encode(raw).length>1048576)throw Error('large');
    if(raw.includes('\0'))throw Error('binary');
    if(!raw.trim())throw Error('empty');
  }
  function parse(raw){
    check(raw);
    const items=[];
    for(const part of raw.replace(/\r\n?/g,'\n').split(/\n(?:[ \t]*\n)+/)){
      if(!part.trim())continue;
      const match=part.match(/^(#{1,3})[ \t]+(\S[^\n]*)(?:\n|$)/);
      if(match)items.push({kind:'h'+match[1].length,text:match[2]});
      const body=part.slice(match?.[0].length||0);
      if(body.trim())items.push({kind:'p',text:body});
      if(items.length>500)throw Error('many');
    }
    return items;
  }
  function selection(size){
    const hidden=new Set();
    return {
      hidden,
      toggle(i){if(!hidden.delete(i))hidden.add(i)},
      undo(){hidden.delete([...hidden].pop())},
      clear(){hidden.clear()},
      kept(){return Array.from({length:size},(_,i)=>i).filter(i=>!hidden.has(i))}
    }
  }
  return {parse,lang,check,selection};
})();
if(typeof module==='object' && module.exports)module.exports=Harebell;
