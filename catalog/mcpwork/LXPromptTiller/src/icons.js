'use strict';
const paths={
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 15v2',
 book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 edit:'m4 15 12-12 5 5L9 20l-6 1z M14 5l5 5',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',
 add:'M12 5v14M5 12h14',in:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',out:'M12 15V3M7 8l5-5 5 5M4 15v5h16v-5',
 tune:'M3 7h5m4 0h9M3 17h11m4 0h3 M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
 code:'M9 4H8Q6 4 6 6v3q0 3-3 3 3 0 3 3v3q0 2 2 2h1M15 4h1q2 0 2 2v3q0 3 3 3-3 0-3 3v3q0 2-2 2h-1',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5M12 8v.1',
 eye:'M2 12q10-15 20 0-10 15-20 0zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 copy:'M9 9h12v12H9z M5 15H3V3h12v2',
 box:'m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 plug:'m14 7 4-4M17 10l4-4M10 6l8 8-4 4a5.65 5.65 0 0 1-8-8zM6 18l-3 3',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',close:'M6 6l12 12M18 6 6 18',
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 assistant:'M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2zM12 7V3H9M8 12v3M16 12v3',
 check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-13 0 3 3 5-6'
};
function icon(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true})) svg.setAttribute(k,v);
  path.setAttribute('d',paths[key]);
  svg.append(path);
  return svg;
}
