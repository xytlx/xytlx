'use strict';
globalThis.LXUI=(()=>{
  const copy={
    title:['Repetitions','重复检查'],settings:['Filters','筛选设置'],minimum:['Minimum count','最低频次'],
    custom:['Ignore a phrase','添加忽略项'],add:['Add','添加'],restore:['Restore','恢复'],
    previous:['Previous occurrence','上一处'],next:['Next occurrence','下一处'],ignore:['Ignore','忽略该项'],
    clear:['Clear highlights','清除高亮'],show:['Show highlights','显示高亮'],export:['Export report','导出报告'],
    close:['Close and clear','关闭并清除'],move:['Move panel','移动面板'],language:['Language','语言'],
    phrase:['Phrase','重复词组'],opening:['Opening','相似句首'],transition:['Transition','转折与衔接'],
    all:['All','全部'],phrases:['Phrases','词组'],openings:['Openings','句首'],transitions:['Transitions','转折'],
    none:['No repetitions at this count. Try lowering the minimum or restoring an ignored phrase.','当前频次下未发现重复。可降低最低频次或恢复忽略项。'],
    pick:['Select visible prose on this page, then click the extension icon again. Fields, code and hidden text are skipped.','请在网页上选中可见正文，再次点击扩展图标。会跳过输入框、代码和隐藏内容。'],
    large:['Selection too large. Try a shorter passage of up to 30,000 characters.','选区过长或结构过于复杂，请改选不超过 30,000 字符的短段落。'],
    stale:['Page changed. Select the text again and click the extension icon.','页面内容已变化。请重新选中正文，再点击扩展图标。'],
    failed:['This page cannot be checked. Try pasting into the offline edition.','此页无法检查。请尝试粘贴到离线版。'],
    working:['Checking selection…','正在检查选区…'],saving:['Report requested. Check browser downloads.','已请求导出报告，请查看浏览器下载。'],
    exportError:['Download unavailable. Allow downloads or try the offline edition.','无法下载，请允许下载或使用离线版。'],
    emptyFilter:['No groups here. Choose All to review other patterns.','此类别没有结果。请选择“全部”查看其他类型。'],
    count:['Occurrences','出现次数'],more:['Show more','显示更多'],selected:['Selected text','网页选区'],
    rule:['Compare shared words or characters. Review each match in context.','按共有词组或连续汉字匹配，请结合上下文核对。'],
    location:['Paragraph','段落'],ignored:['Ignored','已忽略'],results:['Choose a group to locate it in the text.','选择一组结果即可定位原文。']
  };
  const paths={
    settings:'M3 6h8m4 0h6M3 18h4m4 0h10M3 12h13m4 0h1M11 4h4v4h-4zM7 16h4v4H7zM16 10h4v4h-4z',
    previous:'m14 6-6 6 6 6',next:'m10 6 6 6-6 6',close:'m6 6 12 12M18 6 6 18',
    move:'M3 12h18m-4-4 4 4-4 4M7 8l-4 4 4 4',
    clear:'m3 14 10-11 8 7-9 10H9zM8 9l8 7m-4 4h9',
    show:'M2 12Q12-2 22 12 12 26 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    ignore:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M8 12h8',restore:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
    paste:'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h4',
    edit:'m4 16 12-12 4 4L8 20H4zM14 6l4 4',sample:'M4 3h11l5 5v13H4zM14 3v6h6M8 13h8M8 17h6',
    install:'M9 4v3H4v5q6-2 5 3-1 3-5 2v4h6q-1-5 3-5t3 5h4V7h-5V4a3 3 0 1 0-6 0',
    file:'M3 6h7l2 2h9v12H3zM3 11h18',check:'m4 12 5 5L20 6'
  };
  function el(tag,cls,text) {
    const node=document.createElement(tag);
    if(cls) node.className=cls;
    if(text!==undefined) node.textContent=text;
    return node;
  }
  function icon(key) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','ico');path.setAttribute('d',paths[key]);svg.append(path);return svg;
  }
  function button(id,parent,cls,action){
    const b=el('button',cls);b.type='button';if(id)b.id=id;
    b.addEventListener('click',action);parent.append(b);return b;
  }
  function caption(b,key,text,only=false){
    b.replaceChildren();
    if(paths[key]) b.append(icon(key));
    if(!only)b.append(el('span','',text));
    b.setAttribute('aria-label',text);
    if(only)b.title=text;
  }
  const types=['all','phrase','opening','transition'];
  function create(root,options){
    const page=!!options.close;
    const find=id=>root.querySelector('#'+id);
    let lang=options.lang==='zh-CN'?'zh-CN':'en',min=2,ignored=[],groups=[],lines=[],ranges=[];
    let active=null,at=0,filter='all',visible=true,state='',limit=40;
    const t=k=>copy[k][lang==='en'?0:1];
    const box=el('section','review');box.id='review';box.setAttribute('aria-labelledby','title');
    if(page)root.append(box);else find('mount').append(box);
    const row=(parent,cls='row')=>{const r=el('div',cls);parent.append(r);return r};
    const langBar=page?row(box,'row brand'):find('language');
    if(page)langBar.append(el('strong','','LXProseThicket'));
    const languages=row(langBar,'languages');
    for(const [id,name] of [['en','English'],['zh','简体中文']]){
      const value=id==='en'?'en':'zh-CN';
      const b=button(id,languages,'',()=>{setLanguage(value);options.save(value)});
      b.lang=value;b.textContent=name;
    }
    if(page){
      button('move',langBar,'square',options.move);button('close',langBar,'square',options.close);
    }
    const head=row(box,'row reviewHead');
    const title=el(page?'h1':'h2');title.id='title';head.append(title);
    const total=el('span','total');head.append(total);
    const settings=button('settings',head,'line',()=>{
      controls.hidden=!controls.hidden;
      settings.setAttribute('aria-expanded',String(!controls.hidden));
    });
    const controls=row(box,'controls');controls.hidden=true;
    controls.id='controls';settings.setAttribute('aria-controls','controls');settings.setAttribute('aria-expanded','false');
    const field=row(controls);
    const minlabel=el('label');minlabel.htmlFor='minimum';field.append(minlabel);
    const select=el('select');select.id='minimum';
    for(const value of [2,3,4,5,6,7,8,9,10,15,20,25,50,99]) select.add(new Option(String(value),String(value)));
    select.addEventListener('change',()=>{min=Number(select.value);rescan()});field.append(select);
    const entry=row(controls);
    const custom=el('input');custom.id='custom';custom.maxLength=500;custom.spellcheck=false;
    custom.autocomplete='off';entry.append(custom);
    const add=button('add',entry,'line',()=>{ignore(custom.value);custom.value='';custom.focus()});
    custom.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();add.click()}});
    const restored=row(controls,'restored');
    const hint=el('div','hint');controls.append(hint);
    const tabs=row(box,'tabs');
    types.forEach(k=>button('filter-'+k,tabs,'',()=>{filter=k;limit=40;chooseFirst();render(true)}));
    const list=row(box,'list');list.id='list';
    const dock=row(box,'dock');
    const loc=row(dock,'row locator');
    const prev=button('previous',loc,'square line',()=>step(-1));
    const position=el('span');position.id='position';position.setAttribute('aria-live','polite');loc.append(position);
    const next=button('next',loc,'square line',()=>step(1));
    const ignoreButton=button('ignore',loc,'',()=>{if(active)ignore(active.text);settings.focus()});
    const message=el('div','message');message.id='status';message.setAttribute('role','status');box.append(message);
    const actions=page?row(box,'row actions'):find('actions');
    const clear=button('clear',actions,'',()=>{
      visible=!visible;paint(false);updateActions();
    });
    const download=button('export',actions,'line',()=>{
      if(!groups.length||!valid())return;
      try{
        const url=URL.createObjectURL(new Blob([LXScan.report(groups,min,lang)],{type:'text/plain;charset=utf-8'}));
        const a=el('a');a.href=url;a.download='LXProseThicket.txt';
        a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);message.textContent=t('saving');
      }catch{message.textContent=t('exportError')}
    });
    function valid(){
      if(options.valid && lines.length && !options.valid()){load([],null,'stale');return false}
      return true;
    }
    function ignore(text){
      const value=text.trim();
      if(!value)return;
      if(!ignored.some(x=>x.toLowerCase()===value.toLowerCase()))ignored.push(value);
      filter='all';rescan();
      controls.hidden=false;settings.setAttribute('aria-expanded','true');
    }
    function updateActions(){
      caption(clear,visible?'clear':'show',t(visible?'clear':'show'));
      caption(download,'export',t('export'));
      clear.disabled=download.disabled=!groups.length;
    }
    function filtered(){return groups.filter(g=>filter==='all'||g.type===filter)}
    function chooseFirst(){active=filtered()[0]||null;at=0}
    function step(dir){
      if(active){at=(at+dir+active.hits.length)%active.hits.length;visible=true;paint(true)}
    }
    function paint(jump,keepPosition=false){
      for(const name of ['phrase','opening','transition','focus'])CSS.highlights.delete('lxpt-'+name);
      if(!active){dock.hidden=true;return}
      if(!valid())return;
      dock.hidden=false;
      const h=active.hits[at];
      const current=ranges[groups.indexOf(active)][at];
      if(visible){
        const map={phrase:new Highlight(),opening:new Highlight(),transition:new Highlight()};
        groups.forEach((g,i)=>{
          if(filter==='all'||g.type===filter)for(const r of ranges[i])map[g.type].add(r);
        });
        for(const [k,v] of Object.entries(map))if(v.size)CSS.highlights.set('lxpt-'+k,v);
        const hot=new Highlight(current);hot.priority=10;CSS.highlights.set('lxpt-focus',hot);
      }
      position.textContent=(at+1)+' / '+active.hits.length+'   ·   '+(lang==='en'?'P'+(h.p+1):'第 '+(h.p+1)+' 段');
      position.title=active.text;
      for(const item of list.querySelectorAll('button.entry'))item.setAttribute('aria-pressed',String(item.dataset.index===String(groups.indexOf(active))));
      updateActions();if(!keepPosition)options.locate(h,current,jump,groups);
    }
    function render(jump=false,keepPosition=false){
      title.textContent=t('title');total.textContent=groups.length;
      caption(settings,'settings',t('settings'));
      minlabel.textContent=t('minimum');custom.placeholder=t('custom');custom.setAttribute('aria-label',t('custom'));
      add.textContent=t('add');hint.textContent=t('rule');restored.replaceChildren();
      ignored.forEach((x,i)=>{
        const b=button('',restored,'restore',()=>{ignored.splice(i,1);rescan();custom.focus()});
        b.textContent='×  '+x;b.title=t('restore');b.setAttribute('aria-label',t('restore')+' '+x);
      });
      for(const k of types){
        const b=find('filter-'+k);b.textContent=t(k==='all'?k:k+'s');
        b.setAttribute('aria-pressed',String(filter===k));
      }
      list.replaceChildren();
      list.scrollTop=0;
      const subset=filtered();
      const max=groups[0]?.hits.length||1;
      subset.slice(0,limit).forEach(g=>{
        const item=button('',list,'entry '+g.type,()=>{
          active=g;at=0;visible=true;paint(true);
        });
        item.dataset.index=groups.indexOf(g);
        const label=el('span','entryLabel');
        label.append(el('b','',g.text),el('span','type',t(g.type)));
        const ruler=el('span','ruler');const ink=el('i');
        ink.style.width=(100*g.hits.length/max)+'%';ruler.append(ink);
        item.append(el('span','glyph',g.type==='phrase'?'“':g.type==='opening'?'¶':'↳'),label,ruler,el('b','freq',String(g.hits.length)));
      });
      if(subset.length>limit)button('',list,'more',()=>{const n=limit;limit+=40;render();list.children[n].focus()}).textContent=t('more');
      if(!subset.length&&!state)list.append(el('p','nothing',t(groups.length?'emptyFilter':'none')));
      caption(prev,'previous',t('previous'),true);caption(next,'next',t('next'),true);
      caption(ignoreButton,'ignore',t('ignore'));
      message.textContent=state?t(state):'';
      updateActions();paint(jump,keepPosition);
    }
    function rescan(){
      if(!valid())return;
      groups=LXScan.scan(lines,min,ignored);limit=40;
      ranges=groups.map(g=>g.hits.map(options.range));
      chooseFirst();render();
    }
    function load(data,fn,reason=''){
      if(fn)options.range=fn;
      lines=data;state=reason;filter='all';visible=true;
      if(state){groups=[];active=null;ranges=[];render()}else rescan();
    }
    function setLanguage(value){
      lang=value==='zh-CN'?value:'en';
      if(page){
        root.host.lang=lang;
        caption(find('move'),'move',t('move'),true);caption(find('close'),'close',t('close'),true);
      }else document.documentElement.lang=lang;
      find('en').setAttribute('aria-pressed',String(lang==='en'));find('zh').setAttribute('aria-pressed',String(lang!=='en'));
      options.changed?.(lang);
      const scroll=list.scrollTop;
      render(false,true);list.scrollTop=scroll;
    }
    setLanguage(lang);
    return {load,setLanguage};
  }
  return {create,el,caption,icon,copy};
})();
