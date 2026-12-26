function lesson(seq,label){
  // Fit the route to the pad, rounding each bend while keeping its direction.
  let x=0,y=0;
  const points=[[x,y]];
  for(const d of seq){
    x+=d==='R'?1:d==='L'?-1:0;
    y+=d==='D'?1:d==='U'?-1:0;
    points.push([x,y]);
  }
  for(const axis of [0,1]){
    const values=points.map(pt=>pt[axis]),min=Math.min(...values),max=Math.max(...values);
    for(const pt of points) pt[axis]=(axis?115:325)+(pt[axis]-(min+max)/2)*(axis?152:310)/Math.max(1,max-min);
  }
  let path='M'+points[0];
  const between=(a,b,n)=>a.map((v,i)=>v+(b[i]-v)*n);
  let ticks='';
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],mid=between(a,b,.52);
    ticks+='<path transform="translate('+mid+') rotate('+({R:0,D:90,L:180,U:270})[seq[i-1]]+')" d="M-5 -8L3 0L-5 8" stroke="#fff" stroke-width="3" fill="none"/>';
    if(i===points.length-1) path+=' L'+b;
    else path+=' L'+between(b,a,.17)+' Q'+b+' '+between(b,points[i+1],.17);
  }
  const first=points[0],last=points.at(-1);
  const startY=first[1]>120?-29:40;
  let dust='';
  for(let i=0;i<76;i++){
    const a=points[i%seq.length],b=points[i%seq.length+1];
    const [cx,cy]=between(a,b,((i*41)%77)/77);
    const wobble=Math.sin(i*7.38)*(8+i%27);
    dust+='<circle cx="'+(cx+(a[0]===b[0]?wobble:0))+'" cy="'+(cy+(a[1]===b[1]?wobble:0))+'" r="'+(i%3*.58+.44)+'" fill="'+(cy<115?'#87eaff':'#ff89eb')+'" opacity=".66"/>';
  }
  return '<svg viewBox="0 0 650 244"><defs><linearGradient id="neon" gradientUnits="userSpaceOnUse" x1="'+first[0]+'" y1="'+first[1]+'" x2="'+(first[0]===last[0]&&first[1]===last[1]?points[1][0]:last[0])+'" y2="'+(first[0]===last[0]&&first[1]===last[1]?points[1][1]:last[1])+'"><stop stop-color="#5de6ff"/><stop offset=".58" stop-color="#a285ff"/><stop offset="1" stop-color="#ff75ca"/></linearGradient><filter id="glow" x="-75%" y="-75%" width="250%" height="250%"><feGaussianBlur stdDeviation="9"/></filter></defs>'+
    dust+'<g fill="none" stroke="url(#neon)" stroke-linecap="round">'+
    [0,-7,7,-13,13].map((n,i)=>'<path class="stroke" transform="translate('+n+' '+(-n)+')" d="'+path+'" stroke-width="'+(i?1.4:6)+'" opacity="'+(i?.53:1)+'"/>').join('')+
    '<path class="stroke" d="'+path+'" stroke-width="18" opacity=".65" style="filter:blur(12px)"/><path class="stroke" d="'+path+'" stroke="white" stroke-width="1.5"/></g>'+ticks+
    '<g transform="translate('+first+')"><circle r="18" fill="#3fbed835" stroke="#73e4ff88"/><circle r="9" fill="#241837" stroke="#79ecff" stroke-width="4"/><text y="'+startY+'" text-anchor="middle" fill="#a1eaff" font-size="16">'+label+'</text></g>'+
    '<g transform="translate('+last+')"><circle r="27" stroke="#ff86cf77" fill="#ff85c222"/><circle r="18" stroke="#ffa2d3" fill="#ff85c242"/><path d="M0 0L14 45L21 29L34 43L42 35L28 21L45 16Z" fill="#f6edff" stroke="#261339" stroke-width="3" stroke-linejoin="round"/></g></svg>';
}
const notes=[
  ['The last light on the ridge','By the time we reached the pass, the sun had slipped below the western ridge. A thin band of rose still separated the mountains from the first stars.','山脊上的最后一束光','走到山口时，太阳已经隐入西边的群山。淡淡的玫瑰色还留在地平线上，把山脊和刚刚出现的星星分开。'],
  ['A path through the pines','A narrow trail wound between the trees. Every few steps we stopped to let our eyes adjust, then followed the pale stones toward the lake.','松林小径','小路在松树之间蜿蜒。每走几步，我们就停下来适应黑暗，再循着浅色石头向湖边走去。'],
  ['The first reflection','The surface of the lake had grown perfectly still. One bright point trembled in the water when the breeze reached the near shore.','第一颗倒影','湖面慢慢静了下来。一阵微风抵达近岸，水里一颗明亮的星点轻轻摇晃。'],
  ['Setting up camp','We set our packs on a shelf of stone and unfolded the map. The pencil line we had traced that morning ended just a little farther north.','扎营','我们把背包放在一块平整的岩石上，展开地图。早晨画下的铅笔线一直延伸到北边不远的地方。'],
  ['A window of clear sky','The cloud opened for a few minutes. Through the gap, a pale river of stars crossed the sky from the lake to the high peaks.','云隙','云层短暂地散开。透过那片空隙，一条浅色的星河从湖面上空一直延伸到群峰之间。'],
  ['The silent hour','Somewhere on the opposite shore a stone rolled into the lake. We waited for another sound, but the night grew quiet again.','寂静时刻','对岸某个地方，一块石头滚入湖中。我们等着下一声响，四周却重新归于寂静。'],
  ['Moonrise','A silver edge appeared between two peaks. Long shadows stretched across the tent and the trail became visible once more.','月出','两座山峰之间露出一道银边。长长的影子越过帐篷，来时的小路又清晰起来。'],
  ['Before dawn','We packed by the light of the moon. As we climbed back to the pass the sky turned blue, and the lake disappeared below the mist.','破晓前','借着月光收好行囊，沿原路登上山口时，天空渐渐变蓝，湖水消失在晨雾之下。']
];
function ridge(i){
  let stars='';
  for(let j=0;j<56;j++) stars+='<circle cx="'+(j*67%190)+'" cy="'+(j*j*23%69)+'" r="'+(.3+j%4*.18)+'" fill="#fff"/>';
  return '<svg aria-hidden="true" viewBox="0 0 190 116" preserveAspectRatio="xMidYMid slice" style="filter:hue-rotate('+i*14+'deg)">'+
    '<defs><linearGradient id="sky'+i+'" x2="0" y2="1"><stop stop-color="#191842"/><stop offset=".48" stop-color="#7357bb"/><stop offset=".8" stop-color="#f68faf"/></linearGradient></defs>'+
    '<rect width="190" height="116" fill="url(#sky'+i+')"/>'+stars+
    '<circle cx="'+(125-i*10)+'" cy="36" r="11" fill="#ffe3db"/><path d="M0 60L24 39L49 67L68 56L97 74L125 63L138 69L172 50L190 60V116H0Z" fill="#534178"/>'+
    '<path d="M0 75L31 50L42 59L52 53L95 94L133 76L143 78L190 51V116H0Z" fill="#302859"/><path d="M0 72L30 83L46 80L91 103L146 86L190 71V116H0Z" fill="#14152e"/></svg>';
}
