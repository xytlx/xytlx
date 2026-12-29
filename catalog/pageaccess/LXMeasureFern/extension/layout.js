(() => {
  'use strict';
  const ranges={length:[32,150,1,'ch'],cap:[320,1600,10,'px'],spacing:[1.15,2.3,0.05,'×']};
  const presets={
    focus:{length:54,cap:600,spacing:1.8},
    balanced:{length:72,cap:800,spacing:1.65},
    wide:{length:100,cap:1080,spacing:1.5}
  };
  function settings(input){
    const result={};
    for(const [k,[min,max,step]] of Object.entries(ranges)){
      const n=input?.[k];
      if(!Number.isFinite(n)||n<min||n>max||Math.abs(Math.round(n/step)*step-n)>1e-7)
        throw Error('profile');
      result[k]=n;
    }
    return result;
  }
  const locale=s=>s==='zh-CN'?'zh-CN':'en';
  const strings={
    length:['Line length','目标行长'],cap:['Maximum width','最大宽度'],spacing:['Line height','行高倍数'],
    focus:['Focus','专注'],balanced:['Balanced','均衡'],wide:['Wide','宽幅'],
    left:['Drag left edge to adjust width','拖动左边界调整宽度'],right:['Drag right edge to adjust width','拖动右边界调整宽度'],
    reset:['Reset','重置'],en:['English','English'],zh:['简体中文','简体中文'],
    actual:['Measured width','实测宽度'],blocked:['Storage unavailable. Changes last until you close this view.','存储不可用。更改仅在本次打开期间生效。']
  };
  function translator(dict,lang){
    return k=>(dict[k]||strings[k])[Number(lang==='zh-CN')];
  }
  function setup(root,onChange){
    const find=k=>root.querySelector('#'+k);
    let value={...presets.balanced};
    function render(){
      for(const [k,[min,max,,unit]] of Object.entries(ranges)){
        const el=find(k);
        el.value=value[k];
        el.style.setProperty('--pct',100*(value[k]-min)/(max-min)+'%');
        const s=(k==='spacing'?value[k].toFixed(2):value[k])+' '+unit;
        find(k+'Value').textContent=s;
        el.setAttribute('aria-valuetext',s);
      }
      for(const [k,values] of Object.entries(presets)){
        find(k).setAttribute('aria-pressed',String(Object.keys(values).every(x=>value[x]===values[x])));
      }
    }
    function set(v){
      value=settings(v);render();onChange(value);
    }
    for(const [k,[min,max,step]] of Object.entries(ranges)){
      const el=find(k);
      Object.assign(el,{min,max,step});
      el.oninput=()=>set({...value,[k]:Number(el.value)});
    }
    for(const [k,preset] of Object.entries(presets))find(k).onclick=()=>set(preset);
    find('reset').onclick=()=>set(presets.balanced);
    render();
    return {get:()=>({...value}),set};
  }
  // A drag moves both edges around a fixed center. Keep the two caps consistent.
  function bindEdges(root,controls,width,unit){
    for(const [name,sign] of [['left',-1],['right',1]]){
      const edge=root.querySelector('#'+name);
      let start;
      function change(px){
        const goal=Math.max(320,Math.min(1600,Math.round(px/10)*10));
        const length=Math.min(150,Math.max(32,Math.ceil(goal/unit())));
        controls.set({...controls.get(),length,cap:goal});
      }
      edge.onpointerdown=e=>{
        if(e.button!==0)return;
        start={x:e.clientX,w:width()};
        edge.setPointerCapture(e.pointerId);
      };
      edge.onpointermove=e=>{
        if(start&&edge.hasPointerCapture(e.pointerId))change(start.w+2*sign*(e.clientX-start.x));
      };
      edge.onlostpointercapture=()=>{start=null};
      edge.onkeydown=e=>{
        if(['ArrowLeft','ArrowRight'].includes(e.key)){
          e.preventDefault();change(width()+sign*(e.key==='ArrowLeft'?-10:10));
        }
      };
    }
  }
  const api={ranges,presets,settings,locale,translator,strings,setup,bindEdges};
  if(typeof module==='object')module.exports=api;
  else globalThis.FernLayout=api;
})();
