'use strict'
const Hickory = (() => {
  const language = v => v === 'zh-CN' ? v : 'en'
  const format = 'LXFoldHickory/1'
  const valid = (n,max) => Number.isInteger(n) && n >= 0 && n <= max
  function parse(source) {
    if (typeof source !== 'string' || source.length > 500000 || source.includes('\0')) throw Error('size')
    const input = source.split(/\r\n?|\n/)
    const nodes = [], stack = []
    for (let i=0;i<input.length;i++) {
      const row = input[i]
      if (!row.trim()) continue
      const indent = row.match(/^[ \t]*/)[0].replaceAll('\t','  ').length
      const level = indent / 2
      if (!valid(level,19) || level > stack.length) throw Error('indent')
      if (nodes.length >= 1500) throw Error('size')
      const line = row.trimStart()
      const fence = /^(~~~|```)\s*([\w.+#-]{0,24})\s*$/.exec(line)
      const id = nodes.length
      if (fence) {
        const code = []
        while (++i<input.length && input[i].trim() !== fence[1]) code.push(input[i])
        if (i===input.length) throw Error('fence')
        const parent = stack[level] ?? stack[level-1] ?? -1
        nodes.push({id,parent,kind:'code',name:fence[2],text:code.join('\n'),lines:code.length})
      } else {
        stack.length = level
        const value = line.replace(/^[-*] +/,'')
        const match = /^([^:：]{1,45})[:：]\s*(.*)$/.exec(value)
        const node = {id,kind:'post',name:match?.[1] || '',text:match?.[2] ?? value,
          parent:stack.at(-1) ?? -1,depth:level+1,count:0}
        for (const prev of stack) nodes[prev].count++
        nodes.push(node)
        stack.push(id)
      }
    }
    if (!nodes.length) throw Error('empty')
    return {source,nodes,closed:[],depth:2,lines:10}
  }
  function fold(nodes,depth,lines) {
    return nodes.filter(n=>n.kind==='code' ? lines && n.lines>=lines :
      depth && n.count && n.depth>=depth).map(n=>n.id)
  }
  function reveal(nodes,closed,id) {
    const set = new Set(closed)
    for(let at=nodes[id].parent;at!==-1;at=nodes[at].parent) set.delete(at)
    return [...set]
  }
  function save(view,closed,depth,lines) {
    return JSON.stringify({format,source:view.source,closed,depth,lines})
  }
  function load(text) {
    let data
    try { data = JSON.parse(text) } catch { throw Error('invalid') }
    if (data?.format !== format || !valid(data.depth,20) || !valid(data.lines,10000)
      || !Array.isArray(data.closed) || data.closed.length>1500) throw Error('invalid')
    const view = parse(data.source)
    if (data.closed.some(i=>!valid(i,view.nodes.length-1) ||
      (!view.nodes[i].count && view.nodes[i].kind!=='code'))) throw Error('invalid')
    return {...view,closed:[...new Set(data.closed)],depth:data.depth,lines:data.lines}
  }
  return {language,parse,fold,reveal,save,load}
})()
if (typeof module !== 'undefined') module.exports = Hickory
