'use strict';
// Three original, reproducible landscape prints. The tray and sample export use the same pixels.
function landscape(scene) {
  const canvas=document.createElement('canvas');
  const w=canvas.width=900, h=canvas.height=600, c=canvas.getContext('2d');
  let seed=749+scene*31;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const themes=[
    ['#482760','#b078f0','#bed2f9','#d7f8fb','#9e68dc','#6d3ba7','#442467','#241633'],
    ['#046086','#80c9c6','#caf6fa','#e5fbfd','#5796a5','#29637d','#103f58','#092936'],
    ['#342166','#9658c9','#bed2f9','#eafbfd','#8666a9','#603782','#36245e','#1b153e']
  ];
  const [high,mid,low,sun,...mountains]=themes[scene];
  function fade(y,dy,a,b,d){
    const g=c.createLinearGradient(0,y,0,dy);
    g.addColorStop(0,a);g.addColorStop(0.55,b);g.addColorStop(1,d);
    c.fillStyle=g;c.fillRect(0,y,w,dy-y);
  }
  function disk(x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function shape(points,color){
    c.fillStyle=color;c.beginPath();
    for(const p of points)c.lineTo(...p);
    c.closePath();c.fill();
  }
  const sx=[588,306,625][scene], sy=[225,178,163][scene];
  fade(0,386,high,mid,low);
  if(scene===2) for(let i=0;i<160;i++) disk(random()*w,random()*200,random()*1.7,sun);
  disk(sx,sy,[109,74,89][scene],sun);
  c.globalAlpha=.35;
  for(let i=0;i<32;i++){
    let x=random()*w,y=85+random()*184;
    c.fillStyle=low;c.fillRect(x,y,20+random()*180,random()*4);
  }
  c.globalAlpha=1;
  function ridge(y,amp,phase,color,base=600){
    const p=[[0,base]];
    let jitter=0;
    for(let x=0;x<=w;x+=3){
      jitter=jitter*.92+(random()-.5)*6;
      p.push([x,y+amp*(.59*Math.sin(x/135+phase)+.24*Math.sin(x/57-phase)+.1*Math.sin(x/18))+jitter]);
    }
    shape([...p,[w,base]],color);
  }
  ridge(294,101,scene?0:3,mountains[0]);
  ridge(344,86,scene?3.6:5,mountains[1]);
  fade(372,h,scene===1?'#9be1d2':low,mid,mountains[1]);
  for(let i=0;i<470;i++){
    const y=372+random()*228;
    const x=i%2?sx+(random()-.5)*(50+(y-370)*1.15):random()*w;
    c.fillStyle=i%2?sun:mountains[1];c.globalAlpha=random()*.72;
    c.fillRect(x,y,4+random()*36,1+random()*3);
  }
  c.globalAlpha=1;
  const bank=(x)=>390+100*Math.sin(x/310+scene*.9)+95*Math.sin(x/506+.1);
  const shore=[[0,h]];
  for(let x=0;x<=w;x+=4)shore.push([x,bank(x)-random()*4]);
  shape([...shore,[w,h]],mountains[2]);
  function pine(x,y,a){
    c.fillStyle=mountains[3];c.fillRect(x-a*.012,y-a,a*.024,a);
    for(let n=0;n<11;n++){
      const b=y-a+n*a*.076,r=(.038+n*.011)*a;
      shape([[x-r,b+a*.18],[x,b],[x+r,b+a*.18],[x,b+a*.15]],mountains[3]);
    }
  }
  for(let i=0;i<230;i++){
    const x=random()*w;
    pine(x,bank(x)+17,18+random()*Math.max(5,Math.abs(x-480)*.21));
  }
  ridge(588,68,scene+4,mountains[3]);
  for(let i=0;i<20;i++){
    const x=scene===1?830+random()*90:random()*149;
    pine(x,625,80+random()*240);
  }
  c.strokeStyle=mountains[3];c.lineWidth=4;
  for(let i=0;i<6;i++){
    const x=(scene===1?520:255)+random()*134,y=111+random()*99,r=6+random()*10;
    c.beginPath();c.moveTo(x-r,y-4);c.quadraticCurveTo(x-3,y-4,x,y+3);
    c.quadraticCurveTo(x+3,y-4,x+r,y-6);c.stroke();
  }
  const image=c.getImageData(0,0,w,h), pixels=image.data;
  for(let i=0;i<pixels.length;i+=4){
    const grain=(random()-.5)*17;
    pixels[i]+=grain;pixels[i+1]+=grain;pixels[i+2]+=grain;
  }
  c.putImageData(image,0,0);
  return canvas;
}
