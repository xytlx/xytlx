'use strict';
const icons={
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20',
  add:'M12 4v16M4 12h16',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3M12 17v.2',
  folder:'M2 5h8l2 3h10v12H2zM2 11h20',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  shield:'M12 2c3 2 5 3 9 3 0 10-2 13-9 17C5 18 3 15 3 5c4 0 6-1 9-3M8 12l3 3 5-6',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  text:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6',
  code:'M8 7l-5 5 5 5M16 7l5 5-5 5M14 3l-4 18',
  map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',
  database:'M3 6c0-5 18-5 18 0s-18 5-18 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',
  link:'M10 7l3-3a5 5 0 0 1 7 7l-3 3M14 17l-3 3a5 5 0 0 1-7-7l3-3M8 16l8-8',
  arrow:'M6 9l6 6 6-6',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5'
};
function icon(key) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const p=document.createElementNS(svg.namespaceURI,'path');
  p.setAttribute('d',icons[key]);svg.append(p);return svg;
}
// Original engraved coastline. A single curving transect crosses the contours.
function drawCoast() {
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="520" height="168" viewBox="0 0 520 168" preserveAspectRatio="xMaxYMid slice">'+
    '<defs><pattern id="g" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M0 4V0h4" stroke="#417bc5" opacity=".3" fill="none"/></pattern></defs>'+
    '<rect width="520" height="168" fill="url(#g)"/>';
  for (let i=0;i<30;i++) {
    const x=7*i, y=2.5*i;
    const d='M'+(30+x)+' 180 C'+(130+x)+' '+(125+y)+' '+(115+x)+' '+(115+y)+' '+(208+x)+' '+(108+y)+
      ' S'+(241+x)+' '+(22+y)+' '+(340+x)+' '+(32+y)+' S'+(395+x)+' '+(-39+y)+' '+(502+x)+' -42';
    const fill=i===5?'#75e4da':i===14?'#4d9bec':i===22?'#2448c6':'none';
    svg+='<path d="'+d+(fill==='none'?'':' L800 180Z')+'" fill="'+fill+'" fill-opacity=".28" stroke="'+(i<11?'#039e9d':'#3169d3')+'" stroke-width="'+(i%5===0?1.5:.85)+'" opacity=".65"/>';
  }
  svg+='<path d="M121 119Q142 65 226 77T322 101Q367 124 418 51" fill="none" stroke="#224cb9" stroke-width="2" stroke-dasharray="4 5"/>';
  for(const [x,y] of [[121,119],[226,77],[322,101],[418,51]]) {
    svg+='<circle cx="'+x+'" cy="'+y+'" r="6" stroke="#174ac1" stroke-width="3" fill="white"/>';
  }
  return svg+'</svg>';
}
