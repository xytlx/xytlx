'use strict';
const PlaceIndex = (() => {
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  function number(value) {
    if (typeof value !== 'string' || !decimal.test(value.trim())) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function pair(latitude, longitude) {
    const lat = number(latitude), lon = number(longitude);
    if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return {lat, lon};
  }

  function tuple(text) {
    if (!text) return null;
    const parts = text.split(',');
    if (parts.length < 2 || parts.length > 3) return null;
    const coords = pair(parts[1], parts[0]);
    const meters = number(parts[2]);
    if (!coords || (parts.length === 3 && meters === null)) return null;
    return {...coords, meters};
  }

  function height(meters, unit) {
    if (meters == null) return null;
    return Number((unit === 'ft' ? meters / 0.3048 : meters).toFixed(2));
  }

  const normalize = s => s.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ');
  function indexRows(data) {
    const counts = new Map();
    const rows = data.map((r, id) => {
      const key = normalize(r.name);
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
      const search = normalize([r.name, r.note, r.category, r.source].join(' '));
      return {...r, id, key, search};
    });
    for (const row of rows) row.copies = counts.get(row.key) || 1;
    return rows;
  }

  function findRows(rows, {query='', same, file, category, group}) {
    const terms = normalize(query).split(' ');
    return rows.filter(r => (!same || r.copies > 1) && (!group || r.key === group)
      && (file == null || r.file === file) && (category == null || r.category === category)
      && terms.every(t => r.search.includes(t)));
  }

  // CSV quoting alone does not keep a spreadsheet from treating a label as a formula.
  function quote(value) {
    const text = String(value ?? '');
    const guard = /^[\s\u200b-\u200f]*[=+\-@＝＋－＠]/u.test(text) || /^[\r\n\t]/.test(text);
    return '"' + (guard ? "'" : '') + text.replaceAll('"','""') + '"';
  }

  function csv(rows, headings, unit) {
    const lines = [headings.map(quote).join(',')];
    for (const r of rows) {
      lines.push([quote(r.name), quote(r.note), quote(r.category), quote(r.source),
        r.file, r.lat, r.lon, height(r.meters, unit), quote(r.mode)].join(','));
    }
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  function xmlGate(xml) {
    return !/<!\s*(?:DOCTYPE|ENTITY)\b|<\?(?!xml\s)/i.test(xml);
  }

  function decode(bytes) {
    return new TextDecoder('utf-8', {fatal:true}).decode(bytes);
  }

  // A scatter plot with independent axes, padded so boundary points stay visible.
  function plotPositions(rows) {
    let south=90, north=-90, west=180, east=-180;
    for(const {lat,lon} of rows) {
      south=Math.min(south,lat);
      north=Math.max(north,lat);
      west=Math.min(west,lon);
      east=Math.max(east,lon);
    }
    return rows.map(({lat,lon}) => ({
      x: west === east ? 50 : 10 + 80 * (lon-west)/(east-west),
      y: north === south ? 50 : 12 + 76 * (north-lat)/(north-south)
    }));
  }

  return {number, pair, tuple, height, indexRows, findRows, csv, xmlGate, decode, plotPositions};
})();
if (typeof module !== 'undefined') module.exports = PlaceIndex;
