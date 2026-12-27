const studio = (()=>{
  const entities={'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'};
  function markup(lines,modes){
    return lines.map((line,i)=>{
      if(!['ltr','rtl','auto'].includes(modes[i]))throw Error('Invalid direction');
      return '<p dir="'+modes[i]+'">'+line.replace(/[&<>"']/g,c=>entities[c])+'</p>';
    }).join('\n');
  }
  function scan(lines){
    const result=[];
    lines.forEach((line,i)=>{
      let col=0;
      for(const c of line){
        col++;
        if(/\p{Bidi_Control}/u.test(c)){
          const code='U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
          result.push({line:i+1,col,code});
        }
      }
    });
    return result;
  }
  function problem(text){
    if(!text)return 'empty';
    return text.length>50000 || text.split('\n',501).length>500?'large':null;
  }
  function reconcile(old,modes,lines){
    if(old.length===lines.length)return modes.slice();
    let start=0,end=0;
    const len=Math.min(old.length,lines.length);
    while(start<len && old[start]===lines[start])start++;
    while(start+end<len && old[old.length-1-end]===lines[lines.length-1-end])end++;
    return [...modes.slice(0,start),...Array(lines.length-start-end).fill('auto'),...modes.slice(old.length-end)];
  }
  return {markup,scan,problem,reconcile};
})();
if(typeof module!=='undefined')module.exports=studio;
