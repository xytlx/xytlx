'use strict'

// Shared with the offline page. No I/O, evaluation, or user-supplied patterns.
const Prose = (() => {
  const limits = {text:60000, rules:120, term:120, exceptions:12, phrase:240, matches:1000}
  const fail = key => { throw new Error(key) }
  const shape = (obj,keys) => obj && typeof obj==='object' && !Array.isArray(obj)
    && Object.keys(obj).every(k=>keys.includes(k))
  const clean = s => typeof s==='string' && !/[\0\uD800-\uDFFF]/u.test(s)
  const literal = (s,n) => clean(s) && s.length<=n && s.trim() && !/[\r\n]/.test(s)

  function normalize(rules) {
    if (!Array.isArray(rules) || rules.length>limits.rules) fail('rules')
    const seen = new Set()
    return rules.map(r => {
      if (!shape(r,['from','to','wholeWord','caseSensitive','exceptions'])) fail('rule')
      const {from,to,wholeWord=false,caseSensitive=false,exceptions=[]} = r
      if (!literal(from,limits.term) || !literal(to,limits.term) || from===to
        || typeof wholeWord!=='boolean' || typeof caseSensitive!=='boolean') fail('rule')
      if (!Array.isArray(exceptions) || exceptions.length>limits.exceptions
        || exceptions.some(x=>!literal(x,limits.phrase))) fail('exceptions')
      const key = JSON.stringify([caseSensitive?from:from.toLowerCase(),caseSensitive,wholeWord])
      if (seen.has(key)) fail('duplicate')
      seen.add(key)
      return {from,to,wholeWord,caseSensitive,exceptions}
    })
  }

  // Build a prefix sum so crossing a protected region also disqualifies a match.
  function protect(s) {
    const marks = new Int32Array(s.length+1)
    const mark = (a,b) => { marks[a]++; marks[b]-- }
    let fence = null, fenceStart=0, referenceNext=false
    const ticks = []
    for (const m of s.matchAll(/[^\r\n]*(?:\r\n|[\r\n]|$)/g)) {
      const line = m[0], start = m.index
      const body = line.replace(/^(?: {0,3}>[ \t]?)* {0,3}/,'')
      if (referenceNext) mark(start,start+line.length)
      referenceNext=/^\[[^\]\r\n]+\]:\s*$/.test(body) && !fence
      const run = body.match(/^(`{3,}|~{3,})/)?.[0]
      if (fence) {
        if (run && run.startsWith(fence) && !body.slice(run.length).trim()) {
          fence=null
          mark(fenceStart,start+line.length)
        }
      } else if (run && !(run[0]==='`' && body.slice(run.length).includes('`'))) {
        fence=run
        fenceStart=start
        ticks.push(null)
      } else {
        if (/^\[[^\]\r\n]+\]:/.test(body)) mark(start,start+line.length)
        if (!body.trim()) ticks.push(null)
        for (const t of line.matchAll(/`+/g)) {
          ticks.push({pos:start+t.index,len:t[0].length})
        }
      }
    }
    if (fence) mark(fenceStart,s.length)
    // Pair inline backticks of equal lengths within a paragraph.
    const next = new Map()
    for (let i=ticks.length-1;i>=0;i--) {
      const t=ticks[i]
      if (!t) { next.clear(); continue }
      t.end=next.get(t.len)
      next.set(t.len,i)
    }
    for (let i=0;i<ticks.length;i++) {
      const t=ticks[i]
      if (t?.end!==undefined) {
        i=t.end
        mark(t.pos,ticks[i].pos+t.len)
      }
    }
    for (const m of s.matchAll(/(?:\b(?:[a-z][a-z0-9+.-]{0,30}:\/\/|www\.|mailto:)|<(?=[^<>\s]*@))[^\s<>，。！？；]+/giu))
      mark(m.index,m.index+m[0].length)
    // Inline destinations may contain balanced or escaped parentheses.
    for (let i=0;i<s.length-1;i++) {
      if (s[i]!==']' || !'(['.includes(s[i+1])) continue
      const a=i+1, open=s[a], close=open==='('?')':']'
      let depth=1, quote=''
      for (i=a+1;i<s.length;i++) {
        const c=s[i]
        if (c==='\\') { i++; continue }
        if (quote) { if (c===quote) quote=''; continue }
        if (open==='(' && (c==='"' || c==="'") && /\s/.test(s[i-1])) quote=c
        if (c===open) depth++
        if (c===close && !--depth) break
        if (c==='\n' && s[i+1]==='\n') break
      }
      mark(a,Math.min(s.length,i+1))
    }
    let active=0,count=0
    for (let i=0;i<=s.length;i++) {
      active+=marks[i]
      marks[i]=count
      if (active) count++
    }
    return marks
  }

  function pattern(value,exact) {
    const escaped=value.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')
    return new RegExp(escaped,exact?'gu':'giu')
  }
  // A change detector for accidental reuse of decisions, not authentication.
  function revision(text,rules) {
    let h=2166136261
    for (const c of JSON.stringify([text,rules])) h=Math.imul(h^c.codePointAt(0),16777619)
    return (h>>>0).toString(36)
  }

  function analyze(input) {
    if (!shape(input,['text','rules']) || !clean(input.text) || input.text.length>limits.text) fail('draft')
    const {text}=input, rules=normalize(input.rules)
    const mask=protect(text), best=[], tag=revision(text,rules)
    const word=/[\p{L}\p{M}\p{N}_]/u
    let budget=500000
    for (const r of rules) {
      const {from,to,exceptions,caseSensitive,wholeWord}=r
      const exempt=exceptions.length?new Int32Array(text.length):null
      for (const x of exceptions) {
        const re=pattern(x,caseSensitive)
        let m
        while ((m=re.exec(text))) {
          if (--budget<0) fail('dense')
          exempt[m.index]=Math.max(exempt[m.index],re.lastIndex)
          re.lastIndex=m.index+(m[0].codePointAt(0)>65535?2:1)
        }
      }
      if (exempt) for (let i=1;i<text.length;i++) exempt[i]=Math.max(exempt[i-1],exempt[i])
      const re=pattern(from,caseSensitive)
      let m
      while ((m=re.exec(text))) {
        if (--budget<0) fail('dense')
        const a=m.index, b=re.lastIndex
        re.lastIndex=a+(m[0].codePointAt(0)>65535?2:1)
        if (m[0]===to || mask[b]!==mask[a] || exempt?.[a]>=b || best[a]?.end>=b) continue
        if (wholeWord && (/[\p{L}\p{M}\p{N}_]$/u.test(text.slice(Math.max(0,a-2),a))
          || word.test(text.slice(b,b+(text.codePointAt(b)>65535?2:1))))) continue
        best[a]={start:a,end:b,from:m[0],to}
      }
    }
    const matches=[]
    let end=0,line=1,base=0
    for (let i=0;i<best.length;i++) {
      if (text[i]==='\n' || (text[i]==='\r' && text[i+1]!=='\n')) { line++; base=i+1 }
      if (!best[i] || i<end) continue
      if (matches.length>=limits.matches) fail('dense')
      matches.push({id:tag+'-'+i,line,column:i-base+1,...best[i]})
      end=best[i].end
    }
    return {matches}
  }

  function apply(text,matches,ids) {
    if (!Array.isArray(ids) || ids.length>limits.matches) fail('choices')
    const chosen=new Set(ids)
    let cursor=0,out=''
    for (const m of matches) {
      if (!chosen.delete(m.id)) continue
      out+=text.slice(cursor,m.start)+m.to
      cursor=m.end
    }
    if (chosen.size || new Set(ids).size!==ids.length) fail('choices')
    return {text:out+text.slice(cursor),applied:ids.length}
  }

  function revise(input) {
    if (!shape(input,['text','rules','accept'])) fail('choices')
    const {text,rules,accept}=input
    return apply(text,analyze({text,rules}).matches,accept)
  }
  return {analyze,revise,normalize,apply,limits}
})()
if (typeof module!=='undefined') module.exports=Prose
