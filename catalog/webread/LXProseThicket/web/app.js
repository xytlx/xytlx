'use strict';
(()=>{
  const {el,caption,icon,copy}=LXUI;
  const $=id=>document.getElementById(id);
  const sample=[
    'At low tide, a narrow path opens between the rocks. We follow it past the tide pools to a small white lighthouse on the point.',
    'The keeper collects sea glass in a blue jar. Meanwhile, a pair of terns circles the old jetty, calling into the wind.',
    'At low tide, each of the tide pools becomes a little world. A crab lifts one claw from a bed of green weeds. I find sea glass beside a broken shell.',
    'We eat our lunch on the old jetty. Meanwhile, the keeper climbs the spiral stairs to polish the lens.',
    'At low tide, even a child can walk to the island. By dusk only the light remains, pale as sea glass against the dark.'
  ];
  Object.assign(copy,{
    paste:['Paste text','粘贴文字'],edit:['Edit draft','编辑草稿'],sample:['Sample','查看样稿'],install:['Install extension','安装扩展'],
    help:['How it works','检查规则与用法'],sampleTitle:['The keeper’s island','守塔人的小岛'],
    source:['Sample passage','英文样稿'],local:['Local draft','本地草稿'],draft:['Untitled draft','未命名草稿'],
    inputLabel:['Paste text or open a UTF-8 file. Up to 30,000 characters. Each nonempty line is a paragraph.','粘贴文字或打开 UTF-8 文本，限 30,000 字符。每个非空行作为一段。'],
    draftTitle:['Check a draft','检查草稿'],open:['Open file','打开文件'],analyze:['Check text','检查文字'],
    busy:['Checking…','正在检查…'],empty:['Enter a passage to check.','请先输入要检查的正文。'],
    length:['Use a shorter passage of up to 30,000 characters.','请将正文缩短至 30,000 字符以内。'],
    invalid:['Choose a readable UTF-8 .txt or .md file.','请选择可读的 UTF-8 编码 .txt 或 .md 文件。'],
    privacy:['Offline · Only your language preference is saved.','离线处理 · 仅保存你的语言偏好。'],
    up:['Previous paragraph','上一段'],down:['Next paragraph','下一段'],paper:['Proof text','校样正文'],
    cancel:['Close','关闭'],step1:['Unzip LXProseThicket-Extension.zip into a permanent folder. Keep manifest.json at its top level.','将 LXProseThicket-Extension.zip 解压到固定文件夹。打开该文件夹应能看到 manifest.json。'],
    step2:['Open chrome://extensions or edge://extensions in the address bar. Turn on Developer mode.','在地址栏打开 chrome://extensions 或 edge://extensions，开启开发者模式。'],
    step3:['Choose Load unpacked and select the folder. Pin LXProseThicket in the extensions menu.','点击“加载已解压的扩展程序”，选择上面的文件夹，再从扩展菜单固定 LXProseThicket。'],
    step4:['Select visible text on a regular website. Click the toolbar icon. Close the panel to remove the marks. A ! badge means the page is unavailable.','在普通网页选中可见正文，点击工具栏图标。关闭面板会清除标注。图标出现 ! 表示无法检查该页。'],
    rule1:['Paste text to check a new passage. Edit draft reopens your last checked draft, even after viewing the sample. Check text replaces the draft in memory.','粘贴文字可检查新稿。编辑草稿能重新打开上次检查的草稿，查看样稿后也可找回。再次检查会替换内存中的草稿。'],
    rule2:['Phrases share at least two English words or three consecutive Chinese characters. Openings share a sentence prefix. Transitions use a short list of common connectors. The current match is dark red.','词组至少包含两个英文词或三个连续汉字。相似句首按共同前缀匹配，转折与衔接使用常见连接词表。深莓红标明当前命中。'],
    rule3:['Choose a group and use the arrows to visit each occurrence. Use Filters to set a minimum count or ignore exact phrases for this session. The report includes all remaining groups and positions, across categories.','选择结果后用左右箭头逐处查看。筛选设置可调整最低频次，或在本次使用中忽略指定词组。报告包含所有类别中未忽略的结果和位置。'],
    rule4:['Review suggestions in context. Intentional repetition, abbreviations and word boundaries can affect matches. This tool does not rewrite text or infer authorship. Closing the page discards drafts.','请结合上下文判断。刻意重复、缩写和分词边界都会影响结果。工具不会改写原文或判断作者身份。关闭页面会丢弃草稿。']
  });
  const pref='LXProseThicket.lang';
  let lang='en',lines=sample,example=true,paragraph=0,draft='',fileName='',pending='',busy=false,error='',epoch=0;
  try {lang=localStorage.getItem(pref)}catch{}
  function save(value){try{localStorage.setItem(pref,value)}catch{}}
  function t(key){return copy[key][lang==='zh-CN'?1:0]}
  function summary(){
    $('source').textContent=t(example?'source':'local');
    const label=example?t('sampleTitle'):(fileName||t('draft'));
    $('documentTitle').textContent=label.length>64?label.slice(0,61)+'…':label;
    $('documentTitle').title=label;
    $('sample').setAttribute('aria-pressed',String(example));
    $('stats').textContent=lang==='zh-CN'?lines.length+' 段  ·  '+lines.join('').length+' 字符':
      lines.length+' paragraph'+(lines.length===1?'':'s')+'  ·  '+lines.join('').length+' characters';
    $('pageNo').textContent=(paragraph+1)+' / '+lines.length;
  }
  function changed(value){
    lang=value;
    caption($('import'),'file',t('open'));
    for(const b of document.querySelectorAll('#draft .languages button')){
      b.setAttribute('aria-pressed',String(b.lang===value));
      b.onclick=()=>$(b.lang==='en'?'en':'zh').click();
    }
    for(const key of ['paste','edit','sample','install','open','analyze'])caption($(key),({open:'file',analyze:'check'})[key]||key,t(key));
    for(const key of ['help','privacy','inputLabel','draftTitle'])$(key).textContent=t(key);
    document.querySelectorAll('.cancel').forEach(b=>caption(b,'close',t('cancel'),true));
    caption($('up'),'previous',t('up'),true);caption($('down'),'next',t('down'),true);
    $('paper').setAttribute('aria-label',t('paper'));
    $('input').placeholder=t('paste')+'…';$('error').textContent=error?t(error):'';
    for(const [i,b] of [...document.querySelectorAll('.num')].entries())b.setAttribute('aria-label',t('location')+' '+(i+1));
    summary();
  }
  function go(i,jump=true,r){
    const nums=document.querySelectorAll('.num');
    nums[paragraph]?.setAttribute('aria-pressed','false');
    paragraph=(i+lines.length)%lines.length;
    nums[paragraph]?.setAttribute('aria-pressed','true');
    summary();
    if(!jump)return;
    const paper=$('paper');
    const rect=(r||nums[paragraph]).getBoundingClientRect();
    paper.scrollTop+=rect.top-paper.getBoundingClientRect().top-paper.clientHeight*.35;
    const bounds=paper.getBoundingClientRect();
    if(bounds.bottom<50||bounds.top>innerHeight-50)paper.scrollIntoView({block:'center'});
  }
  const ui=LXUI.create(document,{lang,save,changed,locate:(h,r,jump)=>go(h.p,jump,r)});
  window.addEventListener('storage',e=>{if(e.key===pref)ui.setLanguage(e.newValue)});
  function show(exampleMode){
    example=exampleMode;
    lines=example?sample:draft.split(/\r\n?|\n/).filter(x=>x.trim());
    const container=$('paragraphs');container.replaceChildren();
    const nodes=lines.map((line,i)=>{
      const row=el('div','para'),b=el('button','num',String(i+1).padStart(2,'0'));
      b.setAttribute('aria-label',t('location')+' '+(i+1));b.onclick=()=>go(i);
      const p=el('p','',line);row.append(b,p);container.append(row);
      return p.firstChild;
    });
    $('paper').scrollTop=0;go(0,false);
    ui.load(lines,({p,a,b})=>{
      const r=document.createRange();r.setStart(nodes[p],a);r.setEnd(nodes[p],b);return r;
    });
  }
  $('sample').onclick=()=>show(true);
  $('up').onclick=()=>go(paragraph-1);
  $('down').onclick=()=>go(paragraph+1);
  function fail(key=''){error=key;$('error').textContent=key?t(key):''}
  function editor(edit){
    fail();pending=edit?fileName:'';
    $('input').value=edit?(draft||sample.join('\n\n')):'';
    $('draft').showModal();$('input').focus();
  }
  $('edit').onclick=()=>editor(true);
  $('paste').onclick=()=>editor(false);
  $('import').onclick=()=>{editor(false);$('open').click()};
  $('open').onclick=()=>{$('file').value='';$('file').click()};
  $('file').onchange=async()=>{
    const file=$('file').files[0];if(!file)return;
    const version=++epoch;
    if(!/\.(txt|md)$/i.test(file.name))return fail('invalid');
    if(file.size>120003)return fail('length');
    try{
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(epoch!==version)return;
      if(text.includes('\0'))return fail('invalid');
      if(text.length>30000)return fail('length');
      pending=file.name;$('input').value=text;fail();
    }catch{if(epoch===version)fail('invalid')}
  };
  $('input').oninput=()=>{epoch++;fail()};
  $('draft').onclose=()=>{epoch++};
  $('analyze').onclick=async()=>{
    if(busy)return;
    const raw=$('input').value;
    if(!raw.trim())return fail('empty');
    if(raw.length>30000)return fail('length');
    busy=true;$('analyze').disabled=true;$('analyze').textContent=t('busy');
    const version=++epoch;
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    try{
      if(version!==epoch||!$('draft').open)return;
      draft=raw;fileName=pending;show(false);$('draft').close();
    }finally{busy=false;$('analyze').disabled=false;caption($('analyze'),'check',t('analyze'))}
  };
  for(const b of document.querySelectorAll('.cancel'))b.onclick=()=>b.closest('dialog').close();
  for(const key of ['install','help'])$(key).onclick=()=>{
    const install=key==='install';
    $('guideTitle').textContent=t(key);$('explain').replaceChildren();
    ['file','settings','install','check'].forEach((pic,i)=>{
      const p=el('p','',t((install?'step':'rule')+(i+1)));
      if(install){
        const step=el('div','step');step.append(icon(pic),p);$('explain').append(step);
      }else $('explain').append(p);
    });
    $('guide').showModal();
  };
  show(true);
})();
