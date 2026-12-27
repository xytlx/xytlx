// This file is injected only for a toolbar invocation, in the isolated main frame.
(() => {
  globalThis.stopAzalea?.();
  let port, timer, timeout, selected, controller, players = [], last;
  const stop = () => {
    controller?.run('release');
    clearInterval(timer);
    clearTimeout(timeout);
    window.removeEventListener('pagehide',stop);
    document.removeEventListener('visibilitychange',visibility);
    chrome.runtime.onConnect.removeListener(connect);
    if (port) {
      port.onMessage.removeListener(command);
      port.onDisconnect.removeListener(stop);
      port.disconnect();
    }
    delete globalThis.stopAzalea;
  };
  function visibility() {
    if (document.hidden) controller?.run('release');
  }
  function send(force=false) {
    const state = controller?.read() || { disabled:true,
      reason:document.querySelector('iframe,frame') ? 'frame' : 'empty' };
    const id = JSON.stringify(state);
    if (id === last && !force) return;
    last = id;
    try { port.postMessage({state, selected, list:players.map(p=>[p.localName,Number.isFinite(p.duration)?Math.floor(p.duration):null])}); }
    catch { stop(); }
  }
  function choose(i) {
    controller?.run('release');
    selected = i;
    controller = players[i] && AzaleaCore.session(players[i]);
    send(true);
  }
  function command({op,value}) {
    if (op === 'scan') {
      players = [...document.querySelectorAll('video,audio')].filter(p=>p instanceof HTMLMediaElement);
      choose(Math.max(0,players.findIndex(p=>!p.paused)));
    } else if (op === 'select' && Number.isInteger(value) && players[value]) choose(value);
    else if (controller) {
      controller.run(op,value);
      send(true);
    }
  }
  function connect(p) {
    if (p.name !== 'azalea' || p.sender?.id !== chrome.runtime.id || port) return;
    port = p;
    clearTimeout(timeout);
    chrome.runtime.onConnect.removeListener(connect);
    window.addEventListener('pagehide',stop);
    document.addEventListener('visibilitychange',visibility);
    port.onDisconnect.addListener(stop);
    port.onMessage.addListener(command);
    command({op:'scan'});
    timer = setInterval(()=>send(),180);
  }
  globalThis.stopAzalea = stop;
  chrome.runtime.onConnect.addListener(connect);
  timeout = setTimeout(stop,8000);
})();
