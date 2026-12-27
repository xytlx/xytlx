'use strict';
const Review = (() => {
  const language = value => value === 'zh-CN' ? value : 'en';
  function parse(input) {
    if (typeof input !== 'string' || new TextEncoder().encode(input).length > 1048576) throw Error('size');
    const source = input.trim();
    if (!source) throw Error('empty');
    let rows;
    if (/^[\[{]/.test(source)) {
      try { rows = JSON.parse(source); } catch { throw Error('json'); }
      if (!Array.isArray(rows)) throw Error('json');
    } else {
      rows = source.split(/\r?\n/).filter(line => line.trim()).map((line,i) => {
        const split = line.indexOf('|');
        if (split < 0) throw Error('format ' + (i+1));
        return {id:line.slice(0,split).trim(),text:line.slice(split+1).trim()};
      });
    }
    if (rows.length > 500) throw Error('limit');
    return rows.map((r,i) => {
      const {id='',text,time=''} = r ?? {};
      if ((typeof id !== 'string' && !Number.isSafeInteger(id)) || String(id).length > 100 ||
        typeof text !== 'string' || !text.trim() || text.length > 8192 ||
        typeof time !== 'string' || time.length > 64) throw Error('format ' + (i+1));
      return {id:String(id).trim(), text, time, mark:text.trim().replace(/\s+/gu,' ')};
    });
  }

  function index(rows) {
    const byID = new Map();
    for (const r of rows) {
      if (r.id) byID.set(r.id, byID.has(r.id) ? null : r);
    }
    return byID;
  }

  // Preserve page order for navigation. A repeated key on either side cannot anchor an edit.
  function compare(before, after, seen=[]) {
    const a=index(before), b=index(after);
    const read = new Map(seen.map(r=>[r.id,r.mark]));
    const changes = after.map(row => {
      const old = a.get(row.id);
      let kind;
      if (!b.get(row.id) || !row.mark || old === null || (old && !old.mark)) kind='uncertain';
      else if (!old) kind='new';
      else kind=old.mark === row.mark ? 'same' : 'edited';
      return {kind,old:old || null,row,seen:read.get(row.id) === row.mark};
    });
    for (const old of before) {
      if (old.id && b.has(old.id)) continue;
      const kind=a.get(old.id)?.mark ? 'absent' : 'uncertain';
      changes.push({kind,old,row:null,seen:false});
    }
    return changes;
  }

  function clean(rows) {
    return Array.from(index(rows), ([id,item]) => ({id,mark:item?.mark || null}));
  }
  function save(state,rows,at) {
    const next={items:clean(rows),at,seen:[]};
    if (state) {
      const {items,at,seen}=state;
      next.previous={items,at,seen};
    }
    return next;
  }
  function undo(state) { return state?.previous || null; }
  function toggle(state,change) {
    const {id,mark}=change.row;
    const seen=state.seen.filter(r=>r.id!==id);
    if (!state.seen.some(r=>r.id===id && r.mark===mark)) seen.push({id,mark});
    return {...state,seen:seen.slice(-500)};
  }
  return {language,parse,compare,clean,save,undo,toggle};
})();
if (typeof module === 'object') module.exports=Review;
