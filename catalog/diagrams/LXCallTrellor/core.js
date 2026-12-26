'use strict'
const Trellor = (() => {
  const id = String.raw`[\p{L}\p{N}_][\p{L}\p{M}\p{N}_.]*`
  const declare = new RegExp(`^(actor|participant)\\s+(${id})(?:\\s+as\\s+(.+))?$`,'u')
  const call = new RegExp(`^(${id})\\s*(-{1,2}>{1,2}|<{1,2}-{1,2})\\s*(${id})\\s*:\\s*(.+)$`,'u')
  function fail(code,line=1){throw Object.assign(new Error(code),{code,line})}
  function parse(source) {
    if(typeof source!=='string'||source.length>64000) fail('limit')
    const rows=source.split(/\r\n?|\n/), lanes=new Map(), messages=[]
    let start=false
    function lane(id,line,name=id,actor=false,explicit=false){
      const item=lanes.get(id)
      if(explicit && item?.line) fail('duplicate',line)
      if(!item || explicit) lanes.set(id,{id,key:'p.'+id,name,actor,line:explicit?line:0})
      if(lanes.size>32 || id.length>48 || name.length>120) fail('limit',line)
    }
    for(const [index,raw] of rows.entries()){
      const line=index+1, row=raw.trim()
      if(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff\ud800-\udfff]/u.test(raw))fail('syntax',line)
      if(!row || row.startsWith('%%'))continue
      if(!start){
        if(row!=='sequenceDiagram')fail('header',line)
        start=true
        continue
      }
      const d=row.match(declare)
      if(d){lane(d[2],line,d[3],d[1]==='actor',true);continue}
      const hit=row.match(call)
      if(!hit)fail('syntax',line)
      const [,a,arrow,b,name]=hit, left=arrow.startsWith('<')
      if(messages.length>=160 || name.length>500)fail('limit',line)
      lane(a,line);lane(b,line)
      messages.push({from:left?b:a,to:left?a:b,name,line,key:'m'+messages.length,
        dash:arrow.includes('--')?'dashed':'solid',head:/>>|<</.test(arrow)?'filled':'open'})
    }
    if(!start)fail('header')
    return {nodes:[...lanes.values()],messages,source}
  }

  // Match unchanged calls first. Only infer a rename for a remaining call on the same route.
  function mapping(before,after){
    const out=new Map(),taken=new Set()
    for(const n of after.nodes)out.set(n.key,n.key)
    for(const exact of [true,false]){
      for(const m of before.messages){
        if(out.has(m.key))continue
        const target=after.messages.find(r=>!taken.has(r.key)&&r.from===m.from&&r.to===m.to&&
          (exact ? m.name===r.name : before.messages.length===after.messages.length && r.key===m.key))
        if(target){out.set(m.key,target.key);taken.add(target.key)}
      }
    }
    return out
  }
  function remap(before,after,styles){
    const keys=mapping(before,after)
    return Object.fromEntries(Object.entries(styles).filter(([k])=>keys.has(k)).map(([k,v])=>[keys.get(k),v]))
  }

  function pack({source,styles}){
    return JSON.stringify({format:'LXCallTrellor',version:1,source,styles},null,2)
  }
  const record=x=>x && typeof x==='object' && !Array.isArray(x)
  function unpack(data){
    if(typeof data!=='string'||data.length>500000)fail('archive')
    const doc=JSON.parse(data)
    if(doc?.format!=='LXCallTrellor'||doc.version!==1||!record(doc.styles))fail('archive')
    const {source,styles}=doc, m=parse(source)
    const keys=new Set([...m.nodes,...m.messages].map(i=>i.key))
    for(const [k,s] of Object.entries(styles)){
      if(!keys.has(k)||!record(s))fail('archive')
      for(const [p,v] of Object.entries(s)){
        if(p==='stroke'||p==='text'||(p==='fill'&&k.startsWith('p.'))){
          if(typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v))continue
        }else if(p==='width'&&Number.isInteger(v)&&v>=1&&v<=5)continue
        else if(p==='bold'&&typeof v==='boolean')continue
        else if(p==='dash'&&['solid','dashed','dotted'].includes(v))continue
        else if(p==='head'&&k[0]==='m'&&['filled','open','none'].includes(v))continue
        fail('archive')
      }
    }
    return {source,styles}
  }
  function look(item,styles){
    const base=item.id ? {fill:item.actor?'#FBE4D3':'#DCEFEA',stroke:'#146B70',text:'#12484C',width:2,dash:'dashed',bold:true}
      : {stroke:item.dash==='dashed'?'#18777A':'#C64428',text:'#273B3D',width:2,dash:item.dash,head:item.head,bold:false}
    return {...base,...styles[item.key]}
  }
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&apos;')
  const font='Segoe UI, Microsoft YaHei, Arial, sans-serif'
  const segment=typeof Intl.Segmenter==='function'?new Intl.Segmenter('en',{granularity:'grapheme'}):null
  function wrap(s,max,measure) {
    if(measure(s)<=max)return [s]
    const chars=segment?Array.from(segment.segment(s),g=>g.segment):Array.from(s)
    const result=[]
    let row='',lastSpace=-1
    for(const ch of chars){
      if(row && measure(row+ch)>max){
        if(lastSpace>row.length*.45){
          result.push(row.slice(0,lastSpace))
          row=row.slice(lastSpace+1)
        }else{result.push(row);row=''}
        lastSpace=-1
      }
      if(ch===' ')lastSpace=row.length
      row+=ch
    }
    if(row)result.push(row)
    return result
  }
  const dash=type=>type==='dashed'?' stroke-dasharray="8 6"':type==='dotted'?' stroke-dasharray="1 6"':''
  const rough=s=>Array.from(s).reduce((a,c)=>a+(c.codePointAt(0)>255?17:9),0)
  function draw(model,styles,{selected=null,measure=rough}={}){
    const interactive=selected!==null
    const {nodes,messages}=model
    const names=nodes.map(n=>wrap(n.name,n.actor?111:134,measure))
    const height=Math.max(54,...names.map(a=>26+a.length*21))
    const gap=202, left=100, top=27
    const xs=new Map(nodes.map((n,i)=>[n.id,left+gap*i]))
    const w=left*2+gap*Math.max(0,nodes.length-1)
    let y=top+height+30, body='',headers='',lines=''
    function group(item,x,y,rw,rh,art){
      if(!interactive)return '<g>'+art+'</g>'
      const active=item.key===selected
      return `<g data-key="${item.key}" tabindex="0" role="button" aria-pressed="${active}" aria-label="${esc(item.name)}"><rect class="hit" x="${x}" y="${y}" width="${rw}" height="${rh}" rx="9" fill="${active?'#FDE9D9':'transparent'}" stroke="${active?'#C64428':'transparent'}" stroke-width="1.4"/>${art}</g>`
    }
    function label(s,x,y,rows){
      return rows.map((t,i)=>`<text x="${x}" y="${y+i*21}" font-weight="${s.bold?700:500}" fill="${s.text}" direction="ltr" unicode-bidi="plaintext">${esc(t)}</text>`).join('')
    }
    for(const [i,m] of messages.entries()){
      const s=look(m,styles),a=xs.get(m.from),b=xs.get(m.to),loop=a===b
      const dir=loop?(a===w-left&&nodes.length>1?-1:1):Math.sign(b-a)
      const span=loop?(nodes.length===1?156:gap):Math.abs(a-b)
      const center=loop?a+dir*(nodes.length===1?0:span/2):(a+b)/2
      const rows=wrap(m.name,span-56,measure)
      const yy=y+rows.length*21+14, end=yy+(loop?25:0)
      const x=loop?center-span/2:Math.min(a,b)
      const tip=loop?-dir:dir, offset=11+(s.width-2)*1.4
      const d=loop?`M${a} ${yy}h${dir*64}v25H${b-tip*2}`:`M${a} ${yy}H${b-tip*2}`
      let art=`<path d="${d}" stroke="${s.stroke}" fill="none" stroke-width="${s.width}" stroke-linecap="round" stroke-linejoin="round"${dash(s.dash)}/>`
      if(s.head!=='none')art+=`<path d="M${b-tip*offset} ${end-offset*.49}L${b} ${end}l${-tip*offset} ${offset*.49}${s.head==='filled'?'Z':''}" stroke-linejoin="round" stroke-width="${s.head==='filled'?1:s.width}" fill="${s.head==='filled'?s.stroke:'none'}" stroke="${s.stroke}"/>`
      const tw=Math.max(...rows.map(measure)), badge=center-tw/2-7
      // Keep labels legible when an arrow crosses another participant's lifeline.
      if(span>gap && selected!==m.key){
        art+=`<rect x="${badge-16}" y="${y-4}" width="${tw+44}" height="${rows.length*21+5}" rx="4" fill="#FBF8EF"/>`
      }
      art+=`<rect x="${badge-12}" y="${y-1}" width="24" height="19" rx="5" fill="${s.stroke}"/><text x="${badge}" y="${y+13}" fill="${contrast(s.stroke)}" font-size="12" font-weight="700">${i+1}</text>`
      art+=label(s,center+15,y+14,rows)
      body+=group(m,x-9,y-11,span+18,end-y+24,art)
      y=end+36
    }
    const bottom=y+2
    for(const [i,n] of nodes.entries()){
      const s=look(n,styles),x=xs.get(n.id),cy=top+height/2
      lines+=`<path d="M${x} ${top+height}V${bottom}" stroke="${s.stroke}" stroke-width="${Math.max(1.4,s.width*.75)}"${dash(s.dash)}/><circle cx="${x}" cy="${bottom}" r="4.2" fill="${s.stroke}"/>`
      let art=`<rect x="${x-79}" y="${top}" width="158" height="${height}" rx="9" fill="${s.fill}" stroke="${s.stroke}" stroke-width="${s.width}"/>`
      if(n.actor)art+=`<g transform="translate(${x-60} ${cy})" stroke="${s.text}" fill="none" stroke-width="2.2" stroke-linecap="round"><circle cy="-9" r="4.5"/><path d="M0 -4V5M-8 0H8M-6 13L0 5L6 13"/></g>`
      art+=label(s,x+(n.actor?12:0),cy+5-(names[i].length-1)*10.5,names[i])
      headers+=group(n,x-86,top-7,172,height+14,art)
    }
    const h=bottom+30
    return {w,h,svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${font}" font-size="16" text-anchor="middle"><rect width="100%" height="100%" fill="#FBF8EF"${interactive?' opacity="0"':''}/>${lines}${headers}${body}</svg>`}
  }
  function contrast(hex){
    const [r,g,b]=hex.slice(1).match(/../g).map(h=>{
      const v=parseInt(h,16)/255
      return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
    })
    return r*.2126+g*.7152+b*.0722>.179?'#000000':'#FFFFFF'
  }
  return {parse,pack,unpack,look,remap,mapping,draw,esc,font}
})()
if(typeof module!=='undefined')module.exports=Trellor
