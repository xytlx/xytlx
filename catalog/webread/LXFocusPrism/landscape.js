// An original miniature woodcut for the built-in story only.
function landscape(){
  const art=document.createElementNS(svgNS,'svg');
  art.setAttribute('viewBox','0 0 680 148');
  art.setAttribute('aria-hidden','true');
  art.classList.add('plate');
  let seed=1849;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const r=x=>Math.round(x*10)/10;
  function shape(tag,attrs){
    const node=document.createElementNS(svgNS,tag);
    for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,String(v));
    art.append(node);
  }
  function path(d,fill,stroke='none',weight=0.6){
    shape('path',{d,fill,stroke,'stroke-width':weight});
  }
  shape('circle',{cx:474,cy:44,r:33,fill:'#c36947'});
  let clouds='';
  for(let i=0;i<60;i++){
    const x=10+random()*590,y=8+random()*68;
    clouds+='M'+r(x)+' '+r(y)+'h'+r(8+random()*64);
  }
  path(clouds,'none','var(--haze)',0.45);
  for(const [x,y,s] of [[194,26,1],[216,21,0.77],[237,31,0.65]]){
    path('M'+x+' '+y+'q'+4*s+' 0 '+7*s+' 3q'+4*s+' -4 '+9*s+' -4q-'+6*s+' 2 -'+9*s+' 6Z','var(--wood)');
  }
  function layer(points,color,ink,n){
    let j=0,outline='',marks='';
    const ys=[];
    let u=0;
    for(let x=0;x<=680;x++){
      if(x>points[j+1][0])j++;
      const [a,b]=points[j],[c,d]=points[j+1];
      u=0.86*u+random()*2.4-1.2;
      const y=r(b+(d-b)*(x-a)/(c-a)+u+Math.sin(x/6)*1.1);
      ys.push(y);
      outline+=(x?'L':'M')+x+' '+y;
      if(random()<0.55){
        const h=random()*n;
        marks+='M'+x+' '+r(y+1)+'l'+r(h*((d-b)/(c-a)>0?-0.45:0.8))+' '+r(h);
      }
    }
    path(outline+'V150H0Z',color);
    path(marks,'none',ink,0.55);
    return ys;
  }
  layer([[0,82],[60,64],[110,79],[192,43],[222,57],[260,37],[282,45],[335,16],[342,24],[352,21],[435,69],[507,48],[538,64],[590,41],[680,67]],'var(--far)','var(--paper)',30);
  layer([[0,85],[148,60],[209,87],[303,65],[390,92],[456,86],[548,67],[610,75],[680,53]],'var(--ridge)','var(--far)',21);
  const foothills=layer([[0,60],[105,78],[234,109],[298,113],[400,106],[523,91],[680,62]],'var(--pine)','var(--ridge)',13);
  function pines(ys,count,scale,color){
    let forest='';
    for(let i=0;i<count;i++){
      const x=Math.floor(random()*680),y=ys[x]+4;
      const h=(0.16+Math.pow(Math.abs(x-340)/340,2))*(0.2+random()*0.8)*scale;
      forest+='M'+x+' '+r(y-h);
      for(const dir of [1,-1]) for(let k=0;k<=13;k++){
        const step=dir===1?k:13-k;
        const dx=(0.01+step*0.009)*h*dir*(0.5+random()*0.65);
        const height=y-h+h*step/13;
        forest+='L'+r(x+dx)+' '+r(height+random()*h*0.09)+'L'+r(x+dx*0.38)+' '+r(height-0.04*h);
      }
      forest+='Z';
    }
    path(forest,color);
  }
  pines(foothills,390,24,'var(--pine)');
  const bank=layer([[0,95],[78,107],[183,125],[267,140],[352,144],[448,131],[580,104],[680,83]],'var(--wood)','var(--wood)',0);
  pines(bank,238,58,'var(--wood)');
  return art;
}
