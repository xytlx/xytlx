'use strict';
// Original coastal studies, drawn offline. Each study becomes a real JPEG
// with an IFD0, then takes the same import path as a user's photo.
function printStudy(scene) {
  const canvas=document.createElement('canvas');
  const W=1280,H=800;
  canvas.width=W; canvas.height=H;
  const g=canvas.getContext('2d');
  let seed=6237+scene*410;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function disk(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
  function poly(c,...pts){
    g.beginPath();g.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
    g.closePath();g.fillStyle=c;g.fill();
  }
  function line(c,w,...pts){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);g.stroke();
  }
  function grad(top,bottom,y=0,end=H){
    const fill=g.createLinearGradient(0,y,0,end);fill.addColorStop(0,top);fill.addColorStop(1,bottom);return fill;
  }
  const [sky,haze,sea,deep,sun]=[
    ['#5c949f','#ccdcfa','#589392','#15485b','#d2f8fb'],
    ['#8e67bc','#bed2f9','#9468c6','#392d43','#c7f6fa'],
    ['#6699a7','#dee8fb','#70a6a1','#1a4049','#e6fbfd'],
    ['#112638','#597f96','#30536b','#102538','#b4f2f8']
  ][scene];
  const Y=475,sx=[894,416,704,810][scene],sy=[234,319,181,171][scene];
  rect(0,0,W,Y,grad(sky,haze,0,Y));disk(sx,sy,scene===1?123:86,sun);
  if(scene===3) for(let i=0;i<160;i++)disk(rand()*W,rand()*350,rand()*1.8,'#ebf1f8b0');
  for(let i=0;i<19;i++){
    const x=rand()*1550-160,y=40+rand()*405,w=80+rand()*320;
    for(let j=0;j<48;j++) {
      const z=rand();rect(x+w*z-w*.3,y-rand()*z*29,rand()*w*.48,rand()*6,sun+'18');
    }
  }
  function ridge(y,scale,col,drift=0){
    const a=rand()*8;
    g.beginPath();g.moveTo(0,H);let s=0;
    for(let x=0;x<=W+2;x+=2){
      s=s*.96+(rand()-.5)*scale*.10;
      g.lineTo(x,y+s+scale*(Math.sin(a+x*.006)*.46+Math.sin(x*.018+a*3)*.18+Math.sin(x*.034)*.08)+drift*x/W);
    }
    g.lineTo(W,H);g.fillStyle=col;g.fill();
  }
  const high=scene===2;
  ridge(high?273:426,high?175:72,deep+'44',40);
  ridge(high?354:459,high?90:62,deep+'66',-32);
  rect(0,Y,W,H-Y,grad(sea,deep,Y,H));
  for(let i=0;i<4100;i++){
    const t=rand(),x=rand()*W,y=Y+t*(H-Y),w=(.1+rand())*(12+t*80);
    rect(x,y,w,rand()*2.7,Math.abs(x-sx)<rand()*(65+160*t)?sun+'b9':(i%3?sun+'39':deep+'52'));
  }
  function fir(x,y,h,c){
    rect(x-h*.018,y-h,h*.035,h,c);
    for(let t=0;t<16;t++){
      const j=t/16,w=h*(.025+j*.17)*(.7+rand()*.5);
      poly(c,x,y-h+j*h*.78,x-w,y-h+(j+.21)*h*.8,x+w,y-h+(j+.25)*h*.8);
    }
  }
  if(scene===0 || scene===3) {
    // Rock strata, a narrow path and the keeper's house.
    const edge=(x)=>391+Math.cos(x*.012)*14+Math.max(0,x-463)*.73+Math.sin(x*.065)*5;
    for(let x=0;x<1040;x+=2) {
      const y=edge(x)+rand()*10;
      rect(x,y,3,H-y,'#233944');
      if(x%16===0){
        const d=25+rand()*94;
        poly('#445153',x,y,x+24,y+7,x-d+16,y+230,x-d-20,y+285);
        poly('#172d36',x,y+9,x+14,y+13,x-d+10,y+222);
      }
    }
    for(let i=0;i<1700;i++){
      const x=rand()*832,y=edge(x)+rand()**2*190;
      rect(x,y,rand()*22,rand()*7,['#182e38','#5b6878','#7793cd','#455455'][i%4]);
    }
    for(let x=0;x<670;x+=2) rect(x,edge(x)-rand()*6,3,10+rand()*24,scene===3?'#1c373f':'#4a70be');
    const white=scene===3?'#b7c9c9':'#d7f8fb',red=scene===3?'#8249c3':'#8e49dd';
    rect(205,337,169,44,white);poly(red,184,340,217,307,363,307,389,340);
    poly('#654090',205,337,243,311,257,337,257,381,205,381);
    for(let i=0;i<3;i++)rect(274+32*i,350,13,20,'#203845');
    poly(white,356,194,414,194,437,386,337,386);
    poly('#8a9fc9',356,194,377,194,372,386,337,386);
    poly(red,350,255,422,255,427,298,346,298);
    poly('#7136b4',350,255,375,255,374,298,346,298);
    rect(393,215,9,19,'#203944');rect(392,318,10,20,'#193541');rect(387,353,20,33,'#193541');
    rect(343,182,84,13,'#213842');rect(359,137,52,45,'#263943');
    rect(365,142,40,34,'#b6ccf8');rect(375,142,4,34,'#353536');rect(395,142,4,34,'#353536');
    poly(red,349,137,385,110,422,137);rect(383,96,4,20,'#223a43');
    for(let x=343;x<=427;x+=12)rect(x,163,3,22,'#223a43');
    rect(343,162,85,3,'#223a43');
    if(scene===3)poly('#c1f5f951',391,161,1280,108,1280,288);
    for(let i=0;i<74;i++){const x=rand()*175;fir(x,edge(x)+10,35+rand()*120,'#273c3e')}
  }
  if(scene===1) {
    poly('#342c38',742,609,950,609,915,635,778,635);
    poly('#dde8fc',848,340,848,595,721,595);poly('#ccdcfa',860,385,860,595,948,595);
    line('#2e3641',5,854,325,854,610);
  }
  if(high) for(let i=0;i<520;i++) {
    const x=rand()*W;fir(x,502+Math.sin(x*.009)*13,20+rand()*(48+Math.abs(640-x)*.26),'#1d4149');
  }
  for(let i=0;i<8;i++){
    const x=556+rand()*480,y=150+rand()*202,s=rand()*16+8;
    line('#283944',3,x-s,y-4,x-s*.5,y-4,x,y,x+s*.5,y-s*.43,x+s,y-s*.48);
  }
  ridge(641,67,'#172e33',169);
  if(high) for(let i=0;i<25;i++) {let x=rand()*350;fir(x,H,100+rand()*463,'#132e34')}
  for(let i=0;i<1850;i++){
    const x=rand()*W,y=625+177*x/W+rand()*230,h=rand()*87;
    line(i%3?'#3f5240':'#6483c1',2,x,y,x+16,y-h);
    if(i%4===0)disk(x+16,y-h,rand()*6+2,scene===3?'#718b9e':(i%3?'#5e8ff0':'#bbd0f9'));
  }
  const pixels=g.getImageData(0,0,W,H);
  for(let i=0;i<pixels.data.length;i+=4) {
    const d=(rand()+rand()-1)*28;
    for(let j=0;j<3;j++)pixels.data[i+j]+=d;
  }
  g.putImageData(pixels,0,0);
  const img=Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.88).split(',')[1]),c=>c.charCodeAt(0));
  const names=['headland','last-sail','pine-lake','night-watch'];
  const captions=[
    'A red and white lighthouse stands on a rocky headland above the sea. Birds circle in the evening light.',
    'A single sailboat crosses the water as the sun sets behind distant hills.',
    'A line of pines borders a mountain lake.', ''
  ];
  const texts=scene===0?[captions[scene],'红白相间的灯塔立在海岬上，几只鸟飞过橙色的天空。']:captions[scene]?[captions[scene]]:[];
  const values=texts.map((s,i)=>i?new Uint8Array(new Uint16Array((s+'\0').split('').map(c=>c.charCodeAt(0))).buffer):new TextEncoder().encode(s+'\0'));
  const start=14+12*values.length, total=start+values.reduce((a,b)=>a+b.length,0);
  const data=new Uint8Array(12+total);
  data.set([255,216,255,225,(total+8)>>8,(total+8)&255,69,120,105,102,0,0,73,73,42,0,8,0,0,0,values.length]);
  const v=new DataView(data.buffer,12);
  let pos=start;
  values.forEach((b,i)=>{
    const n=10+12*i;
    v.setUint16(n,i?0x9c9c:270,true);v.setUint16(n+2,i?1:2,true);
    v.setUint32(n+4,b.length,true);v.setUint32(n+8,pos,true);
    data.set(b,12+pos);pos+=b.length;
  });
  return new File([data,img.subarray(2)],names[scene]+'.jpg',{type:'image/jpeg'});
}
