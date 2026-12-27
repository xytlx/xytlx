// Injected only by the toolbar action in the top frame's isolated world.
(async () => {
  if (window !== top) return;
  if (globalThis.stopKeyDamson) { globalThis.stopKeyDamson(); return; }
  const controller = new AbortController();
  const {signal} = controller;
  let field = null, mode = 'all', zh = false, message = 'choose', tabbing = false;
  let timer, frame, observer, moved = false, temporary = false;
  const policy = makeKeyDamsonGuard(() => mode);
  const host = document.createElement('lx-key-damson');
  host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important';
  const shadow = host.attachShadow({mode:'open'});
  function node(name, parent = shadow, text = '') {
    const el = document.createElement(name);
    el.textContent = text;
    parent.append(el);
    return el;
  }
  function listen(el, type, fn) {
    el.addEventListener(type, fn, {capture:true, signal});
  }
  function stop() {
    controller.abort();
    observer?.disconnect();
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    chrome.storage.onChanged.removeListener(sync);
    host.remove();
    field = null;
    delete globalThis.stopKeyDamson;
  }
  globalThis.stopKeyDamson = stop;
  listen(window,'pagehide',stop);
  try { zh = (await chrome.storage.local.get('lang')).lang === 'zh-CN'; }
  catch { temporary = true; }
  if (signal.aborted) return;

  node('style',shadow,`
    *{box-sizing:border-box}
    aside{position:fixed;top:20px;right:20px;width:min(344px,calc(100vw - 40px));max-height:calc(100vh - 40px);overflow:auto;
      pointer-events:auto;background:white;color:#302438;padding:18px;border-radius:18px;box-shadow:0 10px 42px #26152d33,0 2px 8px #33213717;
      font:14px/1.46 "Segoe UI",system-ui,"Microsoft YaHei",sans-serif;direction:ltr;text-align:left;color-scheme:light}
    header,footer,section{display:flex;align-items:center;gap:6px}
    strong{font-size:16px;letter-spacing:-.35px;flex:1}
    b{background:#654578;color:white;font:bold 21px/29px "Segoe UI Symbol",sans-serif;width:30px;height:31px;border-radius:9px;
      border-bottom:3px solid #402b50;text-align:center}
    button{cursor:pointer;color:#60426e;background:white;font:inherit;font-weight:600;border:0;border-radius:7px;min-height:32px;padding:4px 8px}
    button:hover{background:#f3edf6}button:focus-visible{outline:3px solid #794592;outline-offset:1px}
    button[aria-pressed=true]{background:#674675;color:white}
    header button{font-size:12px;padding:4px 6px}header{gap:5px}
    article{background:#f4eff7;padding:13px 14px;margin:15px 0;border-radius:11px}
    article.active{background:#e0f8ec;color:#0b6045}
    h2{margin:0 0 4px;font-size:17px;line-height:1.32}
    p{margin:0}section{background:#f4f1f6;border-radius:10px;padding:4px}section button{flex:1;background:transparent}
    small{display:block;font-size:13px;margin:12px 2px;color:#615768}
    footer{border-top:1px solid #e6e1e8;padding-top:10px;justify-content:space-between}
    footer button:last-child{border:1px solid #c8bace;padding-inline:12px}
    i{position:fixed;pointer-events:none;border:3px solid #108260;border-radius:9px;box-shadow:0 0 0 2px white}
    em{display:block;font:inherit;color:#884117}
  `);
  const ring = node('i');
  ring.hidden = true;
  const panel = node('aside');
  const head = node('header',panel);
  node('b',head,'↵').setAttribute('aria-hidden','true');
  node('strong',head,'LXKeyDamson');
  function button(parent, fn) {
    const el = node('button',parent);
    el.type = 'button';
    listen(el,'click',event => { if (event.isTrusted) fn(); });
    return el;
  }
  const en = button(head,()=>language(false)), cn = button(head,()=>language(true));
  en.textContent='English'; cn.textContent='简体中文'; en.lang='en'; cn.lang='zh-CN';
  const status = node('article',panel);
  status.setAttribute('role','status');
  const heading = node('h2',status), note = node('p',status);
  const modes = node('section',panel);
  const all = button(modes,()=>setMode('all')), ime = button(modes,()=>setMode('ime'));
  const help = node('small',panel), warn = node('em',panel), foot = node('footer',panel);
  const dock = button(foot,()=>{moved=true; place(panel.style.bottom !== '20px');});
  const close = button(foot,stop);
  const messages = {
    choose:['Choose a text area','请选择多行输入框'],
    invalid:['That field isn’t supported','此处不支持保护'],
    ready:['One field protected','已保护一个输入框'],
    plain:['Enter guarded','已拦截回车快捷键'],
    near:['Quick Enter guarded','已拦截选词后的回车'],
    candidate:['IME Enter guarded','已拦截选词回车'],
    composing:['Choosing a candidate','正在选词'],
    pass:['Enter passed to page','已将回车交给网页']
  };
  function draw() {
    const t = (english,chinese) => zh ? chinese : english;
    panel.lang = zh ? 'zh-CN' : 'en';
    panel.setAttribute('aria-label','LXKeyDamson');
    for (const [el,value] of [[cn,zh],[en,!zh],[all,mode==='all'],[ime,mode==='ime']])
      el.setAttribute('aria-pressed',String(value));
    heading.textContent = t(...messages[message]);
    status.className = field && message !== 'pass' ? 'active' : '';
    note.textContent = field
      ? t('Use the site’s Send button or stop protection.','请使用网页原有的发送按钮，或手动解除保护。')
      : t('Click a writable multiline text area or Tab to it within one minute.','请在一分钟内点击可编辑的多行文本框，或按 Tab 移入。');
    all.textContent = t('Plain Enter','普通回车');
    ime.textContent = t('IME only','仅选词');
    help.textContent = (mode === 'all'
      ? t('Unmodified Enter keeps native line breaks.','普通回车保留原生换行。')
      : t('Only during conversion and for 120 ms after. Other Enter presses may send.','仅保护选词时及结束后 120 毫秒内的回车。其他回车可能发送。'))
      + t(' Shortcuts and earlier page handlers can still send.','组合快捷键和更早处理按键的网页仍可能发送。');
    warn.textContent = temporary ? t('Language applies here only.','语言仅在本次操作生效。') : '';
    dock.textContent = t('Move panel','移动面板');
    close.textContent = field ? t('Stop · Esc','解除保护 · Esc') : t('Cancel · Esc','取消 · Esc');
  }
  function sync(changes,area) {
    if (area === 'local' && changes.lang) { zh = changes.lang.newValue === 'zh-CN'; draw(); }
  }
  async function language(value) {
    zh = value;
    draw();
    try { await chrome.storage.local.set({lang:panel.lang}); temporary=false; }
    catch { temporary=true; }
    draw();
  }
  function setMode(value) {
    mode = value;
    if (field) message = 'ready';
    draw();
    field?.focus({preventScroll:true});
  }
  function place(bottom) {
    panel.style.bottom = bottom ? '20px' : 'auto';
    panel.style.top = bottom ? 'auto' : '20px';
  }
  function eligible(el) {
    return el instanceof HTMLTextAreaElement && el.getRootNode() === document &&
      !el.matches(':disabled,:read-only') && !el.closest('[inert]') &&
      !/password|one-time-code|cc-number|cc-csc/i.test(el.autocomplete) &&
      el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible';
  }
  function layout() {
    frame = 0;
    if (!host.isConnected || (field && !eligible(field))) { stop(); return; }
    if (!field) return;
    const r = field.getBoundingClientRect();
    Object.assign(ring.style,{top:(r.top-4)+'px',left:(r.left-4)+'px',
      width:(r.width+8)+'px',height:(r.height+8)+'px'});
    if (!moved) place(r.right > innerWidth - panel.offsetWidth - 28 && r.top < panel.offsetHeight + 28 && r.top+r.height/2 < innerHeight/2);
  }
  function schedule() { if (!frame) frame=requestAnimationFrame(layout); }
  function pick(event) {
    const el = event.target;
    if (field || !event.isTrusted || el === host) return;
    if (!eligible(el)) {
      if (event.type === 'click') {message='invalid';draw();}
      return;
    }
    field = el;
    clearTimeout(timer);
    message='ready';
    ring.hidden=false;
    draw();
    layout();
  }
  function handle(event) {
    if (field && event.target !== field && event.target !== host) return;
    const down = event.type === 'keydown';
    if (!field && down && event.isTrusted && event.key === 'Tab') {
      tabbing=true;
      setTimeout(()=>{tabbing=false;},0);
    }
    if (down && event.key === 'Escape' && !event.isComposing && event.keyCode !== 229 &&
        !policy.composing() && (!field || event.target === field || event.target === host)) {
      stop();
      return;
    }
    if (!field || event.target !== field) return;
    if (!eligible(field)) { stop(); return; }
    const result = policy(event);
    if (result) message = result;
    else if (event.type === 'compositionstart') message = 'composing';
    else if (event.type === 'compositionend') message = 'ready';
    else if (down && (event.key === 'Enter' || event.code === 'NumpadEnter')) message = 'pass';
    else return;
    draw();
  }
  chrome.storage.onChanged.addListener(sync);
  draw();
  document.documentElement.append(host);
  listen(window,'click',pick);
  listen(window,'focusin',event=>{ if (tabbing) pick(event); });
  for (const kind of ['keydown','keypress','keyup','compositionstart','compositionend','blur'])
    listen(window,kind,handle);
  listen(window,'resize',schedule);
  listen(window,'scroll',schedule);
  observer = new MutationObserver(schedule);
  observer.observe(document.documentElement,{childList:true,subtree:true,attributes:true,
    attributeFilter:['disabled','readonly','hidden','inert','style','class','autocomplete']});
  timer = setTimeout(stop,60000);
})();
