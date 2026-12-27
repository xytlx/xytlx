(async () => {
  // Repeated toolbar clicks dismiss the same isolated-world instance.
  if (globalThis.LXFloatDismiss) { globalThis.LXFloatDismiss(); return; }
  const C = LXFloatCore, W = LXFloatWords;
  let code = "en", t = W.en, pending = null, note = "", collapsed = false, stopped = false;
  let timer, frame, tick = 0, serial = 0;
  const records = new Map(), previous = document.activeElement;
  const abort = new AbortController();
  const listen = (target, name, fn) => target.addEventListener(name, fn, {signal:abort.signal});
  const add = (parent, tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  };
  function button(parent,cls,fn,id) {
    const el = add(parent,"button",cls);
    el.type = "button";
    if (id) el.id = id;
    el.onclick = e => { if (e.isTrusted) fn(); };
    return el;
  }
  function label(el,text) { el.title = text; el.setAttribute("aria-label",text); }
  function set(el,text) { if (el.textContent !== text) el.textContent = text; }
  const host = document.createElement("div");
  host.dataset.lxFloat = "";
  host.style.cssText = "all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;display:block!important";
  const root = host.attachShadow({mode:"open"});
  add(root,"style","",`
    *{box-sizing:border-box;font:inherit}
    section,.pin{pointer-events:auto;color:#f9f6ff;font:14px/1.4 'Segoe UI','Microsoft YaHei',sans-serif;direction:ltr;text-align:left}
    section{position:absolute;right:18px;top:18px;width:min(367px,calc(100vw - 36px));max-height:calc(100vh - 36px);overflow:auto;
      color-scheme:dark;border-radius:19px;background:#19171f;border:1px solid #4a4256;box-shadow:0 18px 54px #12101c47;scrollbar-width:thin}
    header,nav,.line,.buttons,.details{display:flex;align-items:center;gap:9px}
    header{padding:15px 16px;background:linear-gradient(105deg,#322640,#221c2d);font-size:16px;font-weight:650}
    .brand{width:27px;height:22px;border-radius:6px;border:3px solid #cfb9ff;position:relative;margin-right:3px}
    .brand:after,.pin:before,.toggle:before{content:"";display:inline-block;width:15px;height:11px;border-radius:3px;background:#ffbb79;position:absolute;right:-6px;bottom:-5px;box-shadow:0 0 0 2px #322640}
    .space{flex:1}
    button{appearance:none;cursor:pointer;background:none;border:0;color:inherit;border-radius:8px;min-height:32px;padding:5px 9px;font-weight:550}
    button:hover:not(:disabled){background:#433853}
    button:focus-visible{outline:3px solid #fcd08b;outline-offset:2px}
    button:disabled{cursor:default;color:#ccc6d2;background:#34313c}
    header button{font-size:21px;line-height:1;width:32px}
    nav{padding:12px 16px 3px;gap:4px}
    nav button{font-size:13px;color:#c6bece}
    nav button[aria-pressed=true]{color:#f3ebff;background:#48395d}
    h2{font-weight:620;font-size:18px;margin:12px 18px}
    .row{padding:15px 18px;border-top:1px solid #37323e}
    .row.on{background:linear-gradient(90deg,#392b29,#261f23);box-shadow:inset 3px 0 #ffba79}
    .num{font:600 13px/26px Consolas,monospace;border:1px solid #574575;border-radius:7px;color:#dfc9ff;min-width:32px;text-align:center;background:#312642}
    .on .num{color:#322115;background:#ffba78;border-color:#ffba78}
    strong{font-weight:620;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .place{margin-left:auto;font-size:13px;color:#d1c6de;white-space:nowrap}
    .details{font-size:13px;color:#cdc6d6;margin:10px 0 12px;font-variant-numeric:tabular-nums;flex-wrap:wrap;gap:6px 12px}
    .buttons{justify-content:space-between}
    .locate{font-size:13px;color:#dac8fb;padding-inline:4px}
    .locate:before{content:"⌖";font-size:18px;margin-right:5px}
    .toggle,.pin{font-weight:620;background:#403452;color:#f1e8ff;display:inline-flex;align-items:center;gap:8px;padding:7px 13px}
    .pin:before,.toggle:before{position:static;width:16px;height:12px;border:1.7px solid;border-radius:3px;box-shadow:none;background:linear-gradient(currentColor,currentColor) bottom 1px right 1px/8px 6px no-repeat}
    .on .toggle,.pin.on,.pin:hover:not(:disabled),.toggle:hover:not(:disabled){background:#ffbe80;color:#25160e}
    .message,.skip,.empty,.why{color:#ffce99;font-size:13px;line-height:1.5;margin:8px 18px 14px}
    .why{margin:7px 0 0}
    .empty,.skip{color:#d0c7de}
    .pin{position:absolute;background:#17141eed;box-shadow:0 3px 12px #0c081a44;border:1px solid #d9c6ff80;color:white;white-space:nowrap;min-height:34px}
    .pin.mark{outline:3px solid #ffbd7c;outline-offset:4px}
    [hidden],:empty:is(.message,.why){display:none!important}
    @media (max-width:650px){section{top:8px;right:8px;max-height:calc(100vh - 16px)}}
  `);
  const pins = add(root,"div");
  const panel = add(root,"section");
  panel.setAttribute("aria-label","LXFloatNutmeg");
  const head = add(panel,"header");
  add(head,"span","brand"); add(head,"span","space","LXFloatNutmeg");
  const compact = button(head,"",()=>{ collapsed = !collapsed; paint(); });
  const close = button(head,"",dismiss,"close"); close.textContent="×";
  const body = add(panel,"div");
  const languages = add(body,"nav");
  const en = button(languages,"",()=>change("en"),"en"); en.textContent="English";
  const zh = button(languages,"",()=>change("zh-CN"),"zh"); zh.textContent="简体中文";
  const title = add(body,"h2");
  const message = add(body,"div","message"); message.setAttribute("role","status");
  const list = add(body,"div");
  const empty = add(body,"div","empty");
  const skip = add(body,"div","skip");
  function dismiss() {
    stopped = true;
    clearInterval(timer); cancelAnimationFrame(frame); abort.abort();
    for (const r of records.values()) r.stop.abort();
    try { chrome.storage.onChanged.removeListener(sync); } catch {}
    const focused = document.activeElement === host;
    host.remove(); records.clear(); delete globalThis.LXFloatDismiss;
    if (focused && previous?.isConnected) previous.focus?.({preventScroll:true});
  }
  globalThis.LXFloatDismiss = dismiss;
  function sync(changes,area) {
    if (area === "local" && changes.lang) { code=C.locale(changes.lang.newValue); paint(); }
  }
  async function change(value) {
    code=value; paint();
    try { await chrome.storage.local.set({lang:code}); }
    catch { note="localOnly"; paint(); }
  }
  async function toggle(v) {
    if (pending) return;
    pending=v; note="";
    const task=C.toggle(v);
    paint();
    note=await task;
    pending=null;
    if (!stopped) scan();
  }
  function make(v) {
    const r={v,stop:new AbortController(),number:++serial};
    r.node=add(list,"div","row");
    const line=add(r.node,"div","line");
    add(line,"span","num",String(r.number).padStart(2,"0"));
    r.name=add(line,"strong");
    r.position=add(line,"span","place");
    r.details=add(r.node,"div","details");
    const buttons=add(r.node,"div","buttons");
    r.locate=button(buttons,"locate",()=>{
      v.scrollIntoView({block:"center",inline:"center",behavior:"instant"});
      r.pin.classList.add("mark");
      setTimeout(()=>r.pin.classList.remove("mark"),1800);
      position(r);
    });
    r.toggle=button(buttons,"toggle",()=>toggle(v));
    r.why=add(r.node,"div","why");
    r.pin=button(pins,"pin",()=>toggle(v));
    for(const event of ["enterpictureinpicture","leavepictureinpicture","loadedmetadata","volumechange","emptied","error","pause","play"]){
      v.addEventListener(event,()=>{
        if(event==="leavepictureinpicture")note="returned";
        if(event==="enterpictureinpicture")note="entered";
        paint();
      },{signal:r.stop.signal});
    }
    return r;
  }
  function position(r) {
    const rect=r.v.getBoundingClientRect();
    let x=rect.left,y=rect.top,w=rect.width,h=rect.height,clipped=false;
    for(const f of r.frames){
      const box=f.getBoundingClientRect();
      const sx=box.width/(f.offsetWidth||1),sy=box.height/(f.offsetHeight||1);
      clipped ||= y+h<=0 || x+w<=0 || y>=f.clientHeight || x>=f.clientWidth;
      x=box.left+(x+f.clientLeft)*sx; y=box.top+(y+f.clientTop)*sy; w*=sx; h*=sy;
    }
    const visible=!clipped&&w>0&&h>0&&x+w>0&&x<innerWidth&&y+h>0&&y<innerHeight;
    set(r.position,(r.frames.length?t.frame+" · ":"")+(visible?t.here:y>=innerHeight?t.below:y+h<=0?t.above:t.hide));
    r.pin.hidden=!visible||w<145||h<70||!!C.reason(r.v);
    if (!r.pin.hidden) {
      const centered=C.active(r.v)&&w>=240&&h>=150;
      r.pin.style.left=Math.max(6,Math.min(innerWidth-160,x+(centered?(w-r.pin.offsetWidth)/2:12)))+"px";
      r.pin.style.top=Math.max(6,Math.min(y+h-43,y+(centered?h/2-18:12)))+"px";
    }
  }
  function paint() {
    if(stopped)return;
    t=code==="zh-CN"?W.zh:W.en;
    panel.lang=pins.lang=code;
    body.hidden=collapsed;
    set(compact,collapsed?"+":"−");label(compact,collapsed?t.expand:t.compact);
    label(close,t.close);
    en.setAttribute("aria-pressed",code==="en");zh.setAttribute("aria-pressed",code==="zh-CN");
    set(title,t.heading+" · "+records.size);
    set(message,t[note]||"");set(empty,t.empty);empty.hidden=!!records.size;set(skip,t.skip);
    const any=[...records.keys()].some(C.active);
    for(const [v,r] of records) {
      const on=C.active(v),why=C.reason(v);
      const name=(v.getAttribute("aria-label")||v.getAttribute("title")||"").trim().slice(0,120)||t.video+" "+r.number;
      set(r.name,name);r.name.title=name;
      r.node.classList.toggle("on",on); r.pin.classList.toggle("on",on);
      const audio=C.volume(v);
      set(r.details,[C.clock(v.currentTime)+" / "+(v.duration===Infinity?t.live:C.clock(v.duration)),v.paused?t.paused:t.playing,audio?t.volume+" "+audio+"%":t.muted].join("  ·  "));
      set(r.locate,t.locate);set(r.why,t[why]||"");
      const act=pending===v?t.pending:on?t.back:any?t.switchTo:t.start;
      set(r.toggle,act);set(r.pin,String(r.number).padStart(2,"0")+" · "+act);
      label(r.toggle,act+" · "+name);label(r.pin,r.pin.textContent+" · "+name);label(r.locate,t.locate+" · "+name);
      r.toggle.disabled=r.pin.disabled=!!why;
      r.toggle.setAttribute("aria-busy",String(pending===v));
      position(r);
    }
  }
  function scan() {
    if (stopped) return;
    if (!host.isConnected || !chrome.runtime?.id) { dismiss(); return; }
    const found=new Map();
    let skipped=false;
    function walk(doc,frames) {
      for (const el of doc.querySelectorAll("video,iframe,frame")) {
        if (el.localName==="video") { found.set(el,frames); continue; }
        try {
          const child=el.contentDocument;
          if (child && frames.length<8) walk(child,[el,...frames]); else skipped=true;
        } catch { skipped=true; }
      }
    }
    walk(document,[]);
    skip.hidden=!skipped;
    for (const [v,r] of records) if (!found.has(v)) {
      r.stop.abort();r.node.remove();r.pin.remove();records.delete(v);note="gone";
    }
    for (const [v,frames] of found) {
      if (!records.has(v)) records.set(v,make(v));
      records.get(v).frames=frames;
    }
    paint();
  }
  try { code=C.locale((await chrome.storage.local.get("lang")).lang);chrome.storage.onChanged.addListener(sync); } catch {}
  if(stopped)return;
  document.documentElement.append(host);
  listen(window,"pagehide",dismiss);
  listen(root,"keydown",e=>{
    if(e.key==="Escape"){e.preventDefault();dismiss();}
    e.stopPropagation();
  });
  function reposition(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;for(const r of records.values())position(r);});
  }
  document.addEventListener("scroll",reposition,{capture:true,signal:abort.signal});
  listen(window,"resize",reposition);
  scan();
  timer=setInterval(()=>{if(++tick%2)scan();else paint();},450);
  (list.querySelector(".toggle:not(:disabled)")||close).focus({preventScroll:true});
})();
