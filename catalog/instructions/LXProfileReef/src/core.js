'use strict'
// The parser keeps a temporary tree of definitions, never a copy of a source in its result.
const Reef = (() => {
  const limit = 1024 * 1024
  const models = [
    'gpt-5','gpt-5-mini','gpt-5-codex','gpt-5.1','gpt-5.1-codex','gpt-5.1-codex-max',
    'gpt-5.1-codex-mini','gpt-5.2','gpt-5.2-codex','gpt-5.3-codex','gpt-5.3-codex-spark',
    'gpt-5.4','gpt-5.4-mini','gpt-5.5','gpt-5.6-sol','gpt-5.6-terra','gpt-5.6-luna',
    'gpt-6-sol','gpt-6-luna','gpt-6-astra','gpt-6.1-sol','gpt-6.1-terra','gpt-6.2-sol',
    'gpt-6.2-astra','gpt-6.3-astra'
  ]
  const effort = ['none','minimal','low','medium','high','xhigh','max','ultra']
  const rules = new Map([
    ['model',models], ['review_model',models], ['model_reasoning_effort',effort],
    ['plan_mode_reasoning_effort',effort], ['model_reasoning_summary',['auto','concise','detailed','none']],
    ['model_verbosity',['low','medium','high']], ['personality',['none','friendly','pragmatic']],
    ['hide_agent_reasoning',[true,false]], ['tui.animations',[true,false]],
    ['tui.notifications',[true,false]], ['tui.alternate_screen',['auto','always','never']]
  ])
  const fields = [...rules.keys()]
  function category(parts) {
    const top = parts[0].toLowerCase()
    if (top === 'projects' || top.startsWith('trust')) return 'trust'
    if (top.startsWith('mcp')) return 'mcp'
    if (/secret|credential|password|token|api[_-]?key|auth|bearer|login/.test(top)) return 'credential'
    if (/permission|approval|access|sandbox|policy|hook|network|shell|web_search/.test(top)) return 'permission'
    if (/provider|endpoint|proxy|url|server|host/.test(top)) return 'endpoint'
    if (/directory|path|dir|cwd|home|folder|root/.test(top)) return 'path'
    return 'other'
  }
  function decode(buffer) {
    if (buffer.byteLength > limit) return {ok:false,error:'size'}
    let source
    try { source = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(buffer) }
    catch { return {ok:false,error:'encoding'} }
    return inspect(source)
  }
  function inspect(input) {
    let line = 1
    try {
      if (input.length > limit) return {ok:false,error:'size'}
      const s = input.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')
      const items = [], excluded = []
      let i = 0, work = 0
      const fail = (error='syntax') => { throw {error,line} }
      const control = /[\x00-\x08\x0b-\x1f\x7f]|[\ud800-\udfff]/u.exec(s)
      if (control) {
        line = s.slice(0,control.index).split('\n').length
        fail()
      }
      function take(c) {
        if (s[i] !== c) return false
        i++
        if (c === '\n') line++
        return true
      }
      function need(c) { if (!take(c)) fail() }
      function space() { while (take(' ') || take('\t')) {} }
      function comment() {
        if (take('#')) while (i < s.length && s[i] !== '\n') i++
      }
      function gap() {
        do { space(); comment() } while (take('\n'))
      }
      function quoted(isKey) {
        const q = s[i++]
        const multi = !isKey && s[i] === q && s[i+1] === q
        if (multi) { i += 2; take('\n') }
        let out = ''
        while (i < s.length) {
          if (take(q)) {
            if (!multi) return out
            let count = 1
            while (take(q)) if (++count > 5) fail()
            if (count >= 3) return out + q.repeat(count - 3)
            out += q.repeat(count)
          } else if (s[i] === '\n') {
            if (!multi) fail()
            take('\n')
            out += '\n'
          } else if (q === '"' && take('\\')) {
            if (multi && /[ \t\n]/.test(s[i])) {
              space()
              need('\n')
              do { space() } while (take('\n'))
              continue
            }
            const code = s[i++]
            const escape = {n:'\n', b:'\b', f:'\f', r:'\r', t:'\t', '"':'"', '\\':'\\'}
            if (Object.hasOwn(escape,code)) out += escape[code]
            else if (code === 'u' || code === 'U') {
              const n = code === 'u' ? 4 : 8
              const hex = s.slice(i,i+n)
              if (hex.length !== n || /[^0-9a-fA-F]/.test(hex)) fail()
              const cp = parseInt(hex,16)
              if (cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF)) fail()
              out += String.fromCodePoint(cp)
              i += n
            } else fail()
          } else out += s[i++]
        }
        fail()
      }
      function path() {
        const keys = []
        do {
          space()
          if (s[i] === '"' || s[i] === "'") keys.push(quoted(true))
          else {
            const begin = i
            while (i < s.length && /[a-zA-Z0-9_-]/.test(s[i])) i++
            if (begin === i) fail()
            keys.push(s.slice(begin,i))
          }
          if (keys.at(-1).length > 1024 || keys.length > 32 || ++work > 50000) fail('complex')
          space()
        } while (take('.'))
        return keys
      }
      // "implicit" parents can be declared later. Dotted assignments may only
      // traverse their own dotted tables, never reopen a table or an inline value.
      const table = kind => ({kind, children:new Map()})
      function define(parent, keys, kind) {
        for (let j=0; j<keys.length; j++) {
          const key = keys[j]
          let child = parent.children.get(key)
          if (j+1 < keys.length) {
            if (!child) {
              child = table(kind === 'leaf' ? 'dot' : 'implicit')
              parent.children.set(key,child)
            } else if (child.kind === 'leaf' || (kind === 'leaf' && child.kind !== 'dot')) fail('duplicate')
          } else {
            if (child && !(kind === 'header' && child.kind === 'implicit') &&
                !(kind === 'list' && child.kind === 'list')) fail('duplicate')
            if (kind === 'header' && child) child.kind = 'header'
            else child = table(kind)
            parent.children.set(key,child)
          }
          parent = child
        }
        return parent
      }
      function value(depth=0) {
        if (depth > 32 || ++work > 50000) fail('complex')
        space()
        if (s[i] === '"' || s[i] === "'") return quoted(false)
        if (take('[')) {
          gap()
          while (!take(']')) {
            value(depth+1)
            gap()
            if (take(']')) break
            need(',')
            gap()
          }
          return null
        }
        if (take('{')) {
          space()
          const local = table('inline')
          if (!take('}')) {
            do {
              define(local,path(),'leaf')
              need('=')
              value(depth+1)
              space()
            } while (take(','))
            need('}')
          }
          return null
        }
        const begin = i
        while (i < s.length && !/[ \t\n#\],}]/.test(s[i])) i++
        const token = s.slice(begin,i)
        if (token === 'true' || token === 'false') return token === 'true'
        // Non-portable numbers are checked syntactically, then discarded.
        if (/^[+-]?(inf|nan)$/.test(token)) return null
        if (/^[+-]?(0|[1-9](?:_?[0-9])*)(?:\.[0-9](?:_?[0-9])*)?(?:[eE][+-]?[0-9](?:_?[0-9])*)?$/.test(token)) {
          if (token.length > 256 || !Number.isFinite(Number(token.replaceAll('_','')))) fail('unsupported')
          if (/[.eE]/.test(token)) return null
        } else if (!/^0(?:x[\da-fA-F](?:_?[\da-fA-F])*|b[01](?:_?[01])*|o[0-7](?:_?[0-7])*)$/.test(token)) {
          if (/^\d{4}-\d\d-|\d\d:\d\d/.test(token)) fail('unsupported')
          fail()
        }
        if (token.length > 130) fail('unsupported')
        const int = BigInt(token.replaceAll('_',''))
        if (int < -(2n**63n) || int >= 2n**63n) fail('unsupported')
        return null
      }
      const root = table('root')
      let section = root, prefix = []
      gap()
      while (i < s.length) {
        const start = line
        if (take('[')) {
          const list = take('[')
          prefix = path()
          need(']')
          if (list) need(']')
          section = define(root,prefix,list ? 'list' : 'header')
          if (list || prefix.length !== 1 || prefix[0] !== 'tui')
            excluded.push({line:start,end:line,reason:category(prefix)})
        } else {
          const keys = path()
          define(section,keys,'leaf')
          need('=')
          const v = value()
          const parts = prefix.concat(keys)
          // Do not flatten a quoted "tui.animations" into a nested setting.
          const eligible = section.kind !== 'list' && parts.every(k=>!k.includes('.')) &&
            (parts.length === 1 || (parts.length === 2 && parts[0] === 'tui'))
          const key = eligible ? parts.join('.') : ''
          if (rules.get(key)?.includes(v)) {
            // Keep canonical constants only. A substring can retain the complete input buffer.
            const allowed=rules.get(key)
            items.push({key:fields[fields.indexOf(key)],value:allowed[allowed.indexOf(v)],line:start})
          }
          else excluded.push({line:start,end:line,reason:rules.has(key)?'value':category(parts)})
        }
        space()
        comment()
        if (i < s.length) need('\n')
        gap()
      }
      return {ok:true,items,excluded,lines:line-Number(s.endsWith('\n') || !s.length)}
    } catch (e) {
      return {ok:false,error:e?.error || 'syntax',line:e?.line || line}
    }
  }

  function merge(a,b=null,choices={}) {
    const blocked = {rows:[],pending:0,chosen:0,text:''}
    if (!a?.ok || (b && !b.ok)) return blocked
    for (const src of b ? [a,b] : [a]) {
      const seen = new Set()
      for (const {key,value} of src.items) {
        if (seen.has(key) || !rules.get(key)?.includes(value)) return blocked
        seen.add(key)
      }
    }
    const rows = [], top = [], tui = []
    let pending = 0
    for (const key of rules.keys()) {
      const left = a.items.find(x=>x.key===key)
      const right = b?.items.find(x=>x.key===key)
      if (!left && !right) continue
      const kind = !left ? 'b' : !right ? 'a' : left.value === right.value ? 'same' : 'diff'
      const pick = choices[key] ?? (kind === 'diff' ? null : left ? 'a' : 'b')
      rows.push({key,left,right,kind,pick})
      if (pick === 'skip') continue
      const selected = pick === 'a' ? left : pick === 'b' ? right : null
      if (!selected) { pending++; continue }
      const group = key.startsWith('tui.') ? tui : top
      group.push(key.replace(/^tui\./,'')+' = '+JSON.stringify(selected.value))
    }
    const chosen = top.length + tui.length
    const groups = [top.join('\n'), tui.length ? '[tui]\n'+tui.join('\n') : ''].filter(Boolean)
    return {rows,pending,chosen,text:pending || !chosen ? '' : groups.join('\n\n')+'\n'}
  }
  return {inspect,decode,merge,limit,keys:fields.slice()}
})()
if (typeof module !== 'undefined') module.exports = Reef
