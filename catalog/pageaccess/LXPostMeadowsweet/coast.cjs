// Original vector scenery. Shared by the search strip and sample attachments.
module.exports = function coast(){
  let seed=730;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const many=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('');
  const at=(id,x,y,s=1)=>'<use href="#'+id+'" transform="translate('+Math.round(x)+' '+Math.round(y)+') scale('+s.toFixed(2)+')"/>';
  const hills=many(110,()=>{
    const x=548+rnd()*224;
    return at('pine',x,121-(x-548)*0.19+Math.sin(x/29)*5,.18+rnd()*.75);
  });
  const ripples=many(104,()=>{
    const x=90+Math.round(rnd()*500);
    return '<path d="M'+x+' '+Math.round(132+rnd()*70)+'h'+Math.round(3+rnd()*32)+'"/>';
  });
  const field=many(49,i=>{
    const x=410+rnd()*344,y=240-(x-410)*.28+Math.sin(x/23)*7+rnd()*36;
    return at(i%4===0?'bells':'stalk',x,y,.5+rnd()*.95);
  });
  return `<svg class="panorama" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 740 210" aria-hidden="true">
  <defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#8fc9ff"/><stop offset=".68" stop-color="#e3f7ff"/></linearGradient>
    <linearGradient id="sea" x2=".1" y2="1"><stop stop-color="#75c9eb"/><stop offset="1" stop-color="#297adc"/></linearGradient>
    <linearGradient id="mist"><stop stop-color="#e9f4ff"/><stop offset="1" stop-color="#e9f4ff" stop-opacity="0"/></linearGradient>
    <g id="pine"><path d="M-8 0L-4-8H-6L-2-16H-4L0-29 5-14H3L7-6H5L9 0Z" fill="#15567d"/></g>
    <g id="boat"><path d="M0 0H26L22 4H5Z" fill="#1b4782"/><path d="M2-2L15-29V-2ZM17-2V-22L25-2" fill="white"/></g>
    <g id="bird"><path d="M0 0Q6-1 10 4Q14-3 22-4Q13 1 10 7Z" fill="#174476"/></g>
    <g id="stalk">
      <path d="M0 0Q-5-26-11-51" stroke="#87e2bb" stroke-width="1.6" fill="none"/>
      <path d="M-2-7Q-1-28 14-34Q11-19-2-7M-5-16Q-22-23-26-38Q-13-34-5-16" fill="#43b8a4"/>
      <path d="M-6-30Q-6-44 3-50Q3-39-6-30" fill="#94e4bc"/>
      <g fill="#f4ffff"><circle cx="-11" cy="-52" r="3.6"/><circle cx="-8" cy="-47" r="3"/><circle cx="-14" cy="-45" r="2.8"/><circle cx="-5" cy="-43" r="2"/><circle cx="-16" cy="-50" r="2"/><circle cx="-12" cy="-58" r="1.9"/></g>
    </g>
    <g id="bells"><path d="M0 0Q0-28 7-55" stroke="#67dfc7" fill="none"/><path d="M7-56l-4 9 4 4 3-5ZM3-45l-8 5 5 4 5-3M6-41l6 1 3 6-8-2" fill="#afa5ff"/></g>
    <g id="bay">
      <rect width="740" height="210" fill="url(#sky)"/>
      <circle cx="430" cy="70" r="38" fill="white" opacity=".88"/>
      <path d="M154 61h161q-31-2-41-10t-31-2q-26-25-58 1ZM478 33h209l-38-4q-19-21-49-13-17-20-46 3-10-4-22 6ZM327 86h126q-29-3-36-8t-21 0q-14-9-34 4Z" fill="#fff" opacity=".8"/>
      <path d="M0 120L182 75 207 83 251 66 344 102 382 89 425 112 537 62 640 101 740 40V137H0" fill="#a2cbef"/>
      <path d="M0 120L145 99 176 84 220 89 251 82 289 94 314 91 388 121 428 115 497 92 512 93 553 70 612 74 740 54V138H0" fill="#729fdc"/>
      <path d="M0 110Q120 90 184 105T262 104L327 124 391 131H0M412 133L490 113 551 99 640 74 740 107V133" fill="#477fbd"/>
      <path fill="url(#sea)" d="M0 128H740V210H0Z"/>
      <path stroke="#d4faff" stroke-width="1.2" opacity=".61" d="M0 130H740M303 149H485M294 169H366M283 173H318M340 172H368"/>
      <g stroke="white" stroke-width=".95" opacity=".52">${ripples}</g>
      ${at('boat',372,157,.86)}${at('boat',286,140,.46)}${at('boat',451,137,.28)}
      ${at('bird',312,39,.75)}${at('bird',344,53,.5)}${at('bird',316,64,.38)}${at('bird',389,32,.38)}
      <path d="M454 143L469 122 499 116 512 101 551 96 596 108 651 70 740 77V168L581 161Z" fill="#215582"/>
      <path d="M441 141L476 121 483 119 521 114 493 132 480 134 469 145Z" fill="#4275a4"/>
      <path d="M472 122L517 98 555 96 619 107 740 80V126L623 137 549 106 516 110Z" fill="#38a896"/>
      ${hills}
      <g transform="translate(533 50)">
        <path d="M-13 51L-7 1H7L13 51Z" fill="#fff"/>
        <path d="M3 1H7L13 51H4" fill="#b3cce7"/>
        <path d="M-11 36L-10 25H10L11 36Z" fill="#275ac9"/>
        <path d="M-3 51V42Q0 39 3 42V51M-2 17V10H2V17M-11 2V-2H11V2M-7-4V-13H7V-4M-10-14L0-21 10-14Z" fill="#143969"/>
        <path d="M-5-6V-11H0V-6" fill="white"/>
        <path d="M14 53V40L24 32 37 41V54" fill="white"/><path d="M9 42L24 30 42 42" fill="#2c5491"/>
      </g>
      <path d="M396 210Q501 176 544 157T631 126L740 79V210Z" fill="#198c83"/>
      <path d="M424 210L520 183 589 152 636 147 740 105V210Z" fill="#095775"/>
      <path d="M446 210L626 171 715 142 740 144V210" fill="#153970"/>
      ${field}
    </g>
  </defs>
  <use href="#bay"/><rect width="300" height="210" fill="url(#mist)"/>
  </svg>`;
};
