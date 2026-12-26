'use strict'

const Core = (() => {
  function settings(amount, unit, edge, quality) {
    if (!/^\d+(?:\.\d{1,3})?$/.test(amount) || !['MB','KB'].includes(unit) ||
        !/^\d+$/.test(edge) || !/^\d+$/.test(quality)) return null
    const cap = Math.round(Number(amount) * (unit === 'MB' ? 1e6 : 1e3))
    if (cap < 1 || cap > 1e8 || edge < 64 || edge > 12000 || quality < 40 || quality > 95) return null
    return {cap, edge:Number(edge), quality:Number(quality)}
  }

  // Always include both endpoints. PNG has no JPEG quality parameter.
  function grid(long, floor, quality, alpha) {
    if (long < floor) return []
    const levels = (a, b) => [...new Set([a, Math.round(a + (b-a)/3), Math.round(b - (b-a)/3), b])]
    const result = []
    for (const edge of levels(floor, long)) {
      for (const q of alpha ? [null] : levels(quality, 95)) result.push({edge,q})
    }
    return result
  }

  // Start with the smallest actual encoding of each file, then buy the
  // largest gain per byte. Consider all upgrades, even if size is irregular.
  function allocate(sets, cap) {
    const picks = sets.map(set => set.reduce((a,b) =>
      b.bytes < a.bytes || (b.bytes === a.bytes && b.score > a.score) ? b : a))
    let left = cap - picks.reduce((sum, item) => sum + item.bytes, 0)
    if (left < 0) return null
    for (;;) {
      let best = 0, index, choice
      sets.forEach((set, i) => {
        for (const item of set) {
          const cost = item.bytes - picks[i].bytes
          if (cost > left || item.score <= picks[i].score) continue
          const value = cost <= 0 ? Infinity : (item.score - picks[i].score) / cost
          if (value > best) { best = value; index = i; choice = item }
        }
      })
      if (!choice) return picks
      left -= choice.bytes - picks[index].bytes
      picks[index] = choice
    }
  }

  // Read dimensions before asking the decoder for pixel buffers.
  function inspect(bytes) {
    const bad = () => { throw Error('unsupported') }
    const check = (w,h,png) => {
      if (!w || !h) bad()
      if (w*h > 24e6 || Math.max(w,h) > 12000) throw Error('large')
      return {w,h,png}
    }
    if (bytes.length < 24) bad()
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
    const n = bytes.length
    if (data.getUint32(0) === 0x89504e47 && data.getUint32(4) === 0x0d0a1a0a) {
      if (data.getUint32(8) !== 13 || data.getUint32(12) !== 0x49484452) bad()
      const info = check(data.getUint32(16), data.getUint32(20), true)
      for (let p = 8; p+12 <= n;) {
        const type = data.getUint32(p+4)
        p += data.getUint32(p) + 12
        if (type === 0x6163544c || p > n) bad() // acTL
        if (type === 0x49454e44 && p === n) return info
      }
      bad()
    }
    if (data.getUint16(0) !== 0xffd8 || data.getUint16(n-2) !== 0xffd9) bad()
    for (let p = 2; p+4 <= n;) {
      if (bytes[p++] !== 255) bad()
      while (bytes[p] === 255) p++
      const marker = bytes[p++]
      if (p+2 > n) bad()
      const size = data.getUint16(p)
      if (size < 2 || p+size > n) bad()
      if ([0xc0,0xc1,0xc2].includes(marker) && size >= 8) {
        return check(data.getUint16(p+5), data.getUint16(p+3), false)
      }
      if (marker === 0xe2 && size >= 6 && data.getUint32(p+2) === 0x4d504600) bad()
      p += size
    }
    bad()
  }

  const copyName = (i, png) => 'photo-' + String(i+1).padStart(3,'0') + (png ? '.png' : '.jpg')
  const utf8 = new TextEncoder()
  const overhead = names => names.reduce((n,name) => n + 76 + utf8.encode(name).length * 2, 22)
  const table = Uint32Array.from({length:256}, (_,n) => {
    for (let i=0; i<8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0)
    return n
  })
  async function zip(entries) {
    const files = [], directory = []
    let offset = 0, length = 0
    for (const entry of entries) {
      const name = utf8.encode(entry.name)
      const bytes = new Uint8Array(await entry.blob.arrayBuffer())
      let crc = -1
      for (let i=0; i<bytes.length; i++) crc = (crc >>> 8) ^ table[(crc ^ bytes[i]) & 255]
      const header = new DataView(new ArrayBuffer(30))
      header.setUint32(0, 0x04034b50, true)
      header.setUint16(4, 20, true)
      header.setUint16(6, 2048, true)
      header.setUint16(12, 33, true) // fixed 1980-01-01, no original timestamps
      header.setUint32(14, ~crc, true)
      header.setUint32(18, bytes.length, true)
      header.setUint32(22, bytes.length, true)
      header.setUint16(26, name.length, true)
      const central = new DataView(new ArrayBuffer(46))
      central.setUint32(0, 0x02014b50, true)
      central.setUint16(4, 20, true)
      new Uint8Array(central.buffer,6,26).set(new Uint8Array(header.buffer,4))
      central.setUint32(42, offset, true)
      files.push(header.buffer,name,entry.blob)
      directory.push(central.buffer,name)
      offset += 30 + name.length + bytes.length
      length += 46 + name.length
    }
    const end = new DataView(new ArrayBuffer(22))
    end.setUint32(0, 0x06054b50, true)
    end.setUint16(8, entries.length, true)
    end.setUint16(10, entries.length, true)
    end.setUint32(12, length, true)
    end.setUint32(16, offset, true)
    return new Blob([...files,...directory,end.buffer], {type:'application/zip'})
  }
  return {settings,grid,allocate,inspect,copyName,overhead,zip}
})()
if (typeof module !== 'undefined') module.exports = Core
