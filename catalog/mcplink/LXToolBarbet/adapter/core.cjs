'use strict';
// Shared verbatim between the offline page and Node. Never interpret Python.
const Barbet = (() => {
  function check(ok, code) {
    if (!ok) throw new Error(code);
  }
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const exact = (obj, keys) => record(obj) && Object.keys(obj).every(k => keys.includes(k));

  // Compare significant decimal digits before and after JSON number conversion.
  function decimal(token) {
    const [coef, exp='0'] = token.replace(/^-/, '').toLowerCase().split('e');
    const fraction = (coef.split('.')[1] || '').length;
    const digits = coef.replace('.', '').replace(/^0+/, '');
    if (!digits) return '0';
    const significant = digits.replace(/0+$/, '');
    return significant + 'e' + (Number(exp) - fraction + digits.length - significant.length);
  }
  function parseJSON(raw) {
    check(typeof raw === 'string' && raw.length <= 1048576, 'size');
    raw = raw.replace(/^\uFEFF/, '');
    let data;
    try { data = JSON.parse(raw); } catch { throw new Error('json'); }
    // JSON.parse has checked syntax. Inspect source tokens before accepting its result.
    const stack = [];
    const tokens = /"(?:[^"\\]|\\.)*"|[\[\]{}]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    for (const m of raw.matchAll(tokens)) {
      const s = m[0];
      if (s === '[' || s === '{') {
        check(stack.length < 48, 'depth');
        stack.push(s === '{' ? new Set() : null);
      } else if (s === ']' || s === '}') stack.pop();
      else if (s.startsWith('"')) {
        let i = m.index + s.length;
        while (/\s/.test(raw[i])) i++;
        if (raw[i] !== ':') continue;
        const names = stack.at(-1), name = JSON.parse(s);
        check(!names.has(name), 'key');
        names.add(name);
      } else {
        const number = Number(s);
        check(Number.isFinite(number) && (!Number.isInteger(number) || Number.isSafeInteger(number))
          && decimal(s) === decimal(String(number)) && !Object.is(number,-0), 'number');
      }
    }
    return data;
  }

  const ident = '(\\*{0,2}[\\p{ID_Start}_][\\p{ID_Continue}]*)';
  const google = new RegExp('^'+ident+'(?:\\s*\\([^\\n]*?\\))?\\s*:\\s*(.*)$','u');
  const numpy = new RegExp('^'+ident+'(?:\\s*:\\s*.*)?$','u');
  const restName = new RegExp('^'+ident+'$','u');
  function restParam(s) {
    if (!/^:param\s/.test(s)) return;
    const colon = s.indexOf(':',7);
    if (colon < 0) return;
    const name = s.slice(6,colon).trim().split(/\s+/).at(-1);
    return restName.test(name) ? [s,name,s.slice(colon+1)] : null;
  }
  function parseDoc(doc) {
    check(typeof doc === 'string' && doc.length <= 65536 && doc.trim(), 'doc');
    const lines = doc.replace(/\r\n?/g,'\n').split('\n');
    const entries = [];
    let mode='', base=-1, current=null, indent=-1;
    function add(m,style,line,level) {
      check(entries.length < 256 && m[1].length <= 256, 'count');
      current = {line,name:m[1].replace(/^\*+/,''),text:(m[2] || '').trim(),style};
      entries.push(current);
      indent=level;
    }
    for(let i=0;i<lines.length;i++) {
      const raw=lines[i].replace(/\t/g,'    ');
      const depth=raw.length-raw.trimStart().length;
      const s=raw.trim().replace(/^[rRuU]?(?:"""|''')/,'').replace(/(?:"""|''')$/,'').trim();
      if (!s) continue;
      const underline = /^-{3,}$/.test((lines[i+1]||'').trim());
      if (underline || /^(Args|Arguments|Keyword Args|Parameters):$/.test(s)) {
        mode=underline ? (s==='Parameters' ? 'numpy':'') : 'google';
        base=-1;
        current=null;
        if (underline) i++;
        continue;
      }
      if (/^:\w+[\s:]/.test(s) && (!current || depth<=indent || /^:(?:param|type|returns?|raises?)\b/.test(s))) {
        mode=''; current=null;
        const m=restParam(s);
        if (m) add(m,'rest',i+1,depth);
        continue;
      }
      if (current && depth>indent) {
        current.text += (current.text?' ':'')+s;
        continue;
      }
      current=null;
      if (!mode || (base>=0 && depth<base) || /^(Returns?|Yields?|Raises|Notes?|Examples?|See Also|Attributes|Warnings?|References):$/.test(s)) {
        mode='';
        continue;
      }
      const m=s.match(mode==='google'?google:numpy);
      if (m && (base===-1 || depth===base)) {
        base=depth;
        add(m,mode,i+1,depth);
      }
    }
    return entries;
  }

  function align(request) {
    check(exact(request,['tool','docstring','accept']), 'args');
    const {tool,docstring,accept=[]} = request;
    const entries = parseDoc(docstring);
    const schema = tool?.inputSchema, props = schema?.properties;
    check(record(tool) && typeof tool.name==='string' && tool.name.trim() && tool.name.length<=256 &&
      record(schema) && schema.type==='object' && record(props), 'tool');
    check(JSON.stringify(tool).length<=262144, 'size');
    const names=Object.keys(props);
    check(names.length<=256 && names.every(n=>n.trim() && n.length<=256), 'count');
    check(Array.isArray(accept) && accept.length<=names.length,'choice');
    const source=new Map(), byLine=new Map();
    for (const entry of entries) {
      if (!source.has(entry.name)) source.set(entry.name,[]);
      source.get(entry.name).push(entry);
      byLine.set(entry.line,entry);
    }
    const suggestions=names.map(target=>{
      const field=props[target];
      check(record(field) && (!Object.hasOwn(field,'description') || typeof field.description==='string'), 'field');
      if (Object.hasOwn(field,'type')) {
        const types=Array.isArray(field.type)?field.type:[field.type];
        check(types.length && types.every(t=>typeof t==='string'),'field');
      }
      const current=field.description??null;
      const hits=source.get(target)||[];
      const first=hits.length===1 ? hits[0] : null;
      const locked=!!current?.trim();
      let status;
      if (hits.length>1) status='duplicate';
      else if (!first?.text) status=locked?'kept':'missing';
      else if (!locked) status='ready';
      else status=current.trim()===first.text?'same':'conflict';
      return {target,status,current,locked,line:first?.line??null};
    });
    const changes=[], unresolved=[], used=new Set(), chosen=new Set();
    const result={entries,suggestions,changes,unresolved};
    if (accept.length) result.tool=structuredClone(tool);
    for (const choice of accept) {
      check(exact(choice,['line','target']),'choice');
      const {line,target}=choice;
      const row=suggestions.find(r=>r.target===target), entry=byLine.get(line);
      check(row && !row.locked && entry?.text && !chosen.has(target) && !used.has(line),'choice');
      used.add(line);
      chosen.add(target);
      result.tool.inputSchema.properties[target].description=entry.text;
      const key=target.replace(/~/g,'~0').replace(/\//g,'~1');
      changes.push({target,line,source:entry.name,path:'/inputSchema/properties/'+key+'/description',
        before:row.current,after:entry.text});
    }
    for (const {target,status,line} of suggestions) {
      if (chosen.has(target) || ['kept','same'].includes(status)) continue;
      if (status==='duplicate') {
        if (!props[target].description?.trim() && source.get(target).every(e=>used.has(e.line)))
          unresolved.push({name:target,line:null,reason:'missing'});
        continue;
      }
      unresolved.push({name:target,line,reason:status==='ready' ? (used.has(line)?'missing':'pending') : status});
    }
    for (const {name,line,text} of entries) {
      if (used.has(line)) continue;
      const issue=reason=>unresolved.push({name,line,reason});
      if (source.get(name).length>1) issue('duplicate');
      if (!Object.hasOwn(props,name)) issue('unknown');
      else if (chosen.has(name) && source.get(name).length===1) issue('unused');
      if (!text) issue('empty');
    }
    return result;
  }
  return {parseJSON,parseDoc,align,record};
})();
if (typeof module !== 'undefined') module.exports=Barbet;
