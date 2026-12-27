'use strict';
(async()=>{
  let port;
  const ui = AzaleaUI((op,value)=>{
    try { port?.postMessage({op,value}); }
    catch { offline('lost'); }
  });
  function offline(reason) {
    port = null;
    ui.show({disabled:true,reason});
    document.querySelector('#rescan').disabled = true;
  }
  let lastList = '';
  const players = document.querySelector('#players');
  players.onchange = () => ui.send('select',players.selectedIndex);
  document.querySelector('#rescan').onclick = () => {lastList='';ui.send('scan')};
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    const [{documentId}] = await chrome.scripting.executeScript({
      target:{tabId:tab.id},world:'ISOLATED',files:['core.js','bridge.js']
    });
    port = chrome.tabs.connect(tab.id,{name:'azalea',documentId});
    port.onDisconnect.addListener(()=>{ void chrome.runtime.lastError; offline('lost'); });
    port.onMessage.addListener(({state,list,selected})=>{
      const key = list.join(',');
      if (!lastList || key!==lastList) {
        players.replaceChildren(...list.map(([kind,seconds],i)=>{
          const option = new Option();
          option.dataset.i18n = kind;
          option.dataset.num = (i+1) + (seconds===null ? '' : ' · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'));
          return option;
        }));
        lastList=key;
        ui.translate();
      }
      players.disabled = !list.length;
      players.selectedIndex = selected;
      ui.show(state);
    });
  } catch { offline('restricted'); }
})();
