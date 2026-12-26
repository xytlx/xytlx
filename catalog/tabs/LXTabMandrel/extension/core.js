'use strict';
const Mandrel = (() => {
  const fail = code => { throw new Error(code); };

  function host(value) {
    if (typeof value !== 'string' || value.length > 512 ||
        /[\s\/\\:?#%@*\[\]\u0000-\u001f\u007f]/u.test(value)) fail('domain');
    let name;
    try {
      name = new URL('https://' + value).hostname.replace(/\.$/,'');
    } catch { fail('domain'); }
    const labels = name.split('.');
    if (name.length > 253 || labels.length < 2 || /^\d+$/.test(labels.at(-1)) ||
        labels.some(part => !/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(part))) fail('domain');
    return name;
  }

  function validate(rules) {
    if (!Array.isArray(rules)) fail('format');
    if (rules.length > 500) fail('limit');
    const seen = new Map();
    return rules.map((r,index) => {
      try {
        if (!r || typeof r.pattern !== 'string' || !Object.hasOwn(r,'group') ||
            Object.keys(r).length !== 2) fail('format');
        const {pattern,group} = r;
        const wild = pattern.startsWith('*.');
        const base = host(wild ? pattern.slice(2) : pattern);
        if (group !== null && (typeof group !== 'string' || !group.trim() || group !== group.trim() ||
            group.length > 48 || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(group))) fail('group');
        const key = (wild ? '*.' : '') + base;
        if (seen.has(key)) fail(seen.get(key) === group ? 'duplicate' : 'conflict');
        seen.set(key,group);
        return {pattern,group,wild,base,index};
      } catch (e) { e.row = index+1; throw e; }
    });
  }

  function match(name,compiled) {
    let best = null;
    for (const item of compiled) {
      if (item.wild ? !name.endsWith('.'+item.base) : name !== item.base) continue;
      // Exceptions always win. Within either class prefer exact, then the longest suffix.
      if (!best || (item.group === null && best.group !== null) ||
          ((item.group === null) === (best.group === null) &&
           ((!item.wild && best.wild) || (item.wild === best.wild && item.base.length > best.base.length))))
        best = item;
    }
    return best;
  }

  function tab({id,url,pinned=false,groupId=-1,windowId=0,pendingUrl}) {
    const row = {id,pinned,groupId,windowId,host:''};
    if (!url || pendingUrl) return row;
    try {
      const u = new URL(url);
      if (!['http:','https:'].includes(u.protocol)) return row;
      const name = host(u.hostname);
      if (name === 'chromewebstore.google.com' || name === 'chrome.google.com' ||
          name === 'microsoftedge.microsoft.com') return row;
      row.host = name;
    } catch { /* Unsupported addresses stay anonymous. */ }
    return row;
  }

  function plan(tabs,rules,groups=[]) {
    const compiled = validate(rules);
    return tabs.map(t => {
      const r = t.pinned || !t.host ? null : match(t.host,compiled);
      const targets = r?.group ? groups.filter(g => g.title === r.group) : [];
      const dest = targets[0]?.id;
      const shared = targets.some(g=>g.shared) || groups.some(g=>g.id===t.groupId && g.shared);
      const reason = t.pinned ? 'pin' : !t.host ? 'special' : !r ? 'none' :
        r.group === null ? 'except' : shared ? 'shared' : targets.length > 1 ? 'multiple' :
        t.groupId === dest ? 'same' : 'move';
      return {...t,rule:r,dest,reason};
    });
  }

  function parse(text) {
    if (typeof text !== 'string' || text.length > 1048576) fail('limit');
    let data;
    try { data = JSON.parse(text); } catch { fail('format'); }
    if (data?.version !== 1 || Object.keys(data).length !== 2) fail('format');
    validate(data.rules);
    return data.rules;
  }
  function serialize(rules) {
    validate(rules);
    return JSON.stringify({version:1,rules},null,2)+'\n';
  }
  return {host,validate,match,tab,plan,parse,serialize};
})();
if (typeof module !== 'undefined') module.exports = Mandrel;
