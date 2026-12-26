'use strict'
// A patch describes boundaries between lines. A zero count names the preceding
// line, while a nonzero count names the first line after that boundary.
const Trellis = (() => {
  const limit = 2 * 1024 * 1024
  const mark = '\\ No newline at end of file'
  const fail = (code='syntax') => { throw new Error(code) }
  const offset = (start,count) => start - Number(count !== 0)
  function checkPath(name) {
    if (!name || name.length>1024 || /[\x00-\x1f\x7f<>:"|?*\\\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(name)) fail('unsafe')
    for (const part of name.normalize('NFKC').split('/')) {
      if (!part || part.trim()!==part || part.endsWith('.') ||
          /^(?:\.git|\.?git~\d+)$/i.test(part) ||
          /^(?:con|prn|aux|nul|conin\$|conout\$|com\d|lpt\d) *(?:\.|$)/i.test(part)) fail('unsafe')
    }
    return name
  }
  function header(line,prefix) {
    if (!line?.startsWith(prefix)) fail()
    const name=line.slice(4).replace(/\t(?:\d{4}-\d\d-\d\d [^\t]*)?$/,'')
    return name==='/dev/null' ? null : checkPath(name)
  }
  function parse(text) {
    if (typeof text!=='string' || new TextEncoder().encode(text).length>limit) fail('size')
    if (text.includes('\0')) fail('binary')
    if (!text.trim()) fail('empty')
    const lines=text.replace(/^\ufeff/,'').split('\n')
    if (lines.at(-1)==='') lines.pop()
    if (lines.length>30000 || lines.some(x=>x.length>16384)) fail('size')
    // Git normally emits LF headers and may embed CR from CRLF files.
    // Only strip a transport layer when the header itself is CRLF.
    if (lines[0].endsWith('\r')) {
      for(let j=0;j<lines.length;j++) lines[j]=lines[j].replace(/\r$/,'')
    }
    const files=[], names=new Set(),directories=new Set()
    let i=0,id=0
    while(i<lines.length) {
      if(files.length>=300) fail('size')
      const git=lines[i].startsWith('diff --git ') ? lines[i++] : null
      let mode='',op=''
      if(git) {
        const m=/^(new|deleted) file mode (100644|100755)$/.exec(lines[i])
        if(m){ op=m[1]; mode=m[2]; i++ }
        if(/^index [0-9a-f]{4,64}\.\.[0-9a-f]{4,64}(?: 100(?:644|755))?$/.test(lines[i])) i++
      }
      if (/^(Binary files |GIT binary patch)/.test(lines[i])) fail('binary')
      if (/^(?:similarity |dissimilarity |rename |copy |old mode |new mode |new file mode |deleted file mode )/.test(lines[i])) fail('unsupported')
      const old=header(lines[i++],'--- '), next=header(lines[i++],'+++ ')
      if(!old && !next) fail()
      const kind=!old?'new':!next?'deleted':'edit'
      const paired=(!old || old.startsWith('a/')) && (!next || next.startsWith('b/'))
      if(git && !paired || op && op!==kind) fail('unsupported')
      const path=checkPath((next||old).slice(paired?2:0))
      if(old && next && old.slice(paired?2:0)!==path || git && git!=='diff --git a/'+path+' b/'+path) fail('unsupported')
      const key=path.normalize('NFC').toLowerCase()
      if(names.has(key)||directories.has(key)) fail('unsupported')
      for(let slash=key.indexOf('/');slash>=0;slash=key.indexOf('/',slash+1)){
        const parent=key.slice(0,slash)
        if(names.has(parent)) fail('unsupported')
        directories.add(parent)
      }
      names.add(key)
      const hunks=[]
      let end=0, shift=0,oldEOF=false,newEOF=false
      while(lines[i]?.startsWith('@@')) {
        if(id>=1000) fail('size')
        if(oldEOF || newEOF) fail()
        const head=lines[i++]
        const m=/^@@ -(\d{1,9})(?:,(\d{1,9}))? \+(\d{1,9})(?:,(\d{1,9}))? @@(.*)$/.exec(head)
        if(!m) fail()
        const a=+m[1], ac=Number(m[2]??1), b=+m[3], bc=Number(m[4]??1)
        const start=offset(a,ac)
        if(start<end || offset(b,bc)<0 || offset(b,bc)!==start+shift) fail()
        if(kind!=='edit' && (hunks.length || (kind==='new' ? a||ac : b||bc))) fail()
        const rows=[]
        let left=ac,right=bc,add=0,del=0
        while(left || right) {
          const row=lines[i++]
          if(!row || !' +-'.includes(row[0])) fail()
          const tag=row[0]
          if(tag!=='+' && (oldEOF || --left<0)) fail()
          if(tag!=='-' && (newEOF || --right<0)) fail()
          if(tag==='+') add++
          if(tag==='-') del++
          rows.push(row)
          if(lines[i]===mark) {
            if(tag!=='+') oldEOF=true
            if(tag!=='-') newEOF=true
            rows.push(lines[i++])
          }
        }
        if(!add && !del) fail()
        hunks.push({id:id++,head,a,ac,b,bc,start,tail:m[5],rows,add,del})
        end=start+ac
        shift+=bc-ac
      }
      if(!hunks.length) fail()
      files.push({path,kind,mode:mode||'100644',hunks})
    }
    return files
  }
  function exportPatch(files,ids) {
    const keep=new Set(ids),out=[]
    for(const {path,kind,mode,hunks} of files) {
      const selected=hunks.filter(h=>keep.has(h.id))
      if(!selected.length) continue
      const tab=path.includes(' ')?'\t':''
      out.push('diff --git a/'+path+' b/'+path)
      if(kind!=='edit') out.push(kind+' file mode '+mode)
      out.push('--- '+(kind==='new'?'/dev/null':'a/'+path+tab),
               '+++ '+(kind==='deleted'?'/dev/null':'b/'+path+tab))
      let shift=0
      for(const h of selected) {
        const dest=h.start+shift+Number(h.bc!==0)
        out.push('@@ -'+h.a+','+h.ac+' +'+dest+','+h.bc+' @@'+h.tail,...h.rows)
        shift+=h.bc-h.ac
      }
    }
    return out.length?out.join('\n')+'\n':''
  }
  return {parse,exportPatch,limit}
})()
if(typeof module!=='undefined') module.exports=Trellis
