'use strict';
(() => {
  const {$,t,bind,bytes,duration,icon,pct,bar,node} = UI;
  const api = globalThis.chrome?.downloads;
  const opened=performance.now();
  const rows=new Map(), pending=new Set();
  let timer, reading=false, again=false, gone=false, ready=false, limited=false;
  const locales = {
    downloads:['Downloads','下载进度'], live:['active','个进行中'],
    none:['No active downloads','没有正在进行的下载'],
    start:['Start a download in your browser, then open this shelf.','在浏览器中开始下载，再打开此面板。'],
    export:['Export snapshot','导出快照'], temporary:['Closing clears this view only.','收起仅清空本次面板。'],
    apiError:['Downloads unavailable. Reopen the extension or retry.','无法读取下载。请重新打开扩展或重试。'],
    retry:['Retry','重试'], rejected:['Could not change this download. Check the browser, then try again.','操作未生效。请在浏览器中检查该下载后重试。'],
    anon:['Anonymous snapshot','匿名快照'], copy:['Copy JSON','复制 JSON'],
    copyHint:['Paste into the offline viewer. Includes the last 100 samples per task, without names, links or browser IDs.','复制到离线页查看。每项最多含最近 100 个采样点，不含文件名、链接或浏览器编号。'],
    copied:['Copied. Paste into LXTransferOriole.html.','已复制。请粘贴到 LXTransferOriole.html。'],
    manual:['Select the text and press Ctrl+C or ⌘C to copy.','选中文本后按 Ctrl+C 或 ⌘C 复制。'],
    limit:['Showing up to 100 transfers. Older results may be omitted.','最多显示 100 项，较早结果可能已省略。'],
    running:['Checking…','正在检查…']
  };

  function observe(item) {
    if(gone || item.incognito)return;
    let row=rows.get(item.id);
    if(!row) {
      if(item.state!=='in_progress')return;
      if(rows.size>=100) {
        limited=true;
        const stale=[...rows].find(([,r])=>!r.live);
        if(!stale)return;
        rows.delete(stale[0]);
      }
      row={samples:[],el:node('article','transfer')};
      rows.set(item.id,row);
    }
    row.live=item.state==='in_progress';
    row.name=Oriole.basename(item.filename);
    row.action=Oriole.action(item);
    const last=row.samples.at(-1);
    const next=Oriole.sample(item,Math.round(performance.now()-opened));
    if(last && next.ms-last.ms<350 && last.state===next.state) {
      if(next.bytes===last.bytes || next.ms===last.ms) return;
      row.samples.pop();
    }
    next.ms=Math.max(next.ms,(row.samples.at(-1)?.ms??-1)+1);
    row.samples.push(next);
    if(row.samples.length>100)row.samples.shift();
  }

  function render(){
    const scrolling=$('shelf').scrollTop;
    const existing=new Set($('shelf').children);
    let count=0,index=0;
    for(const [id,row] of rows) {
      const {samples,el}=row, s=samples.at(-1), ratio=pct(s);
      if(row.live)count++;
      index++;
      const name=row.name || t('task')+' '+index;
      el.className='transfer '+s.state;
      const badge=node('div','badge');
      badge.append(icon(s.state==='paused'?'pause':s.state));
      const body=node('div','body');
      const top=node('div','line');
      const label=node('bdi','label',name);
      label.title=name;
      top.append(label,node('b','ratio',ratio===null?'—':ratio+'%'));
      const meta=node('div','meta');
      meta.append(node('span','status',t(s.state)),node('span','amount',bytes(s.bytes)+(s.total?' / '+bytes(s.total):'')));
      if(!s.total && s.state!=='complete')meta.append(node('span','',t('unknown')));
      else if(s.state==='active') {
        const {speed,eta}=Oriole.measure(samples);
        if(speed>0)meta.append(node('span','',bytes(speed)+'/s'));
        if(eta)meta.append(node('span','eta',duration(eta)+' '+t('left')));
      }
      body.append(top,bar(s,name),meta);
      // Retain the control itself so polling never interrupts keyboard or pointer use.
      if(!el.firstChild)el.append(badge,body,node('div',''));
      else {
        el.children[0].replaceWith(badge);
        el.children[1].replaceWith(body);
      }
      if(row.action) {
        const op=row.action;
        const btn=row.button || node('button','control');
        if(!row.button)el.lastChild.replaceWith(btn);
        row.button=btn;
        btn.replaceChildren(icon(op),pending.has(id)?t('busy'):t(op));
        btn.setAttribute('aria-disabled',pending.has(id) || !ready);
        btn.setAttribute('aria-label',t(op)+' '+name);
        btn.onclick=()=>perform(id,op);
      } else if(row.button) {
        row.button.replaceWith(node('div',''));
        row.button=null;
      }
      if(!existing.delete(el))$('shelf').append(el);
    }
    for(const stale of existing)stale.remove();
    $('shelf').scrollTop=scrolling;
    $('summary').textContent=ready?count+' '+t('live'):t('running');
    $('empty').hidden=!!rows.size || !ready;
    $('limit').hidden=!limited;
    $('export').disabled=!rows.size || !ready;
  }
  async function refresh(){
    if(gone)return;
    if(reading){again=true;return;}
    reading=true;
    clearTimeout(timer);
    try {
      const live=await api.search({state:'in_progress',limit:101,orderBy:['-startTime']});
      if(gone)return;
      if(live.length>100)limited=true;
      const present=new Set();
      for(const item of live.slice(0,100)){
        present.add(item.id);
        if(!pending.has(item.id))observe(item);
      }
      // Only look up IDs already seen active while this view was open.
      for(const [id,row] of rows){
        if(!row.live || present.has(id) || pending.has(id))continue;
        const [item]=await api.search({id});
        if(!item)rows.delete(id);
        else observe(item);
      }
      ready=true;
      $('failed').hidden=true;
    } catch {
      ready=false;
      $('failed').hidden=false;
    } finally {
      reading=false;
      if(!gone) {
        render();
        timer=setTimeout(refresh,again?0:ready?900:3500);
        again=false;
      }
    }
  }
  async function perform(id,op){
    if(pending.has(id) || !ready)return;
    pending.add(id);
    $('error').hidden=true;
    render();
    try {
      const [fresh]=await api.search({id});
      if(gone)return;
      if(Oriole.action(fresh)!==op)throw Error();
      await api[op](id);
      const [after]=await api.search({id});
      if(after)observe(after);
    } catch { $('error').hidden=false; }
    finally {
      pending.delete(id);
      if(!gone){render();refresh();}
    }
  }

  $('retry').onclick=refresh;
  const dialog=document.querySelector('dialog');
  $('export').onclick=()=>{
    $('output').value=Oriole.snapshot([...rows.values()]);
    $('copyStatus').textContent='';
    dialog.showModal();
    $('output').select();
  };
  $('copy').onclick=async()=>{
    try {
      await navigator.clipboard.writeText($('output').value);
      $('copyStatus').textContent=t('copied');
    } catch {
      $('output').select();
      $('copyStatus').textContent=t('manual');
    }
  };
  $('done').onclick=()=>dialog.close();
  dialog.onclose=()=>{$('output').value='';};
  bind(locales,render);
  const track=item=>{observe(item);refresh();};
  const update=delta=>{if(rows.has(delta.id))refresh();};
  const erase=id=>{if(rows.delete(id))render();};
  api?.onCreated.addListener(track);
  api?.onChanged.addListener(update);
  api?.onErased.addListener(erase);
  addEventListener('pagehide',()=>{
    gone=true;
    clearTimeout(timer);
    api?.onCreated.removeListener(track);
    api?.onChanged.removeListener(update);
    api?.onErased.removeListener(erase);
    rows.clear();
    $('shelf').replaceChildren();
    $('output').value='';
  });
  refresh();
})();
