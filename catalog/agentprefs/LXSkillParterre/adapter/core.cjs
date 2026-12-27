'use strict';
// Shared by the editor and the adapter. Metadata is text, never an executable schema.
const Parterre = (() => {
  const limits = {file:262144, total:4194304, json:8388608, count:100, roles:32};
  const bytes = text => new TextEncoder().encode(text).length;
  const clean = s => typeof s === 'string' && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s)
    && !/[\ud800-\udfff]/u.test(s);
  function check(value, code='invalid') {
    if (!value) throw new Error(code);
  }
  function validRole(s) {
    return typeof s === 'string' && s.length <= 48 && s === s.trim() &&
      /^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._-]*$/u.test(s);
  }
  function shape(o, keys) {
    return o !== null && typeof o === 'object' && !Array.isArray(o) &&
      Object.keys(o).length === keys.length && keys.every(k=>Object.hasOwn(o,k));
  }
  function skillCheck(s) {
    check(shape(s,['id','name','description','body']));
    check(typeof s.id === 'string' && /^s[1-9][0-9]{0,5}$/.test(s.id));
    check(clean(s.name) && s.name.trim() && s.name.length <= 160 &&
      !/[\r\n\t\u202a-\u202e\u2066-\u2069]/.test(s.name),'metadata');
    check(clean(s.description) && s.description.length <= 2048,'metadata');
    check(clean(s.body) && s.body.trim(),'empty');
    check(bytes(s.body) <= limits.file,'large');
    return s;
  }
  function validate(doc, role) {
    check(shape(doc,['version','role','skills']) && doc.version === 1);
    check(validRole(role) && doc.role === role,'role');
    check(Array.isArray(doc.skills) && doc.skills.length <= limits.count);
    const ids = new Set();
    let total=0;
    for (const item of doc.skills) {
      const s=skillCheck(item);
      check(!ids.has(s.id));
      ids.add(s.id);
      total+=bytes(s.name)+bytes(s.description)+bytes(s.body);
    }
    check(total<=limits.total && bytes(JSON.stringify(doc,null,2)+'\n')<=limits.json,'large');
    return doc;
  }
  function catalog(role, library, selected) {
    return validate({version:1,role,skills:library.filter(s=>selected.has(s.id))},role);
  }
  function scalar(value) {
    if (value.startsWith('"')) {
      try { return JSON.parse(value); } catch { throw new Error('metadata'); }
    }
    if (value.startsWith("'")) {
      check(/^'(?:[^']|'')*'$/.test(value),'metadata');
      return value.slice(1,-1).replaceAll("''","'");
    }
    return value;
  }
  function parseSkill(input, filename, id) {
    check(clean(input),'encoding');
    check(bytes(input)<=limits.file,'large');
    let body=input.replace(/^\ufeff/,'');
    const meta=Object.create(null);
    if (/^---[ \t]*(?:\r?\n|$)/.test(body)) {
      const head=/^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*\r?$(?:\n)?/m.exec(body);
      check(head && head.index===0,'metadata');
      body=body.slice(head[0].length);
      const lines=head[1].split(/\r?\n/);
      for (let i=0;i<lines.length;i++) {
        const m=/^(name|description)\s*:\s*(.*)$/.exec(lines[i]);
        if (!m) continue;
        const [,k,v]=m;
        check(!Object.hasOwn(meta,k),'metadata');
        const block=/^[>|][-+]?$/.test(v.trim());
        const parts=[];
        while (i+1<lines.length && /^(?:[ \t]|$)/.test(lines[i+1])) {
          const part=lines[++i].trim();
          if (block || part) parts.push(part);
        }
        meta[k]=block ? parts.join(v[0]==='|'?'\n':' ').trim()
          : [scalar(v.trim()),...parts].join(' ').trim();
      }
    }
    const fallback=body.match(/^# +([^\r\n]+)/m)?.[1].trim() || filename.replace(/\.md$/i,'') || id;
    const name=meta.name || Array.from(fallback).slice(0,80).join('');
    return skillCheck({id,name,description:meta.description||'',body});
  }
  return {parseSkill, catalog, validate, validRole, limits, shape};
})();
if (typeof module !== 'undefined') module.exports = Parterre;
