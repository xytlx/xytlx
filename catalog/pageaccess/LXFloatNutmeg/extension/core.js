(() => {
  const locale = code => code === "zh-CN" ? code : "en";
  function preference(read) {
    try { return locale(read()); } catch { return "en"; }
  }
  function clock(value) {
    if (!Number.isFinite(value) || value < 0) return "--:--";
    const t = Math.floor(value), hours = Math.floor(t / 3600);
    const two = n => String(n).padStart(2, "0");
    return (hours ? hours + ":" : "") + two(Math.floor(t / 60) % 60) + ":" + two(t % 60);
  }
  const volume = v => v.muted ? 0 : Math.round(v.volume * 100);
  const active = v => v.ownerDocument.pictureInPictureElement === v;
  function reason(v) {
    if (!v.isConnected) return "gone";
    if (active(v)) return "";
    if (!v.requestPictureInPicture) return "unsupported";
    if (!v.ownerDocument.pictureInPictureEnabled) return "policy";
    if (v.disablePictureInPicture) return "blocked";
    if (v.error) return "broken";
    if (!v.readyState) return "metadata";
    return v.videoWidth ? "" : "noVideo";
  }
  async function toggle(v) {
    const why = reason(v);
    if (why) return why;
    const leaving = active(v);
    try {
      // Keep this first call in the activating event, before any asynchronous work.
      if (leaving) await v.ownerDocument.exitPictureInPicture();
      else await v.requestPictureInPicture();
      if (!v.isConnected) return "gone";
      if (active(v) === leaving) return "retry";
      return leaving ? "returned" : "entered";
    } catch (e) {
      return reason(v) || ({ NotAllowedError:"gesture", SecurityError:"policy",
        NotSupportedError:"unsupported" })[e.name] || "retry";
    }
  }
  const api = { locale, preference, clock, volume, reason, toggle, active };
  if (typeof module !== "undefined") module.exports = api;
  else globalThis.LXFloatCore = api;
})();
