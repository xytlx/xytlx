'use strict'
// Only plain text, short error messages and bounded PNG/JPEG are retained.
const stringValue = v => typeof v==='string' ? v : Array.isArray(v) && v.every(x=>typeof x==='string') ? v.join('') : null
function dimensions(mime,b) {
  const byte=i=>b.charCodeAt(i), u16=i=>byte(i)*256+byte(i+1), u32=i=>u16(i)*65536+u16(i+2)
  if(mime==='image/png') {
    if(!b.startsWith('\x89PNG\r\n\x1a\n') || b.slice(12,16)!=='IHDR' || b.slice(-8,-4)!=='IEND' || b.includes('acTL')) return
    return [u32(16),u32(20)]
  }
  if(!b.startsWith('\xff\xd8') || !b.endsWith('\xff\xd9')) return
  for(let i=2;i+8<b.length && byte(i)===255;) {
    if(byte(i+1)===255){i++;continue}
    if([192,193,194].includes(byte(i+1))) return [u16(i+7),u16(i+5)]
    if(u16(i+2)<2) break
    i+=2+u16(i+2)
  }
}
function read(nb) {
  if(!nb || nb.nbformat!==4 || !Array.isArray(nb.cells) || nb.cells.length>30000) throw Error('invalid')
  const lang=nb.metadata?.language_info?.name || nb.metadata?.kernelspec?.language || 'python'
  const seen=new Set()
  let imageBudget=32000000
  return nb.cells.map((raw,i)=>{
    const source=stringValue(raw?.source)
    if(source===null || !['code','markdown','raw'].includes(raw.cell_type)) throw Error('invalid')
    const code=raw.cell_type==='code', flags=new Set()
    const count=raw.execution_count
    let id=typeof raw.id==='string' && raw.id.length<=512 ? raw.id : '@'+i
    if(seen.has(id)) id='@'+i+'_'+id
    while(seen.has(id)) id+='.'
    seen.add(id)
    const images=[], notes=[]
    let error=false, figure=false
    if(code) {
      if(!Array.isArray(raw.outputs)) flags.add('broken')
      else {
        if(raw.outputs.length>100) flags.add('large')
        for(const out of raw.outputs.slice(0,100)) {
          if(!out || typeof out!=='object'){flags.add('broken');continue}
          if(out.skipped==='large') {flags.add('large');figure=true;continue}
          if(out.output_type==='error') {
            error=true
            notes.push([out.ename,out.evalue].filter(s=>typeof s==='string').join(' · ').slice(0,4000))
          } else if(out.output_type==='stream') {
            const s=stringValue(out.text)
            if(s===null) flags.add('broken')
            else notes.push(s.slice(0,4000))
          } else if(out.data && typeof out.data==='object') {
            let shown=false
            for(const mime of Object.keys(out.data)) {
              if(mime==='text/plain') continue
              if(!['image/png','image/jpeg'].includes(mime)){flags.add('blocked');continue}
              figure=true
              if(shown) continue
              let data=stringValue(out.data[mime])
              if(!data){flags.add('broken');continue}
              if(data.length>11000000 || data.length>imageBudget || images.length>=8){flags.add('large');continue}
              data=data.replace(/\s/g,'')
              try {
                const size=dimensions(mime,atob(data))
                if(!size || !size.every(v=>v>0)) {flags.add('broken');continue}
                if(size[0]*size[1]>16000000 || Math.max(...size)>12000){flags.add('large');continue}
                imageBudget-=data.length
                images.push('data:'+mime+';base64,'+data)
                shown=true
              } catch {flags.add('broken')}
            }
            const plain=stringValue(out.data['text/plain'])
            if('text/plain' in out.data && plain===null) flags.add('broken')
            if(!shown && plain) notes.push(plain.slice(0,4000))
            if(!Object.keys(out.data).length) flags.add('broken')
          } else flags.add('broken')
        }
      }
    }
    const py=/^python(?:\d+)?$/i.test(raw.metadata?.vscode?.languageId || lang)
    if(code && !py) flags.add('language')
    const heading=!code && raw.cell_type==='markdown' && source.match(/^\s*#{1,6}\s+(.+)$/m)?.[1]
    const title=(heading || source.trim().split('\n')[0].replace(/^#+\s*/, '')).slice(0,240)
    return {id,source,title,code,py,heading:!!heading,figure,error,images,
      output:notes.join('\n').slice(0,12000), flags:[...flags],
      count:Number.isSafeInteger(count)&&count>=0 ? count : count===null ? null : undefined}
  })
}
module.exports={read}
