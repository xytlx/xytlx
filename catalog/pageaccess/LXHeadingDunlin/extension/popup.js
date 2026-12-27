(async()=>{
  'use strict';
  const sheet=new CSSStyleSheet();sheet.replaceSync(DunlinStyle);document.adoptedStyleSheets=[sheet];
  const {t,translate}=DunlinUI.ui('en');
  const notice=document.getElementById('notice');
  let state='busy';
  function display(value){
    const language=value==='zh-CN'?value:'en';
    document.documentElement.lang=language;translate(document,language);notice.textContent=t(state);
  }
  let pref;
  try{pref=(await chrome.storage.local.get('language')).language}catch{}
  display(pref);
  for(const b of document.querySelectorAll('[data-lang]')) b.onclick=async()=>{
    display(b.dataset.lang);
    try{await chrome.storage.local.set({language:b.dataset.lang})}catch{notice.textContent+=' '+t('temporary')}
  };
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},
      files:['core.js','common.js','styles.js','panel.js','page.js']});
    if(result==='ok'){window.close();return}
    state=result==='blocked'?'restricted':'error';
  }catch{state='restricted'}
  display(document.documentElement.lang);
})();
