function sampleSet() {
  // Original landscape studies. Coordinates are on a 1080 x 720 artboard.
  const titles = ['Glass Harbor','High Divide','Polar Veil','Tidal Lines','Evergreen','Dune Study','Blue Hour','Cloud Atlas'];
  return titles.map((name,k)=>{
    const image=document.createElement('canvas'), w=image.width=1080,h=image.height=720;
    const c=image.getContext('2d',{willReadFrequently:true});
    let seed=4441+257*k;
    const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const {sin,cos,PI}=Math;
    function wash(colors,y=0,end=h,x=0) {
      const grad=c.createLinearGradient(0,y,x,end);
      colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color)); return grad;
    }
    function rect(color,x=0,y=0,a=w,b=h) {c.fillStyle=color;c.fillRect(x,y,a,b)}
    function path(color,pts) {
      c.fillStyle=color;c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
      c.closePath();c.fill();
    }
    function disk(x,y,radius,col) {c.fillStyle=col;c.beginPath();c.arc(x,y,radius,0,PI*2);c.fill()}
    function glow(x,y,radius,col) {
      const g=c.createRadialGradient(x,y,1,x,y,radius);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
      rect(g,x-radius,y-radius,radius*2,radius*2);
    }
    function terrain(f,rough) {
      const shifts=Array.from({length:9},()=>r()*6.28);
      return Array.from({length:w+1},(_,x)=>{
        let delta=0;
        for(let i=0;i<9;i++)delta+=sin(x*0.019*2.11**i+shifts[i])*.57**i;
        return f(x)+delta*rough;
      });
    }
    function ridge(y,color) {path(color,[[0,h],...y.map((v,x)=>[x,v]),[w,h]])}
    function fir(x,y,b,color) {
      rect(color,x-b*.012,y-b,b*.024,b);
      for(let j=0;j<9;j++){
        const a=y-b+j*b*.083, s=b*(.044+.016*j);
        path(color,[[x,a],[x-s*(r()*.42+.7),a+.25*b],[x,a+.19*b],[x+s,a+.25*b]]);
      }
    }
    function birds(x,y,n,size) {
      for(let i=0;i<n;i++){
        const a=x+r()*170,b=y+r()*70,d=(r()+.7)*size;
        path('#071e32',[[a-d,b-d*.4],[a-d*.45,b-d*.35],[a,b],[a+d*.52,b-d*.56],[a+d,b-d*.58],[a,b+d*.25]]);
      }
    }
    function lake(y,colors,shine) {
      c.save();c.beginPath();c.rect(0,y,w,h-y);c.clip();c.translate(0,y*2);c.scale(1,-1);c.drawImage(image,0,0);c.restore();
      c.globalAlpha=.76;rect(wash(colors,y,h),0,y);c.globalAlpha=1;
      for(let i=0;i<2600;i++){
        const x=r()*w,b=r(),a=y+b*(h-y);
        const bright=Math.abs(x-shine)<(12+b*130)*r();
        rect(bright?'#e4fffbb0':r()>.5?'#d2f9ff32':'#001f332b',x,a,r()*55+1,.3+r()*2);
      }
    }
    function stars() {
      for(let i=0;i<820;i++)disk(r()*w,r()*h,r()**4*1.5+.3,'#effcffb8');
    }
    if(k===0) {
      rect(wash(['#478fba','#a7e1e8','#fbeed8'],0,435));
      glow(747,201,210,'#fff9e194');disk(747,201,86,'#fffde9');
      for(let j=0;j<4;j++)ridge(terrain(x=>297+j*66+55*sin(x/121+j*2)-Math.abs(x-640)*.19,12),['#84b8c9','#548aa5','#2d6077','#163e53'][j]);
      lake(453,['#d3f2ea','#62c6cf','#135976'],750);
      const coast=terrain(x=>442+.0031*(x-234)**2,11);
      ridge(coast,'#082c3b');
      for(let i=0;i<80;i++){const x=~~(r()*396);fir(x,coast[x]+9,15+r()*62,'#092e39')}
      path('#f0faff',[[263,460],[284,295],[309,295],[330,460]]);
      path('#87b4c2',[[307,295],[330,460],[309,460],[298,295]]);
      rect('#0a2334',274,291,46,10);rect('#0a2334',280,260,34,34);
      rect('#f9fee7',285,265,22,23);rect('#12364b',294,262,3,29);
      path('#092638',[[271,261],[297,239],[324,261]]);rect('#0d2c3c',295,227,3,20);
      for(let j=0;j<3;j++)rect('#0a3142',289,323+j*43,9,18);
      ridge(terrain(x=>477+.0013*(x-147)**2,7),'#082134');
      birds(459,140,5,12);
    }
    if(k===1) {
      rect(wash(['#2a4d79','#99b8db','#dfeaf6'],0,470));
      for(let n=0;n<4;n++){
        const base=[300,165,62,360][n],mid=[140,889,490,991][n];
        const curve=terrain(x=>base+Math.abs(x-mid)*(.55+n*.11)+30*sin(x/38+n),12);
        ridge(curve,['#bdcff0','#7396bc','#315783','#19385a'][n]);
        for(let x=0;x<w;x+=3){
          const b=curve[x],s=(curve[Math.min(x+9,w)]-b)/9;
          if(s>1 && r()>.16)continue;
          const len=(.12+r()*.88)*(600-b)*.66;
          path(s<0?'#e6f5ffb0':'#b6dafa83',[[x-5,b+8],[x+4,b+1],[x+len*.24+11,b+len*.46],[x+len*.14,b+len],[x+len*.05,b+len*.48]]);
        }
      }
      ridge(terrain(x=>640-190*(1-x/w),16),'#102947');
      for(let i=0;i<200;i++){const x=r()*w;fir(x,486+x*.18,r()*48+18,'#0f2944')}
    }
    if(k===2){
      rect(wash(['#080f31','#272365','#926ee0','#7cebee']));stars();
      for(let i=0;i<2;i++)for(let x=-500;x<1600;x+=1.2){
        const y=222+105*sin(x/200+i)+cos(x/64+i)*20+i*96;
        const g=wash(i?['#4cfada00','#5fedc961','#8afdeeff','#7ef8ec00']:['#8576ff00','#7478ff80','#67c2ffa0','#7972ff00'],y-285,y+33);
        c.globalAlpha=.3+r()*.46;path(g,[[x,y+30],[x+2,y+30],[x-134,y-315],[x-136,y-315]]);
      }
      c.globalAlpha=1;
      ridge(terrain(x=>530-170*Math.abs(x-650)/540,23),'#1f3370');
      lake(515,['#6876c2','#1a2a56'],680);
      ridge(terrain(x=>496+.0022*(x-80)**2,12),'#090f24');
      for(let i=0;i<90;i++){const x=~~(r()*370);fir(x,536+.0022*(x-80)**2,40+r()*163,'#091229')}
      ridge(terrain(x=>725-.33*(x-580),8),'#091126');
    }
    if(k===3) {
      rect(wash(['#013c52','#037b8b','#14bbae','#83e4ce'],0,670,460));
      for(let i=0;i<3200;i++) {
        const x=r()*w,y=r()*h;
        path('#a3f1ea23',[[x,y],[x+r()*23,y-15],[x+2,y+1]]);
      }
      const shore=x=>710-x*.48+40*sin(x/155);
      for(let i=6;i>=0;i--){
        const row=terrain(x=>shore(x)-i*82+14*sin(x/51+i),7);
        ridge(row,i===0?wash(['#e1f1dc','#f7eee0','#cabfb7'],200,740):'#bbfff231');
        for(let j=0;j<3600;j++){
          const x=~~(r()*w),y=row[x]-r()**3*48;
          disk(x,y,r()*2.6,'#fcffff84');
        }
      }
      for(const [x,y] of [[222,173],[370,200],[481,137],[568,292],[781,599],[1008,587]]){
        const d=31+r()*61;
        glow(x+25,y+20,d*1.8,'#062a35cc');
        path('#194753',[[x-d,y],[x-d*.6,y-d*.53],[x+d*.4,y-d*.63],[x+d*.73,y],[x,y+d*.66],[x-d*.52,y+d*.49]]);
        path('#538486',[[x-d,y],[x-d*.6,y-d*.53],[x+d*.4,y-d*.63],[x,y],[x-d*.52,y+d*.49]]);
      }
    }
    if(k===4){
      rect(wash(['#cde1da','#eaf2e2','#71979a']));
      for(let i=0;i<7;i++) {
        const y=terrain(x=>174+74*i+sin(x/248+i*2.8)*98,9);
        const color=['#a6cbc5','#86b3ad','#679599','#447377','#215762','#123f49','#08282e'][i];
        ridge(y,color);
        for(let j=0;j<370;j++){const x=~~(r()*w);fir(x,y[x]+9,9+i*i*r()*3.4,color)}
        if(i<5)rect(wash(['#ecfff800','#d5f3ea8a'],157+i*77,336+i*77));
      }
      for(let x of [40,89,907,958,1030])fir(x,748,212+r()*226,'#061e28');
      birds(342,83,7,9);
    }
    if(k===5) {
      rect(wash(['#433e82','#b881c9','#f4c3bd'],0,420));
      glow(370,215,291,'#ffcfcd6b');disk(370,215,113,'#fff2e6');
      for(let i=0;i<6;i++) {
        const y=x=>321+i*69+sin(x/244+i*3.81)*68+sin(x/150+i*.76)*24;
        const light=['#dcaaca','#daa2ce','#d89aca','#9673bd','#6d5da6','#46478a'][i];
        const dark=['#9766a6','#764f9d','#563984','#372766','#262253','#131a40'][i];
        ridge(terrain(y,.15),wash([light,dark],290+i*69,408+i*69));
        const edge=150+((i*327)%800);
        c.beginPath();c.moveTo(edge,y(edge));c.bezierCurveTo(edge-99,y(edge)+68,edge+100,y(edge)+120,edge-90,h+40);
        c.lineTo(w,h+30);
        for(let x=w;x>=edge;x--)c.lineTo(x,y(x));
        c.fillStyle=dark;c.fill();
      }
    }
    if(k===6){
      rect(wash(['#0f3769','#4985c7','#dbeafb'],0,438));
      disk(220,144,51,'#f0fcff');
      for(let i=0;i<3;i++) ridge(terrain(x=>392+45*i-145*Math.abs(x-510)/520,15),['#7399c3','#466795','#234473'][i]);
      lake(441,['#9dc7ef','#487dc0','#122e60'],220);
      path('#eefcff',[[648,212],[648,470],[530,470]]);
      path('#bfd7ee',[[661,274],[661,470],[740,470]]);
      rect('#102640',653,207,4,284);path('#0c2843',[[518,481],[753,481],[714,509],[555,509]]);
      for(let i=0;i<140;i++){const y=r()*174;rect('#d8edff4d',594+r()*80,520+y,r()*50,1+r()*2)}
      birds(793,117,4,14);
    }
    if(k===7) {
      rect(wash(['#10244d','#526fbb','#cdc3ef','#edc6ec'],0,618));
      stars();glow(733,200,166,'#dbf6ff88');disk(733,200,80,'#f1ffff');
      for(let i=0;i<5;i++){
        const bright=['#faf1fe','#fbdffb','#d1cdfe','#a8a5e8','#9194d6'][i];
        const dim=['#9989d1','#7966b5','#4c4b98','#38397d','#222256'][i];
        for(let j=0;j<115;j++) {
          const x=r()*w,y=480+i*71-240*(1-x/w)**3+sin(x/169+i)*62+r()*66,d=r()*95+14;
          disk(x,y,d,wash([bright,dim,dim],y-d,y+d,0));
        }
      }
    }
    const pixels=c.getImageData(0,0,w,h);
    for(let i=0;i<pixels.data.length;i+=4) {
      const v=(r()-.5)*19;
      for(let n=0;n<3;n++)pixels.data[i+n]+=v;
    }
    c.putImageData(pixels,0,0);
    return {image,w,h,name:name+'.png'};
  });
}
