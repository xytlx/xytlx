'use strict';
const PlaceFiles = (() => {
  const namespaces = {
    gpx: [null, 'http://www.topografix.com/GPX/1/0', 'http://www.topografix.com/GPX/1/1'],
    kml: [null, 'http://www.opengis.net/kml/2.2', 'http://www.opengis.net/kml/2.3',
      'http://earth.google.com/kml/2.0','http://earth.google.com/kml/2.1','http://earth.google.com/kml/2.2']
  };
  const gx = 'http://www.google.com/kml/ext/2.2';
  const fileLimit = 8 * 1024 * 1024;
  const rowLimit = 20000;
  const batchLimit = 32 * 1024 * 1024;
  const maxFiles = 100;

  function parse(name, xml, available) {
    const type = name.split('.').pop().toLowerCase();
    if (!['gpx','kml'].includes(type)) throw Error('format');
    if (!PlaceIndex.xmlGate(xml)) throw Error('unsafe');
    if (/^<\?xml\s+[^?]*encoding\s*=\s*["'](?!utf-?8["'])/i.test(xml)) throw Error('encoding');
    const doc = new DOMParser().parseFromString(xml,'application/xml');
    const root = doc.documentElement;
    if (doc.getElementsByTagName('parsererror').length || !root) throw Error('broken');
    const ns = root.namespaceURI;
    if (root.localName !== type || !namespaces[type].includes(ns)) throw Error('format');
    const rows = [];
    let invalid = 0, skipped = 0, size = 0;
    const is = (e, tag) => e.namespaceURI === ns && e.localName === tag;
    const children = (el, tag) => Array.from(el.children).filter(e => is(e,tag));
    const field = (el, tag) => children(el,tag)[0]?.textContent.trim() || '';
    function add(r) {
      // Count expanded text too. One shared folder or description can cover many points.
      size += r.category.length + r.name.length + r.note.length + r.mode.length + name.length;
      if (rows.length >= available || size > fileLimit) throw Error('limit');
      rows.push(r);
    }
    if (type === 'gpx') {
      for (const child of root.children) {
        if (is(child,'trk') || is(child,'rte')) skipped++;
        if (!is(child,'wpt')) continue;
        const coords = PlaceIndex.pair(child.getAttribute('lat'),child.getAttribute('lon'));
        if (!coords) { invalid++; continue; }
        const meters = PlaceIndex.number(field(child,'ele'));
        add({...coords, name:field(child,'name'), note:[...new Set([field(child,'desc'),field(child,'cmt')])].filter(Boolean).join('\n'),
          category:field(child,'type') || field(child,'sym'), meters, mode:meters == null ? '' : 'GPX ele'});
      }
    } else {
      // Traverse only the standard feature and geometry containers. Never search descendants for Point.
      function feature(el, path, depth) {
        if (depth > 64) throw Error('limit');
        if (is(el,'kml') || is(el,'Document') || is(el,'Folder')) {
          const title = is(el,'Folder') ? field(el,'name') : '';
          const next = title ? [...path,title] : path;
          for (const child of el.children) feature(child,next,depth+1);
        } else if (is(el,'Placemark')) {
          const common = {name:field(el,'name'), note:field(el,'description'), category:path.join(' / ')};
          geometry(el,common,0);
        } else if (is(el,'NetworkLink') || is(el,'GroundOverlay')) skipped++;
      }
      function geometry(parent,common,depth) {
        if (depth > 64) throw Error('limit');
        for (const item of parent.children) {
          if (is(item,'MultiGeometry')) geometry(item,common,depth+1);
          else if (is(item,'Point')) {
            const nodes = children(item,'coordinates');
            const coords = nodes.length === 1 && !nodes[0].childElementCount
              ? PlaceIndex.tuple(nodes[0].textContent) : null;
            if (!coords) { invalid++; continue; }
            const mode = field(item,'altitudeMode') || Array.from(item.children).find(e =>
              e.namespaceURI === gx && e.localName === 'altitudeMode')?.textContent.trim() || 'clampToGround';
            add({...common,...coords,mode:coords.meters == null ? '' : mode});
          } else if ((item.namespaceURI === ns && ['Polygon','LinearRing','LineString','Model','Track'].includes(item.localName))
            || (item.namespaceURI === gx && ['Track','MultiTrack'].includes(item.localName))) skipped++;
        }
      }
      feature(root,[],0);
    }
    return {rows,invalid,skipped,size};
  }

  async function read(file, available) {
    if (!/\.(?:gpx|kml)$/i.test(file.name)) throw Error('format');
    if (file.size > fileLimit) throw Error('limit');
    const bytes = await file.arrayBuffer();
    let xml;
    try { xml = PlaceIndex.decode(bytes); } catch { throw Error('encoding'); }
    return parse(file.name,xml,available);
  }
  return {read,parse,rowLimit,batchLimit,maxFiles};
})();
