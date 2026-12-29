function galleryCore() {
  function collect(nodes, displayed, limit = 120) {
    const seen = new Set(), items = [];
    for (const image of nodes) {
      if (!image.complete || image.naturalWidth < 32 || image.naturalHeight < 32) continue;
      const key = image.currentSrc;
      if (!key || seen.has(key) || !displayed(image)) continue;
      if (items.length === limit) return {items, more: true};
      seen.add(key);
      items.push(image);
    }
    return {items, more: false};
  }
  function move(key, i, count, columns) {
    const last = count - 1;
    switch (key) {
      case 'Home': return 0;
      case 'End': return last;
      case 'ArrowLeft': return Math.max(0, i - 1);
      case 'ArrowRight': return Math.min(last, i + 1);
      case 'ArrowDown': return i + columns <= last ? i + columns :
        Math.floor(i / columns) < Math.floor(last / columns) ? last : i;
      case 'ArrowUp': return i < columns ? i : i - columns;
      default: return i;
    }
  }
  function sheet(count, columns) {
    const rows = Math.ceil(count / columns);
    const cell = Math.min(480, Math.floor(16384 / rows), Math.floor(Math.sqrt(24000000 / (columns * rows))));
    const block = Math.floor(cell * 0.8);
    return {width: columns * cell, height: rows * block, rows, cell, block};
  }
  return {collect, move, sheet, language: value => value === 'zh-CN' ? value : 'en'};
}
if (typeof module !== 'undefined' && module.exports) module.exports = galleryCore();
