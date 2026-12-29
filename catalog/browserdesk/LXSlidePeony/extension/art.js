'use strict';
const paths={
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4.2 2.7Q12 12 12 14 M12 17h.01',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
  upload:'M4 15v5h16v-5M12 15V3M7 8l5-5 5 5',
  download:'M4 15v5h16v-5M12 3v12M7 10l5 5 5-5',
  sample:'M3 5h18v14H3zM10 9l5 3-5 3z',
  film:'M2 4h20v16H2zM6 4v16M18 4v16M2 9h4m-4 6h4M18 9h4m-4 6h4',
  reset:'M4 5v5h5M5 10a8 8 0 1 1 1 7',undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',
  plus:'M5 12h14M12 5v14',check:'M5 12l5 5 9-10',remove:'M6 6l12 12M6 18 18 6',
  up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',arrows:'M8 5v14M4 9l4-4 4 4M16 19V5M12 15l4 4 4-4',
  asc:'M12 20V4m-6 6 6-6 6 6',desc:'M12 4v16m-6-6 6 6 6-6',
  open:'M13 4h7v7M20 4 10 14M10 5H4v15h15v-6',
  locate:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0 M12 2v5m0 10v5M2 12h5m10 0h5M12 12h.1',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 8h.01M11 12h1v4h1',
  box:'M3 7l9-4 9 4v11l-9 4-9-4zM3 7l9 4 9-4M12 11v11',
  switch:'M8 6h8a6 6 0 1 1 0 12H8A6 6 0 0 1 8 6 M18 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  folder:'M2 5h8l3 3h9v12H2z',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2'
};
function icon(k){
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'), p=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true'); svg.classList.add('ico');
  p.setAttribute('d',paths[k]); svg.append(p);
  return svg;
}
// Small fictional landscape prints, only for built-in examples.
const prints=[
  ['#aac3f7','#b9f3f9',66,19,'#a16dde','M0 33 24 21 38 29 52 23 87 36 96 24V60H0','#5b3387','M0 32 32 38 44 31 65 40 96 28V60H0','#322539','M0 36 30 42 80 48 96 41V60H0 M18 42l2-20 2 20m4 1 2-14 2 14'],
  ['#9acbc7','#adf1f7',29,18,'#538f94','M0 30Q29 18 64 36L96 24V60H0','#235365','M0 34Q20 22 54 40L96 31V60H0','#0b3243','M0 48 96 42V60H0 M60 45V9H66V45M65 13H87V45H81V17H65 M52 23V20H90V23'],
  ['#7489af','#d2f8fb',69,15,'#cdb7e6','M0 28Q44 16 96 29V60H0','#52618b','M0 25 15 20 40 34 65 30 96 27V60H0','#252f53','M0 42 30 36 70 42 96 33V60H0 M72 45 80 12 88 45M8 43 15 20 22 43'],
  ['#91e4eb','#d9f9fc',35,19,'#7e9cd6','M0 34Q51 8 96 25V60H0','#3563bd','M0 28Q34 24 96 52V60H0','#513077','M0 57Q39 34 96 32V60H0 M60 43V10H65V43M64 10 76 26H64'],
  ['#b8d8dd','#daf9fc',58,21,'#78aaae','M0 25H96V60H0','#427982','M0 29 96 36V60H0','#204154','M0 19 24 29 33 44 60 51 96 49V60H0 M71 34V10L83 34M66 35H87L82 39H70'],
  ['#ddc3f9','#d7f8fb',25,17,'#a573de','M0 26 96 32V60H0','#6a2fac','M0 42Q58 19 96 29V60H0','#341f4c','M0 49 96 39V60H0 M47 45V8H74V45H67V26A7 7 0 0 0 53 26V45'],
  ['#c0c7d0','#bff4f9',73,16,'#929daa','M0 32 31 16 58 28 96 20V60H0','#527967','M0 26 43 40 96 29V60H0','#203f3d','M0 40 96 46V60H0 M8 48 19 7 30 48 M24 44 34 15 44 44 M70 49 79 24 88 49'],
  ['#66618a','#bfd3f9',38,17,'#9171b5','M0 36Q34 8 96 27V60H0','#493a5c','M0 29 37 39 76 26 96 32V60H0','#261d36','M0 48 96 36V60H0 M68 40V7L70 5V40M62 42V18H76V42']
];
function poster(i) {
  const [sky,sun,cx,cy,...art]=prints[i%prints.length];
  const shape=(tag,attrs)=>{
    const s=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [k,v] of Object.entries(attrs)) s.setAttribute(k,v);
    return s;
  };
  const svg=shape('svg',{class:'poster',viewBox:'0 0 96 56','aria-hidden':true});
  svg.append(shape('rect',{width:96,height:56,fill:sky}),shape('circle',{cx,cy,r:11,fill:sun}));
  for(let j=0;j<art.length;j+=2) svg.append(shape('path',{fill:art[j],d:art[j+1]}));
  return svg;
}