const paths={
  plus:'M12 5v14M5 12h14',
  down:'m6 9 6 6 6-6',
  inbox:'M4 6h16l2 9v5H2v-5zM2 15h6l2 2h4l2-2h6',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4',
  import:'M4 14v6h16v-6M12 3v12m-5-5 5 5 5-5',
  export:'M4 14v6h16v-6M12 15V3M7 8l5-5 5 5',
  search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 6 5 5',
  arrow:'M4 12h16m-5-5 5 5-5 5',
  close:'M6 6l12 12M18 6 6 18',
  reply:'M10 5 3 11l7 6v-4c7 0 9 2 11 6 0-8-3-10-11-10Z',
  ack:'m3 12 5 5L19 6m-7 10 2 2 8-9',
  tick:'m4 12 5 5L20 6',
  sample:'M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10Z',
  send:'M3 4l18 8-18 8 2-8zM5 12h9',
  compose:'M13 4H4v16h16v-9M10 14l1-4 8-8 3 3-8 8z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9c0-4 6-4 6 0 0 2-3 2-3 5m0 3h.01',
  copy:'M8 8h12v13H8zM4 16V3h12',
  box:'m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',
  disk:'M3 5h18v12H3zM9 21h6m-3-4v4',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7v6l4 2',
  chat:'M21 15a3 3 0 0 1-3 3H9l-6 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3zM8 9h8m-8 4h5'
};
function icon(name){
  return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
}
function avatar(name){
  const n=info.roles.indexOf(name)%4;
  const bg=['#bdd7ff','#c5d6fa','#c9baff','#a7e5cd'][n];
  const ink=['#173c9b','#174bb5','#4d3493','#155d53'][n];
  const face=[
    '<rect x="7" y="12" width="26" height="19" rx="7"/><path d="M20 13V8" stroke="currentColor" stroke-width="2.6"/><circle cx="20" cy="7" r="2.5"/>',
    '<path d="M8 7l9 6h6l9-6v17c0 10-24 10-24 0z"/>',
    '<path d="M5 23Q6 10 20 10t15 13l-5 8-5-2-5 3-5-3-5 2z"/><circle cx="20" cy="8" r="2"/>',
    '<rect x="8" y="13" width="24" height="18" rx="9"/><path d="M20 16q-10 0-10-9 10 0 10 9 0-11 10-11 0 11-10 11"/>'
  ][n];
  return '<svg class="avatar" aria-hidden="true" style="color:'+ink+';background:'+bg+'" viewBox="0 0 40 40"><g fill="currentColor">'+face+'</g><g fill="white"><rect x="14" y="18" width="3.4" height="6" rx="1.7"/><rect x="23" y="18" width="3.4" height="6" rx="1.7"/></g></svg>';
}
const letter='<svg class="letter" viewBox="0 0 240 154" aria-hidden="true">'+
  '<g fill="none" stroke="#8cb3ff" stroke-width="1.5"><path d="M-5 91q39-56 84-11t85 16 83-64" stroke-dasharray="5 5"/><path d="M33 43h12m-6-6v12m140-24h12m-6-6v12M190 119h12m-6-6v12"/></g>'+
  '<g transform="rotate(-13 118 76)"><rect x="56" y="42" width="123" height="82" rx="9" fill="#1538b6"/><rect x="56" y="35" width="123" height="82" rx="9" fill="#a8caff"/>'+
  '<path d="M56 110 106 68h23l50 42q0 7-8 7H64q-8 0-8-7" fill="#d8e7ff"/><path d="M56 43q0-8 8-8h107q8 0 8 8l-54 41q-8 6-16 0z" fill="white"/>'+
  '<path d="M65 108h40m-36-6h19" stroke="#8bb0f9" stroke-width="2"/></g>'+
  '<g transform="translate(162 94) rotate(12)"><circle r="30" fill="#63e5f0"/><circle r="24" stroke="#1e61e5" fill="none" stroke-dasharray="2 3" stroke-width="1.6"/><path d="m-12 0 8 8L12-9" fill="none" stroke="#233572" stroke-linejoin="round" stroke-linecap="round" stroke-width="5"/></g></svg>';
