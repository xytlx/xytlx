function loomCore() {
  const actions=['up','down','top','end','back'];
  function defaults(){
    return {version:1,modifier:'Alt',threshold:32,map:{up:'U',down:'D',top:'RU',end:'RD',back:'L'}};
  }
  function exact(o,keys){
    return o && typeof o==='object' && !Array.isArray(o) &&
      Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k));
  }
  function check(value) {
    if(!exact(value,['version','modifier','threshold','map']) || value.version!==1 ||
       !['Alt','Shift'].includes(value.modifier) || !Number.isInteger(value.threshold) ||
       value.threshold<12 || value.threshold>96 || !exact(value.map,actions)) throw Error('invalid');
    const seq=actions.map(k=>value.map[k]);
    if(seq.some(s=>typeof s!=='string'||!/^[UDLR]{1,4}$/.test(s)||/(.)\1/.test(s))) throw Error('invalid');
    if(new Set(seq).size!==actions.length) throw Error('duplicate');
    return {...value,map:{...value.map}};
  }
  // Measure from the last accepted point. Track the furthest point along
  // a continuing stroke so short overshoots cannot create a false turn.
  function stroke(x,y,limit) {
    let seq='';
    return (a,b)=>{
      if(seq==='!') return seq;
      const dx=a-x,dy=b-y,w=Math.abs(dx),h=Math.abs(dy);
      const direction=w>1.22*h?(dx>0?'R':'L'):h>1.22*w?(dy>0?'D':'U'):'';
      if(!direction) return seq;
      if(direction===seq.at(-1)) {
        x=a;y=b;
      } else if(Math.max(w,h)>=limit) {
        seq=seq.length===4?'!':seq+direction;
        x=a;y=b;
      }
      return seq;
    };
  }
  function navigator(read,max,height,write) {
    const stack=[];
    return action=>{
      if(!actions.includes(action)) return 'unknown';
      const y=read(), bottom=Math.max(0,max()), step=Math.round(height()*.8);
      if(action==='back' && !stack.length) return 'empty';
      const target={up:y-step,down:y+step,top:0,end:bottom,back:stack.at(-1)}[action];
      const next=Math.max(0, Math.min(bottom,target));
      if(action==='back') stack.pop();
      if(Math.abs(next-y)<0.5) return 'edge';
      write(next);
      if(Math.abs(read()-y)<0.5) return 'edge';
      if(action!=='back') {
        stack.push(y);
        if(stack.length>32) stack.shift();
      }
      return action;
    };
  }
  return {defaults,actions,check,stroke,navigator,match:(cfg,s)=>actions.find(a=>cfg.map[a]===s),
    arrows:s=>Array.from(s,d=>({L:'←',R:'→',U:'↑',D:'↓','!':'×'})[d]).join(' ')};
}
if(typeof module!=='undefined') module.exports=loomCore;

function icon(name,size=20){
  const paths={
    map:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    mouse:'M12 2C8 2 5 5 5 9v6a7 7 0 0014 0V9c0-4-3-7-7-7ZM12 6v4',
    puzzle:'M4 5h5a3 3 0 116 0h4v5a3 3 0 110 6v4h-5a3 3 0 10-6 0H4v-5a3 3 0 100-6Z',
    upload:'M4 15v5h16v-5M12 15V3M6 9l6-6 6 6',download:'M4 15v5h16v-5M12 3v12M6 9l6 6 6-6',
    play:'M7 4l12 8-12 8z',tune:'M3 7h4m5 0h9M3 17h9m5 0h4M7 5h5v4H7zM12 15h5v4h-5z',
    reset:'M4 5v6h6M4 11a8 8 0 118 9 8 8 0 01-6-3',edit:'M4 16L16 4l4 4L8 20H4zM13 7l4 4',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    paste:'M8 5H5v16h14V5h-3M8 3h8v5H8zM9 12h6m-6 4h4',
    folder:'M2 19V5h7l2 3h11v11zM2 10h20',window:'M3 4h18v16H3zM3 9h18M6 6.5h1',
    up:'M12 20V4M5 11l7-7 7 7',down:'M12 4v16M5 13l7 7 7-7',top:'M4 4h16M12 21V8M6 14l6-6 6 6',
    end:'M4 20h16M12 3v13M6 10l6 6 6-6',back:'M4 9h11a5 5 0 010 10h-4M9 4L4 9l5 5',
    U:'M12 21V3M4 11l8-8 8 8',D:'M12 3v18M4 13l8 8 8-8',L:'M21 12H3M11 4l-8 8 8 8',R:'M3 12h18M13 4l8 8-8 8'
  };
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+paths[name]+'"/></svg>';
}
function chips(seq){
  return '<span class="path" aria-hidden="true">'+Array.from(seq,d=>icon(d)).join('')+'</span>';
}

