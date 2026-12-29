'use strict';
// Shared by the offline page and the extension popup. No content classification.
const Junco = (() => {
  const groups = {
    bot:['bot','robot','bot account','机器人','机器人账号','机器人账户'],
    auto:['automated','automated account','automated post','auto-posted','自动发布','自动化账号','自动化账户','自动账号','自动发帖']
  };
  const handle = /^@[\p{L}\p{M}\p{N}_.-]+(?:@[\p{L}\p{M}\p{N}_.-]+)?$/u;
  function review(row,rules,protectedAccounts) {
    const token=row.badge.trim().toLowerCase();
    const kind=Object.keys(groups).find(key=>groups[key].includes(token))||'';
    const safe=protectedAccounts.some(a=>a.toLowerCase()===row.account.toLowerCase());
    const status=safe?'safe':kind&&rules[kind]?'match':'keep';
    return {...row,kind,status};
  }
  function parse(raw) {
    if(raw.length>1048576 || new TextEncoder().encode(raw).length>1048576) throw Error('size');
    const data=raw.replace(/^\uFEFF/,'');
    let rows;
    if(data.trimStart().startsWith('[')){
      try {rows=JSON.parse(data)} catch {throw Error('json')}
    } else {
      const lines=data.replace(/\r?\n$/,'').split(/\r?\n/);
      if(lines.length>500) throw Error('size');
      rows=lines.map(line=>{
        const parts=line.split('\t');
        if(parts.length!==3) return null;
        return {account:parts[0],badge:parts[1],text:parts[2]};
      });
    }
    if(rows.length>500) throw Error('size');
    if(!rows.length) throw Error('empty');
    return rows.map((row,i)=>{
      const {account,badge,text}=row||{};
      if(typeof account!=='string'||account.length>160||!handle.test(account)||
        typeof badge!=='string'||badge.length>80||/[\r\n\t]/.test(badge)||
        typeof text!=='string'||text.length>4096) throw Error('row '+(i+1));
      return {account,badge,text};
    });
  }
  return {groups,handle,review,parse};
})();
if(typeof module!=='undefined')module.exports=Junco;
