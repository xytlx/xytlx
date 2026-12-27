(() => {
  const messages = {
    en: {
      name:'Link previews', total:'{n} previews', compact:'{n} folded', sites:'All sites', site:'Destination site',
      fold:'Fold previews', all:'Restore all & exit', expand:'Expand', collapse:'Fold', smaller:'Minimize',
      larger:'Show controls', empty:'No matching preview cards. Leave this panel open to check new cards.',
      hint:'Only this page. Folding changes the layout. It cannot block loading or filter sensitive content.',
      privacy:'Links in compact rows omit queries and fragments. Expand for the original link.',
      denied:'This page cannot be edited', retry:'Open a regular website and click LXShadeBirch again. Browser pages, extension stores and protected pages may block access.',
      move:'Move panel to the other side', limited:'Language applies for this session only.', saving:'Saved {n} px of card height'
    },
    'zh-CN': {
      name:'链接预览', total:'{n} 张预览卡', compact:'已折叠 {n} 张', sites:'全部站点', site:'目标站点',
      fold:'折叠预览', all:'全部还原并退出', expand:'展开', collapse:'折叠', smaller:'最小化',
      larger:'显示控制面板', empty:'没有符合条件的预览卡。保持面板开启可检查新出现的卡片。',
      hint:'仅在本页生效。折叠只改变排版，无法阻止加载或过滤敏感内容。',
      privacy:'紧凑行链接不含查询参数和片段。展开可访问原链接。',
      denied:'此页面无法编辑', retry:'请打开普通网页，再点击 LXShadeBirch。浏览器内部页、扩展商店和受保护页面可能限制访问。',
      move:'移到另一侧', limited:'语言设置仅本次有效。', saving:'卡片高度减少 {n} 像素'
    }
  };
  globalThis.birchLanguage = async function(root,update) {
    let lang='en', limited=false;
    try {lang=LXBirch.language((await chrome.storage.local.get('lang')).lang)}catch{limited=true}
    const apply=()=>{
      root.host ? root.host.lang=lang : document.documentElement.lang=lang;
      const t=messages[lang];
      for (const item of root.querySelectorAll('[data-text]')) item.textContent=t[item.dataset.text];
      root.querySelector('#en').setAttribute('aria-pressed',lang==='en');
      root.querySelector('#zh').setAttribute('aria-pressed',lang==='zh-CN');
      root.querySelector('#notice').textContent=limited?t.limited:'';
      update(t,lang);
    };
    for (const [id,value] of [['en','en'],['zh','zh-CN']]) {
      root.querySelector('#'+id).onclick=async e=>{
        if(!e.isTrusted)return;
        lang=value;apply();
        try {await chrome.storage.local.set({lang})}catch{limited=true;apply()}
      };
    }
    const sync=(changes,area)=>{
      if(area==='local' && changes.lang){lang=LXBirch.language(changes.lang.newValue);apply()}
    };
    chrome.storage?.onChanged?.addListener(sync);
    apply();
    return ()=>chrome.storage?.onChanged?.removeListener(sync);
  };
})();
