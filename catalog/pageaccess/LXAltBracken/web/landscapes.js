// Original vector scenes for the built-in sample only. Nothing comes from user markup.
function landscape(index){
  const palettes=[
    ['#f6d69a','#f8ebc7','#b6b593','#73918a','#416f64','#204b43','#9cb7a6'],
    ['#bfd7d4','#f4e5c5','#b1bca9','#638f91','#37777d','#224d53','#8db9b4'],
    ['#ecb49c','#ffdfb3','#c6977f','#96685a','#785146','#433c39','#d7aa88'],
    ['#becdbd','#e2e7d0','#b9c5ae','#92ac8c','#4f795e','#264f46','#91b5a5'],
    ['#99bbce','#e9e3d8','#adbec5','#728596','#425d77','#1c384b','#829da8'],
    ['#e3c270','#fff0c4','#c5b77d','#93975d','#626e3d','#344831','#abbb86']
  ];
  const [sky,fog,far,mid,near,ink,water]=palettes[index%6];
  const id='paint'+index;
  let seed=57+index*714;
  function random(){seed=seed*16807%2147483647;return seed/2147483647}
  const path=(d,fill,opacity=1)=>'<path fill="'+fill+'" opacity="'+opacity+'" d="'+d+'"/>';
  function pine(x,y,h,color){
    let d='M'+x+' '+(y-h);
    for(const side of [1,-1]){
      for(let k=1;k<7;k++)d+='L'+(x+side*(0.036+k*.021)*h)+' '+(y-h+k*h*.15)+'l'+(-side*(.035+k*.009)*h)+' '+(-h*.035);
      d+='L'+x+' '+y+'Z M'+x+' '+(y-h);
    }
    return path(d,color);
  }
  let art='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 256" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset="1" stop-color="'+fog+'"/></linearGradient></defs><rect width="400" height="256" fill="url(#'+id+')"/>';
  art+='<circle cx="'+[255,91,301,136,288,192][index%6]+'" cy="71" r="32" fill="#fff6d2"/>';
  for(let i=0;i<10;i++){
    const x=random()*420-40,y=24+random()*82;
    art+=path('M'+x+' '+y+'q24 -4 85 0q-30 4 -85 0',fog,.65);
  }
  for(let k=0;k<3;k++){
    let d='M-4 216';
    for(let x=-4;x<=408;x+=4){
      const y=104+k*31+Math.sin(x/42+index*2+k*2)*22+Math.sin(x/17+k+index)*5+random()*6;
      d+='L'+x+' '+y;
      if(k===2&&index!==1&&random()<.85)art+=pine(x,y+6,9+random()*22,near);
    }
    art+=path(d+'V230H-4Z',[far,mid,near][k]);
  }
  art+=path('M0 181H400V256H0Z',water);
  for(let i=0;i<72;i++){
    const x=random()*418-18,y=184+random()*70;
    art+=path('M'+x+' '+y+'h'+(random()*60+8)+'l-7 1.8Z',i%3?fog:mid,.55);
  }
  if(index===1){
    art+=path('M235 194L250 91H278L293 194Z','#fff4d6')+
      path('M243 137H285L288 159H240ZM242 78L264 61L286 78Z','#b95136')+
      path('M247 78H281V94H247ZM237 94H291V99H237ZM260 111h9v14h-9Z',ink)+
      path('M252 81H276V91H252Z','#ffd591')+path('M156 201L201 182L266 176L319 185L400 157V212H200Z',ink);
  }else if(index===2){
    art+=path('M163 153H249V199H163Z','#f4d6a7')+path('M146 155L177 124H233L263 155Z','#813625')+
      path('M177 169h13v15h-13zm38-4h18v34h-18zm8-32v-21h10v21Z',ink);
  }
  if(index!==1){
    art+=path('M0 197Q64 179 132 196T224 207L0 217Z',ink);
    for(let i=0;i<22;i++){
      const x=random()*154;
      art+=pine(x,202-random()*11,(150-x)*(.25+.6*random())+12,ink);
    }
  }
  for(let i=0;i<4;i++){
    const x=140+random()*94,y=33+random()*47;
    art+=path('M'+x+' '+y+'q7 -2 11 3q6 -6 14 -6q-10 3 -14 10q-4 -6 -11 -7',ink);
  }
  art+=path('M0 238 Q67 215 170 245 T400 218V256H0Z',ink);
  for(let i=0;i<45;i++){
    const x=random()*120+(i%2?300:-35);
    art+=path('M'+x+' 257l'+(random()*40-22)+' '+(-random()*58)+'l12 60',ink);
  }
  return art+'</svg>';
}
if(typeof module!=='undefined')module.exports=landscape;
