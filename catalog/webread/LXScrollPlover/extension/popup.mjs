import {get,t,translate,lang} from './lang.mjs'
import {install} from './controller.mjs'
let status='hint'
const render=()=>{get('info').textContent=t(status)}
translate(render)
async function start(mode){
  get('page').disabled=get('panel').disabled=true
  status='restricted'
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
    const key=crypto.randomUUID()
    const [injected]=await chrome.scripting.executeScript({
      target:{tabId:tab.id},func:install,args:[key,mode,t('choose')]
    })
    if(injected.result!=='ready'){status=injected.result||'restricted';return}
    status='failed'
    const hash=new URLSearchParams({tab:tab.id,win:tab.windowId,doc:injected.documentId,key,lang})
    await chrome.tabs.create({windowId:tab.windowId,active:false,openerTabId:tab.id,
      url:chrome.runtime.getURL('review.html#'+hash)})
    window.close()
  }catch{}finally{
    get('page').disabled=get('panel').disabled=false
    render()
  }
}
for(const mode of ['page','panel'])get(mode).onclick=()=>start(mode)
