'use strict'
const get=id=>document.getElementById(id)
let zh=false, state='tip'
try {zh=localStorage.getItem('lx-fold-lang')==='zh-CN'} catch {}
const messages={
  tip:['Only this tab. Reload or choose Restore page to remove all controls.','仅当前标签页。重新加载或选择“还原页面”即可移除全部控件。'],
  busy:['Looking for nested replies and code…','正在查找嵌套回复和代码…'],
  ok:['Ready. Close this popup and use the panel on the page.','已就绪。关闭弹窗后使用页面上的面板。'],
  error:['Open an ordinary web page and try again. Browser pages, stores and protected pages may block extensions.','请打开普通网页后重试。浏览器内部页、商店或受保护页面可能禁止使用扩展。']
}
function paint(){
  document.documentElement.lang=zh?'zh-CN':'en'
  get('en').setAttribute('aria-pressed',!zh)
  get('zh').setAttribute('aria-pressed',zh)
  get('info').textContent=zh?'按层级和行数折起回复与代码，保留原始内容。':'Fold replies by depth and code by line count. Keep the original content in place.'
  get('start').textContent=zh?'开始折叠':'Start folding'
  get('status').textContent=messages[state][+zh]
  get('status').className=state
}
async function send(start){
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
  if(!Number.isInteger(tab?.id)) throw Error()
  const target={tabId:tab.id}
  if(start) await chrome.scripting.executeScript({target,files:['reader.js']})
  const [{result}]=await chrome.scripting.executeScript({
    target,args:[zh,start],func:(chinese,activate)=>globalThis.lxFoldHickory?.(chinese,activate)
  })
  return result
}
async function choose(value){
  zh=value
  try { localStorage.setItem('lx-fold-lang',zh?'zh-CN':'en') } catch {}
  paint()
  try {await send(false)} catch { /* A restricted tab can still change the local preference. */ }
}
get('en').onclick=()=>choose(false)
get('zh').onclick=()=>choose(true)
get('start').onclick=async()=>{
  state='busy'
  paint()
  get('start').disabled=true
  try {state=await send(true)?'ok':'error'} catch {state='error'}
  get('start').disabled=false
  paint()
}
paint()
