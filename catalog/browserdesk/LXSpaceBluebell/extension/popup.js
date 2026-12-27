'use strict';
// This function runs only in the top frame, in Chromium's isolated world.
function collect() {
  if (location.protocol!=='https:' && location.protocol!=='http:') return {error:'blocked'};
  const skip='form, input, textarea, select, button, [role="textbox"], [contenteditable], [hidden], [inert], [aria-hidden="true"], script, style, template, iframe';
  const visible=node=>!node.closest(skip) && node.checkVisibility({visibilityProperty:true,opacityProperty:true}) && node.getClientRects().length>0;
  const blocks=[];
  let total=0;
  const large={error:'limit'};
  function content(node) {
    if (!visible(node) || node.querySelector(skip+',br')) return null;
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
    let text='', part;
    while ((part=walker.nextNode())) {
      if (part.parentElement!==node && !visible(part.parentElement)) return null;
      if (text.length+part.length>240000) return false;
      text+=part.data;
    }
    return text;
  }
  const candidates=document.querySelectorAll('pre,code:not(pre code),tr');
  if (candidates.length>12000) return large;
  let run=null,last=null;
  for (const node of candidates) {
    if (node.matches('tr')) {
      const cells=node.querySelectorAll('td.blob-code-addition,td.blob-code-deletion,td[data-diff-type="addition"],td[data-diff-type="deletion"]');
      if (cells.length!==1 || !visible(node)) {run=null;continue}
      const cell=cells[0];
      const plus=cell.matches('.blob-code-addition,[data-diff-type="addition"]');
      const minus=cell.matches('.blob-code-deletion,[data-diff-type="deletion"]');
      const inner=cell.querySelectorAll('.blob-code-inner,[data-code-text]');
      if (plus===minus || inner.length!==1 || cell.closest('tr')!==node) {run=null;continue}
      const text=content(inner[0]);
      if (text===false) return large;
      if (text===null || /[\n\r]/.test(text)) {run=null;continue}
      if (!run || node.previousElementSibling!==last) {
        run={rows:[]};
        blocks.push(run);
      }
      last=node;
      run.rows.push((plus?'+':'-')+text);
      total+=text.length+2;
    } else {
      if (node.closest('tr,pre pre,code code')) continue;
      const text=content(node);
      if (text===false) return large;
      if (text===null || !/^@@ -[0-9]/m.test(text)) continue;
      blocks.push({patch:text});
      total+=text.length;
    }
    if (total>240000 || blocks.length>120) return large;
  }
  return {blocks};
}

const scan=document.getElementById('scan');
const message=document.getElementById('status');
const messages={
  busy:['Looking for diff blocks…','正在查找差异区块…'],
  blocked:['Restricted page. Open a regular HTTP or HTTPS web diff and try again.','页面受限。请在普通 HTTP 或 HTTPS 差异网页上重试。'],
  empty:['No supported diff found. Load a complete unified diff with @@ ranges, or paste it into the offline tool.','未找到支持的差异。请加载带 @@ 行号的完整统一差异，或粘贴到离线工具。'],
  invalid:['Incomplete or unsupported diff. Load all lines or use the offline tool.','差异不完整或格式不支持。请加载完整行，或使用离线工具。'],
  limit:['Page too large. Review a smaller section in the offline tool.','网页过大，请在离线工具中分段审阅。'],
  retry:['Could not open the snapshot. Reopen the toolbar and try again.','无法打开快照，请从工具栏重新尝试。']
};
let state='';
function status(code) {
  state=code;
  message.textContent=code?language.pick(...messages[code]):'';
  scan.disabled=code==='busy';
}
language.bind(()=>status(state));
function assemble(blocks) {
  const doc=[];
  let count=0;
  for (const block of blocks) {
    let patch=block.patch;
    if (block.rows) {
      const added=block.rows.filter(x=>x.startsWith('+')).length;
      const removed=block.rows.length-added;
      patch='@@ -1,'+removed+' +1,'+added+' @@\n'+block.rows.join('\n');
    }
    for(const group of Bluebell.parse(patch)) {
      count+=group.rows.length;
      if (count>Bluebell.maxLines) throw Error('limit');
      if (block.rows) {
        group.header='';
        group.relative=true;
      }
      doc.push(group);
    }
  }
  return doc;
}

// No persistent storage, web-accessible resources or document data in the URL.
// Only the matching extension view can consume this one-time in-memory handoff.
async function openReview(doc) {
  const ticket=crypto.randomUUID();
  const view=chrome.runtime.getURL('review.html');
  let consumed=false,reader;
  function deliver(request,sender,respond) {
    if (sender.id!==chrome.runtime.id || (sender.url!==view && sender.url!==view+'#'+ticket) || !sender.tab) return;
    if (!consumed && request.ticket===ticket) {
      consumed=true;
      reader=sender.tab.id;
      respond(doc);
    } else if (request.ready===ticket && sender.tab.id===reader) {
      respond(true);
      clearTimeout(timer);
      chrome.runtime.onMessage.removeListener(deliver);
      void activate(reader);
    }
  }
  async function activate(tabId) {
    try {
      await chrome.tabs.update(tabId,{active:true});
      window.close();
    } catch {status('retry')}
  }
  const timer=setTimeout(()=>{
    chrome.runtime.onMessage.removeListener(deliver);
    status('retry');
  },12000);
  chrome.runtime.onMessage.addListener(deliver);
  try { await chrome.tabs.create({active:false,url:view+'#'+ticket}); }
  catch {
    clearTimeout(timer);
    chrome.runtime.onMessage.removeListener(deliver);
    status('retry');
  }
}

scan.onclick=async()=>{
  if (scan.disabled) return;
  status('busy');
  let data;
  try {
    const [tab]=await chrome.tabs.query({currentWindow:true,active:true});
    const [frame]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:collect});
    data=frame.result;
  } catch {return status('blocked')}
  if (!data || data.error) return status(data?.error || 'blocked');
  if (!data.blocks.length) return status('empty');
  try {
    const groups=assemble(data.blocks);
    await openReview(groups);
  } catch (err) {status(err.message==='limit'?'limit':'invalid')}
};
