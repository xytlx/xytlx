'use strict';
const UI = (() => {
  const $ = id => document.getElementById(id);
  const key = 'oriole.language';
  let lang = 'en';
  try { if (localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
  const words = {
    active:['Downloading','下载中'], paused:['Paused','已暂停'], complete:['Complete','已完成'],
    interrupted:['Interrupted','已中断'], review:['Check in browser','请在浏览器中检查'],
    pause:['Pause','暂停'], resume:['Resume','继续'], busy:['Working…','处理中…'],
    unknown:['Unknown size','总量未知'], task:['Transfer','任务'], done:['Close','关闭'],
    stall:['No progress','无进展'], reset:['Byte count fell','字节数回退'],
    seconds:['s','秒'],minutes:['min','分'],hours:['h','小时'], left:['left','剩余'],
    unsaved:['Language changed for this window only.','语言仅在当前窗口生效。']
  };
  const paths = {
    inbox:'M12 3v11m-5-5 5 5 5-5M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
    copy:'M9 8h10a1 1 0 0 1 1 1v11H9zM5 16H4V4h11v1',
    pause:'M8 6v12m8-12v12', resume:'M7 4v16l12-8z',
    file:'M5 3h9l5 5v13H5zM13 3v6h6M9 14h6m-6 3h4',
    zip:'M5 3h14v18H5zM10 3v3h3v3h-3v3h3m-3 3h3v3h-3z',
    image:'M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5M15 9h1',
    wave:'M3 12h3l3-8 5 16 3-8h4',
    complete:'M4 12l5 5L20 6', active:'M12 3v15m-6-6 6 6 6-6',
    interrupted:'M12 7v6m0 4v.1M12 2 1 21h22z', review:'M12 7v6m0 4v.1M12 2 1 21h22z',
    upload:'M12 16V3M6 9l6-6 6 6M4 15v5h16v-5',
    info:'M12 11v6m0-10v.2M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0',
    puzzle:'M4 4h5a3 3 0 1 1 6 0h5v6a3 3 0 1 0 0 6v4h-6a3 3 0 1 0-6 0H4z',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    sample:'M4 5h16v14H4zM8 12h2l2-4 2 8 2-4h1',
    next:'M9 5l7 7-7 7', grid:'M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10',
    clock:'M12 6v6l4 2M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0',
    folder:'M3 6h7l2 2h9v11H3z',close:'M6 6l12 12M6 18 18 6'
  };
  function icon(id) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',paths[id] || paths.file);
    svg.append(path);
    return svg;
  }
  function t(id){ return words[id][lang==='en'?0:1]; }
  function bytes(n) {
    if (n==null) return '—';
    let i=0;
    while(n>=1024 && i<5){n/=1024;i++;}
    return Number(n.toFixed(n<10?2:1))+' '+['B','KiB','MiB','GiB','TiB','PiB'][i];
  }
  function duration(sec) {
    if(sec==null)return '—';
    const unit=sec>=3600?'hours':sec>=60?'minutes':'seconds';
    const n=sec>=3600?sec/3600:sec>=60?sec/60:sec;
    return Number(n.toFixed(1))+' '+t(unit);
  }
  function pct(s) {
    return s.state==='complete'?100:s.total?Math.min(99,Math.floor(s.bytes*100/s.total)):null;
  }
  function bar(s,name) {
    const el=document.createElement('progress');
    el.max=100;
    if(pct(s)!=null) el.value=pct(s);
    else el.setAttribute('aria-valuetext',t('unknown'));
    el.setAttribute('aria-label',name);
    return el;
  }
  function node(tag,cls,value) {
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(value!=null)el.textContent=value;
    return el;
  }
  function bind(locale,redraw) {
    Object.assign(words,locale);
    document.querySelectorAll('[data-icon]').forEach(el=>el.replaceChildren(icon(el.dataset.icon)));
    const notice=node('div','notice');
    notice.hidden=true;
    notice.setAttribute('role','status');
    document.body.append(notice);
    function change(next,save=false) {
      lang=next==='zh-CN'?next:'en';
      document.documentElement.lang=lang;
      $('en').setAttribute('aria-pressed',lang==='en');
      $('zh').setAttribute('aria-pressed',lang==='zh-CN');
      document.querySelectorAll('[data-i]').forEach(el=>el.textContent=t(el.dataset.i));
      notice.hidden=true;
      if(save)try{localStorage.setItem(key,lang);}catch{
        notice.textContent=t('unsaved');
        notice.hidden=false;
      }
      redraw();
    }
    $('zh').onclick=()=>change('zh-CN',true);
    $('en').onclick=()=>change('en',true);
    addEventListener('storage',e=>{if(e.key===key || e.key===null)change(e.newValue);});
    change(lang);
  }
  return {$,t,words,bind,icon,bytes,duration,pct,bar,node};
})();
