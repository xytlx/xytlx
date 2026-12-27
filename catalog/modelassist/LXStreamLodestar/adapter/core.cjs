'use strict'

// Shared by the static page and the stdio process. No host or file access.
const StreamRecovery = (() => {
  const maxBytes = 1048576
  const fail = code => { throw new Error(code) }
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x)
  const index = x => Number.isSafeInteger(x) && x >= 0
  const chars = s => Array.from(s).length
  const validText = s => typeof s === 'string' && !/[\uD800-\uDFFF]/u.test(s)

  function frames(source) {
    const lines = source.replace(/^\uFEFF/,'').split(/\r\n?|\n/)
    if (lines.length > 60000) fail('capacity')
    const sse = lines.some(s => /^(?:data|event|retry|id)(?:$|:)|^:/.test(s))
    const entries = []
    function add(value, line, last, name = '', open = false) {
      if (entries.length >= 5000) fail('capacity')
      entries.push({value,line,last,name,open})
    }
    if (!sse) {
      lines.forEach((s,i)=>{ if (s.trim()) add(s.trim(),i+1,i+1) })
    } else {
      // A trailing line terminator alone is not the blank line that dispatches an event.
      if (lines.at(-1) === '') lines.pop()
      let first = 1, data = [], name = '', unknown = false
      function flush(last,open) {
        if (first <= last) {
          const payload = data.length ? data.join('\n') : unknown ? '' : null
          add(payload, first, last, name, open && data.length > 0)
        }
        data = []
        name = ''
        unknown = false
      }
      lines.forEach((s,i) => {
        if (!s) { flush(i,false); first=i+2; return }
        const colon = s.indexOf(':')
        const key = colon < 0 ? s : s.slice(0,colon)
        const value = colon < 0 ? '' : s.slice(colon+1).replace(/^ /,'')
        if (key === 'data') data.push(value)
        else if (key === 'event') name = value
        else if (key && key !== 'id' && key !== 'retry') unknown = true
      })
      flush(lines.length,true)
    }
    return {entries,format:sse?'SSE':'JSONL'}
  }

  function recover(source) {
    if (typeof source !== 'string' || !source.trim()) fail('input')
    if (source.length > maxBytes || new TextEncoder().encode(source).length > maxBytes) fail('size')
    const {entries,format} = frames(source)
    const events = [], issues = [], byChoice = new Map(), blocks = new Map(), numbers = new Set()
    let protocol, marker = null, messageStarted = false, highest = -1, lastSeq, streamId, parts = 0
    let event, interrupted = false, truncated = false, messageDelta = false
    function issue(code,detail='',at=event) {
      if (issues.length >= 10000) fail('capacity')
      issues.push({code,event:at.number,line:at.line,detail})
    }
    function use(type) {
      if (protocol && protocol !== type) fail('mixed')
      protocol = type
    }
    function track(i) {
      if (!byChoice.has(i)) {
        if (byChoice.size >= 128) fail('capacity')
        byChoice.set(i,{index:i,finish:null,pieces:[],characters:0})
      }
      return byChoice.get(i)
    }
    function append(t,text,block=null) {
      if (!validText(text)) { issue('invalid_field'); return }
      if (!text) return
      if (++parts > 10000) fail('capacity')
      const prev = t.pieces.at(-1)
      if (prev && prev.block === block && prev.text === text) issue('repeat',String(t.index))
      t.pieces.push({event:event.number,line:event.line,block,text})
      event.characters += chars(text)
      event.kind='text'
    }
    function finish(t,reason) {
      if (reason == null) return
      if (typeof reason !== 'string' || !/^[a-z_]{1,48}$/.test(reason)) { issue('invalid_field'); return }
      if (t.finish) issue('order')
      t.finish = reason
      if (['length','content_filter','max_tokens','model_context_window_exceeded'].includes(reason)) {
        truncated = true
        issue('limit',reason)
      } else if (!['stop','tool_calls','function_call','end_turn','tool_use','stop_sequence'].includes(reason)) {
        issue('other_stop',reason)
      }
    }
    function sequence(n) {
      if (n === undefined) return
      if (!index(n)) { issue('invalid_field'); return }
      event.sequence = n
      if (numbers.has(n)) issue('duplicate_sequence',String(n))
      else if (n < lastSeq) issue('order',String(n))
      else if (n > lastSeq + 1) issue('sequence_gap',(lastSeq+1)+'–'+(n-1))
      numbers.add(n)
      lastSeq = n
    }
    function chat(v) {
      use('chat')
      if (typeof v.id === 'string' && v.id) {
        if (streamId && v.id !== streamId) fail('mixed')
        streamId = v.id
      }
      event.kind = 'meta'
      for (const choice of v.choices) {
        if (!object(choice) || !index(choice.index) || !object(choice.delta)) {
          issue('invalid_field')
          continue
        }
        const t = track(choice.index)
        if (!event.choices) event.choices=[]
        if (event.choices.length >= 128) fail('capacity')
        event.choices.push(choice.index)
        if (t.finish) issue('order',String(t.index))
        const d=choice.delta
        if (d.content != null) append(t,d.content)
        if (!event.characters) {
          if (choice.finish_reason) event.kind='finish'
          else if (d.tool_calls || d.function_call || d.refusal != null) event.kind='nontext'
        }
        finish(t,choice.finish_reason)
      }
    }
    function messages(v,type) {
      use('messages')
      const t = track(0)
      if (type === 'message_start') {
        if (messageStarted || blocks.size || t.finish) fail('mixed')
        messageStarted = true
        event.kind='start'
        return
      }
      if (type === 'message_stop') {
        marker=type
        event.kind='end'
        return
      }
      if (type === 'message_delta') {
        messageDelta=true
        event.kind='finish'
        finish(t,v.delta?.stop_reason)
        return
      }
      const i=v.index
      if (!index(i)) { issue('invalid_field'); return }
      event.block=i
      if (i < highest || messageDelta) issue('order',String(i))
      highest = Math.max(highest,i)
      let b=blocks.get(i)
      if (type==='content_block_start') {
        if (b) issue('order',String(i))
        b={type:v.content_block?.type,closed:false,at:event}
        blocks.set(i,b)
        event.kind=b.type==='text'?'start':'nontext'
        if (!b.type) issue('invalid_field')
        if (b.type==='text' && v.content_block.text != null) append(t,v.content_block.text,i)
        return
      }
      if (!b) {
        issue('missing_block_start',String(i))
        b={closed:false,at:event}
        blocks.set(i,b)
      }
      if (b.closed) issue('order',String(i))
      if (type==='content_block_stop') {
        b.closed=true
        event.kind='block_end'
      } else if (v.delta?.type==='text_delta') {
        if (b.type && b.type!=='text') issue('invalid_field')
        else append(t,v.delta.text,i)
      } else {
        event.kind='nontext'
        if (!v.delta?.type) issue('invalid_field')
      }
    }

    for (const f of entries) {
      event={number:events.length+1,line:f.line,last:f.last,kind:'meta',characters:0}
      events.push(event)
      if (f.open) issue('open_frame')
      if (f.value === null || (f.name === 'ping' && ['', 'ping'].includes(f.value.trim()))) { event.kind='heartbeat'; continue }
      if (f.value.trim()==='[DONE]') {
        if (marker || protocol === 'messages') fail('mixed')
        event.kind='end'
        marker='[DONE]'
        continue
      }
      let v
      try { v=JSON.parse(f.value) }
      catch {
        event.kind='invalid'
        issue('invalid_json')
        if (event.number === entries.length) interrupted=true
        continue
      }
      if (!object(v)) { issue('invalid_field'); event.kind='invalid'; continue }
      const type = v.type ?? f.name
      sequence(v.sequence_number)
      if (type==='ping') { event.kind='heartbeat'; continue }
      if (marker) fail('mixed')
      if (type==='error' || v.error) {
        event.kind='error'
        interrupted=true
        issue('stream_error')
      } else if (Array.isArray(v.choices)) chat(v)
      else if (['message_start','message_delta','message_stop','content_block_start','content_block_delta','content_block_stop'].includes(type)) messages(v,type)
      else { event.kind='unknown'; issue('unknown') }
    }
    if (!byChoice.size) fail('unsupported')
    const tracks=Array.from(byChoice.values()).sort((a,b)=>a.index-b.index)
    if (protocol==='chat') {
      let expected=0
      const firstSeen=new Map()
      for (const e of events) for (const i of e.choices||[]) {
        if (!firstSeen.has(i)) firstSeen.set(i,e)
      }
      for (const t of tracks) {
        if (t.index>expected) issue('choice_gap',expected+'–'+(t.index-1),firstSeen.get(t.index))
        expected=t.index+1
      }
    }
    if (protocol==='messages') {
      if (!messageStarted) issue('missing_start','',events[0])
      let expected=0
      for (const [i,b] of Array.from(blocks).sort(([a],[b])=>a-b)) {
        if (i>expected) issue('block_gap',expected+'–'+(i-1),b.at)
        if (!b.closed) issue('open_block',String(i))
        expected=i+1
      }
      if (!marker) { interrupted=true; issue('missing_stop') }
    }
    for (const t of tracks) {
      if (!t.finish) {
        issue('missing_finish',String(t.index))
        if (!marker) interrupted=true
      }
      if (protocol==='messages') t.pieces.sort((a,b)=>a.block-b.block)
      for (const p of t.pieces) {
        p.start=t.characters
        t.characters+=chars(p.text)
        p.end=t.characters
      }
      t.text=t.pieces.map(p=>p.text).join('')
    }
    if (protocol==='chat' && format==='SSE' && !marker) { interrupted=true; issue('missing_done') }
    const status=interrupted?'interrupted':truncated?'truncated':issues.length?'review':'ended'
    // The first internal fault and the last observed boundary may be different events.
    const error=issues.find(x=>x.code==='stream_error')
    const limit=issues.find(x=>x.code==='limit')
    const tail=events.at(-1)
    const termination=error?'error':tail.kind==='invalid'?'damaged_tail':limit?'limit':
      interrupted?'unconfirmed':'observed'
    const boundaryEvent=error?.event || (termination==='limit'?limit.event:
      termination==='observed'?events.find(e=>e.kind==='end')?.number || tail.number:tail.number)
    return {format,protocol,status,marker,termination,boundaryEvent,events,issues,tracks}
  }
  // A capture can end between the bytes of a character. Only discard an
  // incomplete final sequence. Invalid bytes anywhere else remain an error.
  function recoverBytes(bytes) {
    if (bytes.byteLength>maxBytes) fail('size')
    const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true})
    const text=decoder.decode(bytes,{stream:true})
    const report=recover(text)
    try { decoder.decode() }
    catch {
      const count=bytes.byteLength-new TextEncoder().encode(text).length
      const line=text.split(/\r\n?|\n/).length
      let tail=report.events.at(-1)
      if (tail.last<line) {
        if (report.events.length>=5000) fail('capacity')
        tail={number:tail.number+1,line,last:line,kind:'invalid',characters:0}
        report.events.push(tail)
      }
      if (report.issues.length>=10000) fail('capacity')
      report.issues.push({event:tail.number,line,code:'utf8_tail',detail:String(count)})
      report.status='interrupted'
      report.termination='damaged_tail'
      report.boundaryEvent=tail.number
    }
    return {text,report}
  }
  return {recover,recoverBytes,maxBytes}
})()
if (typeof module !== 'undefined') module.exports = StreamRecovery
