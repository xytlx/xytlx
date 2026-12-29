'use strict'

// Same byte and declaration checks in the browser and the stdio process.
const Waxbill = (() => {
  const MAX_PNG = 262144, MAX_INPUT = 2097152, MAX_ITEMS = 24
  const messages = {
    shape:['Use an icons array, serverInfo or tools list.','请提供 icons 数组、serverInfo 或工具列表。'],
    group:['Choose a group by its zero-based index.','请按从 0 开始的序号选择图标组。'],
    count:['Choose 1 to 24 icons.','请选择 1 到 24 个图标。'],
    large:['Keep the input within 2 MiB.','请将输入限制在 2 MiB 以内。'],
    size:['Use a PNG up to 256 KiB.','请使用不超过 256 KiB 的 PNG。'],
    dimensions:['Use dimensions between 1 and 1024 px.','请使用宽高各为 1 至 1024 像素的 PNG。'],
    png:['Invalid PNG structure. Export a static PNG again.','PNG 结构错误，请重新导出静态 PNG。'],
    checksum:['PNG checksum failed. Replace the file.','PNG 校验失败，请更换文件。'],
    stream:['Invalid compressed data or scanlines. Re-export this PNG.','压缩数据或扫描行无效，请重新导出 PNG。'],
    unsupported:['Use a static, non-interlaced PNG.','请使用非交错的静态 PNG。'],
    source:['Provide one src data URI or base64 string.','请仅提供一个 src 数据 URI 或 base64 字符串。'],
    external:['Only embedded PNGs are read. Replace this address with a PNG.','仅读取内嵌 PNG，请用 PNG 文件替换此地址。'],
    base64:['Invalid Base64. Paste the complete encoded PNG.','Base64 无效，请粘贴完整的 PNG 编码。'],
    theme:['Select Light, Dark or Both.','请选择浅色、深色或通用。'],
    duplicate:['Same size and theme. Change the theme or remove one.','尺寸与主题重复，请更改主题或移除其中一项。'],
    ambiguous:['Conflicting field names. Keep only one spelling.','字段名冲突，请只保留一种拼写。'],
    case:['Fixed field case.','已修正字段名大小写。'],
    themeCase:['Fixed theme case.','已规范主题的大小写。'],
    mime:['Corrected MIME to image/png.','已将 MIME 修正为 image/png。'],
    sizes:['Matched sizes to pixels.','已按 PNG 实测尺寸修正 sizes。'],
    rectangle:['Non-square image. Check the fit in your client.','非正方形图像，请核对客户端显示。'],
    metadata:['Embedded metadata retained. Check before sharing.','保留了内嵌元数据，分享前请检查。'],
    valid:['PNG checks passed.','PNG 校验通过。'],
    arguments:['Check the tool arguments and input limits.','请检查工具参数和输入限制。']
  }
  const msg=(key,lang)=> (messages[key] || messages.arguments)[lang==='zh-CN'?1:0]
  const fail=code=>{throw new Error(code)}
  const record=v=>v!==null && typeof v==='object' && !Array.isArray(v)
  function field(obj,key,codes) {
    if (!record(obj)) return
    const names=Object.keys(obj).filter(k=>k.toLowerCase()===key.toLowerCase())
    if (names.length>1) fail('ambiguous')
    if (names.length===1) {
      if (names[0]!==key && codes) codes.add('case')
      return obj[names[0]]
    }
  }
  function groups(doc) {
    const codes=new Set()
    const container=field(doc,'result',codes) ?? doc
    function one(obj,name) {
      const notes=new Set(codes)
      const items=Array.isArray(obj)?obj:field(obj,'icons',notes)
      if (!Array.isArray(items)) fail('shape')
      return {name,items,codes:[...notes]}
    }
    const server=field(container,'serverInfo',codes)
    const tools=field(container,'tools',codes)
    if (server!==undefined && tools!==undefined) fail('shape')
    if (server!==undefined) return [one(server,'serverInfo')]
    const list=tools ?? (Array.isArray(container) && container.some(e=>field(e,'icons')!==undefined)?container:null)
    if (!list) return [one(container,'icons')]
    if (!Array.isArray(list)||list.length>256) fail('shape')
    const out=[]
    list.forEach((e,i)=>{
      if(field(e,'icons')!==undefined) out.push(one(e,typeof e.name==='string'?e.name:'tool '+(i+1)))
    })
    if(!out.length) fail('shape')
    return out
  }
  const table=Uint32Array.from({length:256},(_,v)=>{
    for(let i=0;i<8;i++) v=(v>>>1)^((v&1)?0xedb88320:0)
    return v
  })
  function crc(bytes,start,end) {
    let c=0xffffffff
    for(let i=start;i<end;i++) c=table[(c^bytes[i])&255]^(c>>>8)
    return (c^0xffffffff)>>>0
  }
  // Bound decompression by IHDR, independent of the compressed length.
  async function scan(data,width,height,depth,type,palette) {
    const bpp=depth*({0:1,2:3,3:1,4:2,6:4})[type]
    const stride=1+Math.ceil(width*bpp/8), limit=stride*height
    const reader=new Blob(data).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
    let used=0
    const rows=new Uint8Array(limit)
    try {
      for (;;) {
        const {done,value}=await reader.read()
        if (done) break
        if (used+value.length>limit) { await reader.cancel(); fail('stream') }
        rows.set(value,used); used+=value.length
      }
    } catch {fail('stream')}
    if(used!==limit) fail('stream')
    for(let k=0;k<limit;k+=stride){
      const filter=rows[k]
      if(filter>4) fail('stream')
      if(type!==3) continue
      // Undo indexed PNG filters to verify palette references.
      for(let x=1;x<stride;x++){
        const i=k+x, a=x>1?rows[i-1]:0,b=k?rows[i-stride]:0,c=k&&x>1?rows[i-stride-1]:0
        const d=a+b-c,da=Math.abs(d-a),db=Math.abs(d-b),dc=Math.abs(d-c)
        const paeth=da<=db&&da<=dc?a:db<=dc?b:c
        rows[i]+=[0,a,b,(a+b)>>1,paeth][filter]
        for(let j=0;j<8 && (x-1)*8+j<width*depth;j+=depth) {
          if(((rows[i]>>(8-depth-j))&((1<<depth)-1))>=palette) fail('stream')
        }
      }
    }
  }
  async function measure(bytes,notes) {
    if(bytes.length>MAX_PNG) fail('size')
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
    const u=i=>view.getUint32(i)
    if(bytes.length<45 || u(0)!==0x89504e47 || u(4)!==0x0d0a1a0a) fail('png')
    let width,height,depth,type,palette=0,ended=false,trans=false
    const data=[]
    for(let i=8;i+12<=bytes.length;){
      const len=u(i),start=i+8,end=start+len
      const name=String.fromCharCode(...bytes.subarray(i+4,start))
      if(end+4>bytes.length || !/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(name)) fail('png')
      if(crc(bytes,i+4,end)!==u(end)) fail('checksum')
      if(i===8 && name!=='IHDR') fail('png')
      if(data.length && name!=='IDAT') ended=true
      switch(name){
        case 'IHDR':
          if(i!==8||len!==13) fail('png')
          width=u(start); height=u(start+4); depth=bytes[start+8]; type=bytes[start+9]
          if(!width||!height||width>1024||height>1024) fail('dimensions')
          if(!({0:[1,2,4,8,16],2:[8,16],3:[1,2,4,8],4:[8,16],6:[8,16]})[type]?.includes(depth)
            ||bytes[start+10]||bytes[start+11]) fail('png')
          if(bytes[start+12]) fail('unsupported')
          break
        case 'PLTE':
          if(!len||len%3||len>768||palette||data.length||trans||[0,4].includes(type)||(type===3&&len/3>2**depth)) fail('png')
          palette=len/3;break
        case 'tRNS':
          if(trans||data.length||!(type===3?len>0&&len<=palette:type===0?len===2:type===2&&len===6)) fail('png')
          trans=true;break
        case 'IDAT':
          if(ended||(type===3&&!palette)||data.length>=4096) fail('png')
          data.push(bytes.subarray(start,end));break
        case 'IEND':
          if(len || end+4!==bytes.length || !data.length) fail('png')
          await scan(data,width,height,depth,type,palette)
          if(width!==height) notes.add('rectangle')
          return {width,height,bytes:bytes.length}
        default:
          if(/^[A-Z]|^(acTL|fcTL|fdAT)$/.test(name)) fail('unsupported')
          if(!['sRGB','gAMA','cHRM','pHYs','sBIT','bKGD'].includes(name)) notes.add('metadata')
      }
      i=end+4
    }
    fail('png')
  }
  async function parse(item,notes) {
    const get=k=>field(item,k,notes)
    const src=get('src'), raw=get('base64'), mime=get('mimeType'),sizes=get('sizes'),theme=get('theme')
    if((src===undefined)===(raw===undefined)) fail('source')
    let body=raw
    if(src!==undefined){
      if(typeof src!=='string') fail('source')
      if(!/^data:/i.test(src)) fail('external')
      const sep=src.indexOf(','),head=src.slice(0,sep)
      if(sep<0||!/^data:[a-z0-9.+/-]*;base64$/i.test(head)) fail('base64')
      if(head!=='data:image/png;base64') notes.add('mime')
      body=src.slice(sep+1)
    }
    if(typeof body!=='string'||!body.length||body.length>349528) fail(typeof body==='string'&&body.length>349528?'size':'source')
    let binary
    try{ binary=atob(body) } catch {fail('base64')}
    if(btoa(binary)!==body) fail('base64')
    const meta=await measure(Uint8Array.from(binary,c=>c.charCodeAt(0)),notes)
    const measured=meta.width+'x'+meta.height
    if(mime!==undefined&&mime!=='image/png') notes.add('mime')
    if(sizes!==undefined && !(Array.isArray(sizes)&&sizes.length===1&&sizes[0]===measured)) notes.add('sizes')
    const icon={src:'data:image/png;base64,'+body,mimeType:'image/png',sizes:[measured]}
    if(theme!==undefined){
      if(typeof theme!=='string'||!['light','dark'].includes(theme.trim().toLowerCase())) {notes.add('theme');return {icon,...meta}}
      icon.theme=theme.trim().toLowerCase()
      if(icon.theme!==theme) notes.add('themeCase')
    }
    return {icon,...meta}
  }
  function summarize(rows,language='en') {
    const seen=new Set(),icons=[],report=[]
    for(const [index,row] of rows.entries()){
      const {icon,width,height,bytes}=row, codes=[...row.codes]
      let status=icon&&!codes.includes('theme')?(codes.length?'review':'ok'):'error'
      if(status!=='error'){
        const slot=icon.sizes[0]+'/'+(icon.theme||'both')
        if(seen.has(slot)){codes.push('duplicate');status='error'}
        else {seen.add(slot);icons.push(icon)}
      }
      report.push({index,status,width,height,bytes,theme:icon?.theme||undefined,codes,
        messages:(codes.length?codes:['valid']).map(k=>msg(k,language))})
    }
    const ok=!!rows.length && rows.length===icons.length
    return {ok,icons:ok?icons:[],report}
  }
  async function read(items,defaults=[]) {
    if(!Array.isArray(items)||!items.length||items.length>MAX_ITEMS) fail('count')
    if(new TextEncoder().encode(JSON.stringify(items)).length>MAX_INPUT) fail('large')
    const rows=[]
    for(const item of items){
      const notes=new Set(defaults)
      try{rows.push({...await parse(item,notes),codes:[...notes]})}
      catch(e){rows.push({codes:[...notes,Object.hasOwn(messages,e.message)?e.message:'png']})}
    }
    return rows
  }
  async function inspect(items,lang,defaults){return summarize(await read(items,defaults),lang)}
  return {MAX_PNG,MAX_INPUT,MAX_ITEMS,messages,msg,groups,read,inspect,summarize}
})()
if(typeof module!=='undefined') module.exports=Waxbill
