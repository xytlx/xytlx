function icon(name,size=20){
  const paths={
    map:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    mouse:'M12 2C8 2 5 5 5 9v6a7 7 0 0014 0V9c0-4-3-7-7-7ZM12 6v4',
    puzzle:'M4 5h5a3 3 0 116 0h4v5a3 3 0 110 6v4h-5a3 3 0 10-6 0H4v-5a3 3 0 100-6Z',
    upload:'M4 15v5h16v-5M12 15V3M6 9l6-6 6 6',download:'M4 15v5h16v-5M12 3v12M6 9l6 6 6-6',
    play:'M7 4l12 8-12 8z',tune:'M3 7h4m5 0h9M3 17h9m5 0h4M7 5h5v4H7zM12 15h5v4h-5z',
    reset:'M4 5v6h6M4 11a8 8 0 118 9 8 8 0 01-6-3',edit:'M4 16L16 4l4 4L8 20H4zM13 7l4 4',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    paste:'M8 5H5v16h14V5h-3M8 3h8v5H8zM9 12h6m-6 4h4',
    folder:'M2 19V5h7l2 3h11v11zM2 10h20',window:'M3 4h18v16H3zM3 9h18M6 6.5h1',
    up:'M12 20V4M5 11l7-7 7 7',down:'M12 4v16M5 13l7 7 7-7',top:'M4 4h16M12 21V8M6 14l6-6 6 6',
    end:'M4 20h16M12 3v13M6 10l6 6 6-6',back:'M4 9h11a5 5 0 010 10h-4M9 4L4 9l5 5',
    U:'M12 21V3M4 11l8-8 8 8',D:'M12 3v18M4 13l8 8 8-8',L:'M21 12H3M11 4l-8 8 8 8',R:'M3 12h18M13 4l8 8-8 8'
  };
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+paths[name]+'"/></svg>';
}
function chips(seq){
  return '<span class="path" aria-hidden="true">'+Array.from(seq,d=>icon(d)).join('')+'</span>';
}
