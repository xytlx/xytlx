'use strict';

// Standalone in Node and in the offline page. Keep all user text as data.
const Orbit = (() => {
  const colors = ['#0072B2','#E69F00','#009E73','#CC79A7','#56B4E9','#D55E00','#000000','#F0E442'];
  const messages = {
    args:['Check the input fields, filter and language.','请检查输入字段、筛选条件和语言。'],
    table:['Use 1–200 rows and at most 65,536 characters.','请提供 1–200 行数据，最多 65,536 个字符。'],
    columns:['Use three columns and close all quotes.','请提供三列，并检查引号是否闭合。'],
    label:['Use a nonempty single-line name up to 48 characters.','请填写不超过 48 个字符的非空单行名称。'],
    amount:['Enter a positive decimal up to 1,000,000,000 with at most six decimal places.','请输入大于零且不超过 10 亿的数值，最多六位小数。'],
    nodes:['Use at most 32 different node names.','不同节点名称不能超过 32 个。'],
    node:['The selected node is absent from the table.','表中没有选中的节点。']
  };
  function fail(code,zh,row) {
    const e=new Error((row ? (zh?'第 '+row+' 行 · ':'Row '+row+' · '):'')+messages[code][+zh]);
    e.code=code; e.row=row;
    throw e;
  }
  function xml(s) {
    return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  }
  function cell(s) {
    return '"'+String(s).replace(/"/g,'""')+'"';
  }
  function safeCell(s) {
    return cell(/^[\s\u200B-\u200F]*[=+\-@＝＋－＠]/u.test(s) ? "'"+s : s);
  }
  function splitLine(line,sep,zh,num) {
    const fields=[];
    let part='',quoted=false,closed=false;
    for(let i=0;i<line.length;i++) {
      const c=line[i];
      if(quoted) {
        if(c!=='"') part+=c;
        else if(line[i+1]==='"') {part+=c;i++}
        else {quoted=false;closed=true}
      } else if(c===sep) {
        fields.push(part);part='';closed=false;
      } else if(c==='"' && !part && !closed) quoted=true;
      else if(closed || c==='"') fail('columns',zh,num);
      else part+=c;
    }
    fields.push(part);
    if(quoted || fields.length!==3) fail('columns',zh,num);
    return fields;
  }
  function header(fields) {
    return [/^(source|from|来源|源节点|源)$/i,/^(target|to|destination|去向|目标|目标节点)$/i,
      /^(value|amount|weight|flow|量值|值|数值|流量|权重)$/i].every((r,i)=>r.test(fields[i].trim()));
  }
  function validName(s) {
    return typeof s==='string' && !!s.trim() && [...s].length<=48 &&
      !/[\p{Cc}\p{Cs}\u2028\u2029\u202a-\u202e\u2066-\u2069\ufffe\uffff]/u.test(s);
  }
  function validNumber(n) {
    return typeof n==='number' && n>=0 && n<=1e9 && /^\d+(\.\d{1,6})?$/.test(String(n));
  }
  function rows(args,zh) {
    const lines=[];
    if('text' in args) {
      if(typeof args.text!=='string' || args.text.length>65536) fail('table',zh);
      let sep,first=true;
      for(const [i,line] of args.text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).entries()) {
        if(!line.trim()) continue;
        sep??=line.includes('\t')?'\t':',';
        const fields=splitLine(line,sep,zh,i+1);
        if(first && header(fields)){first=false;continue}
        first=false;
        const raw=fields[2].trim();
        if(!/^\+?(?:\d+(?:\.\d{0,6})?|\.\d{1,6})$/.test(raw)) fail('amount',zh,i+1);
        lines.push([{source:fields[0],target:fields[1],value:Number(raw)},i+1]);
      }
    } else {
      if(!Array.isArray(args.edges)||args.edges.length>200) fail('table',zh);
      args.edges.forEach((e,i)=>lines.push([e,i+1]));
    }
    if(!lines.length || lines.length>200) fail('table',zh);
    const reach=new Map(), counts=new Map();
    const edges=lines.map(([e,row],index)=>{
      if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).some(k=>!['source','target','value'].includes(k))) fail('columns',zh,row);
      const {source,target,value}=e;
      for(const name of [source,target]) {
        if(!validName(name)) fail('label',zh,row);
        if(!reach.has(name)) reach.set(name,new Set());
        if(reach.size>32) fail('nodes',zh,row);
      }
      if(!validNumber(value)||!value) fail('amount',zh,row);
      reach.get(source).add(target);
      const key=source+'\0'+target;
      counts.set(key,(counts.get(key)||0)+1);
      return {id:index+1,source,target,value};
    });
    // Transitive closure on the complete table, before applying any filter.
    for(const [k,next] of reach) for(const set of reach.values()) if(set.has(k)) for(const n of next) set.add(n);
    const names=[...reach.keys()];
    for(const e of edges) {
      e.loop=e.source===e.target;
      e.repeat=counts.get(e.source+'\0'+e.target)>1;
      e.feedback=!e.loop && reach.get(e.target).has(e.source);
      e.color=colors[names.indexOf(e.source)%colors.length];
    }
    return {edges,names};
  }
  function decimal(n) {
    const str=String(n<0n?-n:n).padStart(7,'0');
    return (n<0n?'-':'')+str.slice(0,-6)+(('.'+str.slice(-6)).replace(/0+$/,'').replace(/\.$/,''));
  }
  function flow(args) {
    const zh=args?.language==='zh-CN';
    if(!args || typeof args!=='object' || Array.isArray(args) ||
       Object.keys(args).some(k=>!['language','edges','text','mode','minimum','node','rotation'].includes(k)) ||
       ('text' in args)===('edges' in args)) fail('args',zh);
    const {language='en',minimum=0,rotation=0,mode='all',node}=args;
    if(!['en','zh-CN'].includes(language)||!validNumber(minimum)||
       !Number.isInteger(rotation)||Math.abs(rotation)>360||
       !['all','feedback','repeat','loop'].includes(mode)) fail('args',zh);
    const data=rows(args,zh);
    if(node!==undefined && !data.names.includes(node)) fail('node',zh);
    const edges=data.edges.filter(e=>e.value>=minimum && (mode==='all'||e[mode]) &&
      (node===undefined||e.source===node||e.target===node));
    const sums=new Map(data.names.map(name=>[name,{input:0n,output:0n}]));
    let total=0n;
    for(const e of edges) {
      const x=BigInt(Math.round(e.value*1e6));
      sums.get(e.source).output+=x;sums.get(e.target).input+=x;total+=x;
    }
    const nodes=[];
    const lines=[zh?'节点,流入,流出,净流量,状态':'Node,Inflow,Outflow,Net,Status'];
    for(const [name,{input,output}] of sums) {
      if(input+output===0n) continue;
      const net=input-output;
      const status=net===0n?(zh?'平衡':'Balanced'):net>0n?(zh?'净流入':'Net inflow'):(zh?'净流出':'Net outflow');
      const exact=[input,output,net].map(decimal);
      nodes.push({name,input:+exact[0],output:+exact[1],net:+exact[2],exact,status,color:colors[data.names.indexOf(name)%colors.length]});
      lines.push([safeCell(name),...exact,status].join(','));
    }
    return {edges,nodes,total:+decimal(total),totalExact:decimal(total),csv:lines.join('\r\n')+'\r\n',
      svg:diagram(nodes,edges,rotation,zh)};
  }

  function diagram(nodes,edges,rotation,zh) {
    const title=zh?'循环流量图':'Circular flow diagram';
    const parts=['<svg xmlns="http://www.w3.org/2000/svg" width="900" height="628" viewBox="0 0 900 628" role="img" aria-label="'+title+'" font-family="Segoe UI, Microsoft YaHei, sans-serif"><title>'+title+'</title>'];
    const tau=2*Math.PI, r=225, gap=.046, seam=Math.min(.013,.8/edges.length);
    const round=x=>+x.toFixed(8);
    const xy=(a,d)=>[round(450+Math.cos(a)*d),round(314+Math.sin(a)*d)];
    const point=(a,d)=>xy(a,d).join(' ');
    const available=tau-gap*nodes.length-seam*2*edges.length;
    const unit=Math.min(available/(2*edges.reduce((s,e)=>s+e.value,0)),1.25/Math.max(1e-6,...edges.map(e=>e.value)));
    const slots=new Map(edges.map(e=>[e.id,{}]));
    const spare=(available-2*edges.reduce((s,e)=>s+e.value*unit,0))/Math.max(1,nodes.length);
    const labels=[];
    let start=-Math.PI/2+rotation*tau/360+gap/2;
    const rim=[];
    for(const [i,node] of nodes.entries()) {
      const ports=[];
      for(const e of edges) for(const side of ['source','target']) if(e[side]===node.name) ports.push({e,side});
      let cursor=start+spare/2;
      for(const {e,side} of ports) {
        const width=e.value*unit;
        slots.get(e.id)[side]=cursor+(seam+width)/2;
        cursor+=seam+width;
      }
      const end=cursor+spare/2, mid=(start+end)/2;
      const hint=xml(node.name)+' · '+node.status+' '+node.exact[2];
      const arc='M '+point(start,242)+' A 242 242 0 '+(end-start>Math.PI?1:0)+' 1 '+point(end,242);
      rim.push('<g data-node="'+i+'"><title>'+hint+'</title><path fill="none" stroke="'+node.color+'" stroke-width="22" d="'+arc+'"/>');
      const ticks=Math.max(1,Math.round((end-start)*21));
      let marks='';
      for(let t=0;t<=ticks;t++){
        const a=start+(end-start)*t/ticks;
        marks+='M'+point(a,258)+'L'+point(a,t%5?263:269);
      }
      rim.push('<path stroke="#8195ae" stroke-width="1.2" d="'+marks+'"/></g>');
      labels.push({i,node,mid,side:Math.cos(mid)>=0?1:-1,y:xy(mid,286)[1]});
      start=end+gap;
    }
    for(const e of [...edges].sort((a,b)=>b.value-a.value)) {
      const {source:a,target:b}=slots.get(e.id);
      const half=e.value*unit/2;
      const dr=Math.min(25,Math.max(5,half*r*.65));
      const bend=e.loop?44:Math.min(120,32+82*Math.abs(Math.cos((b-a)/2)));
      const curve=(s,t,d)=>' C '+point(s,bend)+' '+point(t,bend)+' '+point(t,d);
      // The two endpoints occupy separate slots even on the same node.
      const d='M '+point(a-half,r)+' A '+r+' '+r+' 0 0 1 '+point(a+half,r)+
        curve(a+half,b-half,r-dr)+' L '+point(b,r+3)+' L '+point(b+half,r-dr)+
        curve(b+half,a-half,r)+' Z';
      const hint=xml(e.source)+' → '+xml(e.target)+' · '+e.value;
      parts.push('<path data-edge="'+e.id+'" fill="'+e.color+'" fill-opacity="0.71" stroke="'+e.color+'" stroke-width="0.75" d="'+d+'"><title>'+hint+'</title></path>');
    }
    parts.push(...rim);
    for(const side of [-1,1]) {
      const group=labels.filter(l=>l.side===side).sort((a,b)=>a.y-b.y);
      const step=Math.min(49,562/Math.max(1,group.length-1));
      let last=-100;
      group.forEach(({i,node,mid,y},j)=>{
        const y2=Math.min(590-step*(group.length-1-j),Math.max(37,y,last+step));
        last=y2;
        const [x0,y0]=xy(mid,270);
        const x=450+side*Math.max(154,Math.abs(x0-450)+37);
        const anchor=side===1?'start':'end';
        const short=(s,max)=>{let width=0,out='';for(const ch of s){width+=ch.codePointAt(0)>255?1:.59;if(width>max)return out+'…';out+=ch}return out};
        const text=short(node.name,Math.min(16,(Math.min(x,900-x)-22)/19));
        const net=(node.net>0?'+':'')+node.exact[2];
        parts.push('<g data-node="'+i+'"><title>'+xml(node.name)+' · '+node.status+' '+net+'</title>'+
          '<path d="M'+x0+' '+y0+' L'+(x-side*19)+' '+y2+' H'+(x-side*8)+'" fill="none" stroke="#7c93a9" stroke-width="1.4"/>'+
          '<circle cx="'+x0+'" cy="'+y0+'" r="3.5" fill="'+node.color+'"/>'+
          '<text xml:space="preserve" x="'+x+'" y="'+(y2+(step<42?6:-1))+'" text-anchor="'+anchor+'" font-weight="650" font-size="19" fill="#102947">'+xml(text)+'</text>'+
          (step<42?'':'<text x="'+x+'" y="'+(y2+21)+'" text-anchor="'+anchor+'" font-size="16" fill="#445c78">'+(zh?'净值 ':'Net ')+(net.length>13?node.net.toExponential(3):net)+'</text>')+'</g>');
      });
    }
    return parts.join('')+'</svg>';
  }
  return {flow,xml,cell,messages};
})();
if(typeof module!=='undefined') module.exports=Orbit;