function lexicon(){
  const pairs={
    studio:['Gesture studio','手势练习室'],install:['Install extension','安装扩展'],
    offline:['Offline','离线'],guide:['Show guide','显示示范'], replay:['Replay','重播'],
    practice:['Practice pad','手势练习区'],sample:['Test page','测试页面'],paste:['Use my text','换成我的文本'],
    builtIn:['Restore sample','恢复样例'],intro:['Select an action to see its path. Try it on the pad.','选择动作，照着示范在练习区画线。'],
    map:['Gesture map','操作图谱'],run:['Run','执行'],runAction:['Run selected action','执行所选动作'],
    click:['Pick a row to change the guide.','选择动作即可切换示范轨迹。'],enable:['Enable on this page','在当前页启用'],disable:['Turn off on this page','在当前页关闭'],
    enabled:['This page only','仅在当前页启用'],disabled:['Off · Enable to start drawing','未启用 · 点按启用后即可画线'],
    hold:[' + left drag',' + 左键拖动'],instruction:['Hold','按住'],drag:['and drag with the left button','并按住鼠标左键拖动'],esc:['to cancel','取消'],
    up:['Scroll up','向上滚动'],down:['Scroll down','向下滚动'],top:['Page top','跳到文首'],end:['Page bottom','跳到文末'],back:['Previous position','返回之前位置'],
    unknown:['No match. Check the gesture map.','未匹配，请核对操作图谱。'],short:['Too short. Draw a longer line.','距离不足，请画长一点。'],
    edge:['Already at the limit','已到边界'],empty:['No saved position yet','还没有可返回的位置'],cancel:['Gesture cancelled','已取消手势'],drawing:['Drawing…','正在画线…'],
    sensitivity:['Sensitivity','灵敏度'],modifier:['Modifier key','修饰键'],threshold:['Minimum distance','最短距离'],
    smaller:['Shorter strokes','短笔画'],larger:['Longer strokes','长笔画'],reset:['Reset','重置'],defaults:['Reset all gestures?','重置全部手势？'],
    resetHint:['Restore all five paths, Alt and 32 px.','恢复五条默认轨迹、Alt 键和 32 像素阈值。'],
    edit:['Edit gesture','编辑手势'],sequence:['Choose 1–4 directions. Change direction at each step.','选择 1 至 4 个方向，每一步都需要转向。'],
    U:['Up','上'],D:['Down','下'],L:['Left','左'],R:['Right','右'],
    clear:['Clear','清空'],undo:['Undo','撤销'],save:['Save','保存'],close:['Close','关闭'],discard:['Cancel','取消'],
    duplicate:['Already assigned to','这条轨迹已分配给'],invalid:['Invalid gesture settings. Check the directions and distance.','配置无效，请检查方向和距离。'],
    start:['Start','起点'],moving:['Release to run','松开执行'],loading:['Working…','处理中…'],saving:['Applying…','正在应用…'],
    export:['Export settings','导出配置'],import:['Import','导入'],importTitle:['Import settings','导入配置'],
    importHint:['Paste the contents of a settings JSON file. This replaces your gesture map, key and distance.','粘贴配置 JSON 文件的内容。导入会替换手势图谱、按键和距离。'],
    importOk:['Settings imported','已导入配置'],exportOk:['Settings only · No text or history included','仅导出手势配置，未包含文本或历史位置'],
    pasteHint:['Paste up to 50,000 characters. Text stays here until you close or reload this tab.','粘贴最多 50,000 个字符。文本仅保留到关闭或刷新此标签页。'],
    text:['Plain text','纯文本'],apply:['Apply','应用'],blank:['Enter some text to practice with.','请先输入练习文本。'],pick:['Choose JSON file','选择 JSON 文件'],
    store:['Storage unavailable. Changes last until this window closes.','存储不可用，本次修改只保留到当前窗口关闭。'],
    restricted:['Cannot run here. Open a regular HTTP or HTTPS page and try again.','无法在此页启用。请打开普通 HTTP 或 HTTPS 网页后重试。'],
    idle:['Enable on this page first.','请先在当前页启用。'],missing:['This page changed. Reopen the toolbar popup.','当前页面已变化，请重新打开扩展弹窗。'],
    invalidFile:['Could not load settings. Use an exported JSON file under 16 KB.','无法载入配置，请使用小于 16 KB 的已导出 JSON 文件。'],
    language:['Language','语言'],guideLabel:['Gesture demonstration','手势示范'],practiceLabel:['Draw here to move the test page','在此画线以滚动测试页面'],
    stage:['Test page position','测试页面位置'],move:['Move the test page','滚动测试页面'],open:['Start here','从这里开始'],
    chapter:['Night field notes','夜间观察手记'],own:['Your text','你的文本'],
    getting:['Use gestures on a web page','在网页上使用手势'],one:['Unzip the extension','解压扩展包'],
    oneText:['Extract LXPointerLoomer-Extension.zip to a folder you can keep.','将 LXPointerLoomer-Extension.zip 解压到一个可以长期保留的文件夹。'],
    two:['Open the extensions page','打开扩展管理页'],twoText:['Type chrome://extensions or edge://extensions in the address bar and enable Developer mode.','在地址栏输入 chrome://extensions 或 edge://extensions，打开开发者模式。'],
    three:['Load unpacked','加载已解压的扩展'],threeText:['Select Load unpacked and choose the folder containing manifest.json.','选择“加载已解压的扩展”，再选中包含 manifest.json 的文件夹。'],
    four:['Enable one page','单独启用网页'],fourText:['On a normal web page, open LXPointerLoomer and choose Enable on this page. Use the popup buttons for keyboard control. Reloading turns it off.','在普通网页打开扩展并点“在当前页启用”。可用键盘操作弹窗里的动作按钮。刷新页面后会自动关闭。'],
    bridge:['To transfer your map, export settings here, then import the JSON in the popup.','要迁移手势，请在这里导出配置，再在扩展弹窗里导入 JSON。'],
    tip:['Hold the modifier and left-drag on plain text. Esc cancels. Refresh to turn off.','按住修饰键，用左键在正文上拖动。Esc 取消，刷新后关闭。'],
    manual:['Select an action, then use Run or draw its path.','选择动作后，可以点执行，也可以照着轨迹画线。'],
    restored:['Defaults restored','已恢复默认配置'],saved:['Gesture saved','手势已保存'],ready:['Ready','准备就绪']
  };
  const words={en:{},'zh-CN':{}};
  for(const [key,[en,zh]] of Object.entries(pairs)){words.en[key]=en;words['zh-CN'][key]=zh}
  return words;
}

