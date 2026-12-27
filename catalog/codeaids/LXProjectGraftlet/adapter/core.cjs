'use strict';

// Treat paths as data in a virtual project. Never consult the host file system.
const Graftlet = (() => {
  const defaults = {directory:'.', base:'tsconfig.json', output:'tsconfig.check.json'};
  function fail(code, at = {}) {
    throw Object.assign(new Error(code), {code, at});
  }
  function fields(value, keys) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        Object.keys(value).some(key => !keys.includes(key))) fail('input');
  }
  const fold = path => path.normalize('NFC').toLowerCase();
  function clean(value, at) {
    if (typeof value !== 'string') fail('input', at);
    if (value.length > 512) fail('limit', at);
    let path = value.trim();
    if (/^['"]/.test(path)) {
      if (path.length < 2 || path.at(-1) !== path[0] || /\\[0-7]{3}/.test(path)) fail('path', at);
      path = path.slice(1,-1);
    }
    path = path.replaceAll('\\','/').replace(/^(\.\/)+/, '');
    if (at.field === 'directory' && path === '.') return path;
    if (at.field === 'directory') path = path.replace(/\/$/, '');
    if (!path || /[\p{Cc}\p{Cs}\p{Cf}\u2028\u2029<>:"|?*;&$%!\x60]/u.test(path) ||
        path.split('/').some(p => !p || p.length > 255 || p !== p.trim() || p.endsWith('.') ||
          /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(\.|$)/i.test(p)) ||
        (['base','output'].includes(at.field) && !path.endsWith('.json'))) fail('path',at);
    return path;
  }
  function relative(destination, target) {
    const from = destination.split('/').slice(0,-1);
    const to = target.split('/');
    let i = 0;
    while (i < from.length && i < to.length-1 && from[i] === to[i]) i++;
    return ('../'.repeat(from.length-i) || './') + to.slice(i).join('/');
  }
  function rules(projects) {
    if (!Array.isArray(projects) || projects.length < 1 || projects.length > 16) fail('input');
    const directories = new Set(), bases = new Set(), outputs = new Set();
    const items = projects.map((item, i) => {
      fields(item, Object.keys(defaults));
      const get = field => clean(item[field], {project:i+1, field});
      const directory = get('directory'), base = get('base'), output = get('output');
      if (directories.has(fold(directory)) || outputs.has(fold(output)) ||
          outputs.has(fold(base)) || bases.has(fold(output)) || fold(output) === fold(base))
        fail('conflict', {project:i+1});
      directories.add(fold(directory));
      outputs.add(fold(output));
      bases.add(fold(base));
      return {directory, base, output};
    });
    if (!directories.has('.')) fail('conflict');
    for (const [i,item] of items.entries()) {
      for (const file of [...bases,...outputs]) {
        const below = path => fold(path).startsWith(file+'/');
        if (below(item.base) || below(item.output) || below(item.directory) || fold(item.directory)===file)
          fail('conflict',{project:i+1});
      }
    }
    return items;
  }
  function parseLine(raw, i) {
    const line = i+1;
    let text = raw.trim();
    if (!text) return null;
    if (/^(?:UU|AA|UD|DU|AU|UA|DD)[ \t]+/.test(text)) fail('path',{line});
    let status = '';
    const prefix = /^(\?\?|[MADT]{1,2}|[RC]\d{0,3})[ \t]+/.exec(text);
    if (prefix) {
      status = prefix[1];
      text = text.slice(prefix[0].length);
    }
    if (/^[RC]/.test(status)) {
      const pair = text.split(/\t| -> /);
      if (pair.length !== 2) fail('path',{line});
      clean(pair[0],{line});
      text = pair[1];
    }
    return {line, path:clean(text,{line}), deleted:status.includes('D')};
  }
  function plan(input) {
    fields(input,['changes','projects']);
    if (typeof input.changes !== 'string') fail('input');
    if (input.changes.length > 65536) fail('limit');
    const lines = input.changes.split(/\r\n?|\n/);
    if (lines.at(-1) === '') lines.pop();
    if (lines.length > 2000) fail('limit');
    const projects = rules(input.projects === undefined ? [defaults] : input.projects);
    const rows = lines.map(parseLine).filter(Boolean);
    const removed = new Set(rows.filter(row=>row.deleted).map(row=>row.path));
    const seen = new Map(), spelling = new Map(), skipped = [];
    const buckets = new Map(projects.map(p=>[p,[]]));
    const nested = projects.filter(p=>p.directory !== '.').sort((a,b)=>b.directory.length-a.directory.length);
    const fallback = projects.find(p=>p.directory === '.');
    for (const {line,path} of rows) {
      const key = fold(path);
      if (spelling.has(key) && spelling.get(key) !== path) fail('case',{line});
      spelling.set(key,path);
      const reason = removed.has(path) ? 'deleted' :
        !/\.(?:tsx?|mts|cts)$/.test(path) ? 'unsupported' : seen.has(path) ? 'duplicate' : null;
      if (reason) {
        skipped.push({line,path,reason});
        continue;
      }
      const project = nested.find(p=>key.startsWith(fold(p.directory)+'/')) || fallback;
      if (project !== fallback && !path.startsWith(project.directory+'/')) fail('case',{line});
      seen.set(path,line);
      buckets.get(project).push(relative(project.output,path));
    }
    if (!seen.size) fail('empty');
    const groups = projects.filter(p=>buckets.get(p).length).map(p=>({
      ...p, config:{extends:relative(p.output,p.base),compilerOptions:{noEmit:true},files:buckets.get(p),include:[]}
    }));
    return {count:seen.size, groups, skipped};
  }
  return {plan, defaults, json: config => JSON.stringify(config,null,2)+'\n'};
})();
if (typeof module !== 'undefined') module.exports = Graftlet;
