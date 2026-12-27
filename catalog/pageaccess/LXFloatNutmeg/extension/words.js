(() => {
  const pairs = {
    entered: ["In picture-in-picture", "已进入小窗"],
    returned: ["Back on the page", "已返回页面"],
    metadata: ["Waiting for video. Load it in the player.", "等待视频信息，请先在播放器中加载。"],
    broken: ["Cannot play this video. Try another file or source.", "无法播放此视频，请换一个文件或片源。"],
    noVideo: ["No video track. Choose another video.", "没有视频轨道，请选择其他视频。"],
    gone: ["Video removed. Choose one from the updated list.", "视频已移除，请从更新后的列表选择。"],
    unsupported: ["Picture-in-picture is unavailable. Try desktop Chrome or Edge.", "无法使用画中画，请试用桌面版 Chrome 或 Edge。"],
    blocked: ["Disabled by this player. Try another video.", "播放器已禁用画中画，请试试其他视频。"],
    policy: ["Blocked by the browser or page. Try another page.", "浏览器或网页限制了画中画，请换一个页面。"],
    gesture: ["Click the video button again to allow picture-in-picture.", "请再次点击视频旁的按钮以启用画中画。"],
    retry: ["Could not switch. Try again in the original player.", "切换失败，请回到原播放器重试。"],
    pending: ["Switching…","切换中…"],
    back: ["Return to page","返回页面"],
    start: ["Float video","打开小窗"],
    switchTo: ["Switch video","切换小窗"],
    video: ["Video","视频"],
    here: ["On screen","屏内"],
    above: ["Above","上方"],
    below: ["Below","下方"],
    hide: ["Off screen","屏外"],
    frame: ["Frame","框架"],
    muted: ["Muted","静音"],
    volume: ["Volume","音量"],
    live: ["Live","直播"],
    paused: ["Paused","已暂停"],
    playing: ["Playing","播放中"],
    close: ["Dismiss picker","关闭选择器"],
    heading: ["Videos on this page","当前页视频"],
    locate: ["Locate video","定位视频"],
    empty: ["No videos yet. Load a video on this page or try a different tab.", "未找到视频。请先在当前页加载视频，或换一个标签页。"],
    skip: ["Cross-origin or restricted frames skipped. Open the video page directly.", "已跳过跨域或受限框架，请直接打开视频所在页面。"],
    compact: ["Minimize picker","收起列表"],
    expand: ["Show videos","展开列表"],
    restricted: ["Open a regular website with a video and click again.","请打开含视频的普通网页，再点击扩展。"],
    action: ["Choose a video for picture-in-picture","选择网页视频进入小窗"],
    localOnly: ["Language changed for this session only.","语言仅在本次使用期间生效。"]
  };
  const column = index => Object.fromEntries(Object.entries(pairs).map(([k,v]) => [k,v[index]]));
  const words = {en:column(0),zh:column(1)};
  if (typeof module !== "undefined") module.exports = words;
  else globalThis.LXFloatWords = words;
})();
