'use strict';
const Art=(()=>{
  const paths={
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3v.1',
    folder:'M2 7V5a1 1 0 0 1 1-1h6l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Zm0 2h20',
    import:'M3 14v5q0 2 2 2h14q2 0 2-2v-5M7 8l5-5 5 5M12 3v12',
    export:'M3 15v4q0 2 2 2h14q2 0 2-2v-4M7 10l5 5 5-5M12 15V3',
    undo:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
    down:'M6 9l6 6 6-6',left:'M14 6l-6 6 6 6',right:'M10 6l6 6-6 6',close:'M5 5l14 14M19 5 5 19',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
    sort:'M6 20V4L2 8m8-4h12M11 10h8m-8 6h5',
    compact:'M3 3h4v4H3zM10 3h4v4h-4zM17 3h4v4h-4zM3 10h4v4H3zM10 10h4v4h-4zM17 10h4v4h-4zM3 17h4v4H3zM10 17h4v4h-4zM17 17h4v4h-4z',
    open:'M10 5H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-5M13 3h8v8M21 3 10 14',
    mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 1 1-14 0ZM12 2v7M5 10h14',
    shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
    check:'M4 12l5 5L20 6'
  };
  const shapes=[
    '<path d="M16 1 31 10 16 19 1 10Z"/><path opacity=".72" d="M1 16 5 13.6 16 20.5 27 13.6 31 16 16 25Z"/><path opacity=".45" d="M1 22 5 19.6 16 26.5 27 19.6 31 22 16 31Z"/>',
    '<path d="M16 0C18 10 22 14 32 16 22 18 18 22 16 32 14 22 10 18 0 16 10 14 14 10 16 0Z"/><circle cx="26" cy="5" r="2.6" opacity=".6"/>',
    '<path d="M2 25 13 6 24 25ZM17 12 22 5 31 25H26Z"/><circle cx="6" cy="7" r="3" opacity=".7"/>',
    '<path d="M1 13 31 2 21 30 13 19 26 7 10 17Z"/>',
    '<path d="M29 3Q29 29 10 25L25 8 6 25Q0 3 29 3Z"/><path d="m3 28 18-16L6 30Z" opacity=".6"/>',
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3.2"><path d="M3 14v4m5-9v14m5-20v26m6-18v10m5-15v20m5-12v4"/></g>',
    '<path d="M2 5q8-2 13 2v21q-6-4-13-2ZM30 5q-8-2-13 2v21q6-4 13-2Z"/>',
    '<path fill-rule="evenodd" d="M30 16a14 14 0 1 1-28 0 14 14 0 1 1 28 0M24 8l-11 5-5 11 11-5Z"/><circle cx="16" cy="16" r="2"/>',
    '<path d="m10 6-9 10 9 10 3-3-6-7 6-7zm12 0 9 10-9 10-3-3 6-7-6-7z"/>',
    '<path d="M3 3q13 0 13 13Q3 16 3 3M29 3Q16 3 16 16 29 16 29 3M3 29Q16 29 16 16 3 16 3 29M29 29Q16 29 16 16 29 16 29 29"/>',
    '<path d="M14 2a14 14 0 1 0 16 17Q9 25 14 2Z"/><path opacity=".75" d="m24 2 1.5 5.5L31 9l-5.5 1.5L24 16l-1.5-5.5L17 9l5.5-1.5Z"/>',
    '<path d="M6 5q0-3 4-3h12q4 0 4 3v25L16 23 6 30Z"/>',
    '<path d="M16 1 29 8 16 15 3 8Z"/><path opacity=".6" d="M3 10 15 17V31L3 24Z"/><path opacity=".85" d="M17 17 29 10V24L17 31Z"/>',
    '<path d="M2 22Q1 15 7 14A10 10 0 0 1 26 14Q35 17 28 25H6Z"/>',
    '<path d="M19 0 3 19H14L12 32 29 11H18Z"/>',
    '<circle cx="16" cy="16" r="9"/><ellipse cx="16" cy="16" rx="16" ry="5.5" transform="rotate(-39 16 16)" stroke="currentColor" stroke-width="2.4" fill="none"/>',
    '<path d="M3 4H29V10H3ZM3 13H15V28H3Z"/><path d="M18 13H29V28H18Z" opacity=".6"/>',
    '<path fill-rule="evenodd" d="M16 31Q-8 10 16 1 40 10 16 31M21 13A5 5 0 1 1 11 13 5 5 0 1 1 21 13"/>',
    '<path d="M3 28V16H9V28ZM13 28V4H19V28ZM23 28V10H29V28Z"/>',
    '<path d="M2 6h28v21H2z" opacity=".46"/><path d="m2 26 9-12 7 7 5-5 7 10z"/><circle cx="22" cy="11" r="3"/>',
    '<path d="M16 1Q19 11 30 15 19 19 16 31 13 19 2 15 13 11 16 1M16 10 11 15 16 21 21 15Z" fill-rule="evenodd"/>',
    '<path d="M28 24a12 12 0 1 1-13-20v14H28Z"/><path d="M18 2Q29 3 30 15H18Z" opacity=".65"/>',
    '<path d="M16 1Q38 28 16 31-6 28 16 1Z"/><circle cx="11" cy="21" r="3" fill="#183366" opacity=".35"/>',
    '<path d="M8 2H24V6L19 13 29 28Q29 30 26 30H6Q3 30 3 28L13 13 8 6ZM12 19H20L16 13Z" fill-rule="evenodd"/>'
  ];
  function glyph(i) {
    return '<svg aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">'+shapes[i]+'</svg>';
  }
  function icon(i) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[i]+'"/></svg>';
  }
  function wave(){
    let lines='';
    for(let j=0;j<53;j++) {
      const t=j/52;
      lines+='<path d="M0 '+(80+90*t)+' C210 '+(220-150*t)+' 200 '+(-80+340*t)+' 419 '+(90+47*t)+' S645 '+(180-260*t)+' 890 '+(20+100*t)+'"/>';
    }
    return '<svg viewBox="0 0 880 210" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sea"><stop stop-color="#287afe" stop-opacity="0"/><stop offset=".22" stop-color="#386eff"/><stop offset=".47" stop-color="#2ff5ee"/><stop offset=".75" stop-color="#6089ff"/><stop offset="1" stop-color="#ad7dff" stop-opacity=".15"/></linearGradient></defs><g stroke="url(#sea)" stroke-width=".87" opacity=".69" fill="none">'+lines+'</g></svg>';
  }
  return {glyph,icon,wave};
})();
