'use strict'
const {read}=require('./notebook')
const {inspect}=require('./python')
const builtins=new Set(('abs all any ascii bin bool breakpoint bytearray bytes callable chr classmethod '+
  'compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals '+
  'hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next '+
  'object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str '+
  'sum super tuple type vars zip __import__ __name__ Exception ValueError KeyError TypeError IndexError').split(' '))

function trace(g,start,direction) {
  const seen=new Set([start]), queue=[start]
  for(let i=0;i<queue.length;i++) {
    for(const e of g[direction][queue[i]]) {
      const j=direction==='up'?e.from:e.to
      if(!seen.has(j)){seen.add(j);queue.push(j)}
    }
  }
  return queue.slice(1)
}

// Iterative Kosaraju pass distinguishes members of a cycle from its consumers.
function cycles(g) {
  const seen=new Set(), finish=[], result=[]
  for(let i=0;i<g.cells.length;i++) {
    if(seen.has(i)) continue
    const stack=[i]
    while(stack.length) {
      const j=stack.pop()
      if(j<0){finish.push(~j);continue}
      if(seen.has(j)) continue
      seen.add(j);stack.push(~j)
      for(const e of g.down[j]) stack.push(e.to)
    }
  }
  seen.clear()
  for(const i of finish.reverse()) {
    if(seen.has(i)) continue
    const cluster=[i]; seen.add(i)
    for(let j=0;j<cluster.length;j++) for(const e of g.up[cluster[j]]) {
      if(!seen.has(e.from)){seen.add(e.from);cluster.push(e.from)}
    }
    if(cluster.length>1) for(const k of cluster) result.push(k)
  }
  return result
}
function spread(g,seeds) {
  const set=new Set(seeds)
  for(const i of set) for(const e of g.down[i]) set.add(e.to)
  return set
}
function flag(c,key){if(!c.flags.includes(key)) c.flags.push(key)}
function binding(g,i){return JSON.stringify(g.up[i].map(e=>[e.name,g.cells[e.from].id]))}
function analyze(input,previous) {
  const old=new Map(previous?.cells.map((c,i)=>[c.id,i]))
  const defs=new Map(), counts=new Map(), edges=[], changed=[]
  const cells=input.map((c,i)=>{
    const older=previous?.cells[old.get(c.id)]
    const parsed=c.code && c.py ? (older?.source===c.source && older.py && older.code ? older.parsed : inspect(c.source)) : {defs:[],reads:[],flags:[]}
    const row={...c,...parsed,parsed,flags:[...new Set(c.flags.concat(parsed.flags))],missing:[]}
    if(!c.code) return row
    if(c.count==null) flag(row,c.count===null && !c.images.length && !c.error && !c.output ? 'unrun':'unknown')
    else counts.set(c.count,(counts.get(c.count)||0)+1)
    for(const name of row.defs) {
      if(!defs.has(name)) defs.set(name,[])
      defs.get(name).push(i)
    }
    return row
  })
  const g={cells,edges,changed,up:cells.map(()=>[]),down:cells.map(()=>[])}
  const recorded=new Map()
  for(const [name,list] of defs) recorded.set(name,list.filter(i=>cells[i].count!=null).sort((a,b)=>cells[a].count-cells[b].count))
  function before(list,value,key) {
    let l=0,h=list.length
    while(l<h){
      const m=(l+h)>>1
      if(key(list[m])<value) l=m+1
      else h=m
    }
    return l
  }
  for(const [i,c] of cells.entries()) {
    if(!c.code) continue
    if(counts.get(c.count)>1) flag(c,'duplicate')
    for(const name of c.reads) {
      const list=defs.get(name)||[]
      const j=before(list,i,x=>x)
      if(!j && builtins.has(name)) continue
      const from=list[j-1] ?? list[j+(list[j]===i?1:0)]
      if(from===undefined){c.missing.push(name);flag(c,'unknown');continue}
      const provider=cells[from], runs=recorded.get(name)
      let observed
      if(c.count!=null && counts.get(c.count)===1) {
        const k=runs[before(runs,c.count,x=>cells[x].count)-1]
        if(k!==undefined && !cells[k].error && counts.get(cells[k].count)===1) observed=k
      }
      if(provider.count==null || counts.get(provider.count)>1) flag(c,'unknown')
      else if(c.count!=null && provider.count>c.count) flag(c,'order')
      if(observed!==undefined && observed!==from) flag(c,'order')
      if(from>i) flag(c,'forward')
      const e={from,to:i,name,forward:from>i,observed}
      edges.push(e);g.up[i].push(e);g.down[from].push(e)
    }
    if(previous) {
      const j=old.get(c.id), prior=previous.cells[j]
      if(!prior || !prior.code || c.source!==prior.source || c.py!==prior.py ||
         binding(g,i)!==binding(previous,j)) {
        changed.push(i)
        flag(c,!prior||prior.source!==c.source?'edited':'rebound')
      }
    }
  }
  for(const i of cycles(g)) flag(cells[i],'cycle')
  const uncertain=new Set(),stale=[]
  cells.forEach((c,i)=>{
    if(c.flags.some(f=>['order','edited','rebound'].includes(f))) stale.push(i)
    if(c.error || c.flags.some(f=>['unknown','duplicate','unrun','cycle','dynamic','syntax','language','external'].includes(f))) uncertain.add(i)
  })
  for(const i of spread(g,stale)) flag(cells[i],'stale')
  for(const i of spread(g,uncertain)) if(!uncertain.has(i)) flag(cells[i],'unknown')
  return g
}

