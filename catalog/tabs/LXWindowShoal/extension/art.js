'use strict';
// Artwork is local. Only fixed paths and numeric coordinates enter SVG markup.
const Art = (() => {
  const paths = {
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.3Q12 12.5 12 14 M12 17h.1',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6 M12 7h.1',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5',
    sort:'M3 6h12M3 12h9M3 18h6M18 7v13m-4-4 4 4 4-4',
    sliders:'M3 7h5m4 0h9M3 17h10m4 0h4M8 4h4v6H8zM13 14h4v6h-4z',
    down:'M6 9l6 6 6-6',
    x:'M6 6l12 12M6 18 18 6',
    refresh:'M20 10A8 8 0 1 0 19 16M20 4v6h-6',
    windows:'M3 16V5q0-2 2-2h12M9 8h10q2 0 2 2v9q0 2-2 2H9q-2 0-2-2v-9q0-2 2-2M7 12h14',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    pin:'M6 3h12m-10 0v6l-4 5v1h16v-1l-4-5V3M12 15v7',
    sound:'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 6q6 6 0 12',
    mute:'M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5',
    enter:'M20 5v10H4m5-5-5 5 5 5',
    keyboard:'M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M7 15h10',
    folder:'M2 6h7l2 3h11l-2 11H3zM3 6V4h7l2 2h8v3',
    load:'M3 14v6h18v-6M12 16V3m-5 5 5-5 5 5'
  };
  const svg = path => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  const icon = name => svg(paths[name]);
  const motifs = [
    ['#79d2ba','M2 19l7-14 5 10 3-6 5 10H2zM7 10l2 1 2-1'],
    ['#b59bfa','M3 10v4m4-7v10m5-14v18m5-15v12m4-8v4'],
    ['#c59ef3','M4 16l12-12 4 4L8 20H4zM13 7l4 4'],
    ['#79b8ff','M4 6h16v14H4zM4 11h16M8 3v5m8-5v5M8 15h2'],
    ['#c39af2','M6 6q-6 6 0 12M18 6q6 6 0 12M9 9q-3 3 0 6m6-6q3 3 0 6M12 12h.1'],
    ['#69cce7','M2 8q3-4 7 0t7 0q3-3 6 0M2 13q3-4 7 0t7 0q3-3 6 0M2 18q3-4 7 0t7 0q3-3 6 0'],
    ['#6adee8','M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M4 12Q-4 22 12 15T20 9'],
    ['#8ccfb2','M3 5h6l3 2 3-2h6v14h-6l-3 2-3-2H3zM12 7v14'],
    ['#bca0dc','M3 12a6 6 0 1 1 12 0 6 6 0 1 1-12 0M9 12a6 6 0 1 1 12 0 6 6 0 1 1-12 0'],
    ['#8cc6d7','M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15'],
    ['#adc5f7','M6 18a4 4 0 1 1 1-8 6 6 0 0 1 12 1 3.5 3.5 0 0 1 0 7z'],
    ['#a0abc4','M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h4']
  ];
  function symbol(tab,practice) {
    const hash = Array.from(tab.host).reduce((a,c)=>(a*31+c.codePointAt(0))>>>0,0);
    const [color,d] = motifs[(practice ? tab.id-1 : hash)%motifs.length];
    const shape=svg(d).replace('currentColor',color).replace('<path','<rect width="24" height="24" rx="6" stroke="none" fill="'+color+'" fill-opacity=".13"/><path transform="translate(3 3) scale(.75)"');
    return shape;
  }
  // A small coastal illustration per window. The tick strip maps real tab indices.
  function scene(tab,items) {
    const [sky,glow,sun,ridge] = [
      ['#273549','#87adae','#cbf6fa','#50687a'],
      ['#33383f','#9dbaf6','#b5f3f8','#8355b9'],
      ['#292947','#a793bc','#d9e5fb','#695174']
    ][(tab.number-1)%3];
    const peers = items.filter(t=>t.win===tab.win).sort((a,b)=>a.index-b.index);
    const total = Math.min(18,peers.length);
    const start = Math.max(0,Math.min(peers.indexOf(tab)-8,peers.length-total));
    const span = 274/total;
    const ticks = peers.slice(start,start+total).map((t,i)=>
      '<rect x="'+(13+span*i)+'" y="132" width="'+(span-4)+'" height="4" rx="2" fill="'+(t.id===tab.id?'#b9cff9':'#555964')+'"/>').join('');
    let lines='';
    for(let j=0;j<35;j++) {
      const y=91+j*1.1, x=194+Math.sin(j*8)*13;
      lines+='<path d="M'+x+' '+y+'h'+(3+(j*19)%30)+'" stroke="'+sun+'" opacity=".5"/>';
    }
    return `<svg viewBox="0 0 300 146" preserveAspectRatio="xMidYMax slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${glow}"/></linearGradient>
        <linearGradient id="sea" x2="0" y2="1"><stop stop-color="${ridge}"/><stop offset="1" stop-color="#191f2a"/></linearGradient>
        <radialGradient id="sunrise"><stop stop-color="${sun}" stop-opacity=".7"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
      </defs>
      <path fill="url(#dusk)" d="M0 0h300v90H0z"/>
      <circle cx="207" cy="64" r="82" fill="url(#sunrise)"/>
      <circle cx="207" cy="64" r="23" fill="${sun}"/>
      <path d="M156 54h41m-16 3h46m7-21h52m-25 3h34M6 44h38m-20 3h52" fill="none" stroke="${sun}" opacity=".45" stroke-linecap="round"/>
      <path fill="${ridge}" opacity=".7" d="M0 67l32-12 38 13 15-4 55 14 34-7 9 3 17 2 24 8 33-16 17 2 26-9v31H0z"/>
      <path fill="${sky}" opacity=".75" d="M0 75l42-8 64 9 25-1 40 13h56l26-10 10-1 20-11 17-4v30H0z"/>
      <path fill="url(#sea)" d="M0 89h300v37H0z"/>${lines}
      <path stroke="#dde8fc" opacity=".38" d="M110 96h55m-20 4h22m-1 4h13m60-5h35m-163 9h46m-116 5h56m31 5h38m57-5h28"/>
      <path fill="#242732" d="M0 64l31 4 14-3 46 16 5 5 22 5 2 5 24 5H0zM300 76l-31 7-10 6-19 3h60z"/>
      <path fill="#161d26" d="M0 71l16 8 36 1 20-5 28 6 12 6 3 8 31 14 16 3 8 5 32 6 31-4 27-14 21-4 19-9v54H0z"/>
      <path d="M74 78l4-31h8l4 32z" fill="#cedcfa"/>
      <path d="M82 47h5l4 32-9-1zM74 47h16v3H74zM75 41l7-6 7 6zM81 33h2v4h-2z" fill="#29262d"/>
      <path fill="#456ec1" d="M77 58h9l1 7H76z"/>
      <rect x="77" y="41" width="10" height="6" fill="${sun}" stroke="#252530" stroke-width="2"/>
      <path d="M87 43l68-11v21l-68-8" fill="${sun}" opacity=".11"/>
      <path d="M128 37q4-3 9 2 2-5 7-5m-23 11q3-2 6 1 1-3 4-3m16-18q4-2 7 1 2-4 6-4" fill="none" stroke="#24232c" stroke-width="1.6" stroke-linecap="round"/>
      <path fill="#131920" d="M0 59l8-9 9 13-4-1 12 15 3-18 9 18h-4l8 9 42-4 27 13 19 19 45 10h76l50-12v34H0z"/>
      ${ticks}</svg>`;
  }
  return { icon, symbol, scene };
})();
