'use strict';

// Pure, case-sensitive comparison. No filesystem lookups or user-built regexes.
const OwnerBough = (() => {
  const limits = { rules: 2999999, paths: 4000000 };
  const unsafe = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
  const owner = /^(?:@[A-Za-z0-9][A-Za-z0-9-]*(?:\/[A-Za-z0-9][A-Za-z0-9_.-]*)?|[A-Za-z0-9_+.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})$/;
  const split = text => text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);

  function parse(text) {
    const rules = [], issues = [];
    split(text).forEach((source, index) => {
      const line = index + 1;
      const value = source.replace(/^[ \t]+/,'');
      if (!value || value.startsWith('#')) return;
      if (value.length > 4096 || rules.length + issues.length >= 10000) throw Error('complex');
      let stop = 0;
      while (stop < value.length && !/[ \t]/.test(value[stop])) {
        stop += value[stop] === '\\' && stop+1 < value.length ? 2 : 1;
      }
      const pattern = value.slice(0,stop);
      const owners = [];
      for (const word of value.slice(stop).split(/[ \t]+/)) {
        if (word.startsWith('#')) break;
        if (word) owners.push(word);
      }
      if (/^(?:!|\\#)|[[\]]/.test(pattern)) {
        issues.push({line, code:'skipped'});
        return;
      }
      const decoded = pattern.replace(/\\ /g,' ');
      const directory = decoded.endsWith('/');
      const name = decoded.replace(/^\//,'').replace(/\/$/,'');
      const parts = name.split('/');
      const rooted = decoded.startsWith('/') || parts.length > 1;
      const uncertain = !name || decoded.includes('//') || decoded.includes('\\') ||
        unsafe.test(decoded) || parts.some(p => p === '.' || p === '..');
      const code = uncertain ? 'syntax' : !owners.every(token =>
        owner.test(token) && !token.endsWith('-') && !token.includes('..') &&
        (!token.startsWith('@') || !/--|-$/.test(token.split('/')[0]))) ? 'owner' : '';
      if (code) issues.push({line, code});
      if (owners.length > 100 || parts.length > 128) throw Error('complex');
      const broad = pattern.includes('?') ? parts.map(p=>p.replaceAll('?','*')) : null;
      rules.push({line, pattern, owners, parts, broad, rooted, directory, code,
        subtree: directory || !/[*?]/.test(parts.at(-1))});
    });
    return {rules, issues};
  }

  // Match one component. A star may consume another character on a mismatch.
  function segment(glob, part, spend) {
    if (glob === '*' || glob === part) return true;
    if (!glob.includes('*') && !glob.includes('?')) return false;
    let i=0, j=0, star=-1, consumed=0;
    while (j < part.length) {
      spend();
      if (glob[i] === '*') { star=i++; consumed=j; }
      else if (glob[i] === '?' || glob[i] === part[j]) { i++; j++; }
      else if (star >= 0) { i=star+1; j=++consumed; }
      else return false;
    }
    while (glob[i] === '*') i++;
    return i === glob.length;
  }

  function matches(rule, path, spend) {
    if (rule.code === 'syntax') return true; // Cannot safely narrow its scope.
    const {parts, directory, rooted, subtree} = rule;
    const end = path.length - Number(directory);
    if (!rooted) {
      for (let i = subtree ? 0 : end-1; i < end; i++) {
        spend();
        if (segment(parts[0],path[i],spend)) return true;
      }
      return false;
    }
    // Reachable offsets after each path component. A final /** needs a child.
    let positions = [0];
    for (let i=0; i<parts.length; i++) {
      const part = parts[i];
      if (part === '**') {
        const first = positions[0] + Number(i === parts.length-1);
        positions = [];
        for (let n=first; n<=end; n++) { spend(); positions.push(n); }
      } else {
        const next = [];
        for (const pos of positions) {
          spend();
          if (pos < end && segment(part,path[pos],spend)) next.push(pos+1);
        }
        positions = next;
      }
      if (!positions.length) return false;
    }
    return subtree || positions.includes(end);
  }

  function analyze(text, paths) {
    const bytes = value => new TextEncoder().encode(value).length;
    if (bytes(text) > limits.rules) throw Error('ruleSize');
    if (bytes(paths) > limits.paths) throw Error('pathSize');
    if (text.includes('\0') || paths.includes('\0')) throw Error('binary');
    const {rules, issues} = parse(text);
    const list = split(paths).filter(Boolean);
    if (list.length > 10000) throw Error('manyPaths');
    if (list.length*rules.length > 2500000) throw Error('complex');
    let budget = 20000000, hits = 0, outputSize = 0;
    function spend() { if (--budget < 0) throw Error('complex'); }
    const rows = list.map((path, id) => {
      const trace = [];
      const base = {id, path, owners:[], pattern:null, line:null, trace};
      if (path.length > 4096 || unsafe.test(path) || path !== path.trim() ||
          /^([a-z]:|")/i.test(path) || path.includes('\\') || path.includes('\uFFFD')) {
        return {...base,status:'unknown',reason:'path'};
      }
      const parts = path.split('/');
      if (parts.length > 128 || parts.some(p => !p || p==='.' || p==='..')) {
        return {...base,status:'unknown',reason:'path'};
      }
      let last, reason;
      const wide = /[^\x00-\x7f]/.test(path);
      for (const rule of rules) {
        // '?' with non-ASCII has byte vs character ambiguity across matchers.
        const ambiguous = wide && rule.broad;
        if (!matches(ambiguous ? {...rule,parts:rule.broad} : rule,parts,spend)) continue;
        if (++hits > 250000) throw Error('complex');
        trace.push(rule.line);
        last = rule;
        reason = rule.code || (ambiguous ? 'unicode' : '');
      }
      if (!last) return {...base,status:'unowned',reason:'none'};
      const {line, pattern, owners} = last;
      outputSize += pattern.length + owners.join(' ').length;
      if (outputSize > 4000000) throw Error('complex');
      if (reason) return {...base,line,pattern,status:'unknown',reason};
      return {...base,line,pattern,owners,
        status: owners.length ? 'owned' : 'unowned',
        reason: owners.length ? 'matched' : 'cleared'};
    });
    return {rows, issues};
  }
  return {analyze, limits};
})();
if (typeof module !== 'undefined') module.exports = OwnerBough;