function installLoom(initial,language,messages){
function loomCore() {
  const actions=['up','down','top','end','back'];
  function defaults(){
    return {version:1,modifier:'Alt',threshold:32,map:{up:'U',down:'D',top:'RU',end:'RD',back:'L'}};
  }
  function exact(o,keys){
    return o && typeof o==='object' && !Array.isArray(o) &&
      Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k));
  }
  function check(value) {
    if(!exact(value,['version','modifier','threshold','map']) || value.version!==1 ||
       !['Alt','Shift'].includes(value.modifier) || !Number.isInteger(value.threshold) ||
       value.threshold<12 || value.threshold>96 || !exact(value.map,actions)) throw Error('invalid');
    const seq=actions.map(k=>value.map[k]);
    if(seq.some(s=>typeof s!=='string'||!/^[UDLR]{1,4}$/.test(s)||/(.)\1/.test(s))) throw Error('invalid');
    if(new Set(seq).size!==actions.length) throw Error('duplicate');
    return {...value,map:{...value.map}};
  }
  // Measure from the last accepted point. Track the furthest point along
  // a continuing stroke so short overshoots cannot create a false turn.
  function stroke(x,y,limit) {
    let seq='';
    return (a,b)=>{
      if(seq==='!') return seq;
      const dx=a-x,dy=b-y,w=Math.abs(dx),h=Math.abs(dy);
      const direction=w>1.22*h?(dx>0?'R':'L'):h>1.22*w?(dy>0?'D':'U'):'';
      if(!direction) return seq;
      if(direction===seq.at(-1)) {
        x=a;y=b;
      } else if(Math.max(w,h)>=limit) {
        seq=seq.length===4?'!':seq+direction;
        x=a;y=b;
      }
      return seq;
    };
  }
  function navigator(read,max,height,write) {
    const stack=[];
    return action=>{
      if(!actions.includes(action)) return 'unknown';
      const y=read(), bottom=Math.max(0,max()), step=Math.round(height()*.8);
      if(action==='back' && !stack.length) return 'empty';
      const target={up:y-step,down:y+step,top:0,end:bottom,back:stack.at(-1)}[action];
      const next=Math.max(0, Math.min(bottom,target));
      if(action==='back') stack.pop();
      if(Math.abs(next-y)<0.5) return 'edge';
      write(next);
      if(Math.abs(read()-y)<0.5) return 'edge';
      if(action!=='back') {
        stack.push(y);
        if(stack.length>32) stack.shift();
      }
      return action;
    };
  }
  return {defaults,actions,check,stroke,navigator,match:(cfg,s)=>actions.find(a=>cfg.map[a]===s),
    arrows:s=>Array.from(s,d=>({L:'←',R:'→',U:'↑',D:'↓','!':'×'})[d]).join(' ')};
}
if(typeof module!=='undefined') module.exports=loomCore;

