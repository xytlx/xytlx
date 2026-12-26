'use strict';
const Shoal = (() => {
  const level = x => 20 * Math.log10(x);
  // Per-channel peaks are useful for rendering. Any peak can veto a whole frame.
  function analyze(channels, rate) {
    const size = channels[0]?.length;
    if (!size || channels.some(ch => ch.length !== size) || !(rate > 0))
      throw new Error('Invalid buffer');
    const step = Math.max(1, Math.round(rate / 100));
    const count = Math.ceil(size / step);
    const peaks = new Float32Array(count);
    const lanes = channels.map(ch => {
      const lane = new Float32Array(count);
      for (let frame = 0; frame < count; frame++) {
        const end = Math.min(size, (frame + 1) * step);
        let peak = 0;
        for (let i = frame * step; i < end; i++) peak = Math.max(peak, Math.abs(ch[i]));
        if (!Number.isFinite(peak)) throw new Error('Invalid signal');
        lane[frame] = peak;
        peaks[frame] = Math.max(peaks[frame], peak);
      }
      return lane;
    });
    return {lanes, peaks, rate, step, size, duration:size/rate};
  }

  function find({peaks, step, rate, size}, db, minimum) {
    const limit = 10 ** (db/20);
    const rows = [];
    let begin = 0, peak = 0;
    for (let i = 0; i <= peaks.length; i++) {
      if (peaks[i] < limit) {
        peak = Math.max(peak, peaks[i]);
        continue;
      }
      const end = Math.min(i * step, size);
      if (end > begin && end - begin >= Math.round(minimum * rate)) {
        rows.push({start:begin/rate,end:end/rate,db:level(peak),choice:'pending',heard:false});
      }
      begin = (i + 1) * step;
      peak = 0;
    }
    return rows;
  }

  function context(row, duration) {
    return [Math.max(0, row.start - 2), Math.min(duration, row.end + 2)];
  }

  // Produce disjoint spans on the original source clock.
  function plan(rows, from, duration, skip) {
    const spans = [];
    if (skip) for (const row of rows) {
      if (row.choice !== 'skip' || !row.heard || row.end <= from) continue;
      if (from < row.start) spans.push([from,row.start]);
      from = row.end;
    }
    if (from < duration) spans.push([from,duration]);
    return spans;
  }

  function decide(file, i, choice) {
    const row = file.rows[i];
    if (!row || !['skip','keep'].includes(choice) || row.choice === choice ||
        (choice === 'skip' && !row.heard)) return false;
    file.history.push([i,row.choice]);
    row.choice = choice;
    return true;
  }

  function undo(file) {
    const last = file.history.pop();
    if (last) file.rows[last[0]].choice = last[1];
    return last?.[0];
  }

  function time(sec) {
    const ms = Math.round(sec * 1000);
    const pad = n => String(n).padStart(2,'0');
    const hours = Math.floor(ms/3600000);
    return (hours ? hours + ':' : '') + pad(Math.floor(ms/60000)%60) +
      ':' + pad(Math.floor(ms/1000)%60) + '.' + String(ms%1000).padStart(3,'0');
  }

  function csv(files, t) {
    const output = [t.columns];
    const quote = s => '"' + String(s).replaceAll('"','""') + '"';
    files.forEach((file,index) => {
      // Keep a leading formula marker inert even if a spreadsheet trims whitespace.
      const name = /^[\s\u200B-\u200F\uFEFF]*[=+@\-＝＋＠－]|^[\r\n\t]/u.test(file.name)
        ? "'" + file.name : file.name;
      for (const r of file.rows.length ? file.rows : [null]) {
        const values = r ? [r.start.toFixed(3),r.end.toFixed(3),(r.end-r.start).toFixed(3),
          Number.isFinite(r.db) ? r.db.toFixed(2) : t.silent,t[r.choice]] : ['','','','',t.empty];
        output.push([quote(name),index+1,...values,file.db,file.min,file.duration.toFixed(3)].join(','));
      }
    });
    return '\uFEFF' + output.join('\r\n') + '\r\n';
  }

  // Seeded, band-limited noise with uneven envelopes. No recordings or melodies.
  function example(rate) {
    const gaps = [[3.2,4.55,.00046],[7.65,9.85,.0013],[13.05,14.1,.00026],[17.4,19.15,.0031]];
    return [0,1].map(side=>{
      const samples = new Float32Array(rate * 22);
      let seed = 712 + side, filtered = 0, index = 0;
      for (let i=0; i<samples.length; i++) {
        const t = i/rate;
        seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
        filtered = .76*filtered + .24*(seed/2147483648-1);
        if (index < gaps.length && t >= gaps[index][1]) index++;
        const gap = gaps[index];
        if (gap && t >= gap[0]) {
          samples[i] = filtered * gap[2];
          continue;
        }
        const pulse = Math.abs(Math.sin(5*t + 1.9*Math.sin(3.2*t+side*.36)));
        const body = (.11+.5*pulse**1.5)*(.62+.36*Math.sin(8.5*t+side*.87));
        const fade = Math.min(1,(t-(gaps[index-1]?.[1]??0))*34,((gap?.[0]??22)-t)*34);
        samples[i] = filtered * body * fade;
      }
      return samples;
    });
  }
  return {analyze,find,context,plan,decide,undo,time,csv,example,level};
})();
if (typeof module !== 'undefined') module.exports = Shoal;
