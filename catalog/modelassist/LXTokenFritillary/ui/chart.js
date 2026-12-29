'use strict';
const plot=$('plot'),tip=$('tip');
let selected=-1, cumulative=false, onlyStalls=false, report=null, scale;
function svg(parent,tag,attrs,caption){
  const node=document.createElementNS(svgNS,tag);
  for(const [key,v] of Object.entries(attrs))node.setAttribute(key,v);
  if(caption!==undefined)node.textContent=caption;
  parent.append(node);return node;
}
function band(){
  const layer=svg(document.querySelector('.display'),'svg',{'aria-hidden':true,viewBox:'0 0 500 180',preserveAspectRatio:'none'});
  for(let i=0;i<24;i++){
    const d='M0 '+(170+i*3)+' C180 '+(155-i*4)+' 245 '+(10+i*12)+' 360 '+(42+i*4)+' S485 '+(75-i*7)+' 540 '+(15+i*4);
    svg(layer,'path',{d,stroke:'#70f3ee','stroke-width':.8,opacity:.14,fill:'none'});
  }
}
function axisStep(max,target){
  const base=10**Math.floor(Math.log10(max/target));
  return base*[1,2,2.5,5,10].find(k=>k*base>=max/target);
}
const rateUnit=()=>t(report?.unit==='character'?'cps':'tps');
const unit=()=>t(report?.unit==='character'?'chars':'tokens');
const firstName=()=>t(report?.unit==='character'?'firstCharacter':'firstToken');
function draw(){
  const r=report;
  tip.hidden=true;plot.replaceChildren();scale=null;
  const w=plot.clientWidth,h=plot.clientHeight;
  if(!w)return;
  plot.setAttribute('viewBox','0 0 '+w+' '+h);
  const label=(x,y,caption,anchor='middle')=>svg(plot,'text',{x,y,'text-anchor':anchor},caption);
  if(!r||(!r.segments.length&&!cumulative)){
    const text=t(r?'one':'start');
    plot.setAttribute('aria-label',text);
    label(w/2,h/2,text);return;
  }
  const max=cumulative?r.total:r.peakRate;
  const dy=axisStep(max,5);
  const top=dy*Math.ceil(max/dy),ms=r.durationMs||1;
  const left=Math.max(36,10+7*Math.max(...Array.from({length:Math.round(top/dy)+1},(_,i)=>value(i*dy,5).length)));
  const right=w-18,base=h-45;
  const X=x=>left+x/ms*(right-left),Y=y=>base-y/top*(base-14);
  scale={X,Y,ms,left,right,base,w};
  plot.setAttribute('aria-label',t(cumulative?'cumulative':'speed')+', '+firstName()+' '+r.firstMs+' ms, '+t('stalls')+' '+r.stallCount);
  const defs=svg(plot,'defs',{});
  const gradient=svg(defs,'linearGradient',{id:'shade',x1:0,y1:0,x2:0,y2:1});
  const ink=cumulative?'#008365':'#0072b2';
  svg(gradient,'stop',{offset:0,'stop-color':ink,'stop-opacity':.21});
  svg(gradient,'stop',{offset:1,'stop-color':ink,'stop-opacity':.035});
  const stripes=svg(defs,'pattern',{id:'stripes',patternUnits:'userSpaceOnUse',width:7,height:7,patternTransform:'rotate(30)'});
  svg(stripes,'rect',{width:7,height:7,fill:'#fff6df'});
  svg(stripes,'path',{d:'M0 0V7',stroke:'#e69f00',opacity:.52});
  for(let i=0;i<=Math.round(top/dy);i++){
    const y=Y(i*dy);
    svg(plot,'path',{d:'M'+left+' '+y+'H'+right,stroke:i?'#dbe6ef':'#91a8bc','stroke-dasharray':i?'4 4':'none'});
    label(left-9,y+4,value(i*dy,5),'end');
  }
  const dx=axisStep(ms,Math.max(2,Math.floor((right-left)/72)));
  for(let i=0;i*dx<=ms;i++){
    const x=X(i*dx);
    svg(plot,'path',{d:'M'+x+' '+base+'v5',stroke:'#a2b7ce'});
    label(Math.min(x,w-26),base+19,value(i*dx/1000,5));
  }
  label((left+right)/2,h-3,t('time'));
  for(const s of r.segments)if(s.stall){
    const x=X(s.startMs),width=X(s.endMs)-x;
    svg(plot,'rect',{x,y:14,width,height:base-14,fill:'url(#stripes)'});
    if(width>62&&r.segments.length<150){
      const mark=label(x+width/2,31,s.elapsedMs+' ms');
      mark.style.fill='#795000';mark.style.fontWeight='600';
    }
  }
  const firstX=X(r.firstMs);
  let d=cumulative?'M'+left+' '+base+'H'+firstX+'V'+Y(r.firstCount):'M'+firstX+' '+Y(r.segments[0].rate);
  for(const s of r.segments){
    d+=cumulative?'H'+X(s.endMs)+'V'+Y(s.total):'V'+Y(s.rate)+'H'+X(s.endMs);
  }
  if(cumulative)d+='H'+X(r.durationMs);
  const endX=X(cumulative?r.durationMs:r.durationMs-r.tailMs);
  svg(plot,'path',{d:d+'L'+endX+' '+base+'H'+(cumulative?left:firstX)+'Z',fill:'url(#shade)'});
  svg(plot,'path',{d,fill:'none',stroke:ink,'stroke-linejoin':'round','stroke-width':2.5});
  svg(plot,'path',{d:'M'+firstX+' 9V'+base,stroke:'#008565','stroke-width':1.8,'stroke-dasharray':'5 4'});
  svg(plot,'circle',{cx:firstX,cy:10,r:4,fill:'#008565'});
  if(r.segments.length<80) for(const s of r.segments){
    svg(plot,'circle',{cx:X(s.endMs),cy:Y(cumulative?s.total:s.rate),r:3.1,fill:'white',stroke:ink,'stroke-width':1.8});
  }
  svg(plot,'g',{id:'probe'});
  inspect(selected);
}
function inspect(i){
  const g=$('probe');tip.hidden=true;
  if(!g||!scale)return;
  g.replaceChildren();
  const s=report?.segments[i];if(!s)return;
  const {X,Y,base,w}=scale;
  const x=X(s.startMs),end=X(s.endMs);
  svg(g,'rect',{x,y:12,width:Math.max(1,end-x),height:base-12,fill:'#4a32bf',opacity:.09});
  svg(g,'path',{d:'M'+end+' 12V'+base,stroke:'#5533b3','stroke-width':1.5,'stroke-dasharray':'3 3'});
  svg(g,'circle',{cx:end,cy:Y(cumulative?s.total:s.rate),r:5,stroke:'white','stroke-width':2,fill:'#5533b3'});
  tip.textContent='#'+(i+1)+'   '+s.startMs+' – '+s.endMs+' ms\n+'+s.delta+' '+unit()+'  ·  '+value(s.rate)+' '+rateUnit()+'\n'+t(s.stall?'stall':'gap')+'  '+s.elapsedMs+' ms';
  tip.hidden=false;
  tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,end+tip.offsetWidth+15<w?end+12:x-tip.offsetWidth-10))+'px';
  tip.style.top='20px';
}
function point(e){
  if(!scale)return -1;
  const {left,right,ms,w}=scale,box=plot.getBoundingClientRect();
  const when=((e.clientX-box.left)*w/box.width-left)/(right-left)*ms;
  return report.segments.findIndex(s=>when>=s.startMs&&when<=s.endMs);
}
plot.onpointermove=e=>inspect(point(e));
plot.onpointerleave=()=>inspect(selected);
plot.onclick=e=>{
  const i=point(e);
  if(i>=0&&onlyStalls&&!report.segments[i].stall){onlyStalls=false;table();}
  choose(i);
};
function choose(i){
  selected=selected===i?-1:i;
  document.querySelector('tr.active')?.classList.remove('active');
  const row=$('row'+selected);
  if(row){
    row.classList.add('active');
    const box=row.closest('.scroller');
    box.scrollTop+=row.getBoundingClientRect().top-box.getBoundingClientRect().top-40;
  }
  inspect(selected);
}
function table(){
  const list=report?.segments||[], body=document.querySelector('tbody');
  const rows=document.createDocumentFragment();
  $('all').textContent=t('all')+'  '+list.length;
  $('stalls').textContent=t('stalls')+'  '+(report?.stallCount||0);
  $('all').setAttribute('aria-pressed',!onlyStalls);
  $('stalls').setAttribute('aria-pressed',onlyStalls);
  $('rateHead').textContent=rateUnit();
  list.forEach((s,i)=>{
    if(onlyStalls&&!s.stall)return;
    const row=document.createElement('tr'),button=document.createElement('button');
    row.id='row'+i;if(i===selected)row.className='active';
    button.textContent=String(i+1).padStart(2,'0');
    button.setAttribute('aria-label',t('inspect')+' '+(i+1));button.onclick=()=>choose(i);
    row.insertCell().append(button);
    for(const text of [s.startMs+' – '+s.endMs,s.elapsedMs,'+'+s.delta,s.total,value(s.rate)])row.insertCell().textContent=text;
    const badge=document.createElement('span');
    badge.className=s.stall?'stalled':'';
    badge.append(icon(s.stall?'pause':'pulse'),t(s.stall?'stall':'normal'));
    row.insertCell().append(badge);rows.append(row);
  });
  body.replaceChildren(rows);
  $('none').hidden=body.children.length>0;
  $('none').textContent=t(report?list.length?'zero':'one':'start');
}
function view(){
  $('speed').setAttribute('aria-pressed',!cumulative);
  $('cumulative').setAttribute('aria-pressed',cumulative);
  $('yunit').textContent=report?(cumulative?unit():rateUnit()):'';
  draw();
}
for(const id of ['speed','cumulative'])$(id).onclick=()=>{cumulative=id==='cumulative';view();};
for(const id of ['stalls','all'])$(id).onclick=()=>{
  onlyStalls=id==='stalls';selected=-1;table();inspect(-1);document.querySelector('.scroller').scrollTop=0;
};
new ResizeObserver(draw).observe(plot);
