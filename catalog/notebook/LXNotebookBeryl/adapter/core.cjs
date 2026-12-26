'use strict'

// Shared by the offline document and the CLI. All input stays inert.
const Beryl = (() => {
  const limit = 16 * 1024 * 1024
  const fail = (reason, at) => { throw Object.assign(new Error(reason), {at}) }
  const messages = {
    size:['Keep each input and result within 16 MiB.', '每个输入和结果文件不能超过 16 MiB。'],
    lines:['Keep the script within 200,000 physical lines.', '脚本不能超过 200,000 行。'],
    delimiter:['Unclosed string in this code cell. Check the quotes.', '代码单元中存在未闭合的字符串，请检查引号。'],
    encoding:['Choose a UTF-8 text file without NUL bytes.', '请选择不含空字节的 UTF-8 文本。'],
    type:['Choose a .py or .ipynb file.', '请选择 .py 或 .ipynb 文件。'],
    json:['Invalid JSON. Check the file and try again.', 'JSON 格式有误，请检查后重试。'],
    notebook:['Expected a format 4 notebook with cells and metadata.', '需要含单元列表与元数据的第 4 版笔记本。'],
    cell:['Check the cell type, source and metadata.', '请检查单元类型、源码和元数据。'],
    output:['Invalid output or execution count.', '输出或执行计数无效。'],
    attachment:['Invalid attachment. Check MIME types, text and Base64.', '附件无效，请检查 MIME 类型、文本与 Base64 数据。'],
    id:['Use unique cell IDs of 1–64 letters (A–Z, a–z), digits, _ or -.', '单元 ID 需唯一，限 1 至 64 个英文字母、数字、下划线或短横线。'],
    quote:['Unclosed string. Check the quotes before converting.', '字符串未闭合，请检查引号。'],
    comment:['Prefix Markdown and raw lines with # or start a code cell with # %%.', '请用 # 注释 Markdown 和原文行，或用 # %% 开始代码单元。'],
    map:['Use the corresponding Beryl map or remove it.', '请选择对应的 Beryl 映射文件，或移除映射。'],
    many:['Limit the document to 5,000 cells.', '文档最多支持 5,000 个单元。'],
    io:['Could not read this file. Check access and try again.', '读取失败，请检查文件权限后重试。'],
    write:['Use new output names in a writable folder. Existing files are never replaced.', '请在可写目录中使用新文件名。已有文件不会被覆盖。'],
    args:['Check the arguments. Use --help for usage.', '参数有误，请用 --help 查看用法。']
  }
  function explain(error, zh=false) {
    const key = Object.hasOwn(messages,error.message) ? error.message : 'io'
    const line = key === 'comment' || key === 'quote'
    return messages[key][zh?1:0] + (error.at ? ' (' + (zh ? (line?'行 ':'单元 '):(line?'Line ':'Cell ')) + error.at + ')' : '')
  }
  function decode(bytes) {
    if (bytes.byteLength > limit) fail('size')
    try { return new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
    catch { fail('encoding') }
  }
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x)
  const strings = x => Array.isArray(x) && x.every(t=>typeof t === 'string')
  const multiline = x => typeof x === 'string' || strings(x)
  const join = value => Array.isArray(value) ? value.join('') : value
  const norm = text => join(text).replace(/\r\n?/g,'\n')
  function countLines(s) {
    let n=0
    for (let i=0;i<s.length;i++) if (s[i]==='\n' && ++n>200000) fail('lines')
    return n
  }
  const integer = x => Number.isSafeInteger(x) && x >= 0
  const count = x => x === null || integer(x)
  const validId = x => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(x)
  function json(text) {
    try { return JSON.parse(text) } catch { fail('json') }
  }
  function bundle(x, attachment) {
    if (!object(x) || (attachment && !Object.keys(x).length)) return false
    return Object.entries(x).every(([mime,data])=>{
      if (!/^[^\s/]+\/[^\s/]+$/.test(mime)) return false
      if (/^application\/(?:.*\+)?json$/i.test(mime)) return true
      if (!multiline(data)) return false
      if (!/^(?:image\/(?!svg\+xml)|audio\/|video\/|application\/(?:pdf|octet-stream)$)/i.test(mime)) return true
      const s = join(data).replace(/\s/g,'')
      return (!attachment || s.length>0) && s.length%4===0 && /^[A-Za-z0-9+/]*={0,2}$/.test(s)
    })
  }
  function output(o) {
    if (!object(o)) return false
    switch (o.output_type) {
      case 'stream': return ['stdout','stderr'].includes(o.name) && multiline(o.text)
      case 'error': return typeof o.ename==='string' && typeof o.evalue==='string' && strings(o.traceback)
      case 'execute_result': if (!count(o.execution_count)) return false
      // Both rich output types carry a MIME bundle.
      case 'display_data': return object(o.metadata) && bundle(o.data,false)
      default: return false
    }
  }
  function check(nb, map=false) {
    if (!object(nb) || nb.nbformat!==4 || !integer(nb.nbformat_minor) ||
        !Array.isArray(nb.cells) || !object(nb.metadata)) fail('notebook')
    if (nb.cells.length>5000) fail('many')
    const ids = new Set()
    nb.cells.forEach((c,i)=>{
      if (!object(c) || !['code','markdown','raw'].includes(c.cell_type) ||
          !object(c.metadata) || !multiline(c.source) || join(c.source).includes('\0')) fail('cell',i+1)
      if (c.id===undefined && !map) c.id='lx-'+crypto.randomUUID()
      if (!validId(c.id) || ids.has(c.id)) fail('id',i+1)
      ids.add(c.id)
      if (c.attachments!==undefined && (c.cell_type==='code' || !object(c.attachments) ||
          !Object.entries(c.attachments).every(([k,v])=>k.length && bundle(v,true)))) fail('attachment',i+1)
      if (c.cell_type==='code' ? (!count(c.execution_count) || !Array.isArray(c.outputs) || !c.outputs.every(output))
          : c.outputs!==undefined || c.execution_count!==undefined) fail('output',i+1)
    })
    nb.nbformat_minor=Math.max(5,nb.nbformat_minor)
    return nb
  }

  // Only column-zero percent comments can delimit a physical cell.
  const marker = /^#[ \t]*%%(?=$|[ \t[])(.*)$/
  const escape = '#|lx|'
  function scan(line, quote) {
    for (let i=0;i<line.length;i++) {
      const ch=line[i]
      if (quote) {
        if (ch==='\\') {
          if (++i===line.length) return quote
        } else if (line.startsWith(quote,i)) {
          i+=quote.length-1
          quote=''
        }
      } else if (ch==='#') break
      else if (ch==="'" || ch==='"') {
        quote=line.startsWith(ch.repeat(3),i) ? ch.repeat(3) : ch
        i+=quote.length-1
      }
    }
    if (quote.length===1) fail('quote')
    return quote
  }
  function header(tail,report) {
    const kind=tail.match(/(?:^|\s)\[(markdown|raw|code)\](?=\s|$)/i)
    const id=tail.match(/(?:^|\s)id=(?:"([^"]*)"|'([^']*)'|(\S+))(?=$|\s)/)
    if (tail.replace(id?.[0] || '','').replace(kind?.[0] || '','').trim()) report.ignored++
    return {cell_type:kind?.[1].toLowerCase() || 'code',id:id ? id[1]??id[2]??id[3] : undefined}
  }
  function encode(cell, number) {
    const code=cell.cell_type==='code'
    const tag=code ? '' : ' ['+cell.cell_type+']'
    const top='# %%'+tag+' id="'+cell.id+'"'
    const body=norm(cell.source)
    if (!body) return top
    let quote=''
    const lines=body.split('\n').map(s=>{
      const line=code ? s : s ? '# '+s : '#'
      const protect=!quote && (marker.test(line) || line.startsWith(escape))
      if (code) {
        try { quote=scan(line,quote) } catch { fail('delimiter',number) }
      }
      return (protect ? escape : '')+line
    })
    if (quote) fail('delimiter',number)
    return top+'\n'+lines.join('\n')
  }
  function split(text,report) {
    const rows=[]
    if (!text) return rows
    const content=norm(text).replace(/\n$/,'')
    if (countLines(content)>=200000) fail('lines')
    const lines=content.split('\n')
    let quote='', start=0, body=[], info={cell_type:'code'}
    function flush(end) {
      if (rows.length>=5000) fail('many')
      const cell={...info,source:body.join('\n'),metadata:{}}
      if (cell.cell_type==='code') Object.assign(cell,{outputs:[],execution_count:null})
      rows.push({cell,script:lines.slice(start,end).join('\n')})
      body=[]
    }
    for (let i=0;i<lines.length;i++) {
      let line=lines[i]
      const m=!quote && line.match(marker)
      if (m) {
        if (i && (start || rows.length || lines[0].match(marker) || body.some(s=>s.trim()))) flush(i)
        body=[]
        info=header(m[1],report)
        start=i
        continue
      }
      if (!quote && line.startsWith(escape)) {
        const rest=line.slice(escape.length)
        if (marker.test(rest) || rest.startsWith(escape)) line=rest
      }
      if (info.cell_type==='code') {
        try { quote=scan(line,quote) } catch { fail('quote',i+1) }
      } else {
        if (line.trim() && !/^[ \t]*#/.test(line)) fail('comment',i+1)
        line=line.replace(/^[ \t]*# ?/,'')
      }
      body.push(line)
    }
    if (quote) fail('quote',lines.length)
    flush(lines.length)
    return rows
  }
  function stats(nb) {
    const s={outputs:0,attachments:0,metadata:Object.keys(nb.metadata).length,code:0,markdown:0,raw:0}
    for (const c of nb.cells) {
      s[c.cell_type]++
      s.outputs+=c.outputs?.length || 0
      s.metadata+=Object.keys(c.metadata).length
      s.attachments+=Object.keys(c.attachments||{}).length
    }
    return s
  }
  function rebuild(rows, snapshot, clear) {
    const old=new Map(snapshot?.cells.map(c=>[c.id,c]) || [])
    const order=snapshot?.cells.filter(c=>c.cell_type==='code') || []
    let matches=0, next=0, stale=clear
    for (const row of rows) {
      const c=row.cell
      const prev=old.get(c.id)
      if (prev) matches++
      const same=prev && c.cell_type===prev.cell_type && c.source===norm(prev.source)
      row.state=same ? 'restored' : prev ? 'edited' : 'fresh'
      if (same) row.cell={...prev}
      // A changed prefix may invalidate even a textually identical later result.
      if (c.cell_type==='code') {
        if (prev!==order[next++] || !same) stale=true
        if (stale) {
          row.cell.outputs=[]
          row.cell.execution_count=null
          if (same) row.state='cleared'
        }
      }
    }
    if (snapshot && !matches && (rows.length || old.size)) fail('map')
    const nb=check({nbformat:4,nbformat_minor:snapshot?.nbformat_minor??5,metadata:snapshot?.metadata??{},
      cells:rows.map(r=>r.cell)})
    return nb
  }
  function convert(name, input, mapText, clear=false) {
    if (!/\.(py|ipynb)$/i.test(name)) fail('type')
    if (input.includes('\0')) fail('encoding')
    const text=input.replace(/^\ufeff/,'')
    const fromNotebook=/\.ipynb$/i.test(name)
    if (fromNotebook) {
      if (mapText!=null) fail('map')
      const notebook=check(json(text))
      let n=0
      const rows=notebook.cells.map((cell,i)=>{
        const s=norm(cell.source)
        n+=s ? countLines(s)+2 : 1
        if (n>200000) fail('lines')
        return {cell,script:encode(cell,i+1),state:'export'}
      })
      return {fromNotebook,notebook,rows,stats:stats(notebook),
        text:rows.map(r=>r.script+'\n').join(''), map:JSON.stringify({format:'LXNotebookBeryl/1',notebook})+'\n'}
    }
    let snapshot
    if (mapText!=null) {
      const map=json(mapText.replace(/^\ufeff/,''))
      if (map?.format!=='LXNotebookBeryl/1') fail('map')
      snapshot=check(map.notebook,true)
    }
    const report={ignored:0}
    const rows=split(text,report)
    const notebook=rebuild(rows,snapshot,clear)
    return {fromNotebook,notebook,rows,...report,stats:stats(notebook),prior:snapshot && stats(snapshot),
      text:JSON.stringify(notebook,null,1)+'\n'}
  }
  return {convert,decode,explain,limit,fail,join}
})()
if (typeof module!=='undefined') module.exports=Beryl
