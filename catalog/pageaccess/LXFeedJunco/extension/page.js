'use strict';
// Serialized by scripting.executeScript. Runs in the extension's isolated world.
function inspectFeed(request) {
  const key='__lxFeedJunco1';
  const previous=globalThis[key];
  const problem=error=>({error});
  if(!/^https?:$/.test(location.protocol)) return problem('blocked');

  function undo() {
    for(const {node,raw,old,priority,after} of previous.changes) {
      if(node.getAttribute('style')===after) {
        if(raw===null)node.removeAttribute('style');
        else node.setAttribute('style',raw);
      } else if(node.style.display==='none'&&node.style.getPropertyPriority('display')==='important') {
        if(old)node.style.setProperty('display',old,priority);
        else node.style.removeProperty('display');
      }
    }
    delete globalThis[key];
  }
  if(request.op==='restore'){
    if(!previous?.changes||previous.view.id!==request.id)return problem('changed');
    undo();
  } else if(previous?.changes) {
    return previous.view;
  }
  // Require a painted box. Do not treat a title, alt text, or aria label as a badge.
  function visible(node){
    if(!node || node.closest('[hidden],[inert],[aria-hidden=true],template,form,[contenteditable]:not([contenteditable=false])'))return false;
    if(!node.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}))return false;
    const rect=node.getBoundingClientRect();
    if(rect.width<2||rect.height<2)return false;
    for(let el=node;el;el=el.parentElement){
      const css=getComputedStyle(el);
      if(+css.opacity<0.05||css.clipPath!=='none'||css.clip!=='auto'||css.contentVisibility==='hidden')return false;
      if(css.overflow==='hidden'||css.overflow==='clip'){
        const r=el.getBoundingClientRect();
        if(rect.left>=r.right||rect.right<=r.left||rect.top>=r.bottom||rect.bottom<=r.top)return false;
      }
    }
    return true;
  }
  function painted(el) {
    const css=getComputedStyle(el);
    const clear=color=>color==='transparent'||/rgba\([^)]*,\s*0(?:\.0+)?\)$/.test(color);
    return parseFloat(css.fontSize)>=2 && !clear(css.color) && !clear(css.webkitTextFillColor);
  }
  function label(el){
    if(!painted(el))return '';
    // A styled child can be a legitimate part of the badge, or hidden text.
    for(const child of el.querySelectorAll('*')){
      if(child.textContent.trim()&&(!visible(child)||!painted(child)))return '';
    }
    return el.innerText?.trim()||'';
  }
  const card='article,[role="article"],[data-post],.post-card,.status';
  const quote='blockquote,q,.quote,.quoted-post,[data-quote],.status__quote';
  const body='.status__content,.post-body,.post-content,[data-content],[data-post-body],.entry-content,p';
  const head='header,[data-author],.post-header,.status__info,.account__header,.author,.post-meta,.byline';
  const handles='.handle,.username,.account-handle,.display-name__account,[data-handle],[rel=author],.author-handle,.user-handle';
  const badges='.badge,[data-badge],.bot-badge,.account-badge,.account-role,.status__badge,.display-name__badge,.display-name__account--bot,.account__badge,.automated-badge';
  const candidates=document.querySelectorAll(card);
  if(candidates.length>2000)return problem('many');
  const nodes=[],rows=[];
  let budget=0;
  for(const node of candidates){
    if(node.closest(quote)||node.parentElement?.closest(card)||!visible(node))continue;
    const belongs=el=>{
      const container=el.closest(card);
      if(!container||el.closest(quote))return false;
      // A .status wrapper directly in an article may belong to the same post.
      return container===node || (container.matches('.status')&&container.parentElement?.closest(card)===node&&!container.matches('article,[role=article],[data-post]'));
    };
    const meta=el=>belongs(el)&&!el.closest(body)&&visible(el);
    const header=[...node.querySelectorAll(head)].find(meta);
    if(!header)continue;
    // A byline can include an unrelated mention. Refuse ambiguous ownership.
    const owners=new Map();
    function remember(value){
      if(value&&value.length<=160&&/^@[\p{L}\p{N}\p{M}_.-]+(?:@[\p{L}\p{N}\p{M}_.-]+)?$/u.test(value)){
        owners.set(value.toLowerCase(),value);
      }
    }
    const fields=header.querySelectorAll(handles+',.author,[data-account],[data-username],a,span,b,strong,bdi');
    if(fields.length>100)continue;
    for(const el of fields){
      if(el.closest(badges)||!meta(el))continue;
      if(el.querySelector(badges)||el.querySelector(handles))continue;
      if(el.children.length&&!el.matches(handles))continue;
      remember(label(el));
    }
    if(painted(header)){
      for(const part of header.childNodes){
        if(part.nodeType===3)remember(part.textContent.trim());
      }
    }
    if(owners.size!==1)continue;
    const account=owners.values().next().value;
    let badge='';
    for(const el of header.querySelectorAll(badges)){
      if(!meta(el)||el.closest(handles))continue;
      const value=label(el);
      if(!value||value.length>80)continue;
      if(!badge)badge=value;
      if(request.words.includes(value.toLowerCase())){badge=value;break}
    }
    const excerpt=[...node.querySelectorAll(body)].find(el=>belongs(el)&&!header.contains(el)&&visible(el));
    const text=(excerpt?.innerText||'').slice(0,600);
    budget+=text.length+account.length+badge.length;
    if(nodes.length>=500||budget>300000)return problem('many');
    nodes.push(node);rows.push({account,badge,text});
  }
  if(request.op==='apply'){
    if(!previous||previous.view.id!==request.id||previous.url!==location.href||
       nodes.some((n,i)=>previous.nodes[i]!==n)||JSON.stringify(rows)!==JSON.stringify(previous.view.rows))return problem('changed');
    previous.changes=[];
    for(const i of request.indices){
      const node=nodes[i];
      const raw=node.getAttribute('style'),old=node.style.display,priority=node.style.getPropertyPriority('display');
      node.style.setProperty('display','none','important');
      previous.changes.push({node,raw,old,priority,after:node.getAttribute('style')});
    }
    if(previous.changes.some(({node})=>getComputedStyle(node).display!=='none')){
      undo();return problem('changed');
    }
    previous.view.indices=request.indices;
    previous.view.rules=request.rules;
    previous.view.protected=request.protected;
    return previous.view;
  }
  const view={id:crypto.getRandomValues(new Uint32Array(4)).join('-'),origin:location.origin,rows,indices:[]};
  globalThis[key]={nodes,view,url:location.href};
  return view;
}
