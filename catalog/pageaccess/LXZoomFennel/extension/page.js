(() => {
  'use strict';
  const {el,ui,style,viewer}=LXZF;
  LXZF.begin=lang=>{
    globalThis.lxFennelClose?.();
    const focus=document.activeElement;
    const saved=[window.scrollX,window.scrollY];
    const host=document.createElement('div');
    host.dataset.lxFennel='';
    host.style.setProperty('display','block','important');
    host.style.setProperty('position','fixed','important');
    host.style.setProperty('inset','0','important');
    host.style.setProperty('pointer-events','none','important');
    const tree=host.attachShadow({mode:'open'});
    style(tree);
    const dialog=el(tree,'dialog','shell');dialog.style.pointerEvents='auto';
    const root=el(dialog,'main','picker');
    const view=ui(dialog,lang,async language=>{
      try{await chrome.storage.local.set({language})}
      catch{if(lamp)lamp.tell('here');else view.text(info,'here')}
    });
    const changed=(keys,area)=>{
      if(area==='local'&&keys.language)view.set(keys.language.newValue);
    };
    try{chrome.storage.onChanged.addListener(changed)}catch{}
    let lamp,selected,timer,closed=false,source='';
    function finish(){
      if(closed)return;
      closed=true;clearInterval(timer);
      window.removeEventListener('pagehide',finish);
      window.removeEventListener('resize',onResize);
      try{chrome.storage.onChanged.removeListener(changed)}catch{}
      lamp?.stop();dialog.close();host.remove();
      if(focus?.isConnected)focus.focus({preventScroll:true});
      window.scrollTo({left:saved[0],top:saved[1],behavior:'instant'});
      delete globalThis.lxFennelClose;
    }
    globalThis.lxFennelClose=finish;
    window.addEventListener('pagehide',finish,{once:true});
    for(const type of ['click','dblclick','pointerdown','pointerup','contextmenu']){
      dialog.addEventListener(type,e=>e.stopPropagation());
    }
    dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});
    dialog.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.target.closest('dialog:not(.shell)'))e.preventDefault()},{passive:false});
    dialog.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(['PageDown','PageUp','End','Home','ArrowDown','ArrowUp'].includes(e.key)&&!root.querySelector('dialog[open]'))e.preventDefault();
    });
    const bar=el(root,'div','pickbar');
    const info=view.text(el(bar,'span'),'choose');info.role='status';
    view.languages(bar);view.button(bar,'cancel','cancel',finish,'close','secondary');
    const visible=img=>{
      if(!img.isConnected||!img.complete||!img.naturalWidth||!img.naturalHeight||!img.currentSrc)return false;
      const r=img.getBoundingClientRect();
      if(r.width<2||r.height<2||r.right<=0||r.bottom<=0||r.left>=innerWidth||r.top>=innerHeight)return false;
      return img.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true});
    };
    const candidates=[];
    function pick(img){
      if(!visible(img)){view.text(info,'changed');return}
      selected=img;source=img.currentSrc;
      root.replaceChildren();root.className='lx';
      view.label(dialog,'title');
      lamp=viewer(root,view,{close:finish});
      lamp.set(img,img.naturalWidth,img.naturalHeight,null,null);
      lamp.stage.focus({preventScroll:true});
    }
    function onResize(){
      if(lamp)return;
      let count=0;
      for(const {img,b} of candidates){
        b.hidden=!visible(img);
        if(b.hidden)continue;
        const r=img.getBoundingClientRect();
        const left=Math.max(0,r.left),top=Math.max(0,r.top);
        Object.assign(b.style,{left:left+'px',top:top+'px',width:Math.min(innerWidth,r.right)-left+'px',height:Math.min(innerHeight,r.bottom)-top+'px'});
        count++;
      }
      if(!count){info.id='empty';view.text(info,'noImage')}
      else if(info.id==='empty'){info.removeAttribute('id');view.text(info,'choose')}
    }
    for(const img of document.images){
      if(!visible(img))continue;
      const rect=img.getBoundingClientRect();
      const midX=(Math.max(0,rect.left)+Math.min(innerWidth,rect.right))/2;
      const midY=(Math.max(0,rect.top)+Math.min(innerHeight,rect.bottom))/2;
      if(!document.elementsFromPoint(midX,midY).includes(img))continue;
      const b=view.button(root,'',null,()=>pick(img),null,'candidate');
      const index=candidates.length+1;
      const tag=el(b,'span');view.text(el(tag,'b'),'size');tag.append(' '+index);
      candidates.push({img,b});
    }
    view.label(dialog,'pick');
    document.documentElement.append(host);
    dialog.showModal();
    onResize();view.translate();
    (candidates[0]?.b||bar.querySelector('#cancel')).focus({preventScroll:true});
    window.addEventListener('resize',onResize);
    timer=setInterval(()=>{
      if(!host.isConnected||!dialog.open){finish();return}
      if(!lamp){onResize();return}
      if(selected&&(!selected.isConnected||!selected.complete||!selected.naturalWidth||selected.currentSrc!==source)){
        lamp.tell('changed');selected=null;
      }
    },300);
  };
})();
