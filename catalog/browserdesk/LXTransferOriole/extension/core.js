'use strict';
const Oriole = (() => {
  const sizeLimit = 2 * 1024 * 1024;
  const states = ['active','paused','complete','interrupted','review'];
  function basename(value) {
    if (typeof value !== 'string' || /:\/\/|[?#]/.test(value)) return '';
    return value.split(/[\\/]/).pop().replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'');
  }

  function action(item) {
    if (!item || item.incognito || item.state !== 'in_progress' || item.danger !== 'safe') return null;
    if (item.paused) return item.canResume ? 'resume' : null;
    return 'pause';
  }

  function sample(item,ms) {
    let state = item.state === 'in_progress' ? (item.paused ? 'paused' : 'active') : item.state;
    if (item.danger !== 'safe') state = 'review';
    const bytes = Math.max(0,item.bytesReceived);
    const total = state === 'complete' ? (bytes || null) :
      (item.totalBytes > 0 && item.totalBytes >= bytes ? item.totalBytes : null);
    return {ms,bytes,total,state};
  }

  function snapshot(rows) {
    return JSON.stringify({tasks: rows.map(row => ({
      samples: row.samples.map(({ms,bytes,total,state}) => ({ms,bytes,total,state}))
    }))});
  }

  function check(ok,key='format') {
    if (!ok) throw new Error(key);
  }

  function parse(text) {
    check(typeof text === 'string' && text.length <= sizeLimit && new TextEncoder().encode(text).length <= sizeLimit,'large');
    let data;
    try { data = JSON.parse(text.replace(/^\uFEFF/,'')); } catch { throw new Error('syntax'); }
    if (Array.isArray(data)) {
      const grouped = new Map();
      for (const row of data) {
        check(row && typeof row === 'object');
        const name = row.name ?? '';
        if (!grouped.has(name)) grouped.set(name,{name,samples:[]});
        check(grouped.size <= 100,'large');
        grouped.get(name).samples.push(row);
      }
      data = {tasks:[...grouped.values()]};
    }
    check(Array.isArray(data?.tasks) && data.tasks.length);
    check(data.tasks.length <= 100,'large');
    let count = 0;
    return data.tasks.map(task => {
      check(Array.isArray(task?.samples) && task.samples.length);
      const name = task.name ?? '';
      check(typeof name === 'string' && name.length <= 256);
      count += task.samples.length;
      check(count <= 10000,'large');
      let previous = -1;
      const samples = task.samples.map(row => {
        check(row && typeof row === 'object');
        const {ms,bytes,total=null,state='active'} = row;
        check(Number.isSafeInteger(ms) && ms >= 0 && ms > previous,'order');
        previous = ms;
        check(Number.isSafeInteger(bytes) && bytes >= 0 && (total === null ||
          (Number.isSafeInteger(total) && total > 0 && total >= bytes)), 'counts');
        check(states.includes(state) && !(state === 'complete' && total !== null && total !== bytes));
        return {ms,bytes,total,state};
      });
      return {name,samples};
    });
  }

  // Adjacent observations only. A pause, restart or gap in state invalidates the rate.
  function rate(a,b) {
    if (!a || !b || a.state !== 'active' || !['active','complete'].includes(b.state) ||
        b.bytes < a.bytes || b.ms <= a.ms) return null;
    return (b.bytes-a.bytes)*1000/(b.ms-a.ms);
  }

  function incidents(samples) {
    const points = [];
    let flat = null, reported = false;
    for (let i=0;i<samples.length;i++) {
      const a = samples[i-1], b = samples[i];
      if (rate(a,b) === 0 && b.state === 'active') {
        flat ??= a.ms;
        if (!reported && b.ms-flat >= 5000) {
          points.push({i,type:'stall'});
          reported = true;
        }
        continue;
      }
      if (b.state === 'interrupted' && a?.state !== 'interrupted') {
        if (!reported) points.push({i,type:'interrupted'});
      } else if (a && b.bytes < a.bytes) points.push({i,type:'reset'});
      flat = null;
      reported = false;
    }
    return points;
  }

  function measure(samples) {
    const last = samples.at(-1);
    const speed = rate(samples.at(-2),last);
    const eta = last.state === 'complete' ? 0 :
      (last.total && speed > 0 && last.bytes < last.total ? Math.ceil((last.total-last.bytes)/speed) : null);
    return {speed,eta,breaks:incidents(samples).length};
  }
  return {action,basename,sample,snapshot,parse,measure,rate,incidents,sizeLimit};
})();
if (typeof module !== 'undefined') module.exports = Oriole;
