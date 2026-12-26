'use strict'
function diagram(g,options={}){
  const api=typeof module==='undefined'?Lane:require('./core.js')
  const {pos,rows,width,height,backs}=api.layout(g)
  const {ui=false,selected,trace,issues=[],translate=k=>k}=options
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const units=s=>Array.from(s).reduce((a,c)=>a+(/[^\x00-\xff]|[MW@]/.test(c)?1:.56),0)
  function label(s,x,y,limit,size,fill,lines=2){
    const parts=[]
    let line=''
    for(const word of s.split(/(\s+|[^\x00-\xff])/u)){
      if(units(line+word)>limit && line) {parts.push(line.trim());line=''}
      for(const c of word){
        if(units(line+c)>limit){parts.push(line);line=''}
        line+=c
      }
    }
    if(line.trim())parts.push(line.trim())
    if(parts.length>lines)parts[lines-1]=Array.from(parts[lines-1]).slice(0,-1).join('')+'…'
    const words=parts.slice(0,lines)
    return words.map((w,i)=>`<text x="${x}" y="${y+(i-(words.length-1)/2)*(size+2)+size*.34}" fill="${fill}" font-size="${size}" font-weight="600">${esc(w)}</text>`).join('')
  }
  const ink='#183f4a',line='#416f79',hot='#b44b10',green='#516f29'
  const marks=[line,hot,'#08736e'].map((color,i)=>`<marker id="arr${i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 10 5 0 10Z" fill="${color}"/></marker>`).join('')
  const bands=rows.map((r,i)=>{
    const y=r.y+r.h/2
    const icons=['M3 6h18v14H3zM8 6V3h8v3M3 11l9 3 9-3M12 12v4','M3 21V8l9-5 9 5v13H3M7 21V11h10v10M7 14h10M7 17h10','M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6M9 12h6M9 16h2']
    return `<rect y="${r.y}" width="${width}" height="${r.h}" fill="${i%2?'#e8f6fa':'#f3fbfd'}"/><rect y="${r.y}" x="116" width="${width-116}" height="${r.h}" fill="url(#grid)"/>
      <rect y="${r.y}" width="116" height="${r.h}" fill="${i%2?'#ceebf2':'#daf0f6'}"/>
      <path d="M0 ${r.y}H${width}" stroke="#9bc6d1"/>
      <g ${ui?`data-lane="${r.id}" role="button" aria-label="${esc(translate('lanes')+' · '+r.label)}" tabindex="0"`:''}>
      <title>${esc(r.label)}</title><rect x="1" y="${r.y+1}" width="114" height="${r.h-2}" fill="transparent"/>
      <path transform="translate(45 ${y-33}) scale(1.08)" d="${i<3?icons[i]:'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M4 21v-3a8 6 0 0 1 16 0v3Z'}" stroke="#226176" stroke-width="1.7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
      ${label(r.label,58,y+14,6.5,14.8,ink,3)}</g>`
  }).join('')
  let badges=''
  const routes=g.edges.map(e=>{
    const a=pos[e.from],b=pos[e.to],start=a.x+a.w/2+1,end=b.x-b.w/2-3
    const parallel=api.byId(g,a.id).type==='fork',join=api.byId(g,b.id).type==='join'
    const offset=a.y===b.y?0:Math.sign(b.y-a.y)
    const ay=a.y+(parallel?offset*22:0), by=b.y-(join?offset*22:0)
    const mid=(start+end)/2
    const taken=trace?.taken.includes(e.from+'>'+e.to),active=taken||trace?.queue[0]===e.from
    const color=active?'#08736e':e.guard?hot:line, idx=active?2:e.guard?1:0
    let d=`M${start} ${ay}H${end}`,gx=mid,gy=ay-16
    if(backs.has(e)||b.r>a.r+1){
      const rail=rows[a.l].y+10
      d=`M${start} ${ay}h12V${rail}H${end-11}V${by}H${end}`
      gy=rail+5
    }else if(offset){
      const turn=parallel?start+17:join?end-16:mid
      d=`M${start} ${ay}H${turn-7}q7 0 7 ${7*offset}V${by-offset*7}q0 ${7*offset} 7 ${7*offset}H${end}`
      gx=turn;gy=(ay+by)/2
    }
    if(e.guard){
      const w=Math.min(88,Math.max(42,units(e.guard)*14+18))
      badges+=`<g><title>${esc(e.guard)}</title><rect x="${gx-w/2}" y="${gy-12}" width="${w}" height="24" rx="6" fill="#fff0d9" stroke="#e59e5d"/>${label(e.guard,gx,gy,5,14,'#8b3a0b',1)}</g>`
    }
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${active?3.3:1.9}" stroke-linejoin="round" marker-end="url(#arr${idx})"/>`
  }).join('')
  const nodes=g.nodes.map(n=>{
    const {id,type}=n,{x,y,w}=pos[id]
    const current=trace?.queue[0]===id,selectedNow=selected===id
    const box=(width,h,r,fill,stroke,sw=1.8)=>`<rect x="${-width/2}" y="${-h/2}" width="${width}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`
    let shape='',caption='',hh=56
    if(type==='activity'){
      shape=box(w,56,13,'#e1edbc',green)
      caption=label(n.label,0,0,7.2,15.5,'#2e461b')
    }else if(type==='decision'||type==='merge'){
      const h=type==='decision'?42:24
      hh=h*2
      shape=`<path d="M0 ${-h} L${w/2} 0 0 ${h} ${-w/2} 0Z" stroke-linejoin="round" fill="#ffe5bc" stroke="#c35b19" stroke-width="2.4"/>`
      caption=type==='decision'?label(n.label,0,0,4.1,14.5,'#71300e'):label(n.label,0,43,7,14,ink)
    }else{
      const bar=type==='fork'||type==='join'
      shape=bar?box(10,64,4,ink,ink,0):`<circle r="14" fill="${type==='end'?'#fff':ink}" stroke="${ink}" stroke-width="2.5"/>`+(type==='end'?`<circle r="9" fill="${ink}"/>`:'')
      caption=label(n.label,0,bar?48:35,6.6,14.5,ink)
      hh=bar?66:34
    }
    const seen=trace?.path.includes(id),problem=issues.some(i=>i.id===id)
    const focus=current||selectedNow?box(Math.max(w+16,40),hh+16,16,'none',current?'#007c74':'#14718a',2.5).replace('<rect ',`<rect ${current?'':'stroke-dasharray="5 4"'} `):''
    const state=problem||seen||current?`<g transform="translate(${w/2} ${-hh/2-3})"><circle r="11" fill="${problem?'#a83320':'#08736e'}" stroke="white" stroke-width="2"/>${problem?label('!',0,0,2,14,'white'):current?'<path d="M-3 -5 5 0 -3 5Z" fill="white"/>':'<path d="M-5 0 -1 4 5 -4" stroke="white" stroke-width="2" fill="none"/>'}</g>`:''
    const desc=esc(`${n.label} · ${translate(type)} · ${g.lanes.find(l=>l.id===n.lane).label} · ${id}`)
    return `<g transform="translate(${x} ${y})" ${ui?`data-node="${id}" tabindex="0" role="button" aria-pressed="${selectedNow}" aria-label="${desc}"`:''}><title>${desc}</title>
      ${box(Math.max(w,40),hh+10,8,'transparent','none',0)}${focus}${shape}${caption}${state}</g>`
  }).join('')
  const offset=ui?0:62
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height+offset}" viewBox="0 0 ${width} ${height+offset}" text-anchor="middle" font-family="Segoe UI, Microsoft YaHei, sans-serif" role="${ui?'group':'img'}" aria-label="${esc(g.title)}">
    <title>${esc(g.title)}</title><defs>${marks}<pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r=".9" fill="#c1dfe9"/></pattern></defs>
    ${ui?'':`<rect width="100%" height="100%" fill="white"/>${label(g.title,width/2,31,width/23,20,ink)}`}
    <g transform="translate(0 ${offset})">${bands}<path d="M116 0V${height}" stroke="#9bc6d1"/>${routes}${badges}${nodes}<rect x=".5" y=".5" width="${width-1}" height="${height-1}" fill="none" stroke="#98c4cf" pointer-events="none"/></g></svg>`
}
if(typeof module!=='undefined')module.exports=diagram
