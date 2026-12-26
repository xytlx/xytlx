'use strict'
const Lane=(()=>{
  const types=['start','activity','decision','merge','fork','join','end']
  const fail=(code='invalid')=>{throw Error(code)}
  const outgoing=(g,id)=>g.edges.filter(e=>e.from===id)
  const incoming=(g,id)=>g.edges.filter(e=>e.to===id)
  const byId=(g,id)=>g.nodes.find(n=>n.id===id)
  function sample(zh=false){
    const names=zh?['订单发货','销售部','仓库','财务部','开始','提交订单','有库存？','通知客户','关闭','分叉','备货打包','开具发票','会合','发货','完成','有货','缺货']:
      ['Order fulfillment','Sales','Warehouse','Finance','Start','Place order','In stock?','Notify buyer','Closed','Fork','Pack items','Issue invoice','Join','Dispatch','End','Yes','No']
    const lanes=['sales','store','money'].map((id,i)=>({id,label:names[i+1]}))
    const nodes=[['open',0,0],['order',1,0],['stock',2,1],['notify',1,0],['cancel',6,0],
      ['split',4,1],['pack',1,1],['bill',1,2],['sync',5,1],['ship',1,1],['end',6,1]]
      .map(([id,t,l],i)=>({id,label:names[i+4],type:types[t],lane:lanes[l].id}))
    const edges=[[0,1],[1,2],[2,5,15],[2,3,16],[3,4],[5,6],[5,7],[6,8],[7,8],[8,9],[9,10]]
      .map(([a,b,k])=>({from:nodes[a].id,to:nodes[b].id,guard:names[k]||''}))
    return {title:names[0],lanes,nodes,edges}
  }
  function valid(g){
    if(!g||![g.lanes,g.nodes,g.edges].every(Array.isArray)||!g.lanes.length)fail()
    if(g.lanes.length>12||g.nodes.length>100||g.edges.length>200)fail('limit')
    const str=(s,max=80,optional=false)=>{
      if(typeof s!=='string'||(!optional&&!s.trim())||/[\x00-\x1f\ufffe\uffff]|\p{Cs}/u.test(s))fail()
      if(s.length>max)fail('limit')
      return s
    }
    const lanes=new Set(), nodes=new Set(), routes=new Set()
    const unique=(s,set)=>{
      if(typeof s!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(s)||set.has(s))fail('badId')
      set.add(s);return s
    }
    return {
      title:str(g.title),
      lanes:g.lanes.map(l=>({id:unique(l?.id,lanes),label:str(l.label,40)})),
      nodes:g.nodes.map(n=>{
        if(!lanes.has(n?.lane)||!types.includes(n.type))fail('badStep')
        return {id:unique(n.id,nodes),type:n.type,lane:n.lane,label:str(n.label)}
      }),
      edges:g.edges.map(e=>{
        if(!nodes.has(e?.from)||!nodes.has(e.to)||routes.has(e.from+'>'+e.to))fail('badRoute')
        routes.add(e.from+'>'+e.to)
        return {from:e.from,to:e.to,guard:str(e.guard??'',48,true)}
      })
    }
  }
  function parse(raw){
    if(typeof raw!=='string'||!raw.trim())fail('emptyText')
    if(raw.length>250000)fail('limit')
    if(/^[\s]*[\[{]/.test(raw)){
      let obj
      try{obj=JSON.parse(raw)}catch{fail('badJson')}
      return valid(obj)
    }
    const g={title:'',lanes:[],nodes:[],edges:[]}
    raw.split(/\r?\n/).forEach((line,i)=>{
      if(!line.trim()||line.trimStart().startsWith('#'))return
      const row=line.split('|').map(x=>x.trim()),[key,a,b,c,d]=row
      if(key==='title'&&row.length===2&&!g.title)g.title=a
      else if(key==='lane'&&row.length===3)g.lanes.push({id:a,label:b})
      else if(key==='step'&&row.length===5)g.nodes.push({id:a,type:b,lane:c,label:d})
      else if(key==='route'&&[3,4].includes(row.length))g.edges.push({from:a,to:b,guard:c||''})
      else fail('line:'+ (i+1))
    })
    return valid(g)
  }
  // Forward reachability and reverse reachability answer different questions.
  function check(g){
    const issues=[]
    const walk=(type,links,key)=>{
      const seen=new Set(g.nodes.filter(n=>n.type===type).map(n=>n.id))
      for(const id of seen){
        if(type==='start'&&byId(g,id).type==='end')continue
        for(const e of links(g,id))seen.add(e[key])
      }
      return seen
    }
    const reachable=walk('start',outgoing,'to'), canFinish=walk('end',incoming,'from')
    if(!reachable.size)issues.push({code:'noStart'})
    if(!canFinish.size)issues.push({code:'noEnd'})
    for(const {id,type} of g.nodes){
      const a=incoming(g,id),b=outgoing(g,id)
      const add=code=>issues.push({code,id})
      if(!a.length&&!b.length)add('isolated')
      if(!reachable.has(id))add('unreachable')
      if(!canFinish.has(id))add('dead')
      if(type==='decision'&&b.some(e=>!e.guard.trim()))add('guard')
      if(['decision','fork'].includes(type)&&b.length<2)add('branch')
      if(['join','merge'].includes(type)&&a.length<2)add('inputs')
      if((type==='start'&&a.length)||(type==='end'&&b.length))add('direction')
      if(!['decision','fork','end'].includes(type)&&b.length>1)add('ambiguous')
    }
    return issues
  }
  function start(g){
    const queue=g.nodes.filter(n=>n.type==='start').map(n=>n.id)
    return {queue,wait:[],path:[],taken:[],status:queue.length?'live':'blocked'}
  }
  function advance(g,t,choice){
    if(t.status!=='live')fail('blocked')
    const [id,...queue]=t.queue, node=byId(g,id),wait=t.wait.slice(),taken=t.taken.slice()
    const path=[...t.path,id]
    let edges=outgoing(g,id)
    if(node.type==='end')edges=[]
    else if(!edges.length)return {path,queue,wait,taken,status:'blocked'}
    else if(node.type==='decision'||(node.type!=='fork'&&edges.length>1)){
      edges=edges.filter(e=>e.to===choice)
      if(!edges.length)fail('choose')
    }
    for(const {to} of edges){
      taken.push(id+'>'+to)
      if(byId(g,to).type==='join'){
        // Consume exactly one arrival from each incoming edge per barrier.
        wait.push(id+'>'+to)
        const need=incoming(g,to).map(e=>e.from+'>'+to)
        if(!need.every(k=>wait.includes(k)))continue
        for(const k of need)wait.splice(wait.indexOf(k),1)
      }
      queue.push(to)
    }
    const status=queue.length?(path.length>=500?'stopped':'live'):wait.length?'blocked':'done'
    return {queue,wait,path,taken,status}
  }
  // Back edges stay in the diagram, but do not constrain the forward ranks.
  function layout(g){
    const pos=Object.create(null),seen=new Set(),active=new Set(),order=[],backs=new Set()
    function visit(id){
      if(seen.has(id))return
      seen.add(id);active.add(id)
      for(const e of outgoing(g,id)){
        if(active.has(e.to))backs.add(e)
        else visit(e.to)
      }
      active.delete(id);order.push(id)
    }
    g.nodes.filter(n=>n.type==='start').forEach(n=>visit(n.id))
    g.nodes.forEach(n=>visit(n.id))
    const cols=[],rank=new Map(),rowHeights=g.lanes.map(()=>1)
    for(const id of order.reverse()){
      const n=byId(g,id),l=g.lanes.findIndex(x=>x.id===n.lane)
      const r=Math.max(0,...incoming(g,id).filter(e=>!backs.has(e)).map(e=>rank.get(e.from)+1))
      rank.set(id,r)
      const col=cols[r]??={width:0,items:[],gap:34}
      const w={start:30,end:34,decision:94,merge:48,activity:126,fork:10,join:10}[n.type]
      const extent=Math.max(w,['fork','join','end','start','merge'].includes(n.type)?Math.min(120,Math.max(54,Array.from(n.label).length*9+14)):w)
      const index=col.items.filter(i=>i.l===l).length
      col.items.push(pos[id]={id,l,index,r,w})
      rowHeights[l]=Math.max(rowHeights[l],index+1)
      col.width=Math.max(col.width,extent)
      if(outgoing(g,id).some(e=>e.guard.trim()))col.gap=92
    }
    let x=142,y=0
    const rows=rowHeights.map((slots,i)=>{
      const h=slots*128+30, row={y,h,...g.lanes[i]}; y+=h; return row
    })
    for(const col of cols){
      for(const p of col.items){
        const row=rows[p.l],count=col.items.filter(i=>i.l===p.l).length
        p.x=x+col.width/2;p.y=row.y+row.h/2+(p.index-(count-1)/2)*128
      }
      x+=col.width+col.gap
    }
    return {pos,rows,width:Math.max(440,x+6),height:y,backs}
  }
  return {types,byId,outgoing,incoming,sample,parse,valid,check,start,advance,layout}
})()
if(typeof module!=='undefined')module.exports=Lane
