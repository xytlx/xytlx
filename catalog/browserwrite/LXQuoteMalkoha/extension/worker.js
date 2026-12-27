'use strict';
// This function runs once, in the isolated world of the clicked tab's top frame.
function capture() {
  if (!/^https?:$/.test(location.protocol)) return {error:'restricted'};
  if (/\/(inbox|direct|messages?|private|chats?|dm|mail)(\/|$)/i.test(location.pathname) ||
      /^(mail|chat|webmail)\./i.test(location.hostname)) return {error:'unsafe'};
  const sel = window.getSelection();
  const controls='form,input,textarea,select,[contenteditable],[role="textbox"],[aria-hidden="true"],[hidden]';
  if (document.activeElement?.closest(controls)) return {error:'unsafe'};
  if (!sel || sel.rangeCount !== 1 || sel.isCollapsed) return {error:'noSelection'};
  const range = sel.getRangeAt(0);
  const element = node=>node.nodeType===1 ? node : node.parentElement;
  const a = element(range.startContainer), b = element(range.endContainer);
  if (!a || !b || a.closest(controls) || b.closest(controls) ||
      !a.checkVisibility() || !b.checkVisibility()) return {error:'unsafe'};
  // Never enumerate page history. Inspect only ancestors and nodes crossed by this range.
  if (a !== b || a.children.length) {
    const walk=document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_ELEMENT, {
      acceptNode(node) {
        return range.intersectsNode(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    let step, count=0;
    while ((step=walk.nextNode())) {
      if (++count>300 || step.matches(controls)) return {error:'unsafe'};
    }
  }
  const quote = sel.toString();
  if (!quote.trim()) return {error:'noSelection'};
  if (quote.length > 4000) return {error:'tooLong'};
  // Only accept a comment-like id that actually encloses the whole selection.
  let anchor='';
  for(let node=element(range.commonAncestorContainer);node && node!==document.body;node=node.parentElement) {
    if (/^(?:issuecomment|comment|discussion_r|discussioncomment|reply|post)[-_:]?[a-z0-9]*\d[a-z0-9_-]*$/i.test(node.id)
        && document.getElementById(node.id)===node) {
      anchor='#'+node.id;
      break;
    }
  }
  const source=location.origin+location.pathname+anchor;
  if (source.length>2048) return {error:'unsafe'};
  return {quote,source,kind:anchor?'anchor':'page',partial:!!location.search};
}
async function invoke(tab) {
  let event;
  try {
    const [frame]=await chrome.scripting.executeScript({target:{tabId:tab.id}, func:capture});
    event=frame.result || {error:'restricted'};
  } catch { event={error:'restricted'}; }

  await navigator.locks.request('malkoha-inbox',async()=>{
    const url=chrome.runtime.getURL('studio.html');
    try {
      await chrome.storage.session.set({['pick-'+crypto.randomUUID()]:event});
    } catch {
      await chrome.tabs.create({url:url+'#storage'});
      return;
    }
    const [editor]=await chrome.runtime.getContexts({contextTypes:['TAB'], documentUrls:[url]});
    if(editor) {
      try {
        await chrome.tabs.update(editor.tabId,{active:true});
        if (editor.windowId!==tab.windowId) await chrome.windows.update(editor.windowId,{focused:true});
        return;
      } catch { /* The editor may have just closed. */ }
    }
    await chrome.tabs.create({url});
  });
}
chrome.action.onClicked.addListener(tab=>{ void invoke(tab); });
