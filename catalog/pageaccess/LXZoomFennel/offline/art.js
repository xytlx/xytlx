// Two synthetic, deterministic test subjects. Only the drawing primitives below are used.
function makeArt(kind) {
  const canvas=document.createElement('canvas');
  canvas.width=2160;canvas.height=1200;
  const g=canvas.getContext('2d');
  let seed=231;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function line(points,color,width=1,fill=false){
    g.beginPath();
    for(const [x,y] of points)g.lineTo(x,y);
    if(fill){g.closePath();g.fillStyle=color;g.fill()}
    else{g.strokeStyle=color;g.lineWidth=width;g.stroke()}
  }
  const poly=(points,color)=>line(points,color,1,true);
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function dot(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill()}
  function gradient(y,b,colors){
    const paint=g.createLinearGradient(0,y,0,b);
    colors.forEach((c,i)=>paint.addColorStop(i/(colors.length-1),c));
    return paint;
  }
  if(kind==='chart'){
    rect(0,0,2160,1200,'#e7f8f9');
    const label=(s,x,y,font='28px monospace',c='#204149')=>{g.font=font;g.fillStyle=c;g.fillText(s,x,y)};
    label('Δh  /  m',94,105,'bold 40px monospace');
    for(let i=0;i<3;i++){
      rect(1370+208*i,74,62,7,['#156860','#9354dc','#5f6596'][i]);
      label('0'+(i+1),1450+i*208,87);
    }
    for(let i=0;i<=48;i++){
      const x=160+39*i;
      rect(x,186,1.8,812,i%4?'#cde3e4':'#acb4bd');
      if(!(i%4))label(String(i/2).padStart(2,'0'),x-16,1054);
    }
    for(let i=-4;i<=4;i++){
      const y=590-101*i;rect(160,y,1872,i===0?3:1.5,i===0?'#4c625c':'#b5bac2');label(i.toFixed(1),60,y+10);
    }
    for(let j=2;j>=0;j--){
      const a=[],color=['#156860','#9354dc','#5f6596'][j];
      for(let i=0;i<=480;i++){
        const t=i/480*Math.PI*4;
        a.push([160+i*3.9,590-(272-j*52)*Math.sin(t-j*.65)-66*Math.sin(.5*t+.7)-16*Math.sin(t*3)]);
      }
      line(a,color,7);
      a.forEach(([x,y],i)=>{if(i%20===0){dot(x,y,10,color);dot(x,y,5,'#e7f8f9')}});
    }
    label('t  /  h',1930,1136);
    return canvas;
  }
  rect(0,0,2160,1200,gradient(0,780,['#346876','#8ba7a4','#b5ccf8','#a5c0f7']));
  dot(1620,334,164,'#aff2f8');
  for(let i=0;i<110;i++){
    const x=rand()*2420-200,y=rand()*440+40,w=rand()*286+44;
    poly([[x,y],[x+w*.29,y-2],[x+w*.63,y-6-rand()*9],[x+w,y-1],[x+w*.4,y+3]],'rgba(190,244,249,'+(.06+rand()*.38)+')');
  }
  // Midpoint displacement gives each ridge the same crisp, irregular cut.
  function edge(a,b,rough=1){
    const dx=b[0]-a[0],dy=b[1]-a[1];
    if(dx*dx+dy*dy<42)return [a];
    const m=[(a[0]+b[0])/2+(rand()-.5)*dy*.18*rough,(a[1]+b[1])/2+(rand()-.5)*dx*.21*rough];
    return edge(a,m,rough).concat(edge(m,b,rough));
  }
  function crags(points,c,r=1){
    const p=points.flatMap((a,i)=>i+1<points.length?edge(a,points[i+1],r):[a]);
    poly(p,c);return p;
  }
  crags([[-50,430],[440,300],[880,545],[1210,394],[1370,471],[1520,382],[1610,441],[1890,303],[2210,482],[2200,900],[-50,900]],'#7a8db2',1.7);
  function peak(x,y,w,h,shade,lit,snow){
    const pos=([u,v])=>[x+u*w,y+v*h];
    const cut=(pts,c,r)=>crags(pts.map(pos),c,r);
    cut([[-1,1],[-.45,.47],[-.28,.37],[-.08,.08],[0,0],[.22,.26],[.35,.3],[.54,.57],[1,1]],shade);
    cut([[0,0],[.22,.26],[.35,.3],[.54,.57],[1,1],[.3,1],[.03,.39],[-.045,.3],[.014,.22],[-.027,.18]],lit);
    cut([[0,0],[-.08,.08],[-.28,.37],[-.42,.46],[-.58,.63],[-.24,.43],[-.18,.49],[-.08,.24],[-.14,.31],[-.035,.12]],'#adc0bb');
    cut([[0,0],[.22,.26],[.35,.3],[.54,.57],[.32,.425],[.38,.54],[.11,.25],[.21,.49],[.04,.21],[.04,.3],[-.024,.16]],snow);
    for(let i=0;i<90;i++){
      const side=rand()>.48?1:-1,v=rand()*.52+.1,u=rand()*v*.76*side;
      let length=rand()*.26+.035;
      const X=(rand()*.62+.28)*side*length;
      cut([[u,v],[u+X,v+length],[u+X*.24+.016,v+length*.18]],side<0?(rand()<.54?'#c3d8da66':'#0b344655'):(rand()<.47?'#dfe8fc78':'#44325a50'),1.35);
    }
  }
  peak(1320,337,620,470,'#536770','#7d9bd6','#d8e4fb');
  peak(405,284,520,520,'#38596a','#7696d5','#dbe6fc');
  peak(879,139,750,665,'#24475a','#7ca0e6','#dce7fc');
  crags([[0,369],[345,542],[604,596],[825,703],[1260,735],[1720,515],[1860,507],[2160,268],[2160,875],[0,875]],'#3a6667');
  function fir(x,y,h,c){
    const w=h*(.11+rand()*.05);
    rect(x-h*.009,y-h,h*.018,h,c);
    for(let j=1;j<=25;j++){
      const f=j/27,py=y-h+h*f,b=w*f;
      for(const s of [-1,1]){
        const dx=s*b*(.62+rand()*.53);
        poly([[x,py-h*.1],[x+dx*.53,py-h*.03],[x+dx*.42,py-h*.039],[x+dx,py+rand()*h*.036],[x+dx*.6,py+h*.013],[x+dx*.72,py+h*.034],[x,py+h*.009]],c);
      }
    }
  }
  const belt=(points,c,h)=>{
    const p=crags(points,c,.52);
    for(const [x,y] of p)if(y<830)fir(x,y+8,(.2+rand())*h,c);
  };
  belt([[-10,500],[390,654],[880,770],[1250,769],[1630,688],[2170,442],[2170,850],[-10,850]],'#1e5054',32);
  belt([[-10,582],[390,730],[810,794],[100,820],[-10,812]],'#143b41',72);
  belt([[1220,799],[1780,692],[2180,552],[2180,850],[1800,840]],'#133c42',82);
  const horizon=800;
  g.save();g.translate(0,horizon*2);g.scale(1,-1);
  g.drawImage(canvas,0,400,2160,400,0,400,2160,400);g.restore();
  rect(0,800,2160,400,gradient(800,1200,['#afc7f847','#2896964d','#032f38a6']));
  for(let i=0;i<2700;i++){
    const x=rand()*2180,y=rand()*400+800;
    rect(x,y,4+rand()*94,rand()*3,rand()<.53?'#bfd3f93a':'#022e3655');
  }
  for(let i=0;i<170;i++)rect(993+rand()*320,802+rand()*380,rand()*72,2,'#d0dffb65');
  const pine='#0b292e';
  crags([[0,963],[245,1051],[665,1131],[943,1200],[0,1200]],pine);
  crags([[1480,1200],[1910,1061],[2160,938],[2160,1200]],pine);
  for(const side of [0,1])for(let i=0;i<55;i++){
    const a=rand(),x=side?2160-a*610:a*610;
    fir(x,1010+a*190+rand()*80,(1-a)*rand()*415+30,pine);
  }
  for(const [x,y,h] of [[72,1040,794],[211,1050,584],[396,1130,337],[2112,1010,827],[1907,1100,555],[1790,1170,319]])fir(x,y,h,pine);
  for(let i=0;i<8;i++){
    const x=1185+rand()*255,y=178+rand()*102,d=rand()*15+7;
    line([[x-d,y-4],[x,y+2],[x+d*.7,y-7]],'#313e40',2.8);
  }
  for(let i=0;i<75000;i++)rect(rand()*2160,rand()*1200,rand()*3,rand()*2,rand()<.48?'#d2f8fb23':'#112d351a');
  return canvas;
}
