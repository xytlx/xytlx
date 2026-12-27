// Shared by the isolated world and the standalone reader.
;(() => {
  'use strict'
  const keys = {j:'next', k:'prev', Home:'first', End:'end', m:'mark', b:'back', s:'start', Escape:'close'}
  function command(event, protectedTarget = false) {
    if (protectedTarget || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return null
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
    if (event.repeat && key !== 'j' && key !== 'k') return null
    return Object.hasOwn(keys, key) ? keys[key] : null
  }

  function reader(items, initial = 0) {
    let index = items.length ? Math.max(0, Math.min(initial, items.length - 1)) : -1
    let origin = items[index], mark = origin
    return {
      get index() { return index },
      get current() { return items[index] },
      get mark() { return items.indexOf(mark) },
      get origin() { return items.indexOf(origin) },
      get size() { return items.length },
      update(next) {
        const old = items[index]
        const match = next.indexOf(old)
        items = next
        index = match >= 0 ? match : Math.min(Math.max(index, 0), items.length - 1)
        if (origin === undefined && items.length) mark = origin = items[index]
        if (!items.includes(mark) && mark !== undefined) mark = null
        if (!items.includes(origin) && origin !== undefined) origin = null
        return old !== undefined && match < 0
      },
      move(action) {
        if (!items.length) return 'empty'
        let dest = index
        switch(action) {
          case 'next': dest++; break
          case 'prev': dest--; break
          case 'first': dest = 0; break
          case 'end': dest = items.length - 1; break
          case 'mark': mark = items[index]; return 'saved'
          case 'start': dest = this.origin; if (dest < 0) return 'noStart'; break
          case 'back': dest = this.mark; if (dest < 0) return 'lost'; break
          default: if (Number.isInteger(action)) dest = action
        }
        if (dest < 0) return 'top'
        if (dest >= items.length) return 'bottom'
        index = dest
        return action === 'back' ? 'returned' : action === 'start' ? 'started' : 'moved'
      }
    }
  }
  function parse(text, lines = false) {
    if (text.length > 1048576) throw Error('large')
    if (text.includes('\0')) throw Error('invalid')
    const input = text.replace(/\r\n?/g,'\n')
    const posts = input.split(lines ? /\n/ : /\n(?:[ \t]*\n)+/).filter(p=>p.trim())
    if (!posts.length) throw Error('empty')
    if (posts.length > 500) throw Error('many')
    return posts
  }
  const api = {reader, command, parse, language:value=>value === 'zh-CN' ? value : 'en'}
  if (typeof module === 'object' && module.exports) module.exports = api
  else globalThis.LXHintCorollaCore = api
})()
