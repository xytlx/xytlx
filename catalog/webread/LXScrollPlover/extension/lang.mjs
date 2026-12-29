import messages from './messages.json' with {type:'json'}
const storageKey='LXScrollPlover.language'
export const get=id=>document.getElementById(id)
export let lang='en'
export const t=(key,vars={})=>(messages[lang][key]||messages[lang].failed).replace(/\{(\w+)\}/g,(_,k)=>vars[k])
export function translate(render,fallback){
  const select=get('language')
  function change(value){
    lang=value==='zh-CN'?value:'en'
    document.documentElement.lang=lang
    select.value=lang
    for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t)
    for(const el of document.querySelectorAll('[data-label]')){
      el.setAttribute('aria-label',t(el.dataset.label))
      el.title=t(el.dataset.label)
    }
    render()
    document.body.hidden=false
  }
  let stored
  try{stored=localStorage.getItem(storageKey)}catch{}
  change(fallback||stored)
  select.onchange=()=>{
    change(select.value)
    try{localStorage.setItem(storageKey,lang)}catch{}
  }
  addEventListener('storage',e=>{if(e.key===storageKey||!e.key)change(e.newValue)})
}
