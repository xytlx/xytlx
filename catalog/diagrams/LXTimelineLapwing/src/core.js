'use strict';
const Timing = (() => {
  const colors = ['#5ce5bb','#7dc8ff','#bca5ff','#ffbf67','#74e5dd','#f598aa'];
  const units = ['ps','ns','µs','ms'];
  function need(ok) { if (!ok) throw new Error('Invalid timing data'); }
  const int = (n,min,max) => Number.isInteger(n) && n>=min && n<=max;
  function fields(o,list) {
    return o && typeof o==='object' && !Array.isArray(o) &&
      Object.keys(o).sort().join(' ')===list.split(' ').sort().join(' ') &&
      list.split(' ').every(k=>Object.hasOwn(o,k));
  }
  function text(s,n) {
    return typeof s==='string' && s.trim()!=='' && s.length<=n &&
      !/[\u0000-\u001f\u007f-\u009f\ud800-\udfff\ufffe\uffff]/u.test(s);
  }
  function validCell(type,x) {
    return type==='bus' ? text(x,32) : ['0','1','X','Z'].includes(x);
  }
  function length(d) { return Math.max(0,...d.rows.map(r=>r.cells.length)); }
  function row(d,id) { return d.rows.find(r=>r.id===id); }
  function anchor(d,p) {
    return fields(p,'id at') && !!row(d,p.id) && int(p.at,0,row(d,p.id).cells.length);
  }
  function parse(json) {
    need(typeof json==='string' && json.length<=1048576);
    const d=JSON.parse(json);
    need(fields(d,'version title unit step rows a b links') && d.version===1 &&
      text(d.title,96) && units.includes(d.unit) && int(d.step,1,9999));
    need(Array.isArray(d.rows) && d.rows.length<=24 && Array.isArray(d.links) && d.links.length<=12);
    const ids=new Set();
    for (const r of d.rows) {
      need(fields(r,'id name type color cells') && int(r.id,1,9999999) && !ids.has(r.id) &&
        text(r.name,80) && ['bit','bus','clock'].includes(r.type) && int(r.color,0,colors.length-1));
      need(Array.isArray(r.cells) && int(r.cells.length,1,128) && r.cells.every(x=>validCell(r.type,x)));
      ids.add(r.id);
    }
    for(const p of [d.a,d.b]) need(d.rows.length ? anchor(d,p) : p===null);
    for(const m of d.links) need(fields(m,'label a b') && text(m.label,48) && anchor(d,m.a) && anchor(d,m.b));
    return d;
  }
  function blank(title) {
    return {version:1,title,step:5,unit:'ns',rows:[],a:null,b:null,links:[]};
  }
  function clock(n,high,low,startHigh) {
    need([n,high,low].every(x=>int(x,1,128)));
    return Array.from({length:n},(_,i)=>((i+(startHigh?0:high))%(low+high)<high?'1':'0'));
  }
  function sample() {
    const d=blank('Parallel bus read');
    const repeat=(...pairs)=>pairs.flatMap(([s,n])=>Array(n).fill(s));
    d.rows=[
      {id:1,name:'CLK',type:'clock',color:0,cells:clock(24,1,1,false)},
      {id:2,name:'CS_N',type:'bit',color:1,cells:[...'111100000000000000001111']},
      {id:3,name:'RD_N',type:'bit',color:0,cells:[...'111111000000000000111111']},
      {id:4,name:'ADDR[7:0]',type:'bus',color:3,cells:repeat(['X',3],['0x24',6],['0x25',6],['0x26',6],['X',3])},
      {id:5,name:'DATA[7:0]',type:'bus',color:3,cells:repeat(['Z',6],['X',2],['0xA7',4],['0x3C',4],['0xF0',3],['Z',5])},
      {id:6,name:'READY',type:'bit',color:4,cells:[...'000000001100110011000000']},
      {id:7,name:'IRQ',type:'bit',color:2,cells:[...'000000000000000000001100']}
    ];
    d.a={id:3,at:6}; d.b={id:6,at:16};
    pin(d,'tACC');
    return d;
  }
  function pin(d,label) {
    need(text(label,48) && d.links.length<12 && anchor(d,d.a) && anchor(d,d.b));
    d.links.push({label,a:{...d.a},b:{...d.b}});
  }
  // Never move a pinned measurement to a different signal during a resize.
  function repair(d) {
    d.links=d.links.filter(m=>anchor(d,m.a)&&anchor(d,m.b));
    for(const k of ['a','b']) {
      if(!d.rows.length) {d[k]=null;continue}
      const r=row(d,d[k]?.id)||d.rows[0];
      d[k]={id:r.id,at:Math.min(d[k]?.at??(k==='a'?0:r.cells.length),r.cells.length)};
    }
    return d;
  }
  function paint(r,a,b,value) {
    need([a,b].every(x=>int(x,0,r.cells.length-1)) && validCell(r.type,value));
    r.cells.fill(value,Math.min(a,b),Math.max(a,b)+1);
  }
  function edge(r,at,dir) {
    const found=[];
    for(let i=1;i<r.cells.length;i++) if(r.cells[i]!==r.cells[i-1]) found.push(i);
    return (dir===1 ? found.find(x=>x>at) : found.reverse().find(x=>x<at))??null;
  }
  function delta(d,m=d) {return Math.abs(m.b.at-m.a.at)*d.step}
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const width=s=>[...s].reduce((n,c)=>n+(c.codePointAt(0)>127?16:9),0);
  function short(s,w) {
    if(width(s)<=w) return s;
    let v='';
    for(const c of s){ if(width(v+c)+16>w) break; v+=c; }
    return v+'…';
  }
  const label=(x,y,s,color,size=14,align='middle')=>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${align}">${esc(s)}</text>`;
  const path=(d,color,style='')=>`<path d="${d}" stroke="${color}" fill="none" ${style}/>`;
  // Coalesce adjacent equal cells so the displayed span matches the edge finder.
  function wave(r,w,h,color=colors[r.color]) {
    const mid=h/2, top=Math.round(h*.25), bottom=h-top;
    const level=v=>v==='1'?top:v==='0'?bottom:mid;
    const parts=[];
    for(let i=0,j;i<r.cells.length;i=j) {
      const v=r.cells[i]; j=i+1;
      while(j<r.cells.length && r.cells[j]===v) j++;
      const x=i*w,right=j*w,center=(right+x)/2,y=level(v);
      const line='stroke-width="2" stroke-linejoin="round"';
      const prev=r.cells[i-1];
      if(r.type!=='bus' && i && level(prev)!==y)
        parts.push(path(`M${x} ${level(prev)}V${y}`,color,line));
      if(v==='Z') {
        parts.push(path(`M${x} ${mid}H${right}`,color,'stroke-dasharray="6 4" stroke-width="2"'));
        if(right-x>26) parts.push(`<rect x="${center-10}" y="${mid-10}" width="20" height="20" fill="#111c28"/>`);
        if(right-x>=10) parts.push(label(center,mid+5,'Z',color));
      } else if(r.type==='bus' || v==='X') {
        const k=Math.min(8,w*.22);
        const outline=`M${x} ${mid}L${x+k} ${top}H${right-k}L${right} ${mid}L${right-k} ${bottom}H${x+k}Z`;
        parts.push(`<path d="${outline}" stroke="${color}" stroke-width="1.7" fill="${color}" fill-opacity=".095"/>`);
        if(v==='X') parts.push(`<path d="${outline}" fill="url(#unknown)"/>`);
        if(right-x>=10) parts.push(`<g><title>${esc(v)}</title>${label(center,mid+5,short(v,Math.max(14,right-x-k*2-4)),color)}</g>`);
      } else {
        if(v==='1') parts.push(`<rect x="${x}" y="${top}" width="${right-x}" height="${bottom-top}" fill="${color}" fill-opacity=".055"/>`);
        parts.push(path(`M${x} ${y}H${right}`,color,line));
      }
    }
    return parts.join('');
  }
  const pattern='<defs><pattern id="unknown" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 7L7 0M6 8L8 6" stroke="#e9bd7c" opacity=".26"/></pattern></defs>';
  function ruler(d,w,h) {
    const n=length(d), out=[];
    let stride=1;
    while(stride*w < width(String(n*d.step))+20) stride*=2;
    for(let i=0;i<=n;i++){
      const x=i*w, major=i%stride===0 || i===n;
      out.push(path(`M${x} ${h}v-${major?11:6}`,'#8498ad'));
      if(i<n && w>=30) for(let k=1;k<4;k++) out.push(path(`M${x+k*w/4} ${h}v-4`,'#4c6076'));
      if(major && (i===0||i===n||(n-i)*w>=width(String(n*d.step))+16))
        out.push(label(x,h-19,i*d.step,'#b5c6d8',13,i===0?'start':i===n?'end':'middle'));
    }
    return out.join('');
  }
  function span(m,w,y) {
    const l=Math.min(m.a.at,m.b.at)*w,r=Math.max(m.a.at,m.b.at)*w;
    return path(`M${l} ${y-8}v16m0 -8H${r}m0 -8v16`,'#98acc0','stroke-width="1.5"')+
      (r-l>=24?path(`M${l+6} ${y-4}l-6 4 6 4M${r-6} ${y-4}l6 4 -6 4`,'#98acc0','stroke-width="1.5"'):'');
  }
  function svg(d,lang) {
    const n=length(d); need(n>0);
    const zh=lang==='zh-CN', h=64, y=142;
    const names=d.links.map(m=>m.label+'  ·  '+delta(d,m)+' '+d.unit);
    const routes=d.links.map(m=>row(d,m.a.id).name+' → '+row(d,m.b.id).name);
    const left=Math.max(170,...[...d.rows.map(r=>r.name),...names,...routes].map(v=>width(v)+54));
    const w=Math.max(64,Math.ceil(560/n),...d.rows.flatMap(r=>r.type==='bus'?r.cells.map(x=>width(x)+30):[]));
    const end=y+h*d.rows.length, W=Math.max(left+w*n+38,width(d.title)*2+72), H=end+h*d.links.length+34;
    const out=[`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Consolas,monospace">`,
      pattern,`<title>${esc(d.title)}</title><rect width="100%" height="100%" fill="#101a26"/>`,
      label(28,43,d.title,'#f0f7ff',24,'start'),
      label(28,77,`A  ${d.a.at*d.step} ${d.unit}     B  ${d.b.at*d.step} ${d.unit}     Δt  ${delta(d)} ${d.unit}`,'#d5e6f7',16,'start'),
      label(28,y-19,(zh?'时间':'Time')+' ('+d.unit+')','#9db4cc',14,'start'),
      `<g transform="translate(${left} ${y-48})">${ruler(d,w,48)}</g>`];
    for(let i=0;i<=n;i++) out.push(path(`M${left+i*w} ${y}V${end}`,'#293749'));
    d.rows.forEach((r,i)=>{
      const top=y+i*h;
      out.push(path(`M20 ${top}H${left+n*w}`,'#253448'),
        label(28,top+h/2+5,r.name,colors[r.color],15,'start'),
        `<g transform="translate(${left} ${top})">${wave(r,w,h)}</g>`);
    });
    for(const k of ['a','b']){
      const p=d[k],x=left+p.at*w,col=k==='a'?'#68e6cc':'#ffbe63';
      out.push(path(`M${x} ${y}V${end}`,col,'stroke-dasharray="5 4"'),
        `<circle cx="${x}" cy="${y+(d.rows.indexOf(row(d,p.id))+.5)*h}" r="5" fill="${col}"/>`,
        label(x+(k==='a'?-9:9),y-40,k.toUpperCase(),col));
    }
    d.links.forEach((m,i)=>{
      const top=end+i*h;
      out.push(path(`M20 ${top}H${left+n*w}`,'#34465a'),
        label(28,top+25,names[i],'#dfedfa',14,'start'),label(28,top+47,routes[i],'#b5c7da',13,'start'),
        `<g transform="translate(${left} ${top})">${span(m,w,h/2)}</g>`);
      for(const k of ['a','b']){
        const x=left+m[k].at*w, sy=y+(d.rows.indexOf(row(d,m[k].id))+.5)*h;
        out.push(path(`M${x} ${sy}V${top+h/2}`,'#c8d7ea','opacity=".45" stroke-dasharray="2 5"'));
      }
    });
    return out.join('')+'</svg>';
  }
  return {colors,units,text,length,row,parse,blank,clock,sample,pin,repair,paint,edge,delta,esc,short,wave,pattern,ruler,span,svg};
})();
if(typeof module!=='undefined') module.exports=Timing;
