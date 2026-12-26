'use strict';
const Graph = (() => {
  const types = ['groups','nodes','ports','links'];
  const icons = ['box','web','phone','card','db','cloud','gear'];
  const limits = {groups:12,nodes:60,ports:240,links:300};
  const blank = title => ({version:1,title,groups:[],nodes:[],ports:[],links:[]});
  const all = m => types.flatMap(k=>m[k]);
  const find = (m,id) => all(m).find(a=>a.id===id);
  const list = (m,id) => types.find(k=>m[k].some(a=>a.id===id));
  const own = (m,id) => m.ports.filter(a=>a.node===id);
  const clone = m => JSON.parse(JSON.stringify(m));
  function sample(){
    const m=blank('Checkout system');
    m.groups=[['clients','Client apps'],['core','Order processing'],['systems','Backend services']]
      .map(([id,name])=>({id,name,note:''}));
    m.nodes=[
      ['shop','Web storefront','clients','web','Customer checkout in a browser.'],
      ['mobile','Mobile app','clients','phone','Order management on the go.'],
      ['orders','Order service','core','box','Validates orders, reserves stock and requests payment.'],
      ['billing','Payment gateway','systems','card','Authorizes card transactions.'],
      ['stock','Inventory store','systems','db','Reserves stock for open orders.']
    ].map(([id,name,group,icon,note])=>({id,name,group,icon,note}));
    m.ports=[
      ['cart','shop','checkout','ICheckout','need'],
      ['track','mobile','orders','IOrders','need'],
      ['cartIn','orders','submit','ICheckout','give'],
      ['trackIn','orders','query','IOrders','give'],
      ['payReq','orders','authorize','IPayment','need'],
      ['stockReq','orders','reserve','IStock','need'],
      ['payIn','billing','charge','IPayment','give'],
      ['stockIn','stock','allocate','IStock','give']
    ].map(([id,node,name,api,role])=>({id,node,name,api,role,note:''}));
    m.links=[['cart','cartIn','HTTPS'],['track','trackIn','REST'],['payReq','payIn','RPC'],['stockReq','stockIn','SQL']]
      .map(([from,to,name],i)=>({id:'wire'+i,from,to,name,note:''}));
    return m;
  }

  // Reconstruct only the versioned data fields. Broken wire references can be repaired in the editor.
  function parse(raw){
    function ensure(ok){if(!ok)throw Error('invalid');}
    ensure(typeof raw==='string'&&raw.length<=2000000);
    const o=JSON.parse(raw),ids=new Set();
    function str(s,max=80){
      ensure(typeof s==='string'&&s.length<=max&&!/[\u0000-\u0008\u000B-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/u.test(s));
      if(max===80)ensure(!/[\t\n]/.test(s));
      return s;
    }
    function key(s){ensure(typeof s==='string'&&/^[a-zA-Z][\w-]{0,39}$/.test(s));return s;}
    ensure(o&&o.version===1);
    const m=blank(str(o.title));
    for(const k of types){
      ensure(Array.isArray(o[k])&&o[k].length<=limits[k]);
      m[k]=o[k].map(a=>{
        const id=key(a.id);
        ensure(!ids.has(id));ids.add(id);
        const base={id,name:str(a.name),note:str(a.note,500)};
        if(k==='nodes'){
          ensure(icons.includes(a.icon)&&(!a.group&&a.group===''||m.groups.some(g=>g.id===a.group)));
          return {...base,icon:a.icon,group:a.group};
        }
        if(k==='ports'){
          ensure(['give','need'].includes(a.role)&&m.nodes.some(n=>n.id===a.node));
          return {...base,node:a.node,role:a.role,api:str(a.api)};
        }
        if(k==='links')return {...base,from:key(a.from),to:key(a.to)};
        return base;
      });
    }
    return m;
  }
  function check(m){
    const issues=[],seen=new Set(),wired=new Set(),single=new Set();
    const report=(code,id)=>issues.push({code,id});
    const unique=(key,code,id)=>{if(seen.has(key))report(code,id);seen.add(key)};
    for(const k of types.slice(0,3))for(const a of m[k]){
      if(!a.name.trim()||(k==='ports'&&!a.api.trim()))report('blank',a.id);
      else unique([k,a.node||'',a.name.trim().toLowerCase()].join('/'),
        {groups:'duplicateGroup',nodes:'duplicateNode',ports:'duplicatePort'}[k],a.id);
    }
    const ports=new Map(m.ports.map(p=>[p.id,p]));
    for(const l of m.links){
      const a=ports.get(l.from),b=ports.get(l.to);
      unique('link/'+l.from+'/'+l.to,'duplicateLink',l.id);
      if(!a||!b){report('dangling',l.id);continue}
      if(a.role!=='need'||b.role!=='give'){report('direction',l.id);continue}
      if(single.has(a.id)&&!wired.has(a.id+'/'+b.id))report('multiple',l.id);
      single.add(a.id);wired.add(a.id+'/'+b.id);wired.add(a.id);
      if(a.api.trim()!==b.api.trim())report('mismatch',l.id);
    }
    for(const p of m.ports)if(p.role==='need'&&!wired.has(p.id))report('unwired',p.id);
    return issues;
  }
  function remove(m,id){
    const k=list(m,id);
    if(!k)return;
    if(k==='groups')for(const a of m.nodes)if(a.group===id)a.group='';
    const cut=new Set([id,...own(m,id).map(p=>p.id)]);
    m[k]=m[k].filter(a=>a.id!==id);
    m.ports=m.ports.filter(p=>!cut.has(p.id));
    m.links=m.links.filter(l=>!cut.has(l.from)&&!cut.has(l.to));
  }
  function historyOf(m){
    const back=[],next=[];
    let current=clone(m),last='';
    function step(a,b){
      last='';
      if(a.length){b.push(current);current=a.pop()}
      return clone(current);
    }
    return {
      canUndo:()=>!!back.length,canRedo:()=>!!next.length,
      push(value,field=''){
        if(!field||last!==field)back.push(current);
        if(back.length>80)back.shift();
        last=field;current=clone(value);next.length=0;
      },
      end(){last=''},
      undo:()=>step(back,next),redo:()=>step(next,back)
    };
  }
  return {sample,blank,parse,check,remove,historyOf,all,find,list,own,icons,types,limits};
})();

'use strict';
// Each lane reserves its gutters for wires. Shared card geometry drives the editor and export.
Object.assign(Graph, (() => {
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const glyphs={
    box:'M3 7 12 2l9 5v10l-9 5-9-5Z M3 7l9 5 9-5 M12 12v10 M7 5l9 5',
    web:'M3 5h18v14H3Z M3 9h18 M6 7h.2 M9 7h.2',
    phone:'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2 M11 5h2 M11 19h2',
    card:'M2 5h20v14H2Z M2 10h20 M6 15h4',
    db:'M4 6a8 3.5 0 1 0 16 0 8 3.5 0 1 0-16 0 M4 6v12a8 3.5 0 0 0 16 0V6 M4 12a8 3.5 0 0 0 16 0',
    cloud:'M6 19a5 5 0 0 1-1-10 7 7 0 0 1 14 .5A5 5 0 0 1 18 19Z',
    gear:'M8 3h8l5 9-5 9H8l-5-9Z M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    group:'M3 9V4h5 M16 4h5v5 M21 15v5h-5 M8 20H3v-5 M11 4h2 M11 20h2 M3 11v2 M21 11v2',
    give:'M3 12h7 M10 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0',
    need:'M3 12h9 M19 5a7 7 0 1 0 0 14',
    port:'M3 5h9v14H3Z M12 9h6v6h-6 M18 12h4'
  };
  const path=(d,x,y,size,col)=>`<path d="${d}" transform="translate(${x} ${y}) scale(${size/24})" stroke="${col}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  function clip(text,space,size){
    const chars=[...text];let sum=0;
    for(let i=0;i<chars.length;i++){
      sum+=size*(/[^\x00-\xff]/.test(chars[i])?1.12:/[MW@%mw]/.test(chars[i])?.99:/[ilftjr .]/.test(chars[i])?.4:/[a-z]/.test(chars[i])?.59:.73);
      if(sum>space)return chars.slice(0,Math.max(1,i-1)).join('')+'…';
    }
    return text;
  }
  function organize(m){
    const port=new Map(m.ports.map(p=>[p.id,p.node]));
    const group=new Map(m.nodes.map(n=>[n.id,n.group]));
    const pairs=m.links.map(l=>[port.get(l.from),port.get(l.to)]).filter(a=>a.every(Boolean));
    // Stable topological order. A cycle retains its original first member as a tie breaker.
    function order(items,edges){
      const out=[],left=new Set(items.map(a=>a.id));
      while(left.size){
        const inbound=new Set(edges.filter(([x,y])=>x!==y&&left.has(x)).map(a=>a[1]));
        const id=[...left].find(k=>!inbound.has(k))||left.values().next().value;
        out.push(items.find(a=>a.id===id));left.delete(id);
      }
      return out;
    }
    m.groups=order(m.groups,pairs.map(a=>a.map(k=>group.get(k))));
    m.nodes=order(m.nodes,pairs);
    for(const n of m.nodes){
      const ports=Graph.own(m,n.id).sort((a,b)=>Number(a.role==='need')-Number(b.role==='need'));
      let i=0;m.ports=m.ports.map(p=>p.node===n.id?ports[i++]:p);
    }
  }
  function layout(m){
    const lanes=m.groups.map(g=>({...g,items:m.nodes.filter(n=>n.group===g.id)}));
    for(const n of m.nodes)if(!n.group)lanes.push({id:'',items:[n]});
    const boxes=[],pins=Object.create(null),w=238;
    const height=n=>68+Math.max(1,Graph.own(m,n.id).length)*56;
    const span=l=>l.items.reduce((s,n)=>s+height(n),0)+Math.max(0,l.items.length-1)*54;
    const inner=Math.max(392,...lanes.map(span)),h=inner+152;
    lanes.forEach((l,i)=>{
      l.x=34+384*i;l.y=42;l.w=288;l.h=inner+76;
      const gap=Math.min(116,54+(inner-span(l))/Math.max(1,l.items.length-1));
      let y=l.y+50+(inner-span(l)-(gap-54)*Math.max(0,l.items.length-1))/2;
      for(const n of l.items){
        const x=l.x+25;
        boxes.push({id:n.id,x,y,w,h:height(n)});
        Graph.own(m,n.id).forEach((p,j)=>{
          const side=p.role==='need'?1:-1;
          pins[p.id]={x:side===1?x+w:x,y:y+88+j*56,side,i};
        });
        y+=height(n)+gap;
      }
    });
    return {lanes,boxes,pins,width:Math.max(356,lanes.length*384-28),height:h};
  }
  function svg(m,ui={}){
    const {lanes,boxes,pins,width,height}=layout(m);
    const map=new Map(Graph.all(m).map(a=>[a.id,a]));
    const active=ui.selected,editing=!!ui.editor;
    const bad=new Set(Graph.check(m).map(a=>a.id));
    const selected=id=>active===id;
    const attr=(kind,id,label)=>editing?` data-${kind}="${id}" role="button" tabindex="0" aria-label="${esc(label)}"`:'';
    const title=a=>`<title>${esc([a.name,a.api,a.note].filter(Boolean).join(' · '))}</title>`;
    const rect=(x,y,w,h,r,fill,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
    const text=(x,y,s,col,size,weight=500,align='start',extra='')=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${col}" text-anchor="${align}" ${extra}>${esc(s)}</text>`;
    const ink='#14283d',mint='#68e0d3',orange='#ff9c46',error='#ff706a';
    let out=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Segoe UI,Arial,sans-serif" aria-label="${esc(m.title)}"><title>${esc(m.title)}</title>`;
    if(!editing)out+=rect(0,0,width,height,0,'#0e2136');
    for(const l of lanes)if(l.id){
      const x=l.x,y=l.y,col=selected(l.id)?orange:bad.has(l.id)?error:'#7394b3';
      out+=`<g${attr('group',l.id,l.name||'—')}>${title(l)}`+
        rect(x,y,l.w,l.h,15,'#1b344e',`fill-opacity=".55" stroke="${col}" stroke-width="1.5" stroke-dasharray="7 6"`)+
        path(glyphs.group,x+16,y+14,19,'#b6cee6')+text(x+44,y+29,clip(l.name||'—',196,16),'#e2edf8',16,600)+
        text(x+l.w-18,y+29,l.items.length,'#b9cce0',14,600,'end')+'</g>';
    }
    // Opposite and long jumps pass outside lane headers. Adjacent connections use rounded doglegs.
    const labelBoxes=[],tracks=[];
    function reserveTrack(center,y,v){
      const top=Math.min(y,v),end=Math.max(y,v);
      for(const dx of [0,14,-14,28,-28,42,-42]){
        const x=center+dx;
        if(!tracks.some(t=>t.x===x&&t.end+8>top&&t.top-8<end)){
          tracks.push({x,top,end});return x;
        }
      }
      return center;
    }
    m.links.forEach((l,j)=>{
      const a=pins[l.from],b=pins[l.to];if(!a||!b)return;
      const x=a.x+a.side*12,u=b.x+b.side*12,y=a.y,v=b.y;
      let d=`M${x} ${y}`,lx,ly;
      if(Math.abs(a.i-b.i)===1&&(b.i-a.i)===a.side&&a.side!==b.side){
        const mid=reserveTrack((x+u)/2,y,v),sign=Math.sign(v-y),r=Math.min(11,Math.abs(v-y)/2),dx=a.side*r;
        d+=` H${mid-dx} Q${mid} ${y} ${mid} ${y+r*sign} V${v-r*sign} Q${mid} ${v} ${mid+dx} ${v} H${u}`;
        lx=mid;ly=(y+v)/2;
      }else{
        const ax=x+a.side*(18+j%4*3),bx=u+b.side*(18+j%4*3),top=15+(j%4)*5;
        if(a.i===b.i&&a.side===b.side){d+=` H${ax} V${v} H${u}`;lx=ax;ly=(y+v)/2}
        else{d+=` H${ax} V${top} H${bx} V${v} H${u}`;lx=(ax+bx)/2;ly=top}
      }
      const hi=selected(l.id)||selected(l.from)||selected(l.to);
      const col=bad.has(l.id)?error:hi?orange:mint;
      out+=`<g${attr('link',l.id,l.name||l.from+' → '+l.to)}>${title(l)}<path d="${d}" fill="none" stroke="transparent" stroke-width="16"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${hi?3.5:2.5}" ${bad.has(l.id)?'stroke-dasharray="6 4"':''}/><path d="M${u+b.side*17} ${v-5}L${u+b.side*10} ${v}l${b.side*7} 5" stroke="${col}" fill="none" stroke-width="2.5"/>`;
      const label=clip(l.name,60,13);
      if(label&&!boxes.some(t=>lx+38>t.x-13&&lx-38<t.x+t.w+13&&ly+14>t.y&&ly-14<t.y+t.h)&&
          !labelBoxes.some(([x,y])=>Math.abs(x-lx)<78&&Math.abs(y-ly)<29)){
        labelBoxes.push([lx,ly]);const w=Math.min(76,Math.max(54,[...label].length*9+18));
        out+=rect(lx-w/2,ly-13,w,26,6,'#112840',`stroke="${hi||bad.has(l.id)?col:'#4d7a8c'}"`)+text(lx,ly+5,label,col,13,600,'middle');
      }
      out+='</g>';
    });
    for(const {id,x,y,w,h} of boxes){
      const n=map.get(id),ports=Graph.own(m,id);
      const highlight=selected(id)||ports.some(p=>selected(p.id));
      const [bg,fg]=({web:['#dce9ff','#2460b4'],phone:['#eae4ff','#6746b7'],card:['#d8f4ef','#08766b'],db:['#dce9ff','#245caa']})[n.icon]||['#ffead5','#b14c09'];
      out+=`<g${attr('node',id,n.name||'—')}>${title(n)}`;
      if(highlight||bad.has(id))out+=rect(x-5,y-5,w+10,h+10,15,'none',`stroke="${bad.has(id)?error:orange}" stroke-width="2.6"`);
      out+=rect(x,y,w,h,11,'#f5f8fc')+rect(x+13,y+13,34,34,9,bg)+path(glyphs[n.icon],x+19,y+19,22,fg)+
        text(x+57,y+36,clip(n.name||'—',166,17),ink,17,700)+
        rect(x,y+59,w,1,0,'#c8d5e1');
      if(!ports.length)out+=text(x+w/2,y+94,ui.noPorts||'—','#496074',14,500,'middle');
      out+='</g>';
      ports.forEach((p,j)=>{
        const pin=pins[p.id],right=pin.side===1,ox=pin.x,oy=pin.y,ax=ox-pin.side*18,anchor=right?'end':'start';
        const warn=bad.has(p.id),focus=selected(p.id)||ui.start===p.id;
        out+=`<g${attr('port',p.id,(p.name||'—')+' · '+p.api)}>${title(p)}`+
          rect(x+1,oy-27,w-2,54,5,focus?'#ffead0':warn?'#ffe3e0':'transparent');
        if(j)out+=rect(x+14,oy-28,w-28,1,0,'#d8e1eb');
        out+=text(ax,oy-2,clip(p.api||'—',194,15),warn?'#a9251a':ink,15,600,anchor)+
          text(ax,oy+17,clip(p.name||'—',186,13),'#50657a',13,500,anchor,'font-family="Consolas,monospace"');
        out+=`<g transform="translate(${ox} ${oy}) scale(${pin.side} 1)"><path d="M0 0h12" stroke="${orange}" stroke-width="3"/><rect x="-5" y="-6" width="10" height="12" rx="2" stroke="#81380c" stroke-width="1.25" fill="${orange}"/>`;
        out+=right?`<path d="M20-8a8 8 0 0 0 0 16" fill="#112840" stroke="${orange}" stroke-width="3"/>`:
          `<circle cx="15" r="6" fill="${orange}" stroke="#ffc384" stroke-width="1.5"/>`;
        out+='</g></g>';
      });
    }
    return out+'</svg>';
  }
  return {esc,glyphs,organize,layout,svg,clip};
})());
if(typeof module!=='undefined')module.exports=Graph;
