// Original three-ink landscape plates for the sample reader.
function landscape(index) {
  const palettes = [
    ['#f2d8ae','#db532d','#ba8460','#37616c','#183c4d','#87b6ba'],
    ['#c8d6cf','#fff3cc','#84a9a6','#336970','#0c4049','#9abeb2'],
    ['#edd7bc','#fbf1ce','#d49158','#ac5034','#492e30','#e9b367'],
    ['#b8d3d8','#f9e8b8','#75949e','#2a5872','#153452','#6d9eb6'],
    ['#efbd87','#fff0b8','#c98157','#864231','#412f31','#d89463']
  ];
  const i=index%5;
  const [sky,sun,far,mid,ink,water]=palettes[i];
  const path=(d,c)=>'<path fill="'+c+'" d="'+d+'"/>';
  let seed=i*81+17;
  function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
  function ridge(x1,y1,x2,y2,noise) {
    if(x2-x1<4) return 'L'+x2+' '+Math.round(y2);
    const x=(x1+x2)/2, y=(y1+y2)/2+(rnd()-.5)*noise;
    return ridge(x1,y1,x,y,noise*.57)+ridge(x,y,x2,y2,noise*.57);
  }
  function hill(ys,c) {
    let d='M0 '+ys[0];
    for(let j=1;j<ys.length;j++)d+=ridge((j-1)*60,ys[j-1],j*60,ys[j],25);
    return path(d+'V200H0Z',c);
  }
  const sx=[211,98,195,83,210][i];
  let art='<rect width="300" height="200" fill="'+sky+'"/><circle cx="'+sx+'" cy="55" r="30" fill="'+sun+'"/>';
  for(let j=0;j<17;j++) art+=path('M'+Math.floor(rnd()*300)+' '+Math.floor(rnd()*70+13)+'h'+Math.floor(rnd()*70+6)+'l-20 1z','#fffbe87a');
  art+=hill([[84,65,84,95,68,48],[60,70,90,72,64,42],[92,68,77,90,68,77],[83,90,94,62,83,52],[66,81,78,86,71,60]][i],far);
  art+=hill(i%2?[88,95,112,98,106,76]:[73,57,96,118,90,83],mid);
  art+=path('M0 116H300V200H0Z',water);
  for(let j=0;j<120;j++){
    const x=Math.floor(rnd()*300),y=Math.floor(rnd()*84+116);
    art+=path('M'+x+' '+y+'h'+Math.floor(4+rnd()*33)+'l-8 1z',Math.abs(sx-x)<30?'#fff7ceaa':mid+'99');
  }
  if (i===3 || i===0) {
    const x=i===0?93:223;
    art+='<g transform="translate('+x+' 45)">'+path('M-11 62L-6 9H6L11 62Z','#ffedcd')+
      path('M0 10H6L11 62H2Z',ink)+path('M-10 11H10V7H-10ZM-6 7V-4H6V7ZM-9 -4L0 -11L9 -4Z',ink)+
      path('M-4 -2H3V5H-4Z',sun)+path('M-8 29H8L9 42H-9Z','#c84d29')+'</g>';
    art+=hill(i===0?[78,90,100,135,169,176]:[170,141,129,113,100,80],ink);
  } else {
    art+=path('M112 147h42l-9 7h-25z',ink)+path('M134 144V101L115 144ZM137 144V113L152 144Z','#fff6d3');
    art+=hill(i===2?[94,106,178,194,175,167]:[158,174,198,184,153,104],ink);
    for(let j=0;j<24;j++) {
      const x=i===2?Math.floor(rnd()*57):Math.floor(265+rnd()*39);
      const y=i===2?124:142,h=Math.round(25+rnd()*79);
      art+=path('M'+x+' '+y+'l-9 0 5 -16 -4 2 6 -18 -3 1 5 -'+h*.55+' 5 '+h*.55+' -3 -1 6 18 -4 -2 5 16Z',ink);
    }
  }
  for(let j=0;j<4;j++){
    const x=(sx<150?160:100)+Math.floor(rnd()*49),y=Math.floor(19+rnd()*32);
    art+=path('M'+x+' '+y+'q5 -2 9 2q4 -5 10 -4q-7 1 -10 7q-4 -5 -9 -5',ink);
  }
  return '<svg aria-hidden="true" viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">'+art+'</svg>';
}
if (typeof module==='object' && module.exports) module.exports=landscape;
