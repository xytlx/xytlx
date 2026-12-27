const $ = id=>document.getElementById(id);
const key='kalmia.language';
let language='en', temporary=false;
function t(id){return copy[language][id]}
function changeLanguage(value, remember=false){
  language=value==='zh-CN'?'zh-CN':'en';
  if(remember){
    try{localStorage.setItem(key,language);temporary=false}
    catch{temporary=true}
  }
  document.documentElement.lang=language;
  for(const el of document.querySelectorAll('[data-i]'))el.textContent=t(el.dataset.i);
  for(const el of document.querySelectorAll('[data-label]'))el.setAttribute('aria-label',t(el.dataset.label));
  $('en').ariaPressed=String(language==='en');
  $('zh').ariaPressed=String(language==='zh-CN');
  $('storage').hidden=!temporary;
  render();
}
function startLanguage(){
  try{language=localStorage.getItem(key)}catch{temporary=true}
  $('en').onclick=()=>changeLanguage('en',true);
  $('zh').onclick=()=>changeLanguage('zh-CN',true);
  addEventListener('storage',event=>{
    if(event.key===key || event.key===null)changeLanguage(event.newValue);
  });
  changeLanguage(language);
}
