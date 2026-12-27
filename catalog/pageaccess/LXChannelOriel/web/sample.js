(() => {
  'use strict';
  // Fictional dispatches with original miniature prints.
  const prints=[
    `<rect width="240" height="150" fill="#fce7ce"/><circle cx="169" cy="53" r="32" fill="#ef4834"/>
    <path fill="#a3c8d5" d="M0 73 57 62 80 72 116 59 176 78 213 69 240 73V150H0"/>
    <path fill="#285fb3" d="M0 83H240V150H0z"/><path fill="#14376e" d="M0 67 29 56 62 72 86 79 116 105 75 116 34 111 0 134Z"/>
    <path d="m0 62 31-9 34 16 16 8-48-4-33 15Z" fill="#437672"/>
    <path d="M37 63 42 20H55L61 68Z" fill="#fff9e8"/><path d="m52 22 3-2 6 48-8-2Z" fill="#dfb69a"/>
    <path d="M39 24h19v4H39zm2-12h15v10H41z" fill="#142e4b"/><path d="M39 12 48 4l10 8zM40 36h17l1 8H39z" fill="#e8392b"/>
    <path stroke="#fff9e8" stroke-width="3" d="M45 15v5m6-5v5"/>
    <path fill="#142e4b" d="M47 51h4v8h-4zM23 52h14v10H23z"/><path d="M19 53 29 45l11 8Z" fill="#e84a32"/>
    <path stroke="#ffefd4" stroke-width="2.3" d="M150 86h40m-26 6h39m-61 7h35m2 6h15m-69 6h44m-51 7h35m47-21h36M6 141h59m-6-22h40"/>
    <path d="M0 144q50-20 84-12t62-8q37-18 94-16v42H0" fill="#102b61"/>
    <path d="M77 149q86-15 111-28t52-4" fill="none" stroke="#90c9e4" stroke-width="5"/>
    <path d="M90 32q8-1 12 5 3-6 10-6m-2-12q6 0 9 4 3-5 9-5" fill="none" stroke="#172e50" stroke-width="2.5"/>`,
    `<rect width="240" height="150" fill="#c2d9e2"/><circle cx="63" cy="43" r="23" fill="#fff1cc"/>
    <path d="M0 109 41 61l28 23 55-63 35 33 19-19 62 46v69H0" fill="#6792af"/>
    <path d="M75 78 124 21l41 39-22-8-8 10-13-20-9 20-14-4Z" fill="#fff8e9"/>
    <path fill="#25536b" d="m0 52 42 28 57 19 58-22 83-26v99H0"/><path fill="#84b0c2" d="m0 103 240-11v58H0"/>
    <path stroke="#f8e3bd" stroke-width="2" d="M41 116h67m-26 10h26m10-14h69M82 133h53"/>
    <path d="M0 80 51 125l54 25H0zm240 13-76 57h76" fill="#0a3b46"/>
    ${[8,22,33,42,206,217,232].map((x,i)=>`<path d="M${x} ${[41,63,83,69,77,49,37][i]}l-10 32h5l-10 29h11v15h8v-15h9l-9-29h6Z" fill="#103e47"/>`).join('')}`,
    `<rect width="240" height="150" fill="#f3dfbd"/><path d="M0 31h89v119H0z" fill="#f38653"/>
    <path d="M0 30 89 0h79l72 48v102H64V31Z" fill="#db5035"/>
    <path d="M86 146V77a42 42 0 0 1 84 0v69" fill="#ffd895"/><path d="M106 146V80a32 32 0 1 1 64 0v66" fill="#193e68"/>
    <path d="M109 104q32-21 60-11v56h-60Z" fill="#458eb0"/>
    <path d="m64 150 44-25h62l40 25" fill="#ffe7c0"/><path stroke="#d99760" stroke-width="3" d="M98 132h83m-101 9h111"/>
    <path fill="#962b2f" d="M183 0h57v150h-32z"/><path fill="#214664" d="M23 63h17v38H23z"/>`,
    `<rect width="240" height="150" fill="#ece5cf"/><circle cx="175" cy="45" r="30" fill="#ee6b46"/>
    <path d="M0 83q70-45 120 0t120-20v87H0" fill="#e6a745"/><path d="M0 61q40-20 122 34t118 1v54H0" fill="#729473"/>
    <path d="m0 112 76-17 164 49v6H0" fill="#1a5154"/>
    <path d="m30 101 46-38 52 39Z" fill="#c83a29"/><path fill="#fff4d9" d="M43 99h76v25H43z"/><path fill="#193250" d="M52 105h14v12H52zm30 0h14v19H82z"/>`
  ];
  const text=[
    ['en-GB','North Point','The lighthouse trail is open again. Follow the cliff path at low tide for a view of the old signal station.',0],
    ['zh-Hans','山野手记','清晨的雾刚散，雪山倒映在湖面上。沿着北岸的木栈道走，可以看到成片的冷杉。',1],
    [null,'Studio 14','An afternoon of printmaking in the old quarter. The courtyard doors open at two.',2],
    ['fr','Carnet du sud','La lumière de septembre transforme les collines. Une petite maison se cache entre les oliviers.',3],
    [['en','ja'],'Paper & Ink','New prints arrive on Friday. 金曜日に新しい版画が届きます。'],
    ['es-MX','Punto de luz','Esta semana abrimos el taller para compartir nuestros cuadernos de viaje.'],
    ['en-US','Tide Lines','We added three coastal walks to the map, including the quiet path past the eastern dunes.'],
    ['zh-Hant','海邊書屋','週末的讀書會移到海邊，請帶一本喜歡的詩集。'],
    ['ja','朝の便り','明日の朝市では、季節の果物と手作りの小さな器が並びます。'],
    ['','The Observatory','Meet on the upper terrace after sunset to watch the first stars appear.'],
    [['fr','zh-Hans'],'Atelier Bleu','Entrée libre ce soir. 今晚免费入场。'],
    ['en','Field Library','The reading room has a new shelf of illustrated atlases and hand-drawn maps.']
  ];
  globalThis.OrielSample=()=>text.map(([lang,author,body,n],i)=>({
    ...OrielCore.classify(Array.isArray(lang)?lang:[lang]),author,text:body,
    source:Array.isArray(lang)?'several':lang===null?'none':!lang?'empty':i%2?'nested':'direct',
    image:n===undefined?'':`<svg aria-hidden="true" viewBox="0 0 240 150" preserveAspectRatio="xMidYMid slice">${prints[n]}</svg>`
  }));
})();
