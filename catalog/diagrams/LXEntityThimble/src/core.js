'use strict';
const Model = (() => {
  const W=258, H=46, R=34, max=1048576;
  const height=t=>H+R*t.fields.length+6;
  const blank=()=>({version:1,tables:[],links:[]});
  const id=/^[\p{L}_][\p{L}\p{N}_]{0,31}$/u;
  const type=/^[\p{L}_][\p{L}\p{N}_]{0,23}(?:\(\d{1,4}(?:,\d{1,4})?\))?$/u;
  function need(b,code='format',line=0) {
    if(!b)throw Object.assign(new Error(code),{code,line});
  }
  const exact=(o,keys)=>o && typeof o==='object' && !Array.isArray(o) &&
    Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k));
  const valid=(v,re=id)=>typeof v==='string'&&re.test(v);
  const coord=n=>Number.isInteger(n)&&n>=0&&n<=60000;
  function validate(m){
    need(exact(m,['version','tables','links']) && m.version===1 && Array.isArray(m.tables)&&Array.isArray(m.links));
    need(m.tables.length<=36 && m.links.length<=96,'size');
    const seen=new Set();
    for(const t of m.tables){
      need(exact(t,['name','fields','x','y'])&&Array.isArray(t.fields));
      need(valid(t.name),'name');
      need(!seen.has(t.name),'unique');seen.add(t.name);
      need(coord(t.x)&&coord(t.y),'position');
      need(t.fields.length>=1&&t.fields.length<=32,'size');
      for(const f of t.fields){
        need(exact(f,['name','type','pk'])&&typeof f.pk==='boolean');
        need(valid(f.name)&&valid(f.type,type),'name');
      }
    }
    for(const l of m.links){
      need(exact(l,['from','to','pairs'])&&valid(l.from)&&valid(l.to)&&Array.isArray(l.pairs));
      need(l.pairs.length>0 && l.pairs.length<=8,'size');
      for(const pair of l.pairs)need(Array.isArray(pair)&&pair.length===2&&pair.every(v=>valid(v)),'format');
    }
    return m;
  }
  function parse(raw){
    need(typeof raw==='string' && raw.length<=max && new TextEncoder().encode(raw).length<=max,'size');
    const text=raw.trim();
    need(text,'empty');
    if(text.startsWith('{')){
      let doc;
      try{doc=JSON.parse(text)}catch{need(false,'json')}
      return validate(doc);
    }
    const m=blank();
    if(text==='empty')return m;
    let t,auto=false;
    const lines=text.split(/\r?\n/);
    need(lines.length<=4096,'size');
    for(let i=0;i<lines.length;i++){
      const s=lines[i].trim();
      if(!s||s.startsWith('#'))continue;
      const a=s.split(/\s+/);
      if(a[0]==='table'){
        need((a.length===2 || (a.length===4 && a.slice(2).every(v=>/^\d{1,5}$/.test(v))))&&valid(a[1]),'syntax',i+1);
        if(a.length===2)auto=true;
        t={name:a[1],fields:[],x:Number(a[2]||0),y:Number(a[3]||0)};
        m.tables.push(t);
        need(m.tables.length<=36,'size');
      }else if(a[0]==='field'||a[0]==='key'){
        need(t&&a.length===3&&valid(a[1])&&valid(a[2],type),'syntax',i+1);
        t.fields.push({name:a[1],type:a[2],pk:a[0]==='key'});
        need(t.fields.length<=32,'size');
      }else{
        const hit=/^link\s+([^\s()]+)\(([^()\s]+)\)\s*->\s*([^\s()]+)\(([^()\s]+)\)$/.exec(s);
        need(hit,'syntax',i+1);
        const left=hit[2].split(','),right=hit[4].split(',');
        need(left.length<=8&&left.length===right.length&&[hit[1],hit[3],...left,...right].every(v=>valid(v)),'syntax',i+1);
        m.links.push({from:hit[1],to:hit[3],pairs:left.map((v,j)=>[v,right[j]])});
        need(m.links.length<=96,'size'); t=null;
      }
    }
    need(m.tables.length,'empty');
    validate(m);
    if(auto)arrange(m);
    return m;
  }
  function define(m){
    const lines=[];
    for(const t of m.tables){
      lines.push('table '+t.name+' '+t.x+' '+t.y);
      for(const f of t.fields)lines.push((f.pk?'key ':'field ')+f.name+' '+f.type);
    }
    for(const l of m.links){
      const end=i=>(i?l.to:l.from)+'('+l.pairs.map(p=>p[i]).join(',')+')';
      lines.push('link '+end(0)+' -> '+end(1));
    }
    return lines.join('\n')||'empty';
  }
  const table=(m,n)=>m.tables.find(t=>t.name===n);
  const col=(t,n)=>t?.fields.find(f=>f.name===n);
  function check(m){
    const issues=[];
    m.tables.forEach((t,i)=>{
      const names=new Set();
      for(const f of t.fields){
        if(names.has(f.name))issues.push({code:'duplicate',table:i,detail:t.name+'.'+f.name});
        names.add(f.name);
      }
    });
    m.links.forEach((l,i)=>{
      const a=table(m,l.from),b=table(m,l.to);
      const add=(code,detail)=>issues.push({code,link:i,detail});
      const label=l.from+' → '+l.to;
      const left=new Set(),right=new Set();
      let missing=false;
      for(const [x,y] of l.pairs){
        const f=col(a,x),g=col(b,y);
        if(left.has(x)||right.has(y))add('repeat',x+' → '+y);
        left.add(x);right.add(y);
        if(!f||!g){
          missing=true;
          add('missing',[!f?l.from+'.'+x:'',!g?l.to+'.'+y:''].filter(Boolean).join(' / '));
        }else if(f.type.toLowerCase()!==g.type.toLowerCase()){
          add('type',l.from+'.'+x+' ('+f.type+') → '+l.to+'.'+y+' ('+g.type+')');
        }
      }
      if(!missing&&(b.fields.filter(f=>f.pk).length!==right.size || [...right].some(n=>!col(b,n).pk)))add('key',label);
    });
    return issues;
  }
  // An index map protects renames and simultaneous swaps. Removed fields stay unresolved.
  function replace(m,index,t,origins){
    const old=m.tables[index];
    const names=new Map();
    origins.forEach((n,j)=>{
      if(n<0)return;
      const name=old.fields[n].name;
      // An ambiguous source name has no unique identity. Keep the original reference.
      if(old.fields.filter(f=>f.name===name).length===1)names.set(name,t.fields[j].name);
    });
    for(const l of m.links){
      ['from','to'].forEach((side,i)=>{
        if(l[side]!==old.name)return;
        l[side]=t.name;
        for(const p of l.pairs)p[i]=names.get(p[i])??p[i];
      });
    }
    m.tables[index]=t;
  }
  function trace(m,from,to){
    if(!table(m,from)||!table(m,to))return null;
    const skip=new Set(check(m).filter(x=>x.code==='missing').map(x=>x.link));
    const queue=[[from,[]]],seen=new Set([from]);
    for(const [name,path] of queue){
      if(name===to)return path;
      m.links.forEach((l,i)=>{
        const next=l.from===name?l.to:l.to===name?l.from:null;
        if(next && !skip.has(i) && !seen.has(next)){
          seen.add(next);queue.push([next,[...path,i]]);
        }
      });
    }
    return null;
  }
  function arrange(m){
    // Keep direct neighbors nearby, including cycles and disconnected components.
    const order=[],seen=new Set(),todo=[];
    const visit=t=>{if(t&&!seen.has(t)){seen.add(t);todo.push(t)}};
    for(const t of m.tables){
      visit(t);
      while(todo.length){
        const current=todo.shift();order.push(current);
        for(const l of m.links){
          if(current.name===l.from)visit(table(m,l.to));
          if(current.name===l.to)visit(table(m,l.from));
        }
      }
    }
    const cols=Math.max(1,Math.ceil(Math.sqrt(order.length*1.3)));
    let y=48;
    for(let i=0;i<order.length;i+=cols){
      const group=order.slice(i,i+cols),h=Math.max(...group.map(height));
      group.forEach((t,j)=>{t.x=62+j*(W+124);t.y=y+Math.floor((h-height(t))/2)});
      y+=h+92;
    }
    return m;
  }
  function bounds(m){
    if(!m.tables.length)return {x:0,y:0,w:500,h:320};
    const x=Math.min(...m.tables.map(t=>t.x))-68,y=Math.min(...m.tables.map(t=>t.y))-28;
    return {x,y,w:Math.max(...m.tables.map(t=>t.x+W))-x+68,h:Math.max(...m.tables.map(t=>t.y+height(t)))-y+28};
  }
  function elbow(x1,y1,x2,y2,mid){
    if(y1===y2&&mid>=Math.min(x1,x2)&&mid<=Math.max(x1,x2))return 'M'+x1+' '+y1+' H'+x2;
    const r=Math.min(11,Math.abs(y2-y1)/2,Math.abs(mid-x1)/2,Math.abs(x2-mid)/2);
    const a=Math.sign(mid-x1)*r,b=Math.sign(x2-mid)*r,c=Math.sign(y2-y1)*r;
    return ['M',x1,y1,'H',mid-a,'Q',mid,y1,mid,y1+c,'V',y2-c,'Q',mid,y2,mid+b,y2,'H',x2].join(' ');
  }
  // For non-adjacent cards, try corridors just outside each row of obstacles.
  // The open side of each port stays horizontal even when the route detours.
  function bypass(m,a,b,x1,y1,x2,y2,mid,j){
    const collision=(p,q)=>m.tables.some(t=>
      Math.min(p[0],q[0])<t.x+W && Math.max(p[0],q[0])>t.x &&
      Math.min(p[1],q[1])<t.y+height(t) && Math.max(p[1],q[1])>t.y);
    const clear=points=>points.every((p,i)=>!i||!collision(points[i-1],p));
    const first=[x1,y1],last=[x2,y2];
    if(clear([first,[mid,y1],[mid,y2],last]))return null;
    const offset=18+j*5;
    const x=x1+(x1===a.x?-offset:offset),z=x2+(x2===b.x?-offset:offset);
    const candidates=new Set(m.tables.flatMap(t=>[t.y-15-j*1.6,t.y+height(t)+15+j*1.6]));
    const cost=y=>Math.abs(y1-y)+Math.abs(y2-y);
    for(const y of [...candidates].sort((u,v)=>cost(u)-cost(v))){
      const points=[first,[x,y1],[x,y],[z,y],[z,y2],last];
      if(!clear(points))continue;
      let d='M '+first.join(' ');
      for(let k=1;k<points.length-1;k++){
        const p=points[k],q=points[k-1],r=points[k+1];
        const radius=Math.min(9,Math.hypot(q[0]-p[0],q[1]-p[1])/2,Math.hypot(r[0]-p[0],r[1]-p[1])/2);
        const cut=v=>p.map((n,i)=>n+Math.sign(v[i]-n)*radius).join(' ');
        d+=' L '+cut(q)+' Q '+p.join(' ')+' '+cut(r);
      }
      return d+' L '+last.join(' ');
    }
    return null;
  }
  function routes(m){
    const out=[];
    m.links.forEach((l,i)=>{
      const a=table(m,l.from),b=table(m,l.to);
      if(!a||!b)return;
      l.pairs.forEach(([u,v],j)=>{
        const f=a.fields.findIndex(k=>k.name===u),g=b.fields.findIndex(k=>k.name===v);
        if(f<0||g<0)return;
        const y1=a.y+H+R*(f+.5),y2=b.y+H+R*(g+.5);
        let x1=a.x,x2=b.x,mid;
        if(Math.abs(a.x-b.x)>W+28){
          if(a.x>b.x)x2+=W;else x1+=W;
          const lane=(j-(l.pairs.length-1)/2)*Math.min(15,(Math.abs(x2-x1)-24)/l.pairs.length);
          mid=(x1+x2)/2-lane*(Math.sign((x2-x1)*(y2-y1))||1);
        }else{
          if(a===b){x1+=W;x2+=W;mid=x1+33+j*4}
          else mid=Math.min(x1,x2)-30-j*4;
        }
        const d=x1===x2&&y1===y2?'M '+x1+' '+y1+' c 52 -33 52 33 0 0':
          bypass(m,a,b,x1,y1,x2,y2,mid,j)||elbow(x1,y1,x2,y2,mid);
        out.push({i,j,x1,y1,x2,y2,d});
      });
    });
    return out;
  }
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const fk=(m,t,f)=>m.links.some(l=>l.from===t.name&&l.pairs.some(p=>p[0]===f.name));
  function svg(m,selected=[]){
    validate(m);
    const {x,y,w,h}=bounds(m);
    const s=['<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="'+[x,y,w,h].join(' ')+'">',
      '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#13171e"/>'];
    const text=(x,y,value,color,size,limit,right=false)=>{
      const width=Array.from(value).reduce((a,c)=>a+(c.charCodeAt(0)>255?1:.62)*size,0);
      s.push('<text x="'+x+'" y="'+y+'" fill="'+color+'" font-family="monospace" font-size="'+size+'"'+
        (right?' text-anchor="end"':'')+(width>limit?' textLength="'+limit+'" lengthAdjust="spacingAndGlyphs"':'')+'>'+esc(value)+'</text>');
    };
    for(const t of m.tables){
      s.push('<rect x="'+t.x+'" y="'+t.y+'" width="'+W+'" height="'+height(t)+'" rx="10" fill="#222933" stroke="#59677a"/>');
      text(t.x+15,t.y+29,t.name,'#f9fbff',17,W-30);
      t.fields.forEach((f,j)=>{
        const cy=t.y+H+j*R;
        const foreign=fk(m,t,f);
        s.push('<path d="M '+t.x+' '+cy+' h '+W+'" stroke="#343f50"/>');
        text(t.x+10,cy+22,(f.pk?'PK':'')+(foreign?'FK':''),f.pk?'#ffd067':'#8acbff',12,30);
        text(t.x+44,cy+22,f.name,'#e8effa',14,117);
        text(t.x+W-10,cy+22,f.type,'#b2bfd2',13,78,true);
      });
    }
    for(const r of routes(m)){
      const on=selected.includes(r.i);
      const c=on?'#91e5ff':selected.length?'#526c91':'#64abff';
      s.push('<path data-link="'+r.i+'" d="'+r.d+'" stroke="'+c+'" stroke-width="'+(on?4:2.3)+'" fill="none"/>');
      for(const k of [1,2])s.push('<circle cx="'+r['x'+k]+'" cy="'+r['y'+k]+'" r="4" stroke="'+c+'" stroke-width="2" fill="'+(k===1?c:'#13171e')+'"/>');
    }
    return s.join('')+'</svg>';
  }
  const sample=()=>parse([
    'table customers 64 88','key id uuid','field full_name varchar','field email varchar','field joined_at timestamp','field region text',
    'table orders 448 42','key id uuid','field customer_id uuid','field status varchar','field total decimal','field currency char','field placed_at timestamp',
    'table payments 832 104','key id uuid','field order_id uuid','field amount decimal','field method varchar','field paid_at timestamp',
    'table products 64 414','key id uuid','field sku varchar','field name varchar','field unit_price decimal','field stock int',
    'table order_items 448 394','key order_id uuid','key line_no int','field product_id uuid','field quantity int','field unit_price decimal',
    'table returns 832 434','key id uuid','field order_id uuid','field line_no int','field reason text','field received_at timestamp',
    'link orders(customer_id) -> customers(id)','link payments(order_id) -> orders(id)',
    'link order_items(order_id) -> orders(id)','link order_items(product_id) -> products(id)',
    'link returns(order_id,line_no) -> order_items(order_id,line_no)'
  ].join('\n'));
  return {W,H,R,max,height,blank,parse,define,validate,check,replace,trace,arrange,bounds,routes,svg,sample,fk,esc,table};
})();
if(typeof module!=='undefined')module.exports=Model;
