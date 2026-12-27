(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const C=LXFloatCore, key="LXFloatNutmeg.lang";
  const copy={
    edition:["Offline player","离线播放器"], install:["Extension setup","安装浏览器扩展"],
    library:["Video sources","视频列表"], add:["Add local videos","添加本地视频"],
    drop:["or drop files here","也可以拖入视频文件"], privacy:["Videos stay on this device","视频仅在本机打开"],
    playPause:["Play / pause","播放或暂停"], skipFive:["Seek 5s","前后跳转 5 秒"],
    pip:["Picture-in-picture","画中画"], web:["Use on a website","在网页上使用"],
    explain:["This player opens files on your device. To pick videos on websites, install the extension once.","本页播放本地视频。如需选择网页上的视频，请先安装扩展。"],
    first:["Extract the extension ZIP and keep the folder.","解压扩展包，保留解压后的文件夹。"],
    second:["Open your browser’s extensions page.","在浏览器地址栏输入对应的扩展管理地址。"],
    load:["Turn on Developer mode. Choose Load unpacked, then select the folder containing manifest.json.","开启“开发者模式”，点击“加载已解压的扩展程序”，选择含 manifest.json 的文件夹。"],
    third:["Open a video page and click LXFloatNutmeg.","打开视频网页，在扩展菜单点击 LXFloatNutmeg。"],
    use:["Click Float video beside a video. Choose Return to page to bring it back. Click × to dismiss the picker.","点击视频旁的“打开小窗”，再点“返回页面”即可收回。点 × 关闭选择器。"],
    limit:["Some sites block picture-in-picture. For an embedded player, try opening its original page.","部分网站会限制画中画。若视频嵌在其他网页中，请尝试直接打开视频原页。"],
    onPage:["On page","页面内"], local:["Local video","本地视频"], sample:["Sample video","示例视频"],
    sample1:["Violet Hour","暮色山湖"],sample2:["High Passage","云上山口"],sample3:["Last Light","落日灯塔"],
    silent:["Silent","无声"], seek:["Seek","播放进度"],play:["Play","播放"],pause:["Pause","暂停"],
    mute:["Mute","静音"],unmute:["Unmute","取消静音"],full:["Full screen","全屏"],exit:["Exit full screen","退出全屏"],
    loading:["Loading…","加载中…"],closeGuide:["Close instructions","关闭说明"],
    helpPlay:["Playback failed. Try another video.","播放失败，请试试其他视频。"],
    unsupportedFile:["Choose video files your browser can play, such as WebM or MP4.","请选择浏览器可播放的视频文件，如 WebM 或 MP4。"],
    max:["Add up to 12 local videos per session. Reopen this file to start a fresh list.","每次最多添加 12 个本地视频。重新打开此页面可使用新列表。"],
    fullFail:["Full screen is unavailable. Try again in a regular browser window.","暂时无法全屏，请在普通浏览器窗口中重试。"],
    switchFail:["Return the current video to this page first.","请先将当前视频收回页面。"]
  };
  const icons={
    puzzle:"M5 5h4V3a2 2 0 1 1 4 0v2h5v5h2a2 2 0 0 1 0 4h-2v5h-5v-1a2.5 2.5 0 0 0-5 0v1H3v-5h1a2.5 2.5 0 0 0 0-5H3V5Z",
    folder:"M2 6a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z M9 13h6m-3-3v6",
    play:"M6 4v16l14-8Z", pause:"M6 4h3v16H6z M15 4h3v16h-3Z",
    full:"M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5",
    exit:"M8 4v5H3m18 0h-5V4M3 15h5v5m8 0v-5h5",
    mute:"M3 9h4l5-4v14l-5-4H3Z M16 9q3 3 0 6m3-9q6 6 0 12",
    unmute:"M3 9h4l5-4v14l-5-4H3Z M16 9l6 6m0-6-6 6",
    lock:"M5 10h14v11H5Z M8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
    pip:"M20 8V5a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h5m3-7h11v9H11z",
    film:"M2 5h20v14H2Z M6 5v14M18 5v14M2 10h4m-4 4h4m12-4h4m-4 4h4",
    arrow:"M4 12h15m-6-6 6 6-6 6", close:"M5 5l14 14M5 19 19 5",
    keys:"M2 5h20v14H2Z M5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 15h8",
    selected:"M4 12l5 5L20 6"
  };
  function icon(el,name) {
    if(el.dataset.drawn===name)return;
    el.dataset.drawn=name;
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
    const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",icons[name]);
    if(["play","pause"].includes(name))path.setAttribute("fill","currentColor");
    svg.append(path);el.replaceChildren(svg);
  }
  document.querySelectorAll("[data-icon]").forEach(el=>icon(el,el.dataset.icon));
  const clips=[];
  let lang=C.preference(()=>localStorage.getItem(key)),selected,notice="",busy=false;
  const text=k=>copy[k]?.[lang==="en"?0:1]||(lang==="en"?LXFloatWords.en:LXFloatWords.zh)[k]||"";
  const title=item=>item.name??text("sample"+item.id);
  function label(id,k) {
    $(id).setAttribute("aria-label",text(k));$(id).title=text(k);
  }
  function language(code,save=false) {
    lang=C.locale(code);
    if(save)try{localStorage.setItem(key,lang)}catch{notice="localOnly"}
    document.documentElement.lang=lang;document.title="LXFloatNutmeg · "+text("edition");
    $("en").setAttribute("aria-pressed",lang==="en");$("zh").setAttribute("aria-pressed",lang==="zh-CN");
    document.querySelectorAll("[data-copy]").forEach(el=>el.textContent=text(el.dataset.copy));
    for(const id of ["volume","seek"])label(id,id);
    label("close","closeGuide");
    render();
  }
  function range(id,value) {
    const input=$(id);input.value=String(value);
    input.style.setProperty("--pos",(100*value/input.max)+"%");
  }
  function timing(){
    const v=selected.v,valid=Number.isFinite(v.duration)&&v.duration>0;
    $("seek").disabled=!valid;$("seek").max=valid?v.duration:1;
    range("seek",valid?v.currentTime:0);
    const stamp=C.clock(v.currentTime)+" / "+C.clock(v.duration);
    $("clock").textContent=stamp;$("seek").setAttribute("aria-valuetext",stamp);
  }
  function render(){
    if(!selected)return;
    for(const item of clips){
      const chosen=item===selected, name=title(item);
      const v=item.v;
      item.row.setAttribute("aria-pressed",chosen);item.row.title=name;
      item.caption.textContent=name;item.check.hidden=!chosen;
      item.meta.textContent=v.error?text("broken"):C.clock(v.duration)+"  ·  "+text(item.name?"local":"sample");
      v.setAttribute("aria-label",name);
    }
    const v=selected.v,on=C.active(v),why=C.reason(v);
    $("title").textContent=$("title").title=title(selected);
    $("count").textContent=clips.length;
    $("state").textContent=text(on?"entered":"onPage");$("state").classList.toggle("live",on);
    $("kind").textContent=text(selected.name?"local":"sample")+(selected.name?"":" "+String(selected.id).padStart(2,"0"));
    $("facts").textContent=v.videoWidth?[v.videoWidth+" × "+v.videoHeight,C.clock(v.duration),selected.name?(C.volume(v)||0)+"%":text("silent")].join("   ·   "):text(v.error?"broken":"loading");
    $("center").hidden=!v.paused||on||!!v.error||!v.readyState;
    $("notice").hidden=!on&&!v.error&&!!v.readyState;
    $("notice").textContent=text(on?"entered":v.error?"broken":"loading");
    $("play").disabled=!!v.error||!v.readyState;
    const play=v.paused?"play":"pause",sound=v.muted||v.volume===0?"unmute":"mute";
    icon($("play"),play);label("play",play);label("center",play);
    icon($("mute"),sound);label("mute",sound);
    $("mute").hidden=$("volume").hidden=!selected.name;
    range("volume",v.muted?0:v.volume);
    const full=document.fullscreenElement?"exit":"full";icon($("full"),full);label("full",full);
    $("pip").disabled=!!why;
    $("pip").setAttribute("aria-busy",String(busy));
    $("pip").querySelector("span").textContent=text(busy?"pending":on?"back":"pip");
    $("status").textContent=text(why||notice);
    timing();
  }
  async function choose(item){
    if(busy||item===selected)return;
    if(selected){
      const old=selected.v;
      if(C.active(old)){
        busy=true;render();
        const result=await C.toggle(old);busy=false;
        if(result!=="returned"){notice="switchFail";render();return;}
      }
      old.pause();old.hidden=true;
    }
    selected=item;item.v.hidden=false;notice="";render();
    item.row.scrollIntoView({block:"nearest"});
  }
  function append(url,name){
    const id=clips.length+1;
    const v=document.createElement("video");v.id="film-"+id;v.hidden=true;v.preload="auto";v.playsInline=true;
    const row=document.createElement("button");row.className="source";
    const thumb=document.createElement("canvas");thumb.width=256;thumb.height=144;thumb.setAttribute("aria-hidden","true");
    const info=document.createElement("span");info.className="info";
    const caption=document.createElement("strong"),meta=document.createElement("small"),check=document.createElement("i");
    caption.dir="auto";icon(check,"selected");
    info.append(caption,meta);row.append(thumb,info,check);
    const item={v,row,id,name,caption,meta,check};clips.push(item);
    row.onclick=()=>choose(item);
    v.onloadeddata=()=>{
      const ctx=thumb.getContext("2d");
      const scale=Math.max(thumb.width/v.videoWidth,thumb.height/v.videoHeight);
      const w=v.videoWidth*scale,h=v.videoHeight*scale;
      if(v.videoWidth)ctx.drawImage(v,(thumb.width-w)/2,(thumb.height-h)/2,w,h);
      render();
    };
    v.ontimeupdate=()=>{if(item===selected)timing()};
    v.onclick=play;
    for(const event of ["error","loadedmetadata","durationchange","volumechange","pause","play","ended"])
      v.addEventListener(event,render);
    v.addEventListener("enterpictureinpicture",()=>{notice="entered";render()});
    v.addEventListener("leavepictureinpicture",()=>{notice="returned";render()});
    $("media").append(v);$("sources").append(row);v.src=url;
    return item;
  }
  async function play(){
    const v=selected.v;
    if(document.activeElement===$("center"))$("play").focus({preventScroll:true});
    if(!v.paused){v.pause();return;}
    notice="";
    try {await v.play()}catch{if(v===selected.v){notice="helpPlay";render()}}
  }
  async function pip(){
    if(busy)return;
    busy=true;
    const task=C.toggle(selected.v);render();
    notice=await task;busy=false;render();
  }
  async function add(files){
    if(busy)return;
    let first,problem="";
    for(const file of files){
      if(clips.length>=15){problem="max";break}
      if(!file.type.startsWith("video/")&&!/\.(webm|mp4|m4v|mov|ogv|mkv)$/i.test(file.name)){
        problem="unsupportedFile";continue;
      }
      const item=append(URL.createObjectURL(file),file.name);
      first??=item;
    }
    if(first)await choose(first);
    if(problem)notice=problem;
    render();
  }
  $("add").onclick=()=>$("files").click();
  $("files").onchange=e=>{add([...e.target.files]);e.target.value=""};
  window.addEventListener("dragover",e=>{e.preventDefault();document.body.classList.add("drop")});
  window.addEventListener("dragleave",e=>{if(!e.relatedTarget)document.body.classList.remove("drop")});
  window.addEventListener("drop",e=>{e.preventDefault();document.body.classList.remove("drop");add(e.dataTransfer.files)});
  $("en").onclick=()=>language("en",true);$("zh").onclick=()=>language("zh-CN",true);
  window.addEventListener("storage",e=>{if(e.key===key)language(e.newValue)});
  $("help").onclick=$("guide").onclick=()=>document.querySelector("dialog").showModal();
  $("close").onclick=()=>document.querySelector("dialog").close();
  $("play").onclick=$("center").onclick=play;$("pip").onclick=pip;
  $("full").onclick=async()=>{
    try { if(document.fullscreenElement)await document.exitFullscreen();else await $("screen").requestFullscreen() }
    catch {notice="fullFail";render()}
  };
  document.addEventListener("fullscreenchange",render);
  $("seek").oninput=e=>{selected.v.currentTime=e.target.valueAsNumber;timing()};
  $("volume").oninput=e=>{selected.v.muted=false;selected.v.volume=e.target.valueAsNumber};
  $("mute").onclick=()=>{const v=selected.v;if(!v.volume){v.volume=1;v.muted=false}else v.muted=!v.muted};
  document.addEventListener("keydown",e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||document.querySelector("dialog").open||e.target.matches("input"))return;
    if(e.code==="Space"&&!e.target.matches("button")){e.preventDefault();play()}
    if(e.code==="KeyP"&&!e.repeat)pip();
    if(["ArrowLeft","ArrowRight"].includes(e.code)&&!$("seek").disabled){
      e.preventDefault();const v=selected.v;
      v.currentTime=Math.min(v.duration,Math.max(0,v.currentTime+(e.code==="ArrowRight"?5:-5)));
    }
  });
  for(const data of samples){
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    append(URL.createObjectURL(new Blob([bytes],{type:"video/webm"})));
  }
  choose(clips[0]);language(lang);
})();
