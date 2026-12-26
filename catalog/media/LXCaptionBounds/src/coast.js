// Original still, drawn once per output size. All coordinates are in a 900-unit tall scene.
function coast(g,w,h){
  g.save();
  g.scale(h/900,h/900);
  const W=w*900/h, horizon=545, sunX=.676*W, sunY=360;
  let seed=30641;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  function wash(top,bottom,stops){
    const grad=g.createLinearGradient(0,top,0,bottom);
    for(const [pos,color] of stops)grad.addColorStop(pos,color);
    g.fillStyle=grad;
    g.fillRect(0,top,W,bottom-top);
  }
  function poly(points,color){
    g.fillStyle=color;
    g.beginPath();
    for(const [x,y] of points)g.lineTo(x,y);
    g.closePath();
    g.fill();
  }
  function rock(points,color,rough=4){
    const path=[];
    for(let n=1;n<points.length;n++){
      const [x,y]=points[n-1], [a,b]=points[n];
      const steps=Math.max(1,Math.ceil(W*(a-x)/5));
      for(let i=0;i<steps;i++){
        const t=i/steps;
        path.push([W*(x+(a-x)*t),y+(b-y)*t+(random()-.5)*rough]);
      }
    }
    path.push([W*points.at(-1)[0],points.at(-1)[1]]);
    poly(path,color);
  }
  wash(0,550,[[0,'#253667'],[.32,'#765587'],[.57,'#d87a88'],[.84,'#ffb078'],[1,'#ffda98']]);
  const glow=g.createRadialGradient(sunX,sunY,30,sunX,sunY,540);
  glow.addColorStop(0,'#ffda92af');
  glow.addColorStop(1,'#ff9a6d00');
  g.fillStyle=glow;
  g.fillRect(0,0,W,horizon);
  for(let i=0;i<80;i++){
    const x=random()*W,y=random()*215;
    g.fillStyle='rgba(255,247,224,'+random()*.58+')';
    g.fillRect(x,y,1.65,1.65);
  }
  for(const [pos,y,span] of [[0,105,.31],[.02,169,.39],[.78,118,.28],[.83,239,.2],[.43,295,.18],[0,318,.28]]){
    const x=pos*W,d=span*W;
    for(let n=0;n<9;n++){
      const a=x+random()*d*.35, b=a+d*(.3+.65*random()),c=y+random()*25;
      poly([[a,c],[b,c-7],[a+(b-a)*.57,c-7-random()*8]],'#ffd4af24');
    }
  }
  const radius=Math.min(W*.11,115);
  g.beginPath();
  g.arc(sunX,sunY,radius,0,Math.PI*2);
  g.fillStyle='#ffedb0';
  g.fill();
  // Folds of the opposite shore.
  rock([[0,365],[.11,320],[.22,390],[.31,363],[.42,421],[.48,391],[.53,425],[.57,419],[.66,460],[.74,395],[.8,423],[.90,340],[1,387],[1,549],[0,549]],'#ac647c',6);
  rock([[0,316],[.16,412],[.22,405],[.27,445],[.32,413],[.41,466],[.45,460],[.53,490],[.62,515],[.69,492],[.77,474],[.84,430],[.88,443],[.96,360],[1,332],[1,547],[0,547]],'#754f75',5);
  rock([[0,354],[.16,460],[.25,428],[.4,508],[.44,500],[.59,544],[.78,548],[1,490],[1,550],[0,550]],'#57476c');
  rock([[.65,547],[.8,504],[.91,461],[1,407],[1,550]],'#453d62');
  wash(horizon,900,[[0,'#dc8292'],[.13,'#92618b'],[.46,'#464976'],[.76,'#202f50'],[1,'#111928']]);
  const stripe=g.createLinearGradient(0,horizon,0,855);
  stripe.addColorStop(0,'#ffdd92');
  stripe.addColorStop(1,'#f1818e08');
  for(let i=0;i<1240;i++){
    const d=random(),x=random()*W,y=horizon+d*310;
    g.fillStyle=Math.abs(x-sunX)<radius*(.25+random()*1.36)*(1-d*.6)?stripe:(random()<.5?'#222b531c':'#ffd8e326');
    g.fillRect(x,y,random()*W*(.02+.08*d),.65+random()*2.3);
  }
  // Cliff, pines and a light station.
  const x=W*.234, scale=Math.min(1,W/1020);
  function pine(cx,y,s){
    g.save();g.translate(cx,y);g.scale(s,s);
    poly([[-3,0],[0,-107],[4,0]],'#132138');
    for(let n=0;n<6;n++){
      const b=n*13-68,a=8+2.7*n;
      poly([[-a,b],[0,b-36],[a,b-4],[0,b-10]],'#17243c');
    }
    g.restore();
  }
  for(let i=0;i<31;i++){
    const k=random();
    pine(.182*k*W,430+31*k,(.35+random()*.95)*(1.3-k)*scale);
  }
  g.save();
  g.translate(x,466);
  g.scale(scale,scale);
  poly([[-25,0],[-12,-128],[13,-128],[27,0]],'#ffd39e');
  poly([[-25,0],[-12,-128],[4,-128],[1,0]],'#ad6375');
  poly([[-20,-48],[-18,-77],[18,-77],[21,-48]],'#713e57');
  poly([[-42,-16],[-42,-44],[-18,-44],[-15,-16]],'#9e5865');
  poly([[-48,-42],[-33,-59],[-15,-42]],'#292238');
  g.fillStyle='#302337';
  g.fillRect(-20,-134,40,8);
  g.fillRect(-13,-158,26,25);
  g.fillStyle='#fff6ba';
  g.fillRect(-9,-154,19,15);
  g.fillStyle='#302337';
  g.fillRect(-1,-178,2,40);
  g.fillRect(-4,-104,7,14);
  g.fillRect(-5,-31,11,21);
  poly([[-22,-157],[0,-175],[22,-157]],'#302337');
  g.restore();
  rock([[0,394],[.079,415],[.14,458],[.24,448],[.30,464],[.34,511],[.41,527],[.42,553],[.50,576],[.53,595],[0,622]],'#26304b',7);
  rock([[0,431],[.07,488],[.16,497],[.2,545],[.3,565],[.32,589],[.41,612],[.44,637],[0,655]],'#16243b',11);
  rock([[.73,661],[.81,631],[.84,605],[.92,589],[1,549],[1,671]],'#262b46',9);
  rock([[.79,703],[.9,671],[.93,628],[1,609],[1,728]],'#17233a',8);
  for(const [u,v,b] of [[.395,250,1.2],[.443,227,.92],[.472,264,.7],[.355,222,.65],[.501,201,.6]]){
    g.save();g.translate(W*u,v);g.scale(b*scale,b*scale);
    poly([[-21,-8],[-8,-6],[0,-1],[7,-7],[20,-10],[8,-4],[0,4],[-10,-4]],'#3a2a47');
    g.restore();
  }
  g.restore();
}
