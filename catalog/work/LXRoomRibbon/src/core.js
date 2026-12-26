'use strict'
// A civil value stores local clock fields on a UTC scale, without applying an offset.
const DAY = 86400000
const HOUR = 3600000
const formatters = new Map()
function check(ok, code = 'invalid') {
  if (!ok) throw new Error(code)
}
function asLocal(ms, zone) {
  if (zone === 'UTC') return ms
  if (!formatters.has(zone)) {
    try {
      if (formatters.size > 128) formatters.clear()
      formatters.set(zone, new Intl.DateTimeFormat('en-GB', {
        timeZone: zone, year:'numeric', month:'2-digit', day:'2-digit',
        hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
      }))
    } catch { throw new Error('zone') }
  }
  const parts = {}
  for (const p of formatters.get(zone).formatToParts(ms)) parts[p.type] = Number(p.value)
  return Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute,parts.second)
}
function wall(civil, zone) {
  if (zone === 'UTC') return civil
  // Test both sides of an offset change. Do not guess a missing or repeated hour.
  const offsets = new Set([civil-DAY,civil+DAY].map(t => asLocal(t,zone)-t))
  const possible = [...offsets].map(n => civil-n).filter(t => asLocal(t,zone) === civil)
  check(possible.length === 1,'zone')
  return possible[0]
}
function parseDate(prop, fallback) {
  check(prop && !prop.range)
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?$/.exec(prop.v)
  check(m && +m[1] >= 1000)
  const dateOnly = !m[4]
  check(!prop.value || prop.value === (dateOnly ? 'DATE' : 'DATE-TIME'))
  check(!prop.tzid || !(m[7] || dateOnly),'zone')
  const local = Date.UTC(+m[1],m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0))
  const normalized = new Date(local).toISOString().replace(/[-:]/g,'').slice(0,dateOnly?8:15)
  check(normalized === prop.v.replace(/Z$/,''))
  const zone = m[7] ? 'UTC' : (prop.tzid || fallback)
  return {local,zone,dateOnly,ms:wall(local,zone)}
}
function unescapeText(s) {
  return s.replace(/\\([\\,;nN])/g,(_,ch)=> /[nN]/.test(ch)?'\n':ch)
}
function read(text, warn) {
  const entries = []
  const calendar = {entries}
  const stack = []
  let event, closed = false
  const lines = text.replace(/^\uFEFF/,'').replace(/\r\n?|\n/g,'\n').replace(/\n[ \t]/g,'').split('\n')
  for (const line of lines) {
    if (!line.trim()) continue
    const match = /^((?:[^":]|"[^"]*")+):(.*)$/.exec(line)
    if (!match) { warn('invalid'); continue }
    const [name,...params] = match[1].split(';')
    const key = name.toUpperCase()
    const v = match[2]
    const type = v.toUpperCase()
    const parent = stack.at(-1)
    if (key === 'BEGIN') {
      if (!parent && (type !== 'VCALENDAR' || closed)) warn('invalid')
      if (parent === 'VCALENDAR' && !['VEVENT','VTIMEZONE'].includes(type)) warn('unsupported')
      if (parent === 'VEVENT' && type !== 'VALARM') warn('unsupported')
      if (type === 'VEVENT') {
        if (parent !== 'VCALENDAR') warn('invalid')
        event = Object.create(null)
      }
      if (type === 'VTIMEZONE') calendar.embedded = true
      stack.push(type)
      continue
    }
    if (key === 'END') {
      if (stack.pop() !== type) warn('invalid')
      if (type === 'VEVENT' && event) entries.push(event)
      if (type === 'VCALENDAR') closed = true
      continue
    }
    if (!parent) warn('invalid')
    if (parent === 'VCALENDAR') {
      if (key === 'METHOD') {
        // A cancellation message alone cannot establish room coverage.
        if (type !== 'PUBLISH') warn('unsupported')
        if ('cancel' in calendar) warn('invalid')
        calendar.cancel = type === 'CANCEL'
      }
      if (key === 'X-WR-CALNAME') calendar.name = unescapeText(v)
      if (key === 'X-WR-TIMEZONE') calendar.zone = v
    }
    if (parent !== 'VEVENT' || !event) continue
    if (['EXRULE','X-MICROSOFT-RRULE'].includes(key)) warn('unsupported')
    if (!/^(UID|DTSTART|DTEND|DURATION|DTSTAMP|SUMMARY|STATUS|TRANSP|RECURRENCE-ID|RRULE|SEQUENCE|EXDATE|RDATE)$/.test(key)) continue
    if (!v && key!=='SUMMARY') warn('invalid')
    if (v.length>4096 && ['SUMMARY','UID'].includes(key)) { warn('limit'); continue }
    const prop = {v}
    for (const param of params) {
      const [k,value] = param.split('=')
      const p = k.toLowerCase()
      if (['tzid','value','range'].includes(p)) {
        if (!value || prop[p]) warn('invalid')
        prop[p] = (value || '').replace(/^"|"$/g,'')
      }
    }
    if (key === 'EXDATE' || key === 'RDATE') {
      for (const val of v.split(',')) (event[key] ??= []).push({...prop,v:val})
    } else {
      if (event[key]) warn('invalid')
      event[key] = prop
    }
  }
  if (stack.length || !closed) warn('invalid')
  if (!entries.length) warn('empty')
  return calendar
}

function duration(event, start, zone) {
  if (event.DTEND) {
    check(!event.DURATION)
    const end = parseDate(event.DTEND,zone)
    check(end.dateOnly === start.dateOnly && end.ms > start.ms)
    if (!start.dateOnly) return {days:0,exact:end.ms-start.ms}
    return {days:(end.local-start.local)/DAY,exact:0}
  }
  if (start.dateOnly && !event.DURATION) return {days:1,exact:0}
  const m = /^\+?P(?:(\d+)W|(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?)$/.exec(event.DURATION?.v || '')
  check(m && !event.DURATION.v.endsWith('T'),'duration')
  const days = +(m[1]||0)*7 + +(m[2]||0)
  const exact = (+(m[3]||0)*3600 + +(m[4]||0)*60 + +(m[5]||0))*1000
  check((days || exact) && !(exact && start.dateOnly) && Number.isSafeInteger(days*DAY+exact),'duration')
  return {days,exact}
}
const weekdays = ['SU','MO','TU','WE','TH','FR','SA']
function* repeat(value, first, limit, tick) {
  const r = Object.create(null)
  for (const pair of value.toUpperCase().split(';')) {
    const [key,v,extra] = pair.split('=')
    check(!r[key] && v && extra === undefined &&
      ['FREQ','INTERVAL','COUNT','UNTIL','BYDAY','WKST','BYMONTHDAY'].includes(key),'unsupported')
    r[key] = v
  }
  const freq = r.FREQ
  check(['DAILY','WEEKLY','MONTHLY','YEARLY'].includes(freq),'unsupported')
  check(!r.BYDAY || ['WEEKLY','DAILY'].includes(freq),'unsupported')
  check(!r.BYMONTHDAY || (freq === 'MONTHLY' && /^(?:[1-9]|[12]\d|3[01])$/.test(r.BYMONTHDAY)),'unsupported')
  check(!r.COUNT || !r.UNTIL)
  for (const n of [r.INTERVAL,r.COUNT]) check(!n || (/^[1-9]\d*$/.test(n) && Number.isSafeInteger(+n)))
  const interval = +(r.INTERVAL || 1)
  const until = r.UNTIL ? parseDate({v:r.UNTIL},first.zone) : null
  check(!until || (until.dateOnly === first.dateOnly && until.ms >= first.ms))
  const origin = new Date(first.local)
  const days = (r.BYDAY || weekdays[origin.getUTCDay()]).split(',').map(x=>weekdays.indexOf(x))
  const wk = weekdays.indexOf(r.WKST || 'MO')
  check(!days.includes(-1) && wk >= 0 && days.includes(origin.getUTCDay()),'unsupported')
  check(!r.BYMONTHDAY || +r.BYMONTHDAY === origin.getUTCDate(),'unsupported')
  const shift = (origin.getUTCDay()+7-wk)%7
  let count = 0
  for (let i=0;;i++) {
    tick()
    const date = new Date(first.local)
    if (freq === 'MONTHLY' || freq === 'YEARLY') {
      date.setUTCMonth(origin.getUTCMonth()+i*interval*(freq === 'YEARLY'?12:1))
      if (date.getUTCDate() !== origin.getUTCDate() && Number.isFinite(+date)) continue
    } else date.setUTCDate(origin.getUTCDate()+i*(freq==='DAILY'?interval:1))
    if (!Number.isFinite(+date) || +date > limit+DAY || (until && +date > until.ms+DAY)) break
    if (freq === 'WEEKLY' && (Math.floor((i+shift)/7)%interval || !days.includes(date.getUTCDay()))) continue
    if (freq === 'DAILY' && r.BYDAY && !days.includes(date.getUTCDay())) continue
    const ms = wall(+date,first.zone)
    if ((until && ms > until.ms) || ms >= limit) break
    yield {...first,ms,local:+date}
    if (++count === +r.COUNT) break
  }
}

function analyze(text, lo, hi, fallback) {
  const issues = new Set()
  const warn = code => issues.add(code)
  const calendar = read(text,warn)
  const zone = calendar.zone || fallback
  if (calendar.embedded && calendar.entries.some(e=>
    [e.DTSTART,e.DTEND,e['RECURRENCE-ID'],...(e.EXDATE||[]),...(e.RDATE||[])]
      .some(p=>p && !p.v.endsWith('Z') && (p.tzid || zone)!=='UTC'))) warn('embedded')
  const room = {name:calendar.name,zone,events:[],stamp:null,embedded:!!calendar.embedded}
  const groups = new Map()
  let budget = 45000
  const tick = () => check(--budget >= 0,'limit')
  function attempt(work) {
    try { work() } catch (error) {
      warn(['invalid','zone','unsupported','duration','limit'].includes(error.message)?error.message:'invalid')
    }
  }
  for (const event of calendar.entries) {
    if (budget < 0) break
    attempt(()=>{
      tick()
      const uid = event.UID?.v
      check(uid?.trim())
      const seq = event.SEQUENCE?.v || '0'
      check(/^\d+$/.test(seq) && Number.isSafeInteger(+seq))
      if (event.DTSTAMP) check(event.DTSTAMP.v.endsWith('Z'))
      const stamp = event.DTSTAMP ? parseDate(event.DTSTAMP,'UTC').ms : -Infinity
      if (event.DTSTAMP) room.stamp = Math.max(room.stamp ?? -Infinity,stamp)
      const status = event.STATUS?.v.toUpperCase() || 'CONFIRMED'
      const transparency = event.TRANSP?.v.toUpperCase() || 'OPAQUE'
      check(['CONFIRMED','TENTATIVE','CANCELLED'].includes(status))
      check(['OPAQUE','TRANSPARENT'].includes(transparency))
      const cancelled = calendar.cancel || status === 'CANCELLED'
      const key = event['RECURRENCE-ID'] ? parseDate(event['RECURRENCE-ID'],zone).ms : 'series'
      if (!groups.has(uid)) groups.set(uid,new Map())
      const revisions = groups.get(uid)
      const old = revisions.get(key)
      if (old && (old.seq > +seq || (old.seq === +seq && old.stamp > stamp))) return
      if (old && old.seq === +seq && old.stamp === stamp) {
        if (old.cancelled) return
        if (!cancelled && JSON.stringify(event)!==JSON.stringify(old.event)) warn('duplicate')
      }
      revisions.set(key,{seq:+seq,stamp,event,cancelled,skip:cancelled || transparency === 'TRANSPARENT'})
    })
  }

  for (const versions of groups.values()) {
    if (budget < 0) break
    const master = versions.get('series')
    if (!master) warn('detached')
    if (master?.cancelled) continue
    for (const [key,entry] of versions) {
      if (entry.skip) continue
      attempt(()=>{
        tick()
        const e = entry.event
        const first = parseDate(e.DTSTART,zone)
        const span = duration(e,first,zone)
        const title = unescapeText(e.SUMMARY?.v || master?.event.SUMMARY?.v || '')
        const recurring = !!(e.RRULE || e.RDATE || e.EXDATE)
        if (e.EXDATE && !e.RRULE && !e.RDATE) warn('invalid')
        check(key === 'series' || !recurring,'unsupported')
        const blocked = new Set()
        for (const p of e.EXDATE || []) {
          if (!first.dateOnly && (e.DTSTART.tzid || e.DTSTART.v.endsWith('Z')) &&
              !p.tzid && !p.v.endsWith('Z')) warn('zone')
          const ex = parseDate(p,zone)
          check(ex.dateOnly === first.dateOnly)
          blocked.add(ex.ms)
        }
        function add(date) {
          if (blocked.has(date.ms) || (key === 'series' && versions.has(date.ms))) return
          blocked.add(date.ms)
          const a = date.ms
          const b = (span.days ? wall(date.local+span.days*DAY,date.zone) : a) + span.exact
          check(b > a && Number.isFinite(new Date(b).getTime()))
          if (a < hi && b > lo) {
            check(room.events.length < 4000,'limit')
            room.events.push({a,b,title})
          }
        }
        add(first)
        for (const p of e.RDATE || []) {
          tick()
          const extra = parseDate(p,zone)
          check(extra.dateOnly === first.dateOnly)
          add(extra)
        }
        if (e.RRULE) {
          for (const date of repeat(e.RRULE.v,first,hi,tick)) add(date)
        }
      })
    }
  }
  room.events.sort((x,y)=>x.a-y.a || x.b-y.b)
  room.issues = [...issues]
  return room
}

// Sweep endpoints grouped by instant. Each segment has one exact active set.
function slice(room,lo,hi,confirmed) {
  const points = new Map([[lo,[]],[hi,[]]])
  const items = room.events.filter(x=>x.a<hi && x.b>lo)
  for (const item of items) {
    for (const t of [Math.max(item.a,lo),Math.min(item.b,hi)]) {
      if (!points.has(t)) points.set(t,[])
      points.get(t).push(item)
    }
  }
  const active = new Set()
  const gaps = [], conflicts = [], blocks = []
  let a = lo
  for (const b of [...points.keys()].sort((x,y)=>x-y)) {
    if (a < b) {
      if (active.size) {
        const segment = {a,b,items:[...active].slice(0,50),count:active.size}
        blocks.push(segment)
        if (segment.count > 1) conflicts.push(segment)
      } else if (confirmed && !room.issues.length) gaps.push({a,b})
    }
    for (const item of points.get(b)) {
      if (item.b === b || b === hi) active.delete(item)
      else active.add(item)
    }
    a = b
  }
  return {items,blocks,conflicts,gaps}
}
function csvCell(value) {
  const s = String(value)
  return '"' + (/^[\s\uFEFF]*[=+@\-＝＋－＠]|^[\t\r\n]/u.test(s) ? "'" : '') + s.replace(/"/g,'""') + '"'
}
if (typeof module !== 'undefined') module.exports = {analyze,slice,wall,asLocal,csvCell}
