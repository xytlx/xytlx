(() => {
  'use strict';
  const {el,brand,graphic,lens}=LXZF;
  function viewer(root,ui,{close,open,samples,setup}){
    const {button,text,label}=ui;
    const bar=el(root,'div','bar'),left=el(bar,'div','left'),right=el(bar,'div','right');
    brand(left);
    const actions=el(left,'div','actions');
    if(close)button(right,'back','back',close,'back','primary');
    else{
      label(button(actions,'open','open',open,'open','primary'),'open');
      button(actions,'samples','sample',samples,'sample','secondary');
      button(right,'setup','install',setup,'install');
    }
    ui.languages(right);
    const meta=el(root,'div','meta'),file=el(meta,'div','filemeta');
    const kind=el(file,'span','','kind'),name=el(file,'span','','filename');
    const size=el(meta,'span','','dimensions');
    const table=el(root,'div','table');
    const rulerX=el(table,'canvas','','rulerX'),rulerY=el(table,'canvas','','rulerY');
    for(const n of [rulerX,rulerY])n.setAttribute('aria-hidden','true');
    const stage=label(el(table,'div','','stage'),'title');stage.tabIndex=0;stage.role='region';
    const mini=label(button(table,'mini',null,e=>{
      if(!model)return;
      if(!e.detail)model.center();
      else{
        const r=map.getBoundingClientRect();
        model.pan(model.W/2-model.x-model.width*(e.clientX-r.left)/r.width,
          model.H/2-model.y-model.height*(e.clientY-r.top)/r.height);
      }
      paint();
    }),'overview');
    mini.hidden=true;
    const map=el(mini,'canvas');map.setAttribute('aria-hidden','true');
    const notice=el(table,'div','','notice');notice.hidden=true;notice.role='status';
    const tools=el(root,'div','tools');
    const presets=el(tools,'div','group');
    const fit=button(presets,'fit','fit',()=>apply('fit'),'fit');
    const actual=button(presets,'actual','actual',()=>apply('actual'),'actual');
    el(tools,'span','divider');
    const step=el(tools,'div','group');
    const minus=button(step,'minus',null,()=>zoom(.8),'less');
    const amount=label(el(step,'output','','zoomValue'),'zoom');
    const plus=button(step,'plus',null,()=>zoom(1.25),'more');
    el(tools,'span','divider');
    button(tools,'reset','reset',()=>apply('fit'),'reset');
    const status=el(root,'div','status'),hints=el(status,'div','labels');
    for(const key of ['scroll','pan']){
      const item=el(hints,'span');graphic(item,key);text(el(item,'span'),key);
    }
    text(el(status,'span','hint'),close?'hint':'fileHint');
    const help=ui.modal('helpDialog','help');
    button(status,'help','keys',()=>help.showModal(),'keys');
    for(const [key,value] of [['zoom','+  /  −'],['fit','0'],['actual','1'],['move','← ↑ ↓ →'],['toggle','dbl'],...(close?[['exit','Esc']]:[])]){
      const row=el(help,'div','keyline');text(el(row,'span'),key);
      const k=el(row,'kbd');if(value==='dbl')text(k,value);else k.textContent=value;
    }
    text(el(help,'p'),'hint');
    let model,picture,drag,frame=0;
    function tell(key){
      notice.hidden=!key;
      if(key)text(notice,key);
    }
    function set(image,w,h,filename,sample){
      if(!w||!h||w>16384||h>16384||w*h>32000000){tell('big');return false}
      const next=document.createElement('canvas');
      try{
        next.width=w;next.height=h;
        const ctx=next.getContext('2d');
        if(!ctx||ctx.isContextLost())throw Error();
        ctx.drawImage(image,0,0,w,h);
        if(ctx.isContextLost())throw Error();
      }catch{tell('fail');return false}
      next.id='picture';next.role='img';
      if(filename){delete name.dataset.text;name.textContent=filename;next.setAttribute('aria-label',filename)}
      else{text(name,sample || 'pageImage');label(next,sample || 'pageImage')}
      text(kind,sample?'example':close?'pageImage':'local');
      if(close){delete name.dataset.text;name.textContent=sample||''}
      size.textContent=w+' × '+h+' px';
      stage.replaceChildren(next);picture=next;
      model=lens(w,h,Math.max(1,stage.clientWidth),Math.max(1,stage.clientHeight));
      tell();paint();ui.translate();return true;
    }
    function ticks(canvas,vertical,offset,length){
      const W=canvas.clientWidth,H=canvas.clientHeight;
      if(!W||!H)return;
      const factor=window.devicePixelRatio||1;
      canvas.width=Math.round(W*factor);canvas.height=Math.round(H*factor);
      const c=canvas.getContext('2d');c.scale(factor,factor);
      c.font='11px Consolas, monospace';c.fillStyle='#b9bfbe';c.textAlign='center';
      if(vertical){c.translate(W,0);c.rotate(Math.PI/2)}
      const units=10**Math.floor(Math.log10(86/model.s));
      const major=[1,2,5,10].find(n=>units*n*model.s>=78)*units;
      const step=major/10;
      for(let j=Math.max(0,Math.ceil(-offset/(step*model.s)));j*step<=length;j++){
        const x=Math.round(offset+j*step*model.s);
        if(x>(vertical?H:W))break;
        c.fillStyle=j%10?'#7c8688':'#f6bd73';
        c.fillRect(x,0,1,j%10?j%5?4:7:10);
        if(!(j%10)&&x>14&&x<(vertical?H:W)-14){c.fillStyle='#c4cacb';c.fillText(Math.round(j*step),x,21)}
      }
    }
    function paint(){
      const v=model;
      if(!v)return;
      picture.style.transform='translate('+v.x+'px,'+v.y+'px) scale('+v.s+')';
      amount.textContent=(v.s<.1?+(v.s*100).toFixed(1):Math.round(v.s*100))+'%';
      fit.ariaPressed=String(v.fitted);
      actual.ariaPressed=String(!v.fitted&&v.s===1);
      minus.disabled=v.s<=v.min;plus.disabled=v.s>=16;
      const movable=v.width>v.W+.01||v.height>v.H+.01;
      stage.classList.toggle('movable',movable);
      ticks(rulerX,false,v.x,v.w);ticks(rulerY,true,v.y,v.h);
      mini.hidden=!movable;
      if(movable){
        const ratio=Math.min(164/v.w,100/v.h);
        const W=map.width=Math.max(8,Math.round(v.w*ratio)),H=map.height=Math.max(8,Math.round(v.h*ratio));
        const ctx=map.getContext('2d');
        ctx.drawImage(picture,0,0,W,H);
        const x=Math.max(0,-v.x*W/v.width),y=Math.max(0,-v.y*H/v.height);
        const w=Math.min(W,v.W*W/v.width),h=Math.min(H,v.H*H/v.height);
        ctx.fillStyle='#090f1799';ctx.beginPath();ctx.rect(0,0,W,H);ctx.rect(x,y,w,h);ctx.fill('evenodd');
        ctx.strokeStyle='#ffe1a4';ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
      }
    }
    function schedule(){
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()});
    }
    function apply(key){if(model){model[key]();paint()}}
    function zoom(f){
      if(!model)return;
      model.zoom(model.s*f);paint();
    }
    function pointer(e){
      const r=stage.getBoundingClientRect();
      return [(e.clientX-r.left)*stage.clientWidth/r.width,(e.clientY-r.top)*stage.clientHeight/r.height];
    }
    stage.addEventListener('wheel',e=>{
      if(!model||e.ctrlKey||!e.deltaY)return;
      e.preventDefault();model.zoom(model.s*(e.deltaY<0?1.25:.8),...pointer(e));schedule();
    },{passive:false});
    stage.addEventListener('dblclick',e=>{
      if(!model)return;
      if(!model.fitted)model.fit();else model.zoom(1,...pointer(e));
      paint();
    });
    stage.addEventListener('pointerdown',e=>{
      if(!model||e.button!==0)return;
      drag=pointer(e);stage.setPointerCapture(e.pointerId);stage.classList.add('dragging');
    });
    stage.addEventListener('pointermove',e=>{
      if(!drag||!stage.hasPointerCapture(e.pointerId))return;
      const pos=pointer(e);model.pan(pos[0]-drag[0],pos[1]-drag[1]);drag=pos;schedule();
    });
    stage.addEventListener('lostpointercapture',()=>{drag=null;stage.classList.remove('dragging')});
    root.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||!model||root.querySelector('dialog[open]'))return;
      const map={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowDown:[0,-60],ArrowUp:[0,60]};
      if(Object.hasOwn(map,e.key)){model.pan(...map[e.key]);paint()}
      else if(['+','='].includes(e.key))zoom(1.25);
      else if(e.key==='-')zoom(.8);
      else if(e.key==='0'||e.key==='Home')apply('fit');
      else if(e.key==='1')apply('actual');
      else return;
      e.preventDefault();e.stopPropagation();
    });
    const resize=new ResizeObserver(()=>{
      if(model&&stage.clientWidth&&stage.clientHeight){model.resize(stage.clientWidth,stage.clientHeight);paint()}
    });
    resize.observe(stage);
    return {set,tell,stage,table,stop(){resize.disconnect();cancelAnimationFrame(frame)}};
  }
  LXZF.viewer=viewer;
})();
