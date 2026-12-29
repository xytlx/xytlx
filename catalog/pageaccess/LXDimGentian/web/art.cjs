// Original vector plates. The seed keeps the offline build byte-identical.
function alpine(){
  let seed=381;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const band=(id,a,b)=>'<linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>';
  let s='<defs>'+band('sky','#6195ef','#f9fcff')+band('ice','#ffffff','#d5eeff')+band('lake','#48bfcf','#224e9b')+
    '<radialGradient id="h"><stop stop-color="#fff"/><stop offset="1" stop-color="#ebffff" stop-opacity="0"/></radialGradient>'+
    '<g id="p"><path d="M0 0 -2 11 -1 10 -4 21 -2 20 -6 30 -3 29 -8 40 8 40 3 29 6 30 2 20 4 21 1 10 2 11Z"/></g></defs>'+
    '<path fill="url(#sky)" d="M0 0H1200V390H0Z"/><circle cx="360" cy="180" r="235" fill="url(#h)"/><circle cx="360" cy="180" r="91" fill="white"/>';
  for(let i=0;i<46;i++){
    const x=rnd()*1200,y=55+rnd()*210;
    s+='<ellipse fill="white" opacity=".35" cx="'+x+'" cy="'+y+'" rx="'+(14+rnd()*105)+'" ry="'+(1+rnd()*3)+'"/>';
  }
  function ridge(coords,color,rough){
    let path='M'+coords[0];
    for(let i=1;i<coords.length;i++){
      const [a,b]=coords[i-1],[x,y]=coords[i];
      for(let j=a+3;j<x;j+=3)path+='L'+j+' '+Math.round(b+(y-b)*(j-a)/(x-a)+rnd()*rough);
      path+='L'+x+' '+y;
    }
    return '<path fill="'+color+'" d="'+path+' V440H0Z"/>';
  }
  s+=ridge([[0,183],[97,130],[286,257],[351,218],[420,262],[570,195],[708,254],[1107,150],[1200,190]],'#a2bfee',9);
  s+=ridge([[0,185],[173,249],[248,186],[320,246],[419,290],[562,170],[611,182],[725,62],[803,174],[830,155],[947,255],[1111,155],[1200,221]],'url(#ice)',8);
  s+='<path fill="#789adb" d="M725 62 702 139 722 129 663 235 710 194 694 234 743 183 827 308 966 288 831 155 807 191 774 150 797 204 760 173 772 210 731 135Z M562 170 529 242 557 220 534 266 608 221Z M248 186 216 245 249 218 285 253Z"/>'+
    '<path fill="#446bc2" d="M725 62 744 152 768 176 756 145 808 208 783 197 845 293 702 329 722 246 742 227 710 251 729 190 698 218 725 155 713 156Z M831 155 840 214 819 197 866 281 959 288Z"/>'+
    '<path fill="#c7e1ff" d="M724 90 635 244 616 262 646 208 593 246 638 192 622 194Z M678 168 655 226 637 249Z"/>';
  s+=ridge([[0,241],[180,286],[272,251],[354,313],[540,361],[795,271],[864,291],[1044,180],[1200,230]],'#517ec5',6);
  s+=ridge([[0,220],[182,307],[320,344],[490,375],[678,331],[727,351],[920,284],[1200,200]],'#345ca9',5);
  s+='<path fill="url(#lake)" d="M0 377H1200V620H0Z"/><path fill="#d7ffff" opacity=".45" d="M240 377H700L350 536Z"/>';
  for(let i=0;i<460;i++){
    const x=Math.round(rnd()*1200),y=Math.round(378+rnd()*244);
    s+='<path stroke="'+(rnd()>.25?'#d4ffff':'#2254af')+'" opacity="'+(x<490&&x>260?'.5':'.25')+'" d="M'+x+' '+y+'h'+Math.ceil(rnd()*65)+'"/>';
  }
  function forest(x,end,y,dy,h,color){
    s+='<g fill="'+color+'">';
    for(let i=0;i<Math.abs(end-x);i+=2){
      const t=i/Math.abs(end-x),size=((1-t)*(.46+rnd())*h+6)/40;
      s+='<use href="#p" transform="translate('+Math.floor(x+(end-x)*t)+' '+Math.round(y+t*dy-size*40)+')scale('+size.toFixed(2)+')"/>';
    }
    s+='<path d="M'+x+' '+(y-3)+'l'+(end-x)+' '+dy+'H'+x+'Z"/></g>';
  }
  forest(0,480,321,72,80,'#224583');forest(1200,642,280,122,85,'#243a78');
  forest(0,321,399,36,100,'#123361');forest(1200,800,391,48,120,'#142e59');
  forest(0,200,450,138,222,'#0a203f');forest(1200,882,447,152,244,'#0a203f');
  s+='<path fill="#0a203f" d="M0 425 230 596H0ZM1200 422 836 601H1200Z"/>';
  s+='<g fill="#fff"><path d="M545 487 586 487 578 493H551Z"/><path d="M565 434V485H540Z"/><path opacity=".8" d="M569 445V485H584Z"/></g><path stroke="white" opacity=".67" d="M542 499h45m-34 6h27m-24 6h14"/>';
  return s;
}
function wave(){
  let s='<rect width="1200" height="600" fill="white"/>';
  for(let i=0;i<15;i++)s+='<path stroke="#dce4ef" stroke-width="2" d="M'+(70+i*76)+' 110v397 M70 '+(110+i*28)+'h1064"/>';
  for(const [i,color] of ['#0072b2','#009e73','#cc79a7'].entries()){
    let d='';
    for(let x=-532;x<=532;x+=2)d+=(d?'L':'M')+(602+x)+' '+(306-Math.cos(x/39+i*.94)*Math.exp(-x*x/120000)*(178-i*34)).toFixed(1);
    s+='<path fill="none" stroke="'+color+'" stroke-width="7" stroke-dasharray="'+['none','17 7','4 7'][i]+'" d="'+d+'"/>';
    s+='<path stroke="'+color+'" stroke-width="8" d="M'+(488+i*106)+' 68h54"/><text x="'+(550+i*106)+'" y="76" font-size="26">'+['A','B','C'][i]+'</text>';
  }
  return s+'<g fill="#13264c" font-size="23"><text x="496" y="551">−1　　　 t / s　　　 1</text><text x="28" y="307">0</text><text x="26" y="132">V</text></g>';
}
function orbit(){
  let s='<rect width="1200" height="600" fill="#120f2b"/><defs><linearGradient id="f" x2="0.3" y2="1"><stop stop-color="#8efffc"/><stop offset=".52" stop-color="#7260ed"/><stop offset="1" stop-color="#271665"/></linearGradient></defs>';
  for(let i=0;i<240;i++)s+='<circle fill="white" cx="'+i*157%1200+'" cy="'+i*i*13%600+'" r="'+(i%3*.6+.45)+'"/>';
  for(let i=0;i<14;i++)s+='<ellipse transform="rotate(-21 600 300)" cx="600" cy="300" rx="'+(370+i*17)+'" ry="'+(90+i*7)+'" stroke="#a899ff" fill="none"/>';
  return s+'<circle fill="url(#f)" cx="600" cy="300" r="228"/><circle fill="url(#f)" cx="923" cy="76" r="44"/>';
}
module.exports=[alpine,wave,orbit].map(draw=>{
  let strip='<rect y="597" width="1200" height="78" fill="white"/>';
  for(let i=0;i<20;i++){const n=Math.round(255*i/19);strip+='<rect x="'+(28+i*57)+'" y="614" width="57" height="43" fill="rgb('+[n,n,n]+')" stroke="#cad0dd"/>'}
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675">'+draw()+strip+'</svg>';
  return 'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64');
});
