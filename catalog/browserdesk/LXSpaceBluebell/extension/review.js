'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const t=language.pick;
  const standalone=location.protocol!=='chrome-extension:';
  const sample=[
    '--- a/src/forecast.js','+++ b/src/forecast.js','@@ -18,10 +18,11 @@',
    ' export function forecast(data) {',
    '-  const hours = 12;','+  const hours = 24;',
    '-  const unit = "mm";  ','+  const unit = "mm";',
    '   const rain = data.rain;',
    '-  const limit = 0.4;','+  const limit = 0.6;',
    '+  const wind = data.wind;',
    '-  const wet = rain > limit;\t','+  const wet = rain > limit;',
    '-  if (wet) {','+\tif (wet) {',
    '-    return alert(rain);','+    return alert(rain, wind);',
    '   }',' }'
  ].join('\n');
  const messages={
    empty:['Paste a diff or enter at least one text.','请粘贴差异或输入至少一段文本。'],
    invalid:['Use a complete unified diff with @@ ranges and matching line counts, or switch to Two texts.','请提供带 @@ 范围且行数吻合的完整统一差异，或改用“两段文本”。'],
    limit:['Input too large. Split the input at a hunk boundary or use shorter lines.','输入过大。请按区块拆分，或缩短单行。'],
    file:['Cannot read this as UTF-8 text. Choose a different file.','无法按 UTF-8 文本读取，请选择其他文件。'],
    busy:['Reading…','读取中…']
  };
  let source='',doc=[],mode='end',pair=false,dirty=false,error='',busy=false;
  let report,opened=new Set(),pending;
  function make(tag,cls,text) {
    const el=document.createElement(tag);
    if(cls) el.className=cls;
    if(text!==undefined) el.textContent=text;
    return el;
  }
  function showError(code='') {
    error=code;
    $('error').hidden=!code;
    $('error').textContent=code?t(...(messages[code] || messages.invalid)):'';
  }
  function setMode(isPair) {
    pair=isPair;
    $('patchBox').hidden=pair;
    $('pairBox').hidden=!pair;
    $('pairMode').setAttribute('aria-pressed',pair);
    $('diffMode').setAttribute('aria-pressed',!pair);
    showError();
  }
  // Highlight the interval outside a shared prefix and suffix without splitting surrogate pairs.
  function difference(a,b) {
    const x=Array.from(a),y=Array.from(b);
    let i=0,j=0;
    while(i<x.length && x[i]===y[i]) i++;
    while(j<Math.min(x.length,y.length)-i && x.at(-1-j)===y.at(-1-j)) j++;
    return [x.slice(0,i).join(''),x.slice(i,x.length-j).join(''),x.slice(x.length-j).join('')];
  }
  function lineCell(item,kind,isNew,other) {
    if (!item) return make('div','blank');
    const cell=make('div');
    const code=make('code');
    const sign=kind==='same'?'':isNew?'+':'−';
    cell.append(make('span','num',item.line),make('span','sign',sign),code);
    const parts=kind==='change'?difference(item.text,other.text):[item.text];
    parts.forEach((part,index)=>{
      if(!part) return;
      const container=index===1?make('mark'):code;
      if (container!==code) code.append(container);
      if (!$('marks').checked || kind==='same') {
        container.textContent=part;
        return;
      }
      const pieces=part.split(/([ \t]+)/);
      // Bound the number of nodes on rows with many short words.
      const visible=s=>s.replaceAll(' ','·').replaceAll('\t','→');
      if(pieces.length>64) {container.textContent=visible(part);return}
      pieces.forEach((s,i)=>{
        if (!s) return;
        const tail=i===pieces.length-2 && !pieces.at(-1) && !parts.slice(index+1).join('');
        container.append(i%2===0?s:make('span',tail?'mark tail':'mark',visible(s)));
      });
    });
    if (item.noLF) cell.append(make('span','noLF',t('No final LF','末尾无换行')));
    if (kind==='add'||kind==='remove') cell.append(make('span','single',t('Unpaired','未配对')));
    return cell;
  }
  function render(focus) {
    if (!doc.length) return;
    report=Bluebell.review(doc,mode);
    const {space,change,unpaired,same}=report.counts;
    const page=source==='page';
    $('nChange').textContent=change;
    $('nSpace').textContent=space;
    $('nSingle').textContent=unpaired;
    const files=new Set(doc.map(g=>g.file).filter(Boolean));
    const title=source==='pair'?t('Text comparison','文本对比'):files.size===1 && doc.every(g=>g.file)?
      doc[0].file:page?t('Page changes','网页变更'):t('Unified diff','统一差异');
    $('source').textContent=title;
    $('badge').textContent=source==='sample'?t('Sample','示例'):page?t('Page snapshot','网页快照'):t('Your input','你的输入');
    $('expand').disabled=!space;
    const all=space>0 && opened.size===space;
    $('expand').textContent=all?t('Fold all','全部折起'):t('Expand all','全部展开');
    $('detail').textContent=!(space+change+unpaired)?t('No differences','没有差异'):t((space-opened.size)+' folded · '+same+' unchanged',
      '已折起 '+(space-opened.size)+' 行 · 未变 '+same+' 行');
    const frag=document.createDocumentFragment();
    let serial=0;
    let maxDigits=2;
    let groupNumber=0;
    for(const group of report.groups) {
      groupNumber++;
      const desc=[group.file!==title && group.file,group.header].filter(Boolean);
      if(desc.length || page) frag.append(make('div','hunk',desc.join('   ') || t('Web rows · Relative line numbers','网页标记行 · 相对行号')+'  #'+groupNumber));
      for(const row of group.rows) {
        const {before,after,kind}=row;
        const index=serial++;
        const open=opened.has(index);
        maxDigits=Math.max(maxDigits,String(before?.line||0).length,String(after?.line||0).length);
        if (kind==='space') {
          const item=make('button',open?'refold':'fold');
          item.id='fold-'+index;
          item.setAttribute('aria-expanded',open);
          const nums=before.line===after.line?before.line:before.line+' → '+after.line;
          const label=open?t('Fold line ','折起行 '):t('Whitespace only · Line ','仅空白 · 行 ');
          const dots=make('i','',open?'−':'⋯');
          dots.setAttribute('aria-hidden','true');
          item.append(dots,make('span','',label+nums));
          item.onclick=()=>{
            if (open) opened.delete(index); else opened.add(index);
            render(item.id);
          };
          frag.append(item);
          if (!open) continue;
        }
        const line=make('div','line '+kind);
        line.append(lineCell(before,kind,false,after),lineCell(after,kind,true,before));
        frag.append(line);
      }
    }
    $('rows').style.setProperty('--gutter',(maxDigits+2.4)+'ch');
    $('rows').replaceChildren(frag);
    if (focus) $(focus)?.focus({preventScroll:true});
  }
  function load(data,kind) {
    opened.clear();
    doc=data;
    source=kind;
    dirty=kind!=='sample';
    render();
  }
  function replace(fn) {
    if (!dirty) return fn();
    pending=fn;
    $('replace').showModal();
  }
  $('confirm').onclick=()=>{ $('replace').close(); pending(); };
  $('cancelReplace').onclick=()=>$('replace').close();
  $('expand').onclick=()=>{
    const collapse=opened.size===report.counts.space;
    opened.clear();
    if (!collapse) report.groups.flatMap(g=>g.rows).forEach((r,i)=>{if(r.kind==='space')opened.add(i)});
    render();
  };
  for (const id of ['end','edges','all']) $(id).onchange=()=>{
    mode=id; opened.clear(); render();
  };
  $('marks').onchange=()=>render();
  $('save').onclick=()=>{
    const data={tool:'LXSpaceBluebell',version:'0.1.1',source,...report};
    const anchor=make('a');
    anchor.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
    anchor.download='LXSpaceBluebell-report.json';
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(anchor.href),30000);
    dirty=false;
  };
  function refresh() { render();showError(error); }
  language.bind(refresh);
  if (!standalone) {
    document.body.classList.add('extension');
    const ticket=location.hash.slice(1);
    history.replaceState(null,'',location.pathname);
    $('desk').hidden=$('save').hidden=true;
    (async()=>{
      try {
        if(!ticket) throw Error();
        const data=await chrome.runtime.sendMessage({ticket});
        if (!Array.isArray(data) || !data.length) throw Error();
        load(data,'page');
        $('desk').hidden=$('save').hidden=false;
        await chrome.runtime.sendMessage({ready:ticket});
      } catch {
        if (!doc.length) $('expired').hidden=false;
      }
    })();
    return;
  }
  $('install').onclick=()=>$('guide').showModal();
  $('done').onclick=()=>$('guide').close();
  const languages=document.querySelector('.languages');
  $('editor').onclose=()=>document.querySelector('.bar').append(languages);
  $('edit').onclick=()=>{
    $('editor').prepend(languages);
    $('editor').showModal();
    $(pair?'old':'diff').focus();
  };
  $('dismiss').onclick=()=>$('editor').close();
  $('sample').onclick=()=>replace(()=>{
    mode='end';$('end').checked=true;$('marks').checked=true;
    load(Bluebell.parse(sample),'sample');
  });
  $('pairMode').onclick=()=>setMode(true);
  $('diffMode').onclick=()=>setMode(false);
  for(const button of document.querySelectorAll('.file')) {
    const chooser=$(button.dataset.for),dest=$(chooser.dataset.for);
    button.onclick=()=>chooser.click();
    chooser.onchange=async()=>{
      const file=chooser.files[0];
      if (!file || busy) return;
      chooser.value='';
      busy=true;
      showError('busy');
      const controls=$('editor').querySelectorAll('button,textarea');
      for (const el of controls) el.disabled=true;
      try {
        if(file.size>Bluebell.limit*4) throw Error('limit');
        const s=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
        if (s.length>Bluebell.limit) throw Error('limit');
        if (s.includes('\0')) throw Error('file');
        if (!dest.value || window.confirm(t('Replace the draft in this field?', '替换此处的输入草稿？'))) dest.value=s;
        showError();
      } catch (err) { showError(err.message==='limit'?'limit':'file'); }
      finally {
        busy=false;
        for (const el of controls) el.disabled=false;
        button.focus();
      }
    };
  }
  $('run').onclick=()=>{
    try {
      if(!pair && !$('diff').value.trim()) throw Error('empty');
      const data=pair?Bluebell.compare($('old').value,$('next').value):Bluebell.parse($('diff').value);
      showError();
      replace(()=>{load(data,pair?'pair':'diff');$('editor').close()});
    } catch (err) {showError(err.message)}
  };
  setMode(false);
  load(Bluebell.parse(sample),'sample');
})();
