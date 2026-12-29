'use strict';
const esc=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'\ufffd')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const shorten=(s,n=18)=>Array.from(s).length>n?Array.from(s).slice(0,n-1).join('')+'…':s;
const fmt=x=>x==null?'—':String(Number(x.toPrecision(6)));
function scale(values){
  let lo=Math.min(...values),hi=Math.max(...values);
  if(lo===hi){const pad=Math.abs(lo)*.2||1;lo-=pad;hi+=pad;}
  const raw=(hi-lo)/6, mag=10**Math.floor(Math.log10(raw));
  const step=[1,2,2.5,5,10].find(d=>d*mag>=raw)*mag;
  // For a very narrow range relative to the offset, use exact endpoints.
  if(!Number.isFinite(step)||Math.abs(lo/step)>1e12)return {lo,hi,ticks:[lo,hi]};
  const first=Math.floor(lo/step),last=Math.ceil(hi/step);
  const ticks=Array.from({length:last-first+1},(_,i)=>Number(((first+i)*step).toPrecision(14)));
  return {lo:ticks[0],hi:ticks.at(-1),ticks};
}
function plotFor(r,lang,t,metric,sample){
  const w=1220, line=55, bottom=48+line*r.groups.length, h=bottom+41;
  const left=192,right=925;
  const all=r.groups.filter(g=>g.n).flatMap(g=>[g.low,g.high]).concat(r.outliers.map(o=>o.value));
  const {lo,hi,ticks}=scale(all);
  const x=v=>left+(right-left)*((v-lo)/(hi-lo));
  const ink='#1d352f',dim='#52655f',grid='#d9e1da';
  const attr='font-family="Segoe UI, Arial, sans-serif"';
  const txt=(X,Y,v,size=14,weight=400,fill=dim,align='start',extra='')=>
    '<text x="'+X+'" y="'+Y+'" text-anchor="'+align+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+fill+'" '+extra+'>'+esc(v)+'</text>';
  const rule=(a,b,c,d,color=grid,stroke=1,dash='')=>
    '<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="'+color+'" stroke-width="'+stroke+'" '+dash+'/>';
  const unit=r.unit?' ('+r.unit+')':'';
  const title=(sample?t('sample')+' · ':'')+metric+unit+' · '+t('plot');
  const description=t('algorithm')+'. '+r.groups.map(g=>g.name+' · '+t('count')+' '+g.n+' · '+
    [t('low'),'Q1',t('median'),'Q3',t('high'),t('outliers')].map((k,i)=>k+' '+([g.low,g.q1,g.median,g.q3,g.high,g.outlierCount][i]??'—')).join(', ')).join('. ');
  let art='<rect width="100%" height="100%" fill="#ffffff"/>';
  art+=txt(25,29,t('group'),13,600)+txt(left,29,shorten(metric+unit,48),13,600);
  const cols=[1020,1111,1192];
  [t('count'),t('median'),t('iqr')].forEach((k,i)=>{art+=txt(cols[i],29,k,13,600,dim,'end');});
  art+=rule(24,45,w-24,45)+rule(958,45,958,bottom);
  const labels=ticks.map(fmt);
  const precise=new Set(labels).size!==labels.length;
  const show=precise||labels.some(s=>s.length>10)?[ticks[0],ticks.at(-1)]:ticks;
  for(const v of ticks){
    art+=rule(x(v),46,x(v),bottom,grid,1,'stroke-dasharray="3 4"');
    if(show.includes(v))art+=txt(x(v),bottom+24,precise?String(v):fmt(v),13,400,dim,'middle');
  }
  const dots=[];
  const colors=[['#0072b2','#a5d5ef'],['#d55e00','#ffcf96']];
  r.groups.forEach((g,i)=>{
    const y=48+i*line+line/2, [color,fill]=colors[i%2];
    if(i)art+=rule(24,48+i*line,w-24,48+i*line,'#ecefe9');
    art+='<g><title>'+esc(g.name)+'</title>';
    const chars=/[^\x00-\x7F]/.test(g.name)?9:16;
    art+=txt(25,y+5,shorten(g.name,chars),15,600,ink);
    [g.n,g.median,g.iqr].forEach((v,j)=>{
      const n=fmt(v);
      art+=txt(cols[j],y+5,n,n.length>8?11:15,j===1?650:400,ink,'end','font-family="Consolas, monospace"');
    });
    if(g.n){
      art+=rule(x(g.low),y,x(g.high),y,color,1.9);
      for(const v of [g.low,g.high])art+=rule(x(v),y-8,x(v),y+8,color,2);
      art+='<rect x="'+x(g.q1)+'" y="'+(y-12)+'" width="'+Math.max(.5,x(g.q3)-x(g.q1))+'" height="24" fill="'+fill+'" stroke="'+color+'" stroke-width="1.8" rx="3"/>';
      art+=rule(x(g.median),y-12,x(g.median),y+12,color,3.3);
      let last=-Infinity;
      r.outliers.forEach((o,j)=>{
        if(o.group!==g.name)return;
        const px=x(o.value);
        art+='<circle cx="'+px+'" cy="'+y+'" r="5.1" stroke="#762a83" stroke-width="2.4" fill="#ffffff"/>';
        // The evidence table and next/previous controls keep coincident samples reachable.
        if(px-last>=24){
          dots.push('<button class="point" data-index="'+j+'" style="left:'+100*px/w+'%;top:'+100*y/h+'%" aria-label="'+
            esc(t('point')+' · '+o.group+' · '+o.id+' · '+o.value+unit+' · '+t('row')+' '+o.row)+'" title="'+esc((o.id||'#'+o.row)+' · '+o.value+unit)+'"></button>');
          last=px;
        }
      });
    }
    art+='</g>';
  });
  art+=rule(left,bottom,right,bottom,'#a9b9ad');
  const open='<svg xmlns="http://www.w3.org/2000/svg" xml:lang="'+lang+'" '+attr+' viewBox="0 0 '+w+' ';
  const live=open+h+'" role="img" aria-labelledby="chartTitle chartDesc"><title id="chartTitle">'+esc(title)+'</title><desc id="chartDesc">'+esc(description)+'</desc>'+art+'</svg>'+dots.join('');
  const svg=open+(h+70)+'" width="'+w+'" height="'+(h+70)+'" role="img" aria-labelledby="title desc"><title id="title">'+esc(title)+'</title><desc id="desc">'+
    esc(description)+'</desc><rect width="100%" height="100%" fill="#ffffff"/>'+txt(24,28,shorten(title,90),20,600,ink)+
    txt(24,51,t('algorithm')+' · '+t('legendText'),14)+'<g transform="translate(0,70)">'+art+'</g></svg>';
  return {live,svg};
}
function summaryCsv(r,t,sample){
  const cell=x=>{
    let v=String(x??'');
    if(typeof x==='string'&&/^\s*[=+\-@\t\r\n＝＋－＠]/.test(v))v="'"+v;
    return '"'+v.replaceAll('"','""')+'"';
  };
  const keys=['origin','group','metric','unit','count','low','Q1','median','Q3','high','iqr','lower','upper','outliers','notes'];
  return '\uFEFF'+[keys.map(k=>k.startsWith('Q')?k:t(k)),...r.groups.map(g=>[
    t(sample?'sample':'local'),g.name,r.metric,r.unit,g.n,g.low,g.q1,g.median,g.q3,g.high,g.iqr,g.lower,g.upper,g.outlierCount,flags(g,t)
  ])].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
function flags(g,t){
  if(!g.n)return t('none');
  return ['small','ties','constant'].filter(k=>g[k]).map(t).join(' · ')||'—';
}
