'use strict';
(() => {
  function level(value){
    return Number.isFinite(+value)?Math.max(10,Math.min(100,Math.round(+value))):60;
  }
  function filter(original,value){
    const n=level(value);
    return n===100?original:(original==='none'?'':original+' ')+'brightness('+n+'%)';
  }
  async function language(read){
    try{return await read()==='zh-CN'?'zh-CN':'en'}catch{return 'en'}
  }
  function notes(lang,value,bg,exempt,selected){
    const zh=lang==='zh-CN', n=exempt?100:level(value), b=selected&&!exempt?level(bg):100;
    const v=Math.round(b*2.55+1e-8);
    return [
      'LXDimGentian 0.1.0',
      zh?'当前图片亮度 '+n+'%'+(exempt?'（已豁免）':''):'Image brightness '+n+'%'+(exempt?' (exempt)':''),
      zh?'背景亮度 '+b+'%':'Background brightness '+b+'%',
      zh?'背景调暗比例 '+(1-b/100).toFixed(2):'Background reduction '+(1-b/100).toFixed(2),
      '',
      zh?'在自有页面中给需要调暗的元素添加以下类名。如有原滤镜，将 brightness 追加到滤镜末尾。':'On your own page, add these classes to the intended elements. Append brightness to any existing filter.',
      n<100?'.dg-image { filter: '+filter('none',n)+'; }':'',
      b<100?'.dg-background { background-color: rgb('+v+' '+v+' '+v+'); background-blend-mode: multiply; }':'',
      zh?'适合单层不透明背景图，透明区也会变灰。移除类名即可还原。':'Use a single opaque background image. Transparent areas also turn gray. Remove the classes to undo.',
      zh?'在扩展中按上方百分比设置，再点选需要调整的背景。':'In the extension, match the percentages above and pick the background to adjust.'
    ].join('\n')+'\n';
  }
  const api={level,filter,notes,language};
  if(typeof module!=='undefined')module.exports=api;
  else globalThis.LXDimGentianCore=api;
})();
