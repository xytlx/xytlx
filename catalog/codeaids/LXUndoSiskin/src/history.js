'use strict';

const MAX = 2_000_000;
const LIMIT = 256;
const BUDGET = 16 * 1024 * 1024;
const same = (n, text, eol) => n && n.text === text && n.eol === eol;

class History {
  constructor(text, eol) {
    this.nodes = [];
    this.byId = new Map();
    this.head = null;
    this.back = [];
    this.forward = [];
    this.used = this.dropped = this.next = 0;
    this.record(text, eol);
  }

  get(id) { return this.byId.get(id); }

  selection(selected, base) {
    return {selected:this.get(selected) ? selected : this.head, base:this.get(base) ? base : 0};
  }

  // Adjacent single-character insertions form one version until a pause,
  // navigation or a different kind of change seals it.
  input(text, eol, reason, restored, changes, time = Date.now()) {
    const change = changes[0];
    const previous = this.typing;
    this.typing = null;
    const adjacent = changes.length === 1 && reason === 'edit' && !restored &&
      !change.rangeLength && change.text.length === 1 && !/[\r\n]/.test(change.text);
    if (adjacent && previous && time-previous.time < 500 && time >= previous.time &&
        previous.offset === change.rangeOffset && previous.id === this.head &&
        this.nodes.at(-1).id === this.head && text.length <= MAX) {
      const last = this.nodes.pop();
      this.used -= last.text.length;
      this.byId.delete(last.id);
      this.next--;
      this.head = this.back.pop();
    }
    const id = this.record(text, eol, reason, restored, change?.rangeOffset);
    if (adjacent) this.typing = {id, time, offset:change.rangeOffset + 1};
    return id;
  }

  // Travel order is independent of ancestry. Restoring a cousin creates a
  // native edit whose undo leads to the origin, not to the cousin's parent.
  record(text, eol, reason = 'edit', restored = null, offset = 0) {
    if (text.length > MAX) throw new RangeError('size');
    if (same(this.get(this.head), text, eol)) return this.head;
    const from = reason === 'undo' ? this.back : this.forward;
    const to = reason === 'undo' ? this.forward : this.back;
    if (reason !== 'edit') {
      const match = from.findLastIndex(id => same(this.get(id), text, eol));
      if (match !== -1) {
        // One host undo can span several intermediate typing events.
        do {
          to.push(this.head);
          this.head = from.pop();
        } while (from.length > match);
        return this.head;
      }
      // Undo may reach an edit made before recording began.
      from.length = 0;
    } else {
      this.forward.length = 0;
    }
    if (this.head) to.push(this.head);
    if (to.length > LIMIT) to.shift();
    if (same(this.get(restored), text, eol)) {
      this.head = restored;
      return this.head;
    }

    let at = Math.min(offset, text.length);
    const old = this.get(this.head)?.text;
    if (old && old !== text) {
      while (at < old.length && at < text.length && old[at] === text[at]) at++;
    }
    const sample = text.slice(Math.max(0, at-40), at).split(/\r?\n/).pop()
      + text.slice(at, at+90).split(/\r?\n/)[0];
    const node = {id:++this.next, parent:this.head, text, eol,
      time:Date.now(), preview:sample.trim().slice(0,84).replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/g,'')};
    this.nodes.push(node);
    this.byId.set(node.id,node);
    this.used += text.length;
    this.head = node.id;
    while (this.nodes.length > LIMIT || this.used > BUDGET) {
      const old = this.nodes.shift();
      this.byId.delete(old.id);
      this.dropped++;
      this.used -= old.text.length;
      for (const n of this.nodes) if (n.parent === old.id) n.parent = null;
      this.back = this.back.filter(id => id !== old.id);
      this.forward = this.forward.filter(id => id !== old.id);
    }
    return this.head;
  }
}

function validRestore(ticket, editor) {
  const {doc,current,target,version} = ticket;
  return Boolean(editor && editor.document === doc && !doc.isClosed &&
    doc.version === version && target && current && current.text !== target.text &&
    doc.eol === target.eol && same(current, doc.getText(), doc.eol));
}

function preference(store) {
  let lang = 'en';
  try { if (store.get('language') === 'zh-CN') lang = 'zh-CN'; } catch {}
  return {
    get lang() { return lang; },
    async set(value) {
      if (!['en','zh-CN'].includes(value)) return false;
      lang = value;
      try { await store.update('language', value); return true; }
      catch { return false; }
    }
  };
}
module.exports = {History, validRestore, preference, MAX};
