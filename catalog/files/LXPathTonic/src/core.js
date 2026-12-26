'use strict';
const PathReview = (() => {
  const device = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³]) *$/i;
  const forbidden = /[\u0000-\u001f<>:"/\\|?*]/g;
  const directional = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
  const trimEnd = s => s.replace(/[. ]+$/u, '');
  const key = s => trimEnd(s).normalize('NFC').toUpperCase().normalize('NFC');
  const lines = text => text.replace(/^\uFEFF/, '').split(/\r\n?|\n/).filter(Boolean);

  function fit(name, folder, suffix = '') {
    const dot = name.lastIndexOf('.');
    const extension = !folder && dot > 0 && name.length - dot <= 50 ? name.slice(dot) : '';
    const stem = name.slice(0, name.length - extension.length);
    const clipped = stem.slice(0, 255 - extension.length - suffix.length).replace(/[\ud800-\udbff]$/, '');
    return trimEnd(clipped + suffix + extension) || '_';
  }

  function clean(node) {
    const {raw, folder, flags} = node;
    let value = raw.normalize('NFC');
    if (value !== raw) flags.push('unicode');
    const withoutControls = value.replace(directional, '').normalize('NFC');
    if (withoutControls !== value) flags.push('direction');
    value = withoutControls.replace(forbidden, '_');
    if (value !== withoutControls) flags.push('illegal');
    if (trimEnd(value) !== value) flags.push('trailing');
    value = trimEnd(value) || '_';
    if (device.test(value.split('.')[0])) {
      flags.push('device');
      value = '_' + value;
    }
    if (value.length > 255) flags.push('length');
    const result = fit(value, folder);
    // A clip can expose a device stem or a dot component.
    return device.test(result.split('.')[0]) ? fit('_' + result, folder) : result;
  }

  function parent() {
    return {children: [], dirs: new Map()};
  }
  function bucket() {
    return {below: new Map(), members: []};
  }

  // Each spelling owns a branch. A parallel folded index sees conflicts even
  // when an ancestor differs in case, composition or terminal punctuation.
  function attach(owner, raw, folder, explicit, id) {
    let node = folder && owner.dirs.get(raw);
    if (node && !(explicit && node.explicit)) {
      node.explicit ||= explicit;
      return node;
    }
    const index = owner.group.below;
    const folded = key(raw);
    if (!index.has(folded)) index.set(folded, bucket());
    const group = index.get(folded);
    node = {raw, folder, explicit, id, group, flags: [], ...(folder ? parent() : {})};
    node.base = clean(node);
    group.members.push(node);
    if (folder) group.dir ||= node;
    else group.file ||= node;
    owner.children.push(node);
    if (folder && !owner.dirs.has(raw)) owner.dirs.set(raw, node);
    return node;
  }

  function allocate(owner) {
    const occupied = new Map();
    const next = new Map();
    const queue = [];
    // Reserve all natural destinations before trying any suffixes.
    const priority = n => (n.raw === n.base ? 0 : 2) + (n.folder ? 0 : 1);
    owner.children.sort((a,b) => priority(a) - priority(b));
    for (const child of owner.children) {
      const k = key(child.base);
      if (occupied.has(k)) {
        const kept = occupied.get(k);
        child.blocker = kept.id;
        if (kept.group !== child.group) kept.protectedFrom ||= child.id;
        queue.push(child);
      } else {
        occupied.set(k, child);
        child.out = child.base;
      }
    }
    for (const child of queue) {
      const k = key(child.base) + (child.folder ? '/' : '');
      let i = next.get(k) || 2;
      do { child.out = fit(child.base, child.folder, ' (' + i++ + ')'); }
      while (occupied.has(key(child.out)));
      next.set(k, i);
      occupied.set(key(child.out), child);
    }
  }

  function add(row, code, level = 0, peer = null) {
    if (!row.issues.includes(code)) row.issues.push(code);
    row.details.push({code, level, peer});
    if (['relative','length','direction'].includes(code)) row.pending = true;
  }
  function checkNode(row, node, index) {
    const {group, raw, flags, blocker, folder} = node;
    const level = index + 1;
    for (const code of flags) add(row, code, level);
    const opposite = folder ? group.file : group.dir;
    if (opposite) add(row, 'overlap', level, opposite.id);
    const peer = group.members[group.members[0] === node ? 1 : 0];
    if (peer && peer.folder === folder) {
      const a = trimEnd(raw), b = trimEnd(peer.raw);
      let reason;
      if (raw === peer.raw) reason = 'duplicate';
      else if (a === b) reason = 'alias';
      else if (a.normalize('NFC') === b.normalize('NFC')) reason = 'unicode';
      else reason = 'case';
      add(row, reason, level, peer.id);
    }
    if (node.protectedFrom) add(row, 'protected', level, node.protectedFrom);
    if (blocker) add(row, 'suffix', level, blocker);
  }

  function scan(paths, target = 'windows', fromFolder = false) {
    const root = {...parent(), group: bucket()};
    const owners = [root];
    const rows = paths.map((original, i) => {
      const path = fromFolder ? original : original.replaceAll('\\','/');
      const folder = path.endsWith('/');
      const parts = (folder ? path.slice(0,-1) : path).split('/');
      const row = {id:i+1, original, folder, issues:[], details:[], pending: target !== 'windows', suggestion:''};
      if ((!fromFolder && /^[a-z]:/i.test(path)) || parts.some(p => !p || p === '.' || p === '..')) {
        add(row,'relative');
        if (/^[a-z]:[^/]/i.test(path)) add(row,'illegal',1);
        return row;
      }
      let owner = root;
      row.nodes = parts.map((raw, j) => {
        const last = j === parts.length - 1;
        owner = attach(owner, raw, !last || folder, last, row.id);
        if (owner.folder && !owner.queued) {
          owners.push(owner);
          owner.queued = true;
        }
        return owner;
      });
      return row;
    });
    owners.forEach(allocate);
    for (const row of rows) {
      if (!row.nodes) continue;
      row.nodes.forEach((node,i) => checkNode(row,node,i));
      row.suggestion = row.nodes.map(n => n.out).join('/') + (row.folder ? '/' : '');
      if (Math.max(row.original.length, row.suggestion.length) >= 260) add(row,'length');
      delete row.nodes;
    }
    return rows;
  }

  function csv(matrix) {
    function quote(value) {
      const cell = String(value);
      const guard = /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/.test(cell) ? "'" : '';
      return '"' + guard + cell.replaceAll('"','""') + '"';
    }
    return '\uFEFF' + matrix.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
  }

  return {lines, scan, csv};
})();
if (typeof module !== 'undefined') module.exports = PathReview;
