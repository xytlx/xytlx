(() => {
  'use strict';
  function integer(raw, max) {
    const n = Number(raw);
    return /^\d+$/.test(String(raw)) && Number.isSafeInteger(n) && n >= 1 && n <= max ? n : null;
  }

  class Pages {
    constructor(items, size) {
      if (!items.length || !integer(size,100)) throw Error('invalid');
      this.items = items.slice();
      this.size = Number(size);
      this.page = 1;
    }
    get total() { return Math.ceil(this.items.length / this.size); }
    get start() { return (this.page - 1) * this.size; }
    get end() { return Math.min(this.start + this.size, this.items.length); }
    get visible() { return this.items.slice(this.start, this.end); }
    go(raw) {
      const next = integer(raw, this.total);
      if (!next) return false;
      this.page = next;
      return true;
    }
    resize(raw) {
      const size = integer(raw,100);
      if (!size) return false;
      const first = this.start;
      this.size = size;
      this.page = Math.floor(first / size) + 1;
      return true;
    }
    adopt(nodes) {
      const first = nodes.indexOf(this.items[this.start]);
      if (first < 0) throw Error('changed');
      this.items = nodes.slice();
      this.page = Math.floor(first / this.size) + 1;
    }
  }

  function additions(before, after) {
    const known = new Set(before);
    const extra = [];
    let i = 0;
    for (const x of after) {
      if (!known.has(x)) extra.push(x);
      else if (before[i++] !== x) return null;
    }
    return i === before.length ? extra : null;
  }

  function lines(text) {
    if (text.length > 1000000) throw Error('limit');
    const rows = text.split(/\r\n?|\n/).filter(row => row.trim());
    if (!rows.length) throw Error('empty');
    if (rows.length > 10000) throw Error('limit');
    return rows;
  }

  const api = { Pages, additions, lines, integer, locale: value => value === 'zh-CN' ? value : 'en' };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.LXPageCore = api;
})();
