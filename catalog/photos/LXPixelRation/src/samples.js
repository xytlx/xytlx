// Three original illustrations drawn directly into local rasters.
async function samples() {
  let seed = 718
  const random = () => (seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 960
  const ctx = canvas.getContext('2d', {willReadFrequently:true})
  const fill = (color,d) => { ctx.fillStyle=color; ctx.fill(new Path2D(d)) }
  const line = (color,width,d) => {
    ctx.lineWidth=width
    ctx.strokeStyle=color
    ctx.stroke(new Path2D(d))
  }
  const oval = (color,x,y,w,h=w,r=0) => {
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.ellipse(x,y,w,h,r,0,Math.PI*2)
    ctx.fill()
  }
  const shade = (y,h,...colors) => {
    const g=ctx.createLinearGradient(0,y,0,h)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  const file = async name => new File([await new Promise(done=>canvas.toBlob(done))],name,{type:'image/png'})
  const grain = amount => {
    const frame=ctx.getImageData(0,0,1280,960)
    for (let i=0; i<frame.data.length; i+=4) {
      const delta=amount*(random()+random()-1)
      for(let k=0;k<3;k++) frame.data[i+k]+=delta
    }
    ctx.putImageData(frame,0,0)
  }
  ctx.fillStyle=shade(0,720,'#8275bb','#f7b4ab','#ffe1aa')
  ctx.fillRect(0,0,1280,960)
  oval('#fff1c3',909,333,175)
  for (let i=0;i<115;i++) {
    const x=random()*1450-100, y=random()*480
    oval(y<180?'#f9d3e488':'#ffe8c293',x,y,random()*104,random()*3)
  }
  const ridge = (base, amplitude,phase,color) => {
    let d='M-10 970'
    let noise=0
    for(let x=-10;x<=1290;x+=4) {
      noise=noise*.86+(random()-.5)*13
      const y=base+amplitude*(Math.sin(x*.009+phase)+.31*Math.cos(x*.021)+.12*Math.sin(x*.045))+noise
      d+=' L'+x+' '+y
    }
    fill(color,d+'V970Z')
  }
  ridge(456,67,0,'#d8868e')
  ridge(532,84,1.4,'#ac6d8b')
  ridge(630,112,.4,'#745682')
  fill(shade(615,960,'#f2a899','#715689'),'M0 637H1280V960H0Z')
  for(let i=0;i<350;i++) oval('#ffe1b49c',918+(random()-.5)*330,640+random()*300,random()*50,1.2)
  fill('#514377','M0 576Q244 577 436 682L816 718L0 728Z M1280 523Q1165 597 984 690L1280 683Z')
  fill('#393462','M1280 620Q1174 668 1122 753L802 855H1280Z')
  function pine(x,y,h,color) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(h/100,h/100)
    let d='M0 -100'
    for(let i=0;i<10;i++) d+=' L'+(2+i*1.7)+' '+(-82+9*i)+'l-'+(2+i*.85)+' -3'
    fill(color,d+'L0 0Z')
    ctx.scale(-1,1)
    fill(color,d+'L0 0Z')
    ctx.restore()
  }
  for(let i=0;i<170;i++) {
    const x=960+random()*345
    pine(x,861-(x-960)*.49,16+random()*(x-940)*.43,'#36305a')
  }
  ridge(881,78,5.4,'#292345')
  for(let i=0;i<32;i++){
    const x=1050+random()*250
    pine(x,982,60+random()*(x-1000)*1.1,'#211f40')
  }
  for(const [x,y,z] of [[1010,170,1],[1060,130,.58],[1124,186,.75],[969,219,.45]]) {
    ctx.save(); ctx.translate(x,y); ctx.scale(z,z)
    fill('#583857','M-35 -10 Q-9 -10 0 1Q10 -14 32 -15Q9 -6 1 8Z')
    ctx.restore()
  }
  // Profile, windswept hair and scarf
  const ink='#24203f'
  fill(ink,'M495 127 C412 52 261 80 254 199Q245 281 323 319C171 368 207 505 -36 531L-26 655C121 630 228 601 289 522Q210 664 85 725C348 701 469 573 531 416Z')
  for(let i=0;i<84;i++){
    const y=random()*240
    line(i%2?'#45305b':'#302547',random()*5,'M490 '+(117+y)+' C138 '+(50+y)+' 342 '+(540+y)+' -15 '+(383+1.3*y))
  }
  fill(shade(260,653,'#ec8266','#ffac77','#ac4650'),'M477 200Q698 128 724 326Q713 362 759 407Q777 422 736 432L738 449L725 458Q743 467 727 476Q733 530 692 521L621 509L605 636L377 555Z')
  fill('#a84758','M491 341L690 519L621 509L605 616L413 542Z')
  fill(ink,'M714 288Q684 332 640 347L599 418L559 403Q540 508 451 574L282 483Q365 385 329 279C295 33 694 2 727 276L727 337Z')
  fill('#ffae81','M591 364C525 308 517 411 579 425Z')
  line('#b65757',6,'M580 386 Q549 349 553 387L568 402')
  line('#f9ca78',6,'M577 411 C540 454 608 476 595 425')
  fill('#412341','M651 360Q686 334 719 353L706 359Q692 350 651 360 M669 378Q705 386 724 365L706 388Z')
  line('#743345',4,'M731 456L703 453M716 419L727 414')
  line('#ffd69b',5,'M724 324Q713 362 759 407Q777 422 736 432M727 476Q733 530 692 521')
  for(let i=0;i<29;i++){
    const x=random()*90
    line(i%4?'#4b3156':'#966070',1+random()*2,'M717 '+(253+x*.5)+' C'+(588+x)+' '+(-51+x)+' 270 '+(36+x)+' '+(275+x)+' 353')
  }
  line(ink,6,'M681 219Q628 290 638 359T620 443M678 240 Q645 282 670 329')
  line('#ef855d',5,'M364 166 C469 40 680 82 720 255')
  fill('#191b36','M73 965Q85 763 208 714L394 579L596 585L750 703Q827 777 864 965Z')
  fill('#454073','M407 963Q454 721 574 697Q796 625 852 960Z')
  fill('#6f5786','M565 963Q606 760 717 752Q795 773 851 963Z')
  fill('#262442','M474 963Q505 747 649 708L579 652Q343 716 308 963Z')
  line('#a67888',5,'M474 963Q505 747 649 708')
  fill('#ca4552','M508 628Q333 566 214 689Q110 787 -41 706L-20 812Q191 866 269 744L489 702Z')
  fill('#f4674d','M390 492C444 506 633 507 674 617L728 703Q631 664 566 732Q392 686 304 614Z')
  fill('#ac374f','M342 564Q453 634 642 617Q493 637 456 658L566 732Q373 674 304 614Z')
  fill('#ffaf61','M390 492Q607 501 663 598Q557 530 374 519Z')
  line('#ffb757',10,'M362 534Q531 566 591 609M660 625L694 690M323 592L424 650')
  for(let i=0;i<160;i++){
    const x=random()*1350-30,y=780+random()*170
    if(x>130 && x<850) continue
    line('#312347',3,'M'+x+' '+y+'l-49 166')
    oval(i%3?'#e68c64':'#ffcf86',x,y,random()*7,random()*12,.45)
  }
  grain(42)
  const portrait=await file('Golden-hour.png')

  ctx.fillStyle='#fff3db'
  ctx.fillRect(0,0,1280,960)
  ctx.fillStyle='#ee6045'
  ctx.fillRect(0,0,1280,256)
  ctx.fillStyle='#241e44'
  ctx.font='bold 138px Georgia, serif'
  ctx.fillText('Field Notes',67,175)
  ctx.font='bold 42px sans-serif'
  ctx.fillText('Nº 04',1042,102)
  ctx.fillText('ALPINE  /  SUMMER',66,340)
  const words=['Ridge trail','Wild aster','Lower basin','Amber light','Pine forest','Lakeshore','High meadow']
  for(let col=0;col<3;col++) {
    for(let j=0;j<16;j++) {
      const x=66+col*397, y=394+j*33
      ctx.font='21px monospace'
      ctx.fillText(String(100+col*16+j)+'  '+words[(j+col)%7].padEnd(15)+' '+(250+j*8)+' m',x,y)
      line('#cabeac',1,'M'+x+' '+(y+8)+'h350')
    }
  }
  const text=await file('Field-notes.png')
  ctx.clearRect(0,0,1280,960)
  {
    ctx.save()
    ctx.translate(640,393)
    fill('#237467','M-9 0 Q-13 319 133 550L162 550 Q20 312 10 0M29 389Q-158 200 -250 290Q-160 433 29 389M70 423Q126 218 275 255Q234 391 70 423')
    for(let i=0;i<11;i++) {
      ctx.rotate(Math.PI*2/11)
      oval('#7453cc',0,-165,76,155,.11)
      oval('#a084e9',0,-141,31,75,.11)
    }
    oval('#ffcd63',0,0,104)
    oval('#e8863f',0,0,59)
    oval('#ffbd4c',0,0,40)
    ctx.restore()
  }
  return [portrait,text,await file('Asters.png')]
}
