let tabId, documentId;
let view={state:'busy',count:0};
function render(){
  const {kind,mode,state,actual,count}=view;
  $('kind').textContent=t(kind || 'target');
  $('actual').textContent=actual?t(actual):'';
  $('count').textContent=count;
  $('status').textContent=t(state);
  const disabled=!kind || ['busy','changed','restricted'].includes(state);
  for(const id of ['ltr','auto','rtl']){
    $(id).disabled=disabled;
    $(id).ariaPressed=String(id===mode);
  }
  $('restore').disabled=disabled || !mode;
  $('all').disabled=!count || state==='busy';
  document.body.dataset.state=state;
}
async function run(action){
  document.body.dataset.ready='no';
  view.state='busy';
  render();
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(action==='inspect')tabId=tab.id;
    if(!tabId || tab.id!==tabId)throw Error('Tab changed');
    const target=documentId ? {tabId,documentIds:[documentId]} : {tabId};
    const [reply]=await chrome.scripting.executeScript({target,func:directBlock,args:[action,language]});
    if(!reply?.result || reply.frameId!==0)throw Error('Page unavailable');
    documentId=reply.documentId;
    view=reply.result;
  }catch{view={state:'restricted',count:0}}
  render();
  document.body.dataset.ready='yes';
}
for(const id of ['ltr','auto','rtl','restore','all'])$(id).onclick=()=>run(id);
startLanguage();
run('inspect');
