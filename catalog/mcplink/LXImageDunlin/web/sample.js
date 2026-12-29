// Five original landscapes. The resulting image blocks traverse the normal import path.
function sampleResult() {
  const w=1200,h=700;
  const palette=[
    ['#151859','#4646ac','#b383f2','#b4f5ff','#675dcd','#393ba2','#202567','#0c1641','#070f2b'],
    ['#021737','#005697','#19c6ca','#bfffe9','#2ca2ae','#0c758d','#074864','#052946','#001937'],
    ['#282062','#8152c5','#d1a4ff','#fbf5ff','#9354c3','#513998','#292568','#180e45','#0e1030'],
    ['#062a61','#1887c8','#86dcfe','#edffff','#4a9aca','#205599','#143871','#0e2254','#071530'],
    ['#071d3d','#135973','#2cae9c','#acffdb','#298b8c','#176771','#0b3f52','#0c2d44','#01142a']
  ];
  function landscape(k) {
    let seed=9048+482*k;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    const g=c.getContext('2d'), p=palette[k];
    const horizon=480, mx=[755,410,590,838,325][k], my=[228,172,265,175,235][k];
    function fade(top,bottom,...colors) {
      const f=g.createLinearGradient(0,top,0,bottom);
      colors.forEach((x,i)=>f.addColorStop(i/(colors.length-1),x));return f;
    }
    function disk(x,y,r,fill) {
      g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
    function shape(points,fill) {
      g.fillStyle=fill;g.beginPath();
      for(const [x,y] of points) g.lineTo(x,y);
      g.closePath();g.fill();
    }
    g.fillStyle=fade(0,horizon,p[0],p[1],p[2],p[3]);g.fillRect(0,0,w,h);
    for(let j=0;j<630;j++) {
      const x=rand()*w,y=rand()*345,r=.25+rand()**4*1.65;
      disk(x,y,r,'#effffff0');
      if (r>1.8) {
        shape([[x-6,y],[x,y-1],[x+6,y],[x,y+1]],'#ffffffad');
        shape([[x,y-8],[x-1,y],[x,y+8],[x+1,y]],'#ffffffc7');
      }
    }
    const glow=g.createRadialGradient(mx,my,60,mx,my,355);
    glow.addColorStop(0,p[3]+'85');glow.addColorStop(1,p[3]+'00');
    disk(mx,my,355,glow);
    const radius=[106,69,160,83,115][k];
    disk(mx,my,radius,fade(my-radius,my+radius,'white',p[3]));
    if(k===1||k===4) {
      for(let i=0;i<510;i++){
        const y=125+Math.sin(i/90)*64;
        g.fillStyle=fade(y-180,y,'#50ffdf00','#4bffe347');
        g.fillRect(i*2,y-180,2,180);
      }
    }
    for (let i=0;i<23;i++) {
      const x=rand()*w,y=110+rand()*220,dx=rand()*220;
      shape([[x,y],[x+dx*.6,y-4],[x+dx,y],[x+dx*.7,y+2]],'#cffaff45');
    }
    function tree(x,y,t,color) {
      shape([[x-t*.24,y],[x-t*.1,y-t*.32],[x-t*.18,y-t*.3],[x-t*.075,y-t*.58],[x-t*.115,y-t*.56],[x,y-t],[x+t*.12,y-t*.54],[x+t*.072,y-t*.57],[x+t*.19,y-t*.27],[x+t*.12,y-t*.31],[x+t*.23,y]],color);
    }
    function ridge(points,color,forest) {
      const rocks=[];
      function split(x,y,u,v,rough) {
        if(u-x<3) { rocks.push([x,y]);return; }
        const mid=(y+v)/2+(rand()-.5)*rough;
        split(x,y,(x+u)/2,mid,rough*.61);split((x+u)/2,mid,u,v,rough*.61);
      }
      for(let i=1;i<points.length;i++) split(...points[i-1],...points[i],forest?14:42);
      rocks.push(points.at(-1));
      shape([...rocks,[w,h],[0,h]],color);
      if(forest) for(const [x,y] of rocks) if(rand()<.65) tree(x,y+5,(6+rand()*forest)*(1.15-Math.min(1,y/horizon)*.7),color);
    }
    for(let layer=0;layer<3;layer++) {
      const pts=[];
      for(let j=0;j<=12;j++) {
        const x=j*100, slope=Math.abs(mx-x)/w;
        pts.push([x,315+layer*63-slope*190+(rand()-.5)*(layer===0?155:90)]);
      }
      ridge(pts,fade(180,horizon,p[4+layer],p[4+layer]+'ca'),layer===2?26:0);
    }
    ridge([[0,220],[150,323],[225,338],[469,461],[690,487],[875,461],[1045,388],[1200,311]],p[7],57);
    g.fillStyle=fade(horizon,h,p[3],p[4],p[6]);g.fillRect(0,horizon,w,h-horizon);
    for (let i=0;i<1450;i++) {
      const y=rand()*(h-horizon),x=rand()*w;
      g.fillStyle=i%2?p[7]+'4c':p[3]+'46';
      g.fillRect(x,horizon+y,rand()*(35+y*.32),.5+rand()*1.55);
      if (i%6===0) {
        g.fillStyle='#ffffffa3';g.fillRect(mx+(rand()-.5)*(100+y*.74),horizon+y,rand()*48,rand()*2);
      }
    }
    const boat=mx-95;
    shape([[boat,557],[boat+60,557],[boat+50,564],[boat+9,564]],p[8]);
    shape([[boat+28,488],[boat+28,554],[boat-1,554]],'#f0ffff');
    shape([[boat+32,505],[boat+32,554],[boat+54,554]],p[7]);
    ridge([[0,410],[120,542],[315,589],[440,650],[670,709],[867,690],[1085,561],[1200,513]],p[8],42);
    for(let i=0;i<85;i++){
      const x=rand()**2*290,t=rand()*185+25;
      tree(x,504+x*.55,t,p[8]);tree(w-x,565+x*.56,t*.82,p[8]);
    }
    for(let i=0;i<6;i++){
      const x=mx-260+i*29, y=160-Math.sin(i*.67)*26+rand()*15;
      shape([[x-13,y-5],[x-4,y-4],[x,y],[x+6,y-6],[x+13,y-7],[x+6,y-3],[x,y+4]],p[7]);
    }
    const mimeType=['image/png','image/jpeg','image/webp','image/png','image/jpeg'][k];
    const url=c.toDataURL(mimeType,.93);
    return {type:'image',mimeType:url.slice(5,url.indexOf(';')),data:url.split(',')[1]};
  }
  const images=palette.map((_,i)=>landscape(i));
  return [[{type:'text',text:'01'},...images.slice(0,2)],images.slice(2,3),images.slice(3)]
    .map((content,i)=>JSON.stringify({jsonrpc:'2.0',id:i+1,result:{content}})).join('\n');
}
