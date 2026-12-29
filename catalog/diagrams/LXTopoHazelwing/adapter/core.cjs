'use strict';

// This exact module is embedded in the standalone page by build.cjs.
const Hazel = (() => {
  const kinds = ['router','switch','server','vm','storage','desktop','wireless','device'];
  const styles = ['data','backup','control'];
  const attr = (maxLength=32,minLength=1)=>({type:'string',maxLength,minLength});
  const obj = (properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
  const list = (items,maxItems)=>({type:'array',items,maxItems});
  const endpoint = obj({device:attr(),port:attr()});
  const device = obj({id:attr(),zone:attr(),name:attr(48),kind:{type:'string',enum:kinds},
    ports:{...list(attr(),16),uniqueItems:true}},['id','zone','ports']);
  const link = obj({from:endpoint,to:endpoint,label:attr(48,0),style:{type:'string',enum:styles}},['from','to']);
  const schema = obj({title:attr(64),devices:list(device,48),links:list(link,96)},['devices','links']);
  const lang=(language,en,zh)=>language==='zh-CN'?zh:en;
  function validate(g,language) {
    const fail=(path,en,zh)=>{throw new Error(path+' · '+lang(language,en,zh))};
    function check(value,rule,path){
      if(rule.type==='object'){
        if(!value || typeof value!=='object'||Array.isArray(value)) fail(path,'Expected an object.','请填写对象。');
        if(Object.keys(value).some(k=>!Object.hasOwn(rule.properties,k))) fail(path,'Remove unrecognized fields.','请移除未知字段。');
        for(const [key,r] of Object.entries(rule.properties)){
          if(Object.hasOwn(value,key)||rule.required.includes(key)) check(value[key],r,path+'.'+key);
        }
      }else if(rule.type==='array'){
        if(!Array.isArray(value)||value.length>rule.maxItems)fail(path,'Use a list of up to '+rule.maxItems+' items.','请使用列表，最多 '+rule.maxItems+' 项。');
        if(rule.uniqueItems && new Set(value).size!==value.length)fail(path,'Give each port a unique name.','同一设备的端口名不能重复。');
        value.forEach((v,i)=>check(v,rule.items,path+'['+i+']'));
      }else{
        if(typeof value!=='string')fail(path,'Enter text.','请输入文字。');
        if(rule.enum&&!rule.enum.includes(value))fail(path,'Choose a listed option.','请使用列出的选项。');
        if(rule.maxLength && (value.length>rule.maxLength*2 || [...value].length>rule.maxLength ||
          (!value.trim() && rule.minLength) || /[\u0000-\u001f\u007f-\u009f\ud800-\udfff\ufffe\uffff]/u.test(value)))
          fail(path,'Use valid single-line text, up to '+rule.maxLength+' characters.','请输入有效的单行文字，最多 '+rule.maxLength+' 个字符。');
      }
    }
    check(g,schema,'graph');
    if(new Set(g.devices.map(d=>d.id)).size!==g.devices.length)fail('devices','Device IDs must be unique.','设备标识不能重复。');
  }

  function audit(g,language){
    const members = new Map(g.devices.map(d=>[d.id,new Set(d.ports)]));
    const uses=new Map(), warnings=[], valid=[];
    const tr=(en,zh)=>lang(language,en,zh);
    g.links.forEach((l,i)=>{
      let ok=true;
      for (const e of [l.from,l.to]){
        const ports=members.get(e.device);
        if(!ports?.has(e.port)){
          ok=false;
          const what=ports?tr('Unknown port','未知端口'):tr('Unknown device','未知设备');
          warnings.push({code:ports?'unknown_port':'unknown_device',links:[i],endpoint:e,
            message:what+' · '+e.device+' / '+e.port});
        }else{
          const key=JSON.stringify([e.device,e.port]);
          if(!uses.has(key))uses.set(key,{e,indices:[]});
          uses.get(key).indices.push(i);
        }
      }
      if(ok)valid.push(i);
    });
    for(const {e,indices} of uses.values()){
      if(indices.length>1)warnings.push({code:'used_twice',links:[...new Set(indices)],endpoint:e,
        message:tr('Port reused','端口复用')+' · '+e.device+' / '+e.port+' × '+indices.length});
    }
    return {warnings,valid};
  }

  const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&apos;');
  // Original isometric face plates. Coordinates use a 72 by 56 drawing area.
  function hardware(kind,c) {
    const top=c[0], side=c[1], face=c[2], ink=c[3];
    const path=(d,fill='none',stroke='none',width=1.4)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
    function unit(y,h){
      return '<g transform="translate(0 '+y+')">'+
        path('M4 16 30 3 68 16 42 30Z',top,ink,1)+
        path('M4 16 42 30v'+h+'L4 '+(16+h)+'Z',face,ink,1)+
        path('M42 30 68 16v'+h+'L42 '+(30+h)+'Z',side,ink,1)+'</g>';
    }
    const led=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="1.55" fill="'+ink+'"/>';
    const vents=(y,n=5)=>Array.from({length:n},(_,i)=>path('M'+(10+5*i)+' '+(y+i*1.84)+'v4','none',ink,2.5)).join('');
    const rack=unit(13,10)+vents(20+13)+unit(0,10)+vents(20)+led(36,32);
    const screen=path('M13 9 53 20V46L13 35Z',face,ink)+path('M13 9 20 5 60 16 53 20Z',top,ink)+
      path('M53 20 60 16V42L53 46Z',side,ink)+path('M18 15 48 23V39L18 31Z',side,ink,1);
    switch(kind){
      case 'switch':return unit(9,13)+vents(30,6)+path('M22 21 34 15m-5 0h5l-1 3m15 5-12 6 1-3m-1 3h6','none',ink,2);
      case 'router':return unit(9,13)+led(12,34)+led(17,36)+path('M18 25h12m-4-3 4 3-4 3m28-3H42l4-3m-4 3 4 3M36 22v-5l-4 2m4-2 4 2M36 28v5l4-2m-4 2-4-2','none',ink,2);
      case 'wireless':return unit(12,11)+led(11,36)+led(16,38)+path('M34 28v-8M23 17q11-11 22 0M18 12q16-17 32 0','none',ink,2.6);
      case 'server':return rack+path('M24 16 34 11 47 16 37 21Z','none',ink);
      case 'storage':return [38,26,14].map(y=>'<g transform="translate(0 '+y+')">'+path('M13 0v8a23 9 0 0 0 46 0V0',side,ink)+'<ellipse cx="36" cy="0" rx="23" ry="9" fill="'+top+'" stroke="'+ink+'"/>'+led(48,11)+'</g>').join('');
      case 'desktop':return path('M33 38v9l-10 3 15 4 10-4-9-3v-9Z',side,ink)+screen;
      case 'vm':return path('M11 15 36 3 61 15 36 28Z',top,ink)+path('M11 15 36 28v25L11 40Z',face,ink)+path('M36 28 61 15v25L36 53Z',side,ink)+path('M23 22v24m2-38 24 13v25M11 28l25 13 25-13','none',ink,1.5);
      default:return unit(6,18)+led(14,34)+led(20,36);
    }
  }
  const unitWidth=s=>[...s].reduce((n,a)=>n+(/[^\x00-\x7f]/.test(a)?2:/[MW@]/.test(a)?1.35:1),0);
  const shorten=(s,n)=>{
    if(unitWidth(s)<=n)return s;
    let out='';
    for(const ch of s){if(unitWidth(out+ch)>n-2)break;out+=ch}
    return out+'…';
  };
  const zoneInk=[
    ['#205e66','#12374e','#154657','#6cecd2'],
    ['#254d80','#152e57','#1b406a','#8dcaff'],
    ['#4c4281','#292854','#37366f','#c0b4ff']
  ];
  const cables=[['#56B4E9',''],['#E69F00','9 6'],['#CC79A7','2 6']];
  const caption=(style,zh)=>[zh?'数据':'Data',zh?'备用':'Backup',zh?'控制':'Control'][style];
  function layout(g,valid){
    const zones=[], byZone=new Map(), nodes=new Map();
    g.devices.forEach((d,index)=>{
      if(!byZone.has(d.zone)){
        const z={index:zones.length,zone:d.zone,items:[],lanes:0};
        zones.push(z);byZone.set(d.zone,z);
      }
      const z=byZone.get(d.zone);
      const n={index,d,z,L:[],R:[]};
      z.items.push(n); nodes.set(d.id,n);
    });
    let bottom=0;
    const routes=valid.map(i=>{
      const l=g.links[i];
      let a=nodes.get(l.from.device),b=nodes.get(l.to.device),p=l.from.port,q=l.to.port;
      if(a.z.index>b.z.index){[a,b]=[b,a];[p,q]=[q,p]}
      const distance=b.z.index-a.z.index;
      const start={port:p},end={port:q};
      a.R.push(start);
      (distance===1?b.L:b.R).push(end);
      const route={i,l,start,end,distance,column:a.z.index};
      if(distance!==1){
        route.lane=a.z.lanes++;
        if(distance>1){route.other=b.z.lanes++;route.bottom=bottom++}
      }
      return route;
    });
    // Adjacent zone pairs share a label column. Reserve enough room for
    // dense fan-outs even if their ideal midpoints are identical.
    const bands=new Map();
    for(const route of routes){
      if(route.distance!==1 || !route.l.label)continue;
      const key=route.column;
      if(!bands.has(key))bands.set(key,[]);
      bands.get(key).push(route);
    }
    const height=Math.max(290,...Array.from(bands.values(),rs=>rs.length*32),...zones.map(z=>{
      z.h=-46;
      for(const n of z.items){
        n.h=134+Math.max(0,n.L.length-3,n.R.length-3)*21;
        z.h+=n.h+46;
      }
      return z.h;
    }));
    let x=16;
    for(const z of zones){
      z.x=x;
      let y=80+(height-z.h)/2;
      for(const n of z.items){
        n.x=x+19; n.y=y;
        for(const side of ['L','R']){
          n[side].forEach((s,i)=>{
            s.x=n.x+(side==='L'?0:204);
            s.y=y+48+(n.h-134)/2+(i-(n[side].length-1)/2)*21;
            s.laneX=n.x+204+68;
          });
        }
        y+=n.h+46;
      }
      x+=242+(z.index===zones.length-1?0:126)+z.lanes*136;
    }
    for(const column of bands.values()){
      const middle=r=>(r.start.y+r.end.y)/2;
      column.sort((a,b)=>middle(a)-middle(b));
      let floor=80;
      for(const r of column){
        r.labelY=Math.max(floor,middle(r));
        floor=r.labelY+32;
      }
      let ceiling=height+80;
      for(let i=column.length-1;i>=0;i--){
        const r=column[i];
        r.labelY=Math.min(r.labelY,ceiling);
        ceiling=r.labelY-32;
      }
    }
    return {zones,routes,width:Math.max(428,x+16),height,fullHeight:height+124+bottom*40};
  }

  function draw(graph,language='en',interactive=false){
    validate(graph,language);
    const {warnings,valid}=audit(graph,language);
    const {zones,routes,width,height,fullHeight}=layout(graph,valid);
    const zh=language==='zh-CN';
    const title=graph.title||(zh?'设备连接图':'Connection diagram');
    const header=interactive?0:64;
    const total=fullHeight+header+(interactive?0:62+(warnings.length?30:0));
    const rect=(x,y,w,h,r,fill,stroke='none',attr='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" '+attr+'/>';
    const text=(x,y,s,size,color,anchor='middle',weight=500,mono=false)=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-weight="'+weight+'" font-size="'+size+'" text-anchor="'+anchor+'"'+(mono?' font-family="Consolas,monospace"':'')+'>'+escape(s)+'</text>';
    const group=(key,index,label)=>'<g data-'+key+'="'+index+'"'+(interactive?' role="button" tabindex="0" aria-label="'+escape(label)+'"':'')+'><title>'+escape(label)+'</title>';
    let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+total+'" viewBox="0 0 '+width+' '+total+'" font-family="Segoe UI, Microsoft YaHei, sans-serif" xml:space="preserve" aria-label="'+escape(title)+'"><title>'+escape(title)+'</title>';
    if(!interactive){
      svg+=rect(0,0,width,total,0,'#09182c')+text(20,41,shorten(title,Math.floor((width-44)/14)),24,'white','start',650);
      const y=total-24;
      cables.forEach(([color,dash],i)=>{
        const a=22+i*129;
        svg+='<path d="M'+a+' '+(y-5)+'h33" stroke="'+color+'" stroke-width="3" stroke-dasharray="'+(dash||'none')+'"/>'+text(a+41,y,caption(i,zh),14,'#dbebff','start');
      });
      if(warnings.length){
        const summary=zh?' 项提示 · 未绘制的连线 ':' checks · links omitted ';
        svg+='<desc>'+escape(warnings.map(w=>w.message).join(' | '))+'</desc>'+text(22,y-35,'! '+warnings.length+summary+(graph.links.length-valid.length),15,'white','start');
      }
    }
    svg+='<g transform="translate(0 '+header+')">';
    for(const z of zones){
      const color=zoneInk[z.index%3][3];
      svg+='<g><title>'+escape(z.zone)+'</title>'+rect(z.x,14,242,height+92,16,color,color,'fill-opacity=".043" stroke-opacity=".42" stroke-dasharray="6 6"')+
        rect(z.x+18,32,33,24,6,color,'none','fill-opacity=".13"')+
        text(z.x+34.5,49,String(z.index+1).padStart(2,'0'),14,color,'middle',600,true)+
        text(z.x+62,50,shorten(z.zone,18),17,'#eff7ff','start',600)+'</g>';
    }
    for(const r of routes){
      const {start:a,end:b,l,i}=r;
      const style=styles.indexOf(l.style||'data');
      const [color,dash]=cables[style];
      let x=(a.x+b.x)/2,y=(a.y+b.y)/2;
      let d='M'+a.x+' '+a.y;
      if(r.distance===1){
        const bend=(b.x-a.x)*0.55;
        if(r.labelY!==undefined&&r.labelY!==y){
          y=r.labelY;
          d+=' C'+(a.x+36)+' '+a.y+' '+(x-46)+' '+y+' '+x+' '+y+
            ' S'+(b.x-36)+' '+b.y+' '+b.x+' '+b.y;
        }else d+=' C'+(a.x+bend)+' '+a.y+' '+(b.x-bend)+' '+b.y+' '+b.x+' '+b.y;
      }else{
        x=a.laneX+r.lane*136;
        if(r.distance===0){
          d+=' H'+(x-10)+' Q'+x+' '+a.y+' '+x+' '+(a.y+Math.sign(b.y-a.y)*10)+' V'+(b.y-Math.sign(b.y-a.y)*10)+' Q'+x+' '+b.y+' '+(x-10)+' '+b.y+' H'+b.x;
        }else{
          const endX=b.laneX+r.other*136;
          y=height+130+r.bottom*40;
          d+=' H'+x+' V'+y+' H'+endX+' V'+b.y+' H'+b.x;
          x=(x+endX)/2;
        }
      }
      const label=(l.label?l.label+' · ':'')+l.from.device+' / '+l.from.port+' ↔ '+l.to.device+' / '+l.to.port;
      svg+=group('link',i,label);
      if(interactive)svg+='<path d="'+d+'" fill="none" stroke="transparent" stroke-width="20"/>';
      svg+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+(dash||'none')+'"/>';
      if(l.label){
        const str=shorten(l.label,14),w=18+unitWidth(str)*7.8;
        svg+=rect(x-w/2,y-13,w,26,6,'#0c2038',color,'stroke-opacity=".58"')+text(x,y+4.5,str,13.5,'#edf7ff','middle',600);
      }
      a.color=b.color=color;
      svg+='</g>';
    }
    for(const z of zones)for(const n of z.items){
      const {x,y,d,index,h}=n;
      const palette=zoneInk[z.index%3],ink=palette[3];
      const info=[d.name,d.id,...d.ports].filter(Boolean).join(' · ');
      const dy=(h-134)/2;
      svg+=group('node',index,info)+rect(x,y+5,204,h,13,'#071326','none','fill-opacity=".65"')+
        rect(x,y,204,h,13,'#132b47',ink,'stroke-opacity=".60" stroke-width="1.3"')+
        '<g transform="translate('+(x+66)+' '+(y+12+dy)+')">'+hardware(d.kind, palette)+'</g>'+
        text(x+102,y+h-40,shorten(d.name||d.id,18),17,'#f6fbff','middle',650)+
        text(x+102,y+h-17,shorten(d.name?d.id:d.ports.length+(zh?' 个端口':' ports'),21),14,'#afc7df','middle',500,true);
      for(const s of [...n.L,...n.R]){
        const left=s.x===x;
        svg+='<g><title>'+escape(s.port)+'</title><circle cx="'+s.x+'" cy="'+s.y+'" r="5" fill="#09182c" stroke="'+s.color+'" stroke-width="2.7"/>'+
          text(s.x+(left?12:-12),s.y+4,shorten(s.port,6),13.5,'#d4eafb',left?'start':'end',500,true)+'</g>';
      }
      svg+='</g>';
    }
    svg+='</g></svg>';
    return {graph,svg,warnings};
  }
  return {schema,kinds,styles,draw,escape,validate};
})();
if(typeof module!=='undefined')module.exports=Hazel;
