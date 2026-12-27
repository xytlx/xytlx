'use strict';
const Shoal = (() => {
  function sentences(text, skip = true) {
    if (text.length > 60000) throw Error('large');
    const rows = [];
    let fence = '';
    function push(s) {
      if (s.trim()) rows.push(s.trim());
      if (rows.length > 3000) throw Error('many');
    }
    for (const line of text.split(/\r\n?|\n/u)) {
      if (skip) {
        const mark = line.match(/^\s*(\x60{3,}|~{3,})/u)?.[1];
        if (fence) {
          if (mark?.startsWith(fence) && line.trim() === mark) fence = '';
          continue;
        }
        if (mark) { fence = mark; continue; }
      }
      let start = 0;
      for (const match of line.matchAll(/[。！？!?]+[”’」』）"')\]]*|[.]+[”’」』）"')\]]*(?=\s|$)/gu)) {
        const end = match.index + match[0].length;
        if (match[0] === '.' && /\b(?:Mr|Mrs|Ms|Dr|Prof|St|e\.g|i\.e)\.$/i.test(line.slice(Math.max(0,end-8),end))) continue;
        push(line.slice(start,end));
        start = end;
      }
      push(line.slice(start));
    }
    return rows;
  }

  function chunks(text) {
    const out = [];
    while (text.length > 180) {
      let n = 180;
      for (let j=179; j>=100; j--) {
        if (/[\s，、,；;]/u.test(text[j])) { n = j+1; break; }
      }
      if (/[\uD800-\uDBFF]/u.test(text[n-1])) n--;
      out.push(text.slice(0,n));
      text = text.slice(n);
    }
    if (text) out.push(text);
    return out;
  }

  const local = list => list.filter(v=>v?.localService === true);
  const key = v => JSON.stringify([v.voiceURI, v.name, v.lang]);
  function choose(list,text,want) {
    const voices = local(list);
    if (want) return voices.find(v=>key(v) === want);
    const family = /\p{Script=Han}/u.test(text) ? 'zh' : 'en';
    return voices.find(v=>v.lang.toLowerCase().startsWith(family)) || voices[0];
  }

  class Player {
    constructor(engine, make, changed) {
      Object.assign(this,{engine,make,changed,epoch:0,rows:[],state:'idle',index:0,
        want:'',rate:1,offset:0});
    }
    get active() { return this.state === 'playing' || this.state === 'starting'; }
    set(state) { this.state = state; this.changed(state); }
    cancel() {
      ++this.epoch;
      clearTimeout(this.watch);
      if (this.utterance) {
        this.utterance = null;
        try { this.engine.cancel(); } catch { /* Engine already gone. */ }
      }
    }
    load(rows) { this.rows = rows; this.stop(); }
    stop() { this.cancel(); this.index = this.offset = 0; this.set('idle'); }
    seek(index) {
      if (!this.rows.length) return;
      this.cancel();
      this.index = Math.min(this.rows.length-1,Math.max(0,index));
      this.offset = 0;
      if (this.active) this.speak();
      else this.set(this.state==='paused' ? 'paused' : 'idle');
    }
    configure(want,rate) {
      if (this.want===want && this.rate===rate) return;
      this.want = want;
      this.rate = rate;
      if (this.active) { this.cancel(); this.speak(); }
    }
    toggle() {
      if (this.active) { this.cancel(); this.set('paused'); return; }
      if (this.state === 'done') this.index = this.offset = 0;
      if (this.rows.length) this.speak();
    }
    speak() {
      const row = this.rows[this.index];
      const base = this.offset;
      const run = ++this.epoch;
      const fail = () => {
        if (run !== this.epoch) return;
        this.cancel();
        this.set('failed');
      };
      try {
        const voice = choose(this.engine?.getVoices() || [],row,this.want);
        if (!voice) { this.set('silent'); return; }
        const text = chunks(row.slice(base))[0];
        const u = this.make(text);
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = this.rate;
        this.utterance = u;
        u.onstart = () => {
          if (this.epoch !== run) return;
          clearTimeout(this.watch);
          this.watch = setTimeout(fail,180000);
          this.set('playing');
        };
        u.onboundary = e => {
          if (this.epoch === run && e.charIndex>=0 && e.charIndex<text.length)
            this.offset = base + e.charIndex;
        };
        u.onend = () => {
          if (this.epoch !== run) return;
          ++this.epoch;
          clearTimeout(this.watch);
          this.utterance = null;
          this.offset = base + text.length;
          if (!row.slice(this.offset).trim()) {
            this.offset = 0;
            if (this.index === this.rows.length-1) { this.set('done'); return; }
            this.index++;
          }
          this.speak();
        };
        u.onerror = fail;
        this.set('starting');
        this.watch = setTimeout(fail,15000);
        this.engine.speak(u);
      } catch { fail(); }
    }
  }
  return {sentences,chunks,local,key,choose,Player};
})();
if (typeof module === 'object') module.exports = Shoal;
