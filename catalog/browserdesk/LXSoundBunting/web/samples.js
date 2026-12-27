'use strict';
// Non-musical noise textures, generated locally. Each preview uses the actual PCM.
const samples=['shore','rain','embers','wind'];
const palette=['#56dec7','#78b8ff','#ffac72','#b5a2ff'];
function texture(index){
  const rate=16000, duration=[24,18,20,28][index], n=rate*duration;
  const wav=new ArrayBuffer(44+n*2), view=new DataView(wav);
  const text=(i,s)=>[...s].forEach((ch,k)=>view.setUint8(i+k,ch.charCodeAt(0)));
  const u=(i,x)=>view.setUint32(i,x,true);
  text(0,'RIFF');u(4,36+2*n);text(8,'WAVEfmt ');u(16,16);
  view.setUint16(20,1,true);view.setUint16(22,1,true);u(24,rate);u(28,rate*2);
  view.setUint16(32,2,true);view.setUint16(34,16,true);text(36,'data');u(40,n*2);
  let seed=index+986, slow=0,mid=0,burst=0;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pcm=new Int16Array(wav,44);
  for(let i=0;i<n;i++){
    const t=i/rate, noise=rng()*2-1;
    slow=slow*.977+noise*.023;mid=mid*.77+noise*.23;
    if(rng()<(index===1?.00095:.00027)) burst=rng();
    burst*=index===1?.997:.994;
    const swell=(1+Math.sin(t*1.2+Math.sin(t*.81)))*.5;
    let v;
    if(index===0)v=(slow*1.6+mid*.3+noise*.04)*(.15+.85*swell);
    if(index===1)v=(noise-mid)*(.05+.035*Math.cos(t*2.3)+burst*.19);
    if(index===2)v=slow*.42+mid*.09+noise*burst*.62;
    if(index===3)v=slow*2.3*(.07+.46*swell+.4*Math.pow(Math.cos(t*.72),6));
    pcm[i]=Math.max(-1,Math.min(1,v))*32767*Math.min(1,i/800,(n-i)/800);
  }
  return {blob:new Blob([wav],{type:'audio/wav'}),peaks:peaks(pcm),duration};
}
function peaks(data){
  const bins=112, levels=[];
  for(let k=0;k<bins;k++){
    let m=0;
    const end=Math.floor((k+1)*data.length/bins);
    for(let i=Math.floor(k*data.length/bins);i<end;i++)m=Math.max(m,Math.abs(data[i]));
    levels.push(m);
  }
  const peak=Math.max(...levels)||1;
  return levels.map(s=>s/peak);
}
function art(i){
  const forms=[
    '<circle cx="46" cy="20" r="10"/><path d="M0 35Q8 34 19 22T44 29Q34 22 32 31T50 36L64 31V64H0Z"/><path d="M0 44Q11 32 28 42T64 40M0 54Q12 44 31 51T64 49" stroke-width="3" fill="none" stroke="currentColor"/>',
    '<path d="M0 46Q9 41 15 30Q21 24 28 38T48 34L64 22V64H0Z"/><path d="M6 24 15 5M20 22 25 12M30 28 43 2M45 24 53 7M54 21 61 6" fill="none" stroke="#162b46" stroke-width="3" stroke-linecap="round"/><path d="M10 53H42M36 46H56M44 58H61" stroke="currentColor" stroke-width="2"/>',
    '<path d="M7 64V51Q15 49 9 27L22 34Q16 27 34 4Q31 21 42 27L49 19Q47 33 53 38T53 64Z"/><path d="M23 55Q16 48 25 40Q26 46 31 46Q29 37 36 29Q35 37 41 42T40 55Z" fill="currentColor"/>',
    '<circle cx="19" cy="18" r="10"/><path d="M0 54 20 31 26 36 44 13 64 40V64H0Z"/><path d="M23 46 45 20 35 39 50 34 20 56Z" fill="currentColor"/>'
  ];
  return '<svg class="cover" aria-hidden="true" viewBox="0 0 64 64" style="color:'+palette[i]+';background:'+palette[i]+'" fill="#12263d">'+forms[i]+'</svg>';
}
