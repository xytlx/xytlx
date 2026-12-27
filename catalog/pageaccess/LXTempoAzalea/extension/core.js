'use strict';
// Isolated world: remember only original settings on living elements, never URLs.
if (!globalThis.AzaleaCore) globalThis.AzaleaCore = (() => {
  const originals = new WeakMap();
  function parse(value) {
    if (!['string','number'].includes(typeof value)) return null;
    const s = String(value).trim();
    if (!/^(?:\d(?:\.\d{1,2})?|\.\d{1,2})$/.test(s)) return null;
    const n = Number(s);
    return n >= .25 && n <= 4 ? n : null;
  }
  function session(media) {
    const pitch = () => typeof media.preservesPitch === 'boolean' ? media.preservesPitch : null;
    const first = originals.get(media) || { rate:media.playbackRate, pitch:pitch() };
    let back = null, expected = media.playbackRate, reason = 'ready';
    function write(rate) {
      try {
        media.playbackRate = rate;
        expected = media.playbackRate;
        return expected === rate;
      } catch { return false; }
    }
    function release() {
      if (back === null) return;
      const saved = back;
      back = null;
      reason = write(saved) ? 'restored' : 'locked';
    }
    function blocked() {
      if (!media.isConnected) return 'gone';
      if (media.duration === Infinity || media.srcObject) return 'live';
      if (media.error) return 'unsupported';
      return '';
    }
    function read() {
      const problem = blocked();
      if (problem) release();
      if (media.playbackRate !== expected) {
        expected = media.playbackRate;
        reason = 'changed';
      }
      return { rate:media.playbackRate, original:first.rate, pitch:pitch(), back,
        disabled:!!problem, reason:problem || reason };
    }
    function run(op,value) {
      if (op === 'release') release();
      if (blocked() || back !== null || op === 'release') return read();
      if (!originals.has(media)) originals.set(media,first);
      try {
        if (op === 'reset') {
          reason = write(first.rate) ? 'resetDone' : 'locked';
          if (first.pitch !== null && pitch() !== null) media.preservesPitch = first.pitch;
        } else if (op === 'pitch' && pitch() !== null && typeof value === 'boolean') {
          media.preservesPitch = value;
          reason = pitch() === value ? 'pitchDone' : 'locked';
        } else if (['hold','set','step'].includes(op)) {
          const now = media.playbackRate;
          const rate = op === 'step' && (value === 1 || value === -1)
            ? Math.max(.25,Math.min(4,Math.round(now*100 + value*5)/100)) : parse(value);
          if (rate === null) reason = 'invalid';
          else if (op === 'hold' && rate <= now) reason = 'higher';
          else {
            if (op === 'hold') back = now;
            reason = write(rate) ? (back !== null ? 'holding' : 'applied') : 'locked';
          }
        }
      } catch { reason = 'locked'; }
      return read();
    }
    return {read,run};
  }
  return {parse,session};
})();
if (typeof module !== 'undefined') module.exports = globalThis.AzaleaCore;
