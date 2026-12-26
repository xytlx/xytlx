'use strict';
const Manifest = (() => {
  const groups = ['commands','settings','keys','menus','activation','engines','entries'];
  const limit = 2 * 1024 * 1024;
  const fail = reason => { throw new Error(reason); };
  const isMap = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const isText = x => typeof x === 'string' && x.trim().length > 0;
  const schema = ok => { if (!ok) fail('schema'); };
  const list = x => x === undefined ? [] : Array.isArray(x) ? x : [x];
  const unique = xs => [...new Set(xs)];
  // Only sort object members. Order inside a value (e.g. a default array) matters.
  function canonical(x) {
    if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
    if (!isMap(x)) return JSON.stringify(x);
    return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}';
  }

  function selectFile(files, folder) {
    const choices = Array.from(files).filter(file => !folder ||
      /^[^/]+\/(?:extension\/)?package\.json$/.test(file.webkitRelativePath));
    if (choices.length !== 1) fail('folder');
    if (choices[0].size > limit) fail('size');
    return choices[0];
  }

  function parse(text) {
    if (text.length > limit || new TextEncoder().encode(text).length > limit) fail('size');
    let m;
    try { m = JSON.parse(text.replace(/^\uFEFF/,'')); } catch { fail('json'); }
    if (!isMap(m) || !isText(m.name) || !isText(m.version) ||
        (!m.contributes && !m.engines?.vscode && !m.activationEvents && !m.main && !m.browser)) fail('manifest');
    let nodes = 0;
    function bound(x, depth) {
      if (depth > 60 || ++nodes > 100000) fail('size');
      if (typeof x === 'number' && !Number.isFinite(x)) fail('schema');
      if (x && typeof x === 'object') for (const v of Object.values(x)) bound(v,depth+1);
    }
    bound(m,0);
    schema(m.publisher === undefined || isText(m.publisher));
    const records = [], c = m.contributes === undefined ? {} : m.contributes;
    schema(isMap(c));
    function put(group, key, value, context = '', category = '') {
      if (records.length >= 10000 || key.length > 2048 || context.length > 2048) fail('size');
      const id = JSON.stringify([group,context,category,key]);
      records.push({group,key,context,category,id,value,signature:canonical(value)});
    }
    for (const item of list(c.commands)) {
      schema(isMap(item) && isText(item.command));
      put('commands',item.command,item);
    }
    for (const obj of list(c.configuration)) {
      schema(isMap(obj) && isMap(obj.properties));
      const {properties,...metadata}=obj;
      if (Object.keys(metadata).length)
        put('settings',isText(obj.id)?obj.id:'configuration',metadata,'configuration');
      for (const [key,value] of Object.entries(properties)) {
        schema(isText(key) && isMap(value));
        put('settings',key,value);
      }
    }
    if (c.configurationDefaults !== undefined) {
      schema(isMap(c.configurationDefaults));
      for (const [key,value] of Object.entries(c.configurationDefaults))
        put('settings',key,{default:value},'configurationDefaults');
    }
    for (const item of list(c.keybindings)) {
      schema(isMap(item) && isText(item.command) && isText(item.key));
      put('keys',item.command,item);
    }
    if (c.menus !== undefined) {
      schema(isMap(c.menus));
      for (const [place,items] of Object.entries(c.menus)) {
        schema(Array.isArray(items) && isText(place));
        for (const item of items) {
          schema(isMap(item) && (isText(item.command) || isText(item.submenu)));
          const type = isText(item.command) ? 'command' : 'submenu';
          put('menus',item[type],item,place,type);
        }
      }
    }
    if (m.activationEvents !== undefined) {
      schema(Array.isArray(m.activationEvents));
      for (const event of m.activationEvents) {
        schema(isText(event));
        put('activation',event,event);
      }
    }
    if (m.engines !== undefined) {
      schema(isMap(m.engines));
      for (const [key,value] of Object.entries(m.engines)) {
        schema(isText(value));
        put('engines',key,value);
      }
    }
    for (const key of ['main','browser']) if (m[key] !== undefined) {
      schema(isText(m[key]) || (key === 'browser' && isMap(m[key])));
      put('entries',key,m[key]);
    }
    const id = (m.publisher || '?') + '.' + m.name;
    return {id,version:m.version,known:!!m.publisher,records};
  }

  // Compare digit strings without losing precision. Build metadata has no precedence.
  function versionOrder(a,b) {
    function split(s) {
      const m = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\w-]+(?:\.[\w-]+)*))?(?:\+[\w-]+(?:\.[\w-]+)*)?$/.exec(s);
      if (!m || s.includes('_')) return;
      const pre = m[4]?.split('.') || [];
      if (pre.some(v=>/^0\d+$/.test(v))) return;
      return [...m.slice(1,4),...pre];
    }
    const x=split(a), y=split(b);
    if (!x || !y) return null;
    for (let i=0; i<Math.max(x.length,y.length); i++) {
      const u=x[i], v=y[i];
      if (u===v) continue;
      if (u===undefined) return i===3 ? 1 : -1;
      if (v===undefined) return i===3 ? -1 : 1;
      const p=/^\d+$/.test(u), q=/^\d+$/.test(v);
      if (p!==q) return p ? -1 : 1;
      if (p && u.length!==v.length) return u.length-v.length;
      return u<v ? -1 : 1;
    }
    return 0;
  }

  // Buckets and occurrence queues prevent a second binding from overwriting the first.
  function bucket(items, key) {
    const map=new Map();
    for (const item of items) {
      const k=key(item);
      if (!map.has(k)) map.set(k,[]);
      map.get(k).push(item);
    }
    return map;
  }

  function compare(left,right) {
    const notes = new Set(), rows=[];
    if (left.id.toLowerCase()!==right.id.toLowerCase()) notes.add('mismatch');
    if (!left.known || !right.known) notes.add('identity');
    const precedence=versionOrder(left.version,right.version);
    if (precedence===null) notes.add('version');
    else if (precedence>0) notes.add('lower');
    const all=[...left.records,...right.records];
    for (const group of groups) {
      const select=m=>m.records.filter(x=>x.group===group);
      const a=select(left), b=select(right);
      const seq=list=>list.map(r=>r.id+' '+r.signature);
      const x=seq(a), y=seq(b);
      if (x.length===y.length && x.some((s,i)=>s!==y[i])) {
        x.sort(); y.sort();
        if (x.every((s,i)=>s===y[i])) notes.add('order');
      }
    }
    const a=bucket(left.records,r=>r.id), b=bucket(right.records,r=>r.id);
    for (const id of unique(all.map(r=>r.id))) {
      let old=a.get(id)||[], next=b.get(id)||[];
      const {group,key,context,category}=old[0]||next[0];
      if (Math.max(old.length,next.length)>1) notes.add(group==='keys'?'multi':'repeat');
      function emit(before,after) {
        const kind = before===undefined ? 'added' : after===undefined ? 'removed' : 'changed';
        const fields=kind==='changed' && isMap(before) && isMap(after) ?
          unique([...Object.keys(before),...Object.keys(after)]).filter(k=>
            canonical(Object.hasOwn(before,k)?before[k]:undefined)!==canonical(Object.hasOwn(after,k)?after[k]:undefined)) : [];
        rows.push({group,key,context,category,kind,before,after,fields});
      }
      function match(by, skipExact=false) {
        const pools=bucket([...next].reverse(),by), paired=new Set();
        old=old.filter(r=>{
          const partner=pools.get(by(r))?.pop();
          if (!partner) return true;
          paired.add(partner);
          if (!skipExact) emit(r.value,partner.value);
          return false;
        });
        next=next.filter(r=>!paired.has(r));
      }
      match(r=>r.signature,true);
      if (group==='keys' || group==='menus') {
        // Preserve the primary chord when only a platform override changed.
        if (group==='keys') match(r=>canonical([r.value.when,r.value.key]));
        match(r=>canonical(r.value.when));
        if (group==='keys') match(r=>r.value.key);
      }
      match(()=>0);
      old.forEach(r=>emit(r.value,undefined));
      next.forEach(r=>emit(undefined,r.value));
    }
    rows.sort((a,b)=>groups.indexOf(a.group)-groups.indexOf(b.group));
    return {left,right,rows,notes:[...notes]};
  }
  function filter(rows,{visible,kind,group,q}={}) {
    const term=(q||'').trim().toLowerCase();
    return rows.filter(r=>(!visible || groups.indexOf(r.group)<4) &&
      (!kind || kind==='all' || kind===r.kind) && (!group || group==='all' || group===r.group) &&
      (!term || JSON.stringify([r.key,r.context,r.before,r.after]).toLowerCase().includes(term)));
  }
  function markdown(diff,rows,language,sample=false) {
    const messages = typeof module === 'undefined' ? UI_TEXT : require('./messages.json');
    const t = messages[language] || messages.en;
    // Use a longer code span than any run in the input. No raw multiline values.
    function code(text) {
      const s=String(text).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,
        ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0'));
      const fence=String.fromCharCode(96).repeat(1+(s.match(/\x60+/g)||[]).reduce((n,r)=>Math.max(n,r.length),0));
      return fence+(/^\x60|\x60$/.test(s)?' '+s+' ':s)+fence;
    }
    const fmt=m=>code(m.id+' @ '+m.version);
    const counts=['added','changed','removed'].map(k=>t[k]+' '+rows.filter(r=>r.kind===k).length);
    const out=['# '+t.summary+(sample?' · '+t.sampleLabel:''),'',fmt(diff.left)+' → '+fmt(diff.right),'',
      t.scope+' '+rows.length+' / '+diff.rows.length+'  ·  '+counts.join('  ·  ')];
    const important=['mismatch','lower','identity','version'];
    for (const k of diff.notes) if (important.includes(k)) out.push('','> '+t[k]);
    if (!rows.length) out.push('',diff.rows.length?t.empty:t.noChanges);
    for (const area of groups) {
      const subset=rows.filter(r=>r.group===area);
      if (!subset.length) continue;
      out.push('','## '+t[area],'');
      for (const r of subset) {
        const label=[r.context,r.category==='submenu'?'submenu':'',r.key].filter(Boolean).join(' / ');
        out.push('- **'+t[r.kind]+'** '+code(label));
        if (r.fields.length) {
          const fieldValue=(obj,k)=>Object.hasOwn(obj,k)?code(JSON.stringify(obj[k])):t.unset;
          for (const key of r.fields)
            out.push('  - '+code(key)+'  '+fieldValue(r.before,key)+' → '+fieldValue(r.after,key));
        } else {
          for (const side of ['before','after']) if (r[side]!==undefined)
            out.push('  - '+t[side]+' '+code(JSON.stringify(r[side])));
        }
      }
    }
    out.push('','## '+t.notes,'','- '+t.limit,'- '+t.orderTip);
    for (const k of diff.notes) if (!important.includes(k) && k!=='order') out.push('- '+t[k]);
    return out.join('\n')+'\n';
  }
  return {parse,selectFile,compare,groups,filter,limit,markdown};
})();
if (typeof module !== 'undefined') module.exports=Manifest;
