'use strict';
const language = (() => {
  const key = 'LXSpaceBluebell.lang';
  let value = 'en';
  try { if (localStorage.getItem(key)==='zh-CN') value='zh-CN'; } catch {}
  const pick=(en,zh)=>value==='en' ? en : zh;
  function apply() {
    document.documentElement.lang=value;
    for (const el of document.querySelectorAll('[data-zh]')) {
      if (!el.dataset.en) el.dataset.en=el.textContent;
      el.textContent=pick(el.dataset.en,el.dataset.zh);
    }
    document.querySelector('#en').setAttribute('aria-pressed',value==='en');
    document.querySelector('#zh').setAttribute('aria-pressed',value==='zh-CN');
  }
  function bind(onChange) {
    apply();
    for (const id of ['en','zh']) document.getElementById(id).onclick=()=>{
      value=id==='en'?'en':'zh-CN';
      try {localStorage.setItem(key,value)} catch {}
      apply();
      onChange();
    };
  }
  return {bind,pick};
})();