// This controller is shared verbatim by the document and practice board.
function bindMotion(core, area, surface, settings, report, finish, protectedNode) {
  const abort=new AbortController();
  const on=(el,event,fn)=>el.addEventListener(event,fn,{capture:true,signal:abort.signal});
  let active=null, suppress=null, timer;
  function blockClick(e) {
    if(e.pointerId===suppress && e.button===0) {
      e.preventDefault(); e.stopImmediatePropagation(); suppress=null;
    }
  }
  function stop(cancel) {
    if(!active) return;
    const {id,canvas,seq,options}=active;
    active=null;
    if(canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    canvas.remove();
    clearTimeout(timer);
    timer=setTimeout(()=>{suppress=null},300);
    const key=cancel?'cancel':!seq?'short':core.match(options,seq)||'unknown';
    finish(key,seq);
  }
  function update(e) {
    if(!active || e.pointerId!==active.id) return;
    const a=active;
    if(!held(e,a.options) || (e.type==='pointermove' && e.buttons!==1)) return stop(true);
    e.preventDefault();
    e.stopImmediatePropagation();
    const x=e.clientX,y=e.clientY;
    if(x===a.x && y===a.y) return;
    const g=a.context;
    const color=g.createLinearGradient(a.x,a.y,x,y);
    a.distance+=Math.hypot(x-a.x,y-a.y);
    const tone='hsl('+Math.min(325,186+a.distance*.24)+' 100% 76%)';
    color.addColorStop(0,a.tone);
    color.addColorStop(1,tone);
    g.shadowColor=tone;g.shadowBlur=11;g.strokeStyle=color;
    g.beginPath();g.moveTo(a.x,a.y);g.lineTo(x,y);g.stroke();
    a.x=x;a.y=y;a.tone=tone;
    const seq=a.add(x,y);
    if(a.seq!==seq) {
      a.seq=seq; report(seq);
    }
  }
  function held(e,opt) {
    return !e.ctrlKey && !e.metaKey &&
      (opt.modifier==='Alt'?e.altKey&&!e.shiftKey:e.shiftKey&&!e.altKey);
  }
  on(window,'pointerdown',()=>{if(!active) suppress=null});
  on(area,'pointerdown',e=>{
    if(active) return stop(true);
    if(!e.isTrusted || !e.isPrimary || !['mouse','pen'].includes(e.pointerType) ||
       e.button!==0 || e.buttons!==1 || !held(e,settings())) return;
    if(e.composedPath().some(el=>el===protectedNode || el.isContentEditable ||
      el.matches?.('a,button,input,textarea,select,option,label,summary,video,audio,iframe,object,embed,[draggable=true],[role=button],[role=textbox],[role=link],[role=slider],[role=combobox],[role=searchbox],[role=spinbutton]'))) return;
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647;width:100vw;height:100vh';
    const scale=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(innerWidth*scale);canvas.height=Math.round(innerHeight*scale);
    const g=canvas.getContext('2d');
    if(!g) return;
    g.scale(scale,scale);g.lineWidth=5;g.lineCap='round';
    surface.append(canvas);
    try {canvas.setPointerCapture(e.pointerId)} catch {canvas.remove();return}
    e.preventDefault();e.stopImmediatePropagation();
    const options=settings(),x=e.clientX,y=e.clientY;
    clearTimeout(timer);
    suppress=e.pointerId;
    active={options,canvas,id:e.pointerId,context:g,x,y,distance:0,tone:'#78f1ff',add:core.stroke(x,y,options.threshold),seq:''};
    report('');
  });
  on(window,'click',blockClick);
  on(window,'pointermove',update);
  on(window,'pointerup',e=>{
    if(!active || e.pointerId!==active.id) return;
    update(e);
    stop(e.button!==0);
  });
  for(const type of ['pointercancel','lostpointercapture']) on(window,type,e=>{
    if(active && active.id===e.pointerId) stop(true);
  });
  on(window,'keydown',e=>{
    if(active && e.key==='Escape') {e.preventDefault();e.stopImmediatePropagation();stop(true)}
  });
  on(window,'keyup',e=>{if(active && e.key===active.options.modifier) stop(true)});
  for(const event of ['blur','resize','pagehide']) on(window,event,()=>stop(true));
  on(document,'visibilitychange',()=>{if(document.hidden) stop(true)});
  return ()=>{abort.abort();stop(true);clearTimeout(timer)};
}

// Bundled inside installLoom. State exists only in the enabled top document.
if(!/^https?:$/.test(location.protocol) || document.contentType!=='text/html' ||
   document.designMode==='on' || document.documentElement.isContentEditable) return false;
const core=loomCore();
let config=core.check(initial), lang=language, timer;
const host=document.createElement('div');
host.dataset.lxPointerLoom='';
host.style.cssText='all:initial!important;display:block!important;position:fixed!important;bottom:24px!important;right:24px!important;z-index:2147483647!important;pointer-events:none!important';
const root=host.attachShadow({mode:'closed'});
const css=document.createElement('style');
css.textContent='section{display:flex;align-items:center;gap:14px;pointer-events:auto;background:#201833;color:#fff;border:1px solid #9076cf;box-shadow:0 8px 36px #0b052941;border-radius:16px;padding:11px 14px;font:15px/1.45 system-ui;max-width:calc(100vw - 85px)} b{display:block;font-weight:600;color:#bdaaff;font-size:13px}button{cursor:pointer;color:#fff;font:21px system-ui;background:#413454;border:0;border-radius:10px;width:36px;height:36px}button:focus-visible{outline:3px solid #72ebff}svg{flex:none}';
const box=document.createElement('section');
const mark=document.createElementNS('http://www.w3.org/2000/svg','svg');
mark.setAttribute('width','36');mark.setAttribute('height','36');mark.setAttribute('viewBox','0 0 36 36');
const shape=document.createElementNS(mark.namespaceURI,'path');
shape.setAttribute('d','M3 27V12Q3 5 11 5H26 M12 12L32 19L23 22L20 31Z');
shape.setAttribute('stroke','#70e6ff');shape.setAttribute('fill','none');shape.setAttribute('stroke-width','3');
mark.append(shape);
const content=document.createElement('div'), brand=document.createElement('b'), state=document.createElement('span');
brand.textContent='LXPointerLoomer';
state.setAttribute('role','status');
content.append(brand,state);
const close=document.createElement('button');
close.type='button';close.textContent='×';
box.append(mark,content,close);root.append(css,box);
document.documentElement.append(host);
const text=k=>messages[lang][k];
function standBy(){
  box.lang=lang;
  close.title=text('disable');
  close.setAttribute('aria-label',close.title);
  state.textContent=config.modifier+text('hold');
}
const run=core.navigator(()=>window.scrollY,()=>document.scrollingElement.scrollHeight-innerHeight,
  ()=>innerHeight,y=>window.scrollTo({top:y,behavior:'instant'}));
function display(key,seq=''){
  const outcome=core.actions.includes(key)?run(key):key;
  state.textContent=(seq?core.arrows(seq)+'   ·   ':'')+text(outcome);
  clearTimeout(timer);
  timer=setTimeout(standBy,2200);
  return outcome;
}
function progress(seq){
  clearTimeout(timer);
  const key=core.match(config,seq);
  state.textContent=(seq?core.arrows(seq)+'   ·   ':'')+text(key||'drawing');
}
const unbind=bindMotion(core,window,root,()=>config,progress,display,host);
function remove(){
  unbind();
  clearTimeout(timer);
  chrome.runtime.onMessage.removeListener(receive);
  window.removeEventListener('pagehide',remove);
  close.removeEventListener('click',off);
  host.remove();
}
function off(event){if(event.isTrusted) remove()}
function receive(msg,sender,reply) {
  if(sender.id!==chrome.runtime.id || !msg || sender.tab) return;
  if(!host.isConnected) {remove();reply({active:false});return}
  if(msg.kind==='off') {remove();reply({active:false});return}
  if(msg.kind==='update'){
    config=core.check(msg.config);
    lang=msg.lang==='zh-CN'?'zh-CN':'en';
    clearTimeout(timer);standBy();
  }
  const outcome=msg.kind==='run' && core.actions.includes(msg.key)?display(msg.key):null;
  reply({active:true,config,lang,outcome});
}
standBy();
close.addEventListener('click',off);
window.addEventListener('pagehide',remove);
chrome.runtime.onMessage.addListener(receive);
return true;

}
'use strict';
const core=loomCore(),words=lexicon();
const $=id=>document.getElementById(id);
const desktop=document.body.classList.contains('desktop');
const langKey='LXPointerLoomer.language',cfgKey='LXPointerLoomer.settings';
let blocked=false, lang='en', config=core.defaults(), active=false, tabId;
let selected='end', guide=true, current='', trace='', own='', timer, notice='', editing, draft, transfer;
let run, queue=Promise.resolve();
const t=k=>words[lang][k];
function load(key){
  try{return localStorage.getItem(key)}catch{blocked=true;return null}
}
function keep(key,value){
  try{localStorage.setItem(key,value)}catch{blocked=true;$('storage').textContent=t('store')}
}
function tell(key,ok=false){
  notice=key;
  $('notice').textContent=key?t(key):'';
  $('notice').classList.toggle('ok',ok);
  clearTimeout(timer);
  if(ok) timer=setTimeout(()=>tell(''),3500);
}
function label(node,text){node.setAttribute('aria-label',text);node.title=text}
function pressed(node,value){node.setAttribute('aria-pressed',String(value))}
function decorate(node,key){
  node.textContent=t(key);
  if(node.dataset.icon) node.insertAdjacentHTML('afterbegin',icon(node.dataset.icon,19));
}
function localize(){
  document.documentElement.lang=lang;
  document.title='LXPointerLoomer · '+t(desktop?'studio':'map');
  for(const node of document.querySelectorAll('[data-t]')) decorate(node,node.dataset.t);
  for(const node of document.querySelectorAll('[data-label]')) node.setAttribute('aria-label',t(node.dataset.label));
  pressed($('en'),lang==='en');pressed($('zh'),lang==='zh-CN');
  $('storage').textContent=blocked?t('store'):'';
  $('notice').textContent=t(notice)||'';
  if(desktop){
    $('instructions').innerHTML=['one','two','three','four'].map((k,i)=>
      '<li>'+icon(['folder','window','puzzle','mouse'][i])+'<div><strong>'+(i+1)+'. '+t(k)+'</strong><p>'+t(k+'Text')+'</p></div></li>').join('');
    article(false);
  }
  paint();
}
function paint(){
  for(const k of core.actions){
    const seq=config.map[k], row=$('row-'+k), button=$('run-'+k);
    button.innerHTML='<span class="tile">'+icon(k)+'</span><span>'+t(k)+'</span>'+chips(seq);
    label(button,t(k)+' · '+Array.from(seq,t).join(', '));
    label($('edit-'+k),t('edit')+' · '+t(k));
    if(desktop) {
      pressed(button,selected===k);
      row.classList.toggle('current',selected===k);
    } else button.disabled=!active;
  }
  pressed($('alt'),config.modifier==='Alt');pressed($('shift'),config.modifier==='Shift');
  $('threshold').value=config.threshold;
  $('pixels').textContent=config.threshold+' px';
  $('export').href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(config,null,2));
  if(desktop){
    $('mod').textContent=config.modifier;
    $('guide').setAttribute('aria-checked',String(guide));
    $('demo').innerHTML=guide?lesson(config.map[selected],t('start')):'';
    label($('run'),t('run')+' · '+t(selected));
    feedback();
  } else {
    $('toggle').textContent=t(active?'disable':'enable');
    $('toggle').classList.toggle('active',active);
    $('toggle').title=active?t('enabled')+' · '+config.modifier+t('hold'):t('disabled');
  }
}
function feedback(){
  const key=current||selected;
  const seq=current?trace:config.map[selected];
  $('feedback').innerHTML=(seq && seq!=='!'?chips(seq):'')+'<span>'+t(key)+'</span>';
}
function meter(){
  const el=$('reader'),max=el.scrollHeight-el.clientHeight;
  const pct=(max>0?Math.round(el.scrollTop/max*100):0)+'%';
  $('percent').textContent=pct;$('position').style.width=pct;
}
function article(reset){
  const el=$('reader'),y=el.scrollTop;
  $('sample').hidden=!own;
  if(own) el.textContent=own;
  else {
    const i=lang==='en'?0:2;
    el.innerHTML=notes.map((note,j)=>'<article>'+ridge(j)+'<div><h3>'+note[i]+'</h3><p>'+note[i+1]+'</p></div></article>').join('');
  }
  if(reset || !run){
    run=core.navigator(()=>el.scrollTop,()=>el.scrollHeight-el.clientHeight,()=>el.clientHeight,
      top=>el.scrollTo({top,behavior:'instant'}));
    current='';
  }
  el.scrollTop=reset?0:y;
  meter();
}
async function send(data){
  try{return await chrome.tabs.sendMessage(tabId,data,{frameId:0})}catch{return null}
}
function sync(){
  if(desktop || !active) return;
  const msg={kind:'update',config,lang};
  queue=queue.then(async()=>{
    const reply=await send(msg);
    if(!reply?.active){active=false;tell('missing');paint()}
  });
}
function apply(next){
  config=core.check(next);
  keep(cfgKey,JSON.stringify(config));current='';
  paint();sync();
}
function language(value,remember){
  lang=value==='zh-CN'?'zh-CN':'en';
  if(remember) keep(langKey,lang);
  localize();sync();
}
function showDraft(){
  $('draft').textContent=core.arrows(draft)||'—';
  $('conflict').textContent='';
  for(const d of 'UDLR') {
    label($('dir-'+d),t(d));
    $('dir-'+d).disabled=draft.length>=4 || draft.endsWith(d);
  }
  $('save').disabled=!draft;$('clear').disabled=!draft;$('undo').disabled=!draft;
}
function edit(k){
  editing=k;draft=config.map[k];
  $('editTitle').textContent=t('edit')+' · '+t(k);
  showDraft();$('editor').showModal();
}
function openTransfer(kind){
  transfer=kind;
  const text=kind==='paste';
  $('transferTitle').textContent=t(text?'paste':'importTitle');
  $('hint').textContent=t(text?'pasteHint':'importHint');
  $('pick').hidden=$('file').hidden=text;
  $('file').value='';
  $('payload').value=text?own:'';
  $('payload').maxLength=text?50000:16384;
  $('problem').textContent='';
  $('transfer').showModal();$('payload').focus();
}
function connect(){
  for(const k of core.actions){
    $('rows').insertAdjacentHTML('beforeend','<div id="row-'+k+'" class="maprow"><button class="action" id="run-'+k+'"></button><button class="quiet pen" id="edit-'+k+'">'+icon('edit',18)+'</button></div>');
    $('edit-'+k).onclick=()=>edit(k);
    $('run-'+k).onclick=async()=>{
      if(desktop) {
        selected=k;guide=true;current='';paint();
      } else {
        await queue;
        const reply=await send({kind:'run',key:k});
        if(reply?.active) tell(reply.outcome,true);
        else {active=false;tell('missing');paint()}
      }
    };
  }
  for(const d of 'LURD'){
    $('directions').insertAdjacentHTML('beforeend','<button id="dir-'+d+'">'+icon(d)+'</button>');
    $('dir-'+d).onclick=()=>{draft+=d;showDraft()};
  }
  $('clear').onclick=()=>{draft='';showDraft()};
  $('undo').onclick=()=>{draft=draft.slice(0,-1);showDraft()};
  $('save').onclick=()=>{
    const collision=core.actions.find(k=>k!==editing && config.map[k]===draft);
    if(collision){$('conflict').textContent=t('duplicate')+' · '+t(collision);return}
    if(desktop){selected=editing;guide=true}
    apply({...config,map:{...config.map,[editing]:draft}});
    $('editor').close();tell('saved',true);
  };
  for(const el of document.querySelectorAll('[data-close]')) el.onclick=()=>el.closest('dialog').close();
  $('en').onclick=()=>language('en',true);
  $('zh').onclick=()=>language('zh-CN',true);
  window.addEventListener('storage',e=>{if(e.key===langKey) language(e.newValue,false)});
  $('alt').onclick=()=>apply({...config,modifier:'Alt'});
  $('shift').onclick=()=>apply({...config,modifier:'Shift'});
  $('threshold').oninput=()=>apply({...config,threshold:Number($('threshold').value)});
  $('reset').onclick=()=>$('restore').showModal();
  $('confirm').onclick=()=>{apply(core.defaults());$('restore').close();tell('restored',true)};
  $('export').onclick=()=>tell('exportOk',true);
  $('import').onclick=()=>openTransfer('import');
  $('file').onchange=async()=>{
    const file=$('file').files[0];if(!file) return;
    $('payload').value='';
    $('problem').textContent=t('loading');$('apply').disabled=true;
    try {
      if(file.size>=16384) throw Error();
      const raw=await file.text();
      if(transfer==='import' && $('file').files[0]===file){
        $('payload').value=raw;$('problem').textContent='';
      }
    } catch {$('problem').textContent=t('invalidFile')}
    finally {$('apply').disabled=false}
  };
  $('apply').onclick=()=>{
    const raw=$('payload').value;
    if(transfer==='paste') {
      if(!raw.trim()){$('problem').textContent=t('blank');return}
      own=raw;article(true);paint();
    } else {
      try{
        if(raw.length>=16384) throw Error();
        const next=core.check(JSON.parse(raw));
        apply(next);tell('importOk',true);
      }catch{$('problem').textContent=t('invalidFile');return}
    }
    $('transfer').close();
  };
}
function practice(){
  $('paste').onclick=()=>openTransfer('paste');
  $('sample').onclick=()=>{own='';article(true);paint();$('paste').focus()};
  $('reader').onscroll=meter;
  window.addEventListener('resize',meter);
  $('install').onclick=()=>$('steps').showModal();
  $('guide').onclick=()=>{guide=!guide;current='';paint()};
  $('replay').onclick=()=>{
    guide=true;current='';paint();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for(const line of $('demo').querySelectorAll('.stroke')){
      const len=line.getTotalLength();
      line.animate([{strokeDasharray:String(len),strokeDashoffset:String(len)},
        {strokeDasharray:String(len),strokeDashoffset:'0'}],{duration:1150,easing:'ease-in-out'});
    }
  };
  $('run').onclick=()=>{trace=config.map[selected];current=run(selected);feedback()};
  bindMotion(core,$('board'),document.body,()=>config,seq=>{
    $('demo').hidden=true;
    trace=seq;current=core.match(config,seq)||'drawing';feedback();
  },(key,seq)=>{
    $('demo').hidden=false;
    if(core.actions.includes(key)){selected=key;current=run(key)}
    else current=key;
    trace=seq;paint();
  });
}
async function popup(){
  const [tab]=await chrome.tabs.query({currentWindow:true,active:true});
  tabId=tab.id;
  const saved=await send({kind:'status'});
  active=!!saved?.active;
  if(active){config=core.check(saved.config);if(saved.lang!==lang) sync()}
  $('toggle').disabled=false;
  $('toggle').onclick=async()=>{
    $('toggle').disabled=true;$('toggle').textContent=t('loading');
    tell('');
    try{
      await queue;
      if(active){
        await send({kind:'off'});active=false;
      } else {
        const [target]=await chrome.tabs.query({currentWindow:true,active:true});
        if(target.id!==tabId) throw Error();
        const exists=await send({kind:'status'});
        if(!exists?.active){
          const [result]=await chrome.scripting.executeScript({target:{tabId},func:installLoom,args:[config,lang,words]});
          if(!result?.result) throw Error();
        }
        active=true;sync();
      }
    } catch{tell('restricted')}
    finally{paint();$('toggle').disabled=false}
  };
}
async function start(){
  lang=load(langKey)==='zh-CN'?'zh-CN':'en';
  try{config=core.check(JSON.parse(load(cfgKey)))}catch{config=core.defaults()}
  connect();
  if(desktop) practice();
  else {
    try{await popup()}catch{tell('restricted')}
  }
  localize();document.body.dataset.ready='true';
}
start();
