'use strict';
(async()=>{
  const current = await chrome.tabs.getCurrent();
  let source;
  async function back(){
    if(Number.isInteger(source)){
      try { await chrome.tabs.update(source,{active:true}); }
      catch { source=null;notify('noSource');return; }
    }
    window.close();
  }
  chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
    if(sender.id===chrome.runtime.id && msg.closeReader===current.id){
      reply(true);
      back();
    }
  });
  byId('back').onclick=back;
  document.addEventListener('keydown',e=>{if(e.key==='Escape') back();});
  try{
    const packet=await chrome.runtime.sendMessage({reader:location.hash.slice(1)});
    if(!packet) throw Error();
    source=packet.source;
    present(packet.document);
  }catch{present({error:'expired'});}
})();
