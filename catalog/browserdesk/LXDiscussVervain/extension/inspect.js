'use strict';
// Serialized by scripting.executeScript. No page script, listeners or storage access.
async function inspectReplies(request) {
  if (location.protocol!=='https:' || !crypto.subtle) return {error:'restricted'};
  const route=decodeURIComponent(location.pathname+location.hash+location.search);
  const privateRoute=/(?:^|[/?#=&._-])(?:inbox|dm|dms|chat|chats|messages?|messaging|direct|private|conversations?|mail|login|account|settings|compose|drafts?|admin|私信|聊天)(?=$|[/?#=&._-])/i;
  const blocked='[data-private]:not([data-private="false"]),[data-visibility]:not([data-visibility="public"]),[data-public="false"],.private,.direct,.status__wrapper-direct,.status__wrapper-private,.status__wrapper-unlisted,[data-testid="dm"]';
  if (privateRoute.test(route) || document.querySelector('body:is('+blocked+'),main:is('+blocked+'),[role="log"],[data-private-chat]')) return {error:'private'};
  const encoder=new TextEncoder();
  async function signature(value) {
    const bytes=await crypto.subtle.digest('SHA-256',encoder.encode(value));
    return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
  }
  const address=()=>location.origin+location.pathname+location.search+
    (/^#(?:reply|comment|post|status)[-_]\d+$/i.test(location.hash)?'':location.hash);
  const start=address();
  const key='page-'+await signature(start);
  if (request && request.key!==key) return {error:'stale'};
  const selector=[
    '[data-reply-id]','[data-comment-id]','article[data-post-id]','article[data-id]',
    'article[id]','[role="article"]','li[id^="comment-"]','div[id^="comment-"]',
    'div[id^="reply-"]','.status','.comment','.reply','article'
  ].join(',');
  const ignore=blocked+',form,[contenteditable],[role="textbox"],nav,aside,dialog,[hidden],[aria-hidden="true"],[inert],details:not([open]),.collapsed,.spoiler';
  const content='[data-reply-body],[itemprop="text"],.reply-body,.comment-content,.comment-body,.cooked,.status__content,.post-content,.post-body,.message-body,.entry-content,.usertext-body';
  const skip=ignore+',header,footer,button,script,style,noscript,template,textarea,select,input,svg,iframe,time,[role="button"],.author,.username,[rel="author"],[itemprop="author"],.actions,.votes,.reactions,.signature';
  const visible=el=>el.getClientRects().length && el.checkVisibility({visibilityProperty:true,opacityProperty:true});
  const elements=document.querySelectorAll(selector);
  if (elements.length>1500) return {error:'limit'};
  const records=[];
  let budget=0;
  for(const el of elements) {
    if (el.closest(ignore) || !visible(el)) continue;
    const body=Array.from(el.querySelectorAll(content)).find(n=>n.closest(selector)===el);
    // Some threaded comments wrap an article in a list item with the same key.
    const match=el.id.match(/^(?:div-)?(reply|comment|post|status)[-_]([a-z0-9_-]{1,80})$/i);
    // A public status can use a timestamp permalink instead of a data attribute.
    let permalink='';
    if(body && el.matches('.status,article,[role="article"]')) {
      const link=el.querySelector('a.status__relative-time[href],a[rel="bookmark"][href]');
      if(link && link.closest(selector)===el && link.origin===location.origin) {
        permalink=link.pathname.match(/^\/(?:@[^/]+|users\/[^/]+\/statuses)\/(\d{1,30})\/?$/)?.[1] || '';
      }
    }
    const raw=el.dataset.replyId || el.dataset.commentId || el.dataset.postId ||
      (body ? el.dataset.id : '') || match?.[2] || permalink;
    const prefix=el.dataset.replyId?'reply':el.dataset.commentId?'comment':el.dataset.postId?'post':match?.[1]||'item';
    if(!body && el.querySelector('article[id^="div-comment-"]')) continue;
    if (!body && !match && !el.hasAttribute('data-reply-id') && !el.hasAttribute('data-comment-id')) continue;
    const target=body || el;
    if(target.closest(ignore) || !visible(target)) continue;
    const valid=/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(raw) && /\d/.test(raw);
    const texts=[];
    const walk=document.createTreeWalker(target,NodeFilter.SHOW_TEXT);
    let chars=0;
    while(walk.nextNode()) {
      if(++budget>50000) return {error:'limit'};
      const node=walk.currentNode, parent=node.parentElement;
      if(parent.closest(skip) || parent.closest(selector)!==el || !visible(parent)) continue;
      chars+=node.length;
      if(chars>16384) return {error:'limit'};
      texts.push(node.data);
    }
    const value=texts.join(' ').trim().replace(/\s+/gu,' ');
    if(!value) continue;
    records.push({target,identity:valid?prefix+'-'+raw:'',value,label:valid && /^\d+$/.test(raw)?raw:''});
    if(records.length>500) return {error:'limit'};
  }
  const rows=await Promise.all(records.map(async r=>({
    id:r.identity ? await signature(key+'|id|'+r.identity) : '',
    mark:await signature(key+'|text|'+r.identity+'|'+r.value), label:r.label
  })));
  if(start!==address()) return {error:'stale'};
  if(request) {
    const matches=rows.filter(r=>r.id===request.id);
    if(matches.length!==1 || matches[0].mark!==request.mark) return {error:'stale'};
    const target=records[rows.indexOf(matches[0])].target;
    if(!target.isConnected || !visible(target)) return {error:'stale'};
    target.scrollIntoView({block:'center',behavior:'instant'});
    target.animate([{outline:'3px solid #ef9b21',outlineOffset:'5px'},{outline:'3px solid #ef9b21',outlineOffset:'5px'}],3000);
    return {ok:true};
  }
  return {key,rows,at:Date.now()};
}
