// All times are integer milliseconds. A positive offset delays display.
;(function (root) {
  'use strict'
  const limit = 2 * 1024 * 1024
  function error(key) { throw new Error(key) }
  function time(raw, vtt) {
    const m = /^(?:(\d{1,4}):)?([0-5]\d):([0-5]\d)([.,])(\d{3})$/.exec(raw)
    if (!m || (vtt && (m[4] !== '.' || m[1]?.length === 1)) || (!vtt && !m[1])) error('syntax')
    return ((Number(m[1] || 0)*60 + Number(m[2]))*60 + Number(m[3]))*1000 + Number(m[5])
  }
  function parse(bytes, name) {
    if (!/\.(vtt|srt)$/i.test(name)) error('type')
    if (bytes.byteLength > limit) error('size')
    let content
    try { content = new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
    catch { error('encoding') }
    if (content.includes('\0')) error('syntax')
    const vtt = /\.vtt$/i.test(name)
    const blocks = content.replace(/\r\n?/g,'\n').trim().split(/\n[ \t]*\n+/)
    if (vtt) {
      if (!/^WEBVTT(?:[ \t]|$|\n)/.test(blocks[0]) || blocks[0].includes('-->')) error('syntax')
      blocks.shift()
    }
    const cues = []
    for (let block of blocks) {
      block = block.trim()
      if (!block || (vtt && /^(NOTE|REGION|STYLE)(\s|$)/.test(block))) continue
      const lines = block.split('\n')
      if (!lines[0].includes('-->')) {
        const id = lines.shift()
        if (!vtt && !/^\d+$/.test(id)) error('syntax')
      }
      const m = /^(\S+)\s+-->\s+(\S+)(?:[ \t]+.*)?$/.exec((lines.shift() || '').trim())
      if (!m) error('syntax')
      const start = time(m[1],vtt), end = time(m[2],vtt)
      const text = lines.join('\n')
      if (end <= start || !text.trim() || text.includes('-->')) error('syntax')
      if (cues.length >= 20000 || text.length > 4096) error('size')
      cues.push({start,end,text})
    }
    if (!cues.length) error('empty')
    cues.sort((a,b)=>a.start-b.start)
    let high=0
    cues.forEach((c,i)=>{ c.index=i; c.high=high=Math.max(high,c.end) })
    return cues
  }
  function upper(cues,t) {
    let a=0,b=cues.length
    while (a<b) {
      const m=(a+b)>>>1
      if (cues[m].start<=t) a=m+1
      else b=m
    }
    return a
  }
  function active(cues,t) {
    const out=[]
    for (let i=upper(cues,t)-1;i>=0 && cues[i].high>t;i--) {
      if (cues[i].end>t) out.push(cues[i])
    }
    return out.reverse()
  }
  function neighbor(cues,t,dir) {
    const i=upper(cues,t)
    if (dir>0) return cues[i]?.start
    if (!i) return
    const latest=cues[i-1]
    return latest.end<=t ? latest.start : cues[upper(cues,latest.start-1)-1]?.start
  }
  const pad=(n,d=2)=>String(n).padStart(d,'0')
  function stamp(ms,sep='.',full=true) {
    const t=Math.max(0,Math.round(ms)),h=Math.floor(t/3600000)
    return (h || full ? pad(h)+':' : '')+pad(Math.floor(t/60000)%60)+':'+pad(Math.floor(t/1000)%60)+sep+pad(t%1000,3)
  }
  function save(cues,offset,format) {
    const vtt=format==='vtt', fmt=n=>stamp(n+offset,vtt?'.':',')
    const valid=cues.filter(c=>c.end+offset>0)
    if (!valid.length) error('early')
    const blocks=valid.map((c,i)=>(vtt?'':(i+1)+'\n')+fmt(c.start)+' --> '+fmt(c.end)+'\n'+c.text)
    return {data:(vtt?'WEBVTT\n\n':'')+blocks.join('\n\n')+'\n',dropped:cues.length-valid.length}
  }
  const engine={limit,parse,active,neighbor,stamp,save,upper}
  if (typeof module!=='undefined') module.exports=engine
  else root.LXCues=engine
})(globalThis)