function plan(g,seeds,only=false) {
  const affected=spread(g,seeds.filter(i=>g.cells[i]?.code))
  const unresolved=spread(g,g.cells.flatMap((c,i)=>c.flags.includes('cycle')?[i]:[]))
  // A min-heap preserves notebook order among ready cells. FIFO can
  // accidentally evaluate a later redefinition before an earlier read.
  const order=[],blocked=[],degree=new Map(),ready=[]
  function push(value){
    let i=ready.length
    while(i && ready[(i-1)>>1]>value){ready[i]=ready[(i-1)>>1];i=(i-1)>>1}
    ready[i]=value
  }
  function pop(){
    const first=ready[0], tail=ready.pop()
    if(ready.length){
      let i=0
      while(2*i+1<ready.length){
        let child=2*i+1
        if(ready[child+1]<ready[child])child++
        if(ready[child]>=tail)break
        ready[i]=ready[child];i=child
      }
      ready[i]=tail
    }
    return first
  }
  for(const i of [...affected].sort((a,b)=>a-b)) {
    if(unresolved.has(i)){blocked.push(i);continue}
    const d=g.up[i].filter(e=>affected.has(e.from)).length
    if(!d) push(i)
    degree.set(i,d)
  }
  while(ready.length){
    const i=pop()
    order.push(i)
    for(const {to} of g.down[i]) {
      const d=degree.get(to)-1
      degree.set(to,d)
      if(!d) push(to)
    }
  }
  if(only){
    const keep=new Set(seeds)
    return {order:order.filter(i=>keep.has(i)),blocked:blocked.filter(i=>keep.has(i))}
  }
  return {order,blocked}
}

function report(g,seeds,lang,only=false) {
  const {order,blocked}=plan(g,seeds,only)
  const zh=lang==='zh-CN'
  const t=require('./messages.json')[zh?'zh-CN':'en']
  const list=ids=>ids.map(i=>'#'+(i+1)).join(', ')||'—'
  const lines=['# LXCellOsprey · '+t.rerun,'',t.caution,'',t.seeds+'  '+list(seeds),'','## '+t.rerun,'']
  for(const [p,i] of order.entries()) {
    const c=g.cells[i]
    const links=g.up[i].map(e=>'#'+(e.from+1)+' → '+e.name).join(', ')
    lines.push((p+1)+'. #'+(i+1)+' · '+t.execution+' ['+(c.count??'?')+'] · '+(c.defs.join(', ')||t.cell),
      '   - '+t.up+'  '+(links||'—'),
      '   - '+t.state+'  '+([...(c.error?[t.errors]:[]),...c.flags.map(f=>t[f])].join(', ')||'—'))
    if(c.missing.length) lines.push('   - '+t.missing+'  '+c.missing.join(', '))
  }
  lines.push('','## '+t.manual,'',list(blocked),'')
  return lines.join('\n')
}
module.exports={read,analyze,trace,plan,report}
