'use strict';
const strokes={
  desk:'M4 4h6v7H4z M14 4h6v4h-6z M4 15h6v5H4z M14 12h6v8h-6z',
  compare:'M8 4H3v16h5 M16 4h5v16h-5 M12 3v18',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  plus:'M12 5v14 M5 12h14', x:'M6 6l12 12M6 18 18 6',
  edit:'M4 20l4-1L20 7l-3-3L5 16z M14 7l3 3',
  down:'M6 9l6 6 6-6', right:'M9 6l6 6-6 6',
  download:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  upload:'M12 16V3m-5 5 5-5 5 5 M4 15v5h16v-5',
  sample:'M5 3h11l4 4v14H5zM15 3v6h5M8 12h8M8 16h6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-2 6-6 2 2-6z',
  leaf:'M4 21 16 9 M6 18C-1 7 16 6 20 3c1 10-2 19-14 15z M9 15v-4 M12 13h4',
  pen:'M3 21 16 8 M6 18l1-8 6-6a5 5 0 0 1 7 7l-3 3h-4l2 2-2 2z',
  shield:'M12 3q5 3 9 3 0 12-9 15Q3 18 3 6q4 0 9-3z M8 11l3 3 5-5',
  code:'M8 6 2 12l6 6M16 6l6 6-6 6M14 4l-4 16',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  connect:'M9 15l6-6M13 6l2-2a4.25 4.25 0 0 1 6 6l-4 4a4 4 0 0 1-5 0 M11 18l-2 2a4.25 4.25 0 0 1-6-6l4-4a4 4 0 0 1 5 0',
  files:'M8 3h8l4 4v10H8z M4 7v14h12 M15 3v5h5',
  table:'M3 4h18v16H3zM3 9h18M3 15h18M10 9v11',
  lines:'M5 5h14M5 10h14M5 15h14M5 20h8',
  check:'M4 12l5 5L20 6',
  eye:'M2 12Q12-4 22 12 12 28 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  folder:'M3 5h7l2 3h9v11H3z', reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
  bin:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  filter:'M3 6h18M6 12h12M10 18h4',
  alert:'M12 3 2 21h20zM12 9v5m0 3v.1',
  terminal:'M3 5h18v14H3zM7 9l3 3-3 3M13 15h4'
};
function icon(k,size=18){
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+strokes[k]+'"/></svg>';
}
// An engraved herbarium plate built from curved veins, whorls and branching stems.
function plate(small=false){
  function path(d,w=1,fill='none'){
    return '<path d="'+d+'" stroke-width="'+w+'" fill="'+fill+'"/>';
  }
  function group(x,y,a,s,inner){
    return '<g transform="translate('+x+' '+y+') rotate('+a+') scale('+s+')">'+inner+'</g>';
  }
  function blade(x,y,a,s){
    let v=path('M0 0C-13-20-25-49 4-94C10-66 28-32 0 0Z',1.15,'var(--paper)')+
      path('M0 0Q-2-48 4-94',1.5);
    for(let j=1;j<=16;j++){
      const h=j*5;
      const mid=h*h/1800-0.5;
      const spread=13*Math.sin((h+5)/98*Math.PI);
      for(const sign of [-1,1]){
        const end=mid+sign*spread;
        v+=path('M'+mid+' '+(-h)+' Q'+(mid+sign*spread*.6)+' '+(-h-5)+' '+end+' '+(-h-13),j%3?.52:.86);
      }
    }
    return group(x,y,a,s,v);
  }
  function bloom(x,y,scale){
    let f='';
    for(let j=0;j<10;j++){
      let petal=path('M0 0C-12-15-12-36-3-32Q1-38 6-32C13-26 7-10 0 0Z',1.05,'var(--paper)');
      for(let k=-2;k<=2;k++)petal+=path('M0-4 Q'+(k*4)+' -20 '+(k*2)+' -29',.45);
      f+=group(0,0,36*j,.9+.12*Math.sin(j*7),petal);
    }
    for(let j=0;j<25;j++){
      const r=Math.sqrt(j)*1.6;
      f+='<circle cx="'+Math.cos(j*2.4)*r+'" cy="'+Math.sin(j*2.4)*r+'" r="1.45" stroke-width=".8" fill="var(--paper)"/>';
    }
    return group(x,y,0,scale,f);
  }
  let stems=path('M28 347Q143 207 110 72M31 344Q131 196 108 78M96 210Q154 142 185 66M58 293Q129 224 222 181M83 244Q84 171 40 109M43 318Q42 240 0 198',1.45);
  const leaves=[[56,297,67,1.08],[43,315,-24,.85],[76,260,-37,1],[88,230,74,.83],
    [95,205,-26,.76],[113,185,58,.9],[111,169,-21,.89],[134,156,16,.6],[148,138,65,.71],
    [166,105,-21,.6],[179,82,39,.56],[111,113,-37,.65],[113,94,24,.64],[111,80,-7,.78],
    [76,184,-54,.72],[61,148,-9,.52],[149,223,75,.89],[172,208,26,.78],[114,246,97,.81],[78,294,89,1.12]];
  for(const l of leaves) stems+=blade(...l);
  if(!small)stems+=bloom(42,102,1.05)+bloom(187,55,.81)+bloom(224,175,.9);
  return '<svg aria-hidden="true" class="plate" viewBox="0 0 250 350" stroke="currentColor" fill="none" stroke-linejoin="round">'+stems+'</svg>';
}
const specimen=plate(),sprig=plate(true);
