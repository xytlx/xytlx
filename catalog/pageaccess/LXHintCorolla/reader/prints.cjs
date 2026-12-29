// Four original spot illustrations, composed from cut-paper silhouettes and fine ink lines.
const ink='#23262b', paper='#dff3f5', orange='#6695f1'
function path(d,fill=ink){return '<path d="'+d+'" fill="'+fill+'"/>'}
function stroke(d,color=ink,w=1){return '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'"/>'}
function circle(x,y,r,c=orange){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'}
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const birds=stroke('M17 36q4-1 7 3 1-5 7-6M31 48q5-2 8 2 2-5 7-5M39 27q4-2 7 2 3-5 7-4',ink,1.6)
const water=path('M0 97H220V160H0Z')+
  repeat(19,i=>stroke('M0 '+(99+i*3.4)+repeat(11,j=>'m'+(j%3+1)+' 0h'+Math.round(12+10*Math.sin(i*j+1)**2)),paper,1.1))
const light=circle(134,65,46)+birds+water+
  path('M0 147 44 114 77 100 113 96 137 94 168 80 189 86 220 69V160H0Z')+
  path('M105 100 110 49H129L134 99Z',paper)+stroke('M105 100 110 49H129L134 99',ink,2)+
  path('M121 50 124 95 133 96 129 50ZM106 45h27v6h-27ZM109 34h21v12h-21ZM105 34l14-10 15 10ZM118 19h2v10h-2ZM114 63h3v7h-3Zm-1 17h4v9h-4Z')+
  path('M112 37h5v6h-5Zm7 0h4v6h-4Z',paper)+
  repeat(26,i=>stroke('M'+(i*8+11)+' '+(155-i*2+(i%4)*2)+'l'+(11+i%6)+' -7',paper,.85))+
  repeat(16,i=>stroke('M'+(91+i*8)+' '+(142-i*1.6)+'l22 -10',paper,1.2))
const surf=path('M0 21Q91 11 115 49T220 76V160H0Z')+
  repeat(14,i=>stroke('M-8 '+(24+i*5)+'Q65 '+(12+i*4)+' 109 '+(47+i*6)+'T235 '+(76+i*4),paper,i%4===1?2:1))+
  path('M0 96Q55 74 88 111T220 132V160H0Z',orange)+
  repeat(27,i=>circle((i*43)%210,110+(i*37)%47,1+i%3,ink))+
  circle(174,33,18)+stroke('M14 7q65-4 84 13M142 56h61M163 61h30',ink,1.4)
const garden=repeat(3,i=>stroke('M'+(33+i*71)+' 161 Q'+(104+i*44)+' 78 '+(38+i*69)+' 8',ink,3))+
  repeat(13,i=>{
    const x=(i*61)%188+21,y=19+(i*49)%114
    return '<g transform="translate('+x+' '+y+') rotate('+(i%2===0?-24:64)+')">'+path('M-26 0Q0-29 30-5Q12 18-26 0')+stroke('M-26 0L25 -4',paper,1.4)+'</g>'
  })+repeat(3,i=>circle(43+i*62,79+i%2*26,25)+path('M'+(43+i*62)+' '+(57+i%2*26)+'l10 -6 -6 8 9 4 -12 -1 -6 7 2-9 -12-2Z'))
const hills=circle(73,49,28)+birds+path('M0 80 62 54 93 87 142 72 210 89 220 78V160H0Z')+
  repeat(16,i=>stroke('M-2 '+(94+i*5)+'Q61 '+(41+i*4)+' 115 '+(99+i*5)+'T240 '+(79+i*5),paper,1.1))+
  path('M0 160V134Q88 141 125 111T220 75V160Z')+
  repeat(28,i=>stroke('M'+(i*9)+' 160l23 -'+(12+i*2.5),paper,1.2))
module.exports=[light,surf,garden,hills].map(content=>{
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 160"><rect width="220" height="160" fill="'+paper+'"/>'+content+'</svg>'
  return 'url(data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')+')'
})
