'use strict'
const Art=(()=>{
  const ns='http://www.w3.org/2000/svg'
  function draw(tag,attrs){
    const e=document.createElementNS(ns,tag)
    for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v)
    return e
  }
  const paths={
    book:'M12 6Q8 3 3 5V19Q8 17 12 20Q16 17 21 19V5Q16 3 12 6V20',
    open:'M2 18V5Q2 4 3 4H9L12 7H20V10M2 19L5 11H22L19 20H3Z',
    export:'M12 3V15M7 10L12 15L17 10M4 15V20H20V15',
    refresh:'M20 11A8 8 0 1 0 18 18M20 5V11H14',
    search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
    expand:'M6 8L12 2L18 8M6 16L12 22L18 16',
    collapse:'M6 3L12 9L18 3M6 21L12 15L18 21',
    down:'M6 9L12 15L18 9',right:'M9 6L15 12L9 18',
    x:'M6 6L18 18M18 6L6 18',
    lock:'M6 10H18V21H6ZM8 10V7A4 4 0 0 1 16 7V10M12 15V17',
    jump:'M5 19L19 5M7 5H19V17',
    edit:'M4 20L5 15L17 3L21 7L9 19ZM14 6L18 10M12 20H21',
    reset:'M4 4V10H10M4 10A8 8 0 1 1 5 17',
    branch:'M5 3V16Q5 19 8 19H18M5 9H16M13 6L16 9L13 12M15 16L18 19L15 22',
    leaf:'M4 20L15 9M6 17Q2 5 21 3Q21 22 6 17Z',
    mountain:'M2 19L10 5L14 12L17 8L22 19ZM7 11L10 13L13 11',
    map:'M3 5L9 3L15 6L21 4V19L15 21L9 18L3 20ZM9 3V18M15 6V21',
    lines:'M5 3H19V21H5ZM9 8H15M9 12H15M9 16H13',
    sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5',
    pine:'M12 2L5 12H8L3 18H21L16 12H19ZM12 18V22',
    ring:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M11 12H13',
    globe:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M3 12H21M12 3Q4 12 12 21Q20 12 12 3',
    window:'M3 5H21V19H3ZM3 9H21',
    check:'M4 12L10 18L20 6'
  }
  function icon(name,size=18){
    const s=draw('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.85,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true})
    s.append(draw('path',{d:paths[name]}))
    return s
  }
  function stamp(node){
    const el=document.createElement('span')
    el.className='stamp'
    el.setAttribute('aria-hidden','true')
    const key=node.host.split('.')[0]
    const motif={atlas:['mountain',0],flora:['leaf',1],herbarium:['pine',2],maps:['map',3],journal:['book',4],trails:['mountain',5],notes:['lines',6],climate:['sun',7],archive:['ring',4]}
    const pair=node.host.endsWith('.example')&&Object.hasOwn(motif,key)&&motif[key]
    const n=[...key].reduce((s,c)=>(s*31+c.charCodeAt(0))%8,0)
    el.classList.add('s'+(pair?pair[1]:n))
    el.append(pair?icon(pair[0],18):node.restricted?icon('lock',16):key.slice(0,1).toUpperCase())
    return el
  }
  function forest(){
    const s=draw('svg',{viewBox:'0 0 480 146',preserveAspectRatio:'xMaxYMax slice',width:'100%',height:'100%'})
    const add=(tag,attrs)=>s.append(draw(tag,attrs))
    const line=(d,stroke,width=1)=>add('path',{d,stroke,'stroke-width':width,fill:'none','stroke-linecap':'round'})
    add('circle',{cx:372,cy:54,r:22,fill:'#afedd2'})
    for(let i=0;i<13;i++)line('M'+(332-i*4)+' '+(45+i*4)+'h'+(20+i*5),'#c8f6e2',.55)
    const ridge='M0 133L62 123L103 124L152 107L180 111L231 81L249 88L287 56L319 81L339 77L366 93L428 65L490 92'
    add('path',{d:ridge+'V146H0Z',fill:'#306253',stroke:'#759b7d','stroke-width':1.2})
    for(let i=0;i<14;i++)line('M'+(287+i*2.4)+' '+(58+i*1.9)+'l-12 16 -4 -1 -17 21','#8cb08c',.7)
    for(let i=0;i<8;i++)line('M'+(230+i*2.6)+' '+(82+i*1.15)+'l-9 13 -16 10','#719981',.7)
    add('path',{d:'M0 142L105 119L168 123L234 103L265 111L324 89L347 100L376 94L416 69L480 79V150H0Z',fill:'#235444'})
    function pine(x,y,h,c){
      const pts=['M0 0']
      for(const side of [1,-1]){
        const half=[]
        for(let i=1;i<=9;i++){
          const a=i*10, w=side*(3+i*1.75)
          half.push([w,a],[w*.44,a-3])
        }
        if(side<0)half.reverse()
        pts.push(...half.map(p=>'L'+p.join(' ')))
      }
      add('path',{d:pts.join('')+'Z',fill:c,transform:'translate('+x+' '+(y-h)+') scale('+h/100+')'})
      line('M'+x+' '+y+'v-'+h*.8,c,h*.028)
    }
    for(let i=0;i<58;i++)pine(114+i*7,139-Math.sin(i*.11)*6-31*(i/58),15+14*Math.sin(i*35)**2,'#184939')
    add('path',{d:'M0 146Q160 136 272 122T480 85V146Z',fill:'#164536'})
    for(let i=0;i<30;i++)pine(155+i*12,154,18+((i*13)%26)+i*.8,'#103c31')
    for(const [x,h] of [[410,99],[431,131],[458,109],[476,145],[383,78],[219,39]])pine(x,148,h,'#103c31')
    for(const [x,y] of [[318,32],[298,40],[317,46]])line('M'+x+' '+y+'q5 -1 7 3q3 -5 8 -5','#a4c4a2',1.4)
    return s
  }
  return {icon,stamp,forest}
})()
