// Runs in the isolated extension world, in the top document only.
;(() => {
  if (globalThis.lxFoldHickory || !/^https?:$/.test(location.protocol) || !document.body) return
  const replies='li, article, [role="comment"], [itemtype$="/Comment"], [data-comment-id]'
  const guard='form,input,select,textarea,[contenteditable],[role="textbox"],[role="combobox"],iframe'
  const excluded=guard+',a,button,[role="button"],nav,[role="navigation"],[hidden],[inert],[aria-hidden="true"],details:not([open]),[role="menu"],[role="tree"]'
  const token='data-lxfh-'+crypto.getRandomValues(new Uint32Array(2)).join('-')
  const mask=new CSSStyleSheet()
  mask.replaceSync('['+token+'] { display:none !important }')
  let zh=false, dock, root, items=[], running=false, limited=false, message=''
  const controls={}
  const text={
    depth:['Levels to keep','保留层数'],lines:['Minimum code lines','代码最少行数'],
    apply:['Apply folds','按规则折叠'],scan:['Rescan','重新扫描'],restore:['Restore page','还原页面'],
    title:['Jump to a branch','定位分支'],reveal:['Open ancestors only','只展开祖先'],
    note:['0 skips a rule. Rescan after loading more replies.','设为 0 可停用对应规则。加载新回复后请重新扫描。'],
    busy:['Scanning this page…','正在扫描当前页面…'],none:['No eligible blocks. Load more replies, then rescan.','未找到合适的内容。加载更多回复后请重新扫描。'],
    invalid:['Use whole levels (0–20) and lines (0–10000).','层数应为 0 至 20 的整数，行数应为 0 至 10000 的整数。'],
    limited:['Scan limit reached. Some items were skipped.','已达扫描上限，部分内容已跳过。'],
    skipped:['Protected or changed content skipped. Rescan if needed.','已跳过受保护或已变化的内容。需要时请重新扫描。'],
    problem:['Page changed. Restore or rescan.','页面已变化，请还原或重新扫描。'],
    show:['Expand','展开'],hide:['Fold','折叠'],mini:['Minimize panel','收起面板'],full:['Show panel','显示面板'],
    left:['Move panel','移动面板'],code:['Code','代码'],level:['Level','层级']
  }
  const t=key=>text[key][+zh]
  const make=(tag,value)=>{
    const el=document.createElement(tag)
    if(value!==undefined) el.textContent=value
    return el
  }
  const css=`
    :host{all:initial!important;display:block!important;direction:ltr!important;text-align:left!important}
    *{font:14px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;box-sizing:border-box;color:#183d36}
    button,select,input{background:#fdfefe;padding:6px 10px;border:1px solid #b6cbc3;border-radius:7px;min-height:33px}
    button{font-weight:600;cursor:pointer;color:#15574c}
    button:hover{background:#dbede6}
    button:disabled{opacity:.6;cursor:default}
    :focus-visible{outline:3px solid #366cda;outline-offset:2px}
  `
  const panelCss=css+`
    :host{position:fixed!important;top:20px!important;right:20px!important;z-index:2147483647!important;width:min(314px,92vw)!important}
    :host([data-left]){right:auto!important;left:12px!important}
    aside{background:#fdfefe;border-radius:14px;box-shadow:0 8px 40px #17362f33;overflow:auto;max-height:calc(100vh - 40px)}
    header,footer,div.row,label{display:flex;align-items:center;gap:8px}
    header{background:#12584f;padding:13px 15px}
    strong{font-size:17px;color:white;font-weight:650;margin-right:auto}
    header button{color:white;background:transparent;padding:3px 7px;border-color:#71a09b;font-size:18px;min-width:33px}
    header button:hover,#apply:hover{background:#0a403a}
    section{padding:15px 18px 0}
    label{justify-content:space-between;margin:10px 0;font-weight:550}
    input{width:76px}
    .row button,#restore{flex:1}
    #apply{background:#116358;border-color:#116358;color:white}
    #status{font-weight:600;color:#14594e;background:#e4f1eb;padding:9px 11px;border-radius:8px;margin:0 0 14px}
    p{font-size:13px;color:#526a63;margin:11px 0}
    #title{border-top:1px solid #d6e2dd;padding-top:14px;margin:15px 0 7px}
    select,#reveal{width:100%}
    #reveal{border-color:transparent;font-size:13px;background:#e7f2ee;margin-top:7px}
    #reveal:hover{background:#d5e8df}
    footer{padding:13px 18px 16px}
  `
  const markCss=css+`
    :host{margin:9px 0!important}
    button{max-width:100%;overflow-wrap:anywhere;font-size:13px;background:#e5f4ef;border-color:#add1c5;display:inline-flex;align-items:center;gap:9px;flex-wrap:wrap}
    button:before{content:"";height:6px;width:6px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(-45deg)}
    button[aria-expanded="true"]:before{transform:rotate(45deg);margin-bottom:3px}
  `
  function host(type,styles){
    const el=make('span')
    el.setAttribute('data-lxfh-'+type,'')
    const tree=el.attachShadow({mode:'open'})
    const sheet=new CSSStyleSheet()
    sheet.replaceSync(styles)
    tree.adoptedStyleSheets=[sheet]
    return el
  }
  function add(parent,tag,id,action){
    const node=make(tag)
    node.id=id
    controls[id]=node
    parent.append(node)
    if(action){
      node.type='button'
      node.onclick=e=>{if(e.isTrusted && !running) action()}
    }
    return node
  }
  function number(key,initial,max){
    const label=make('label')
    root.append(label)
    add(label,'span',key+'Label')
    const input=add(label,'input',key)
    Object.assign(input,{type:'number',min:'0',max:String(max),required:true,value:String(initial)})
  }
  function createPanel(){
    dock=host('panel',panelCss)
    const box=make('aside')
    dock.shadowRoot.append(box)
    const head=make('header')
    head.append(make('strong','LXFoldHickory'))
    add(head,'button','left',()=>dock.toggleAttribute('data-left')).textContent='↔'
    add(head,'button','mini',()=>{root.hidden=!root.hidden;paint()})
    root=make('section')
    const foot=make('footer')
    box.append(head,root,foot)
    for(const type of ['keydown','keyup','click','input','change']) box.addEventListener(type,e=>e.stopPropagation())
    add(root,'div','status').setAttribute('role','status')
    number('depth',2,20)
    number('lines',10,10000)
    const row=make('div')
    row.className='row'
    root.append(row)
    add(row,'button','apply',()=>apply(false))
    add(row,'button','scan',()=>apply(true))
    add(root,'p','note')
    add(root,'label','title').htmlFor='path'
    add(root,'select','path')
    add(root,'button','reveal',reveal)
    add(foot,'button','restore',restore)
    document.body.append(dock)
    document.adoptedStyleSheets=[...document.adoptedStyleSheets,mask]
  }
  function describe(item){
    if(item.code) return zh?item.count+' 行代码':item.count+(item.count===1?' line':' lines')+' of code'
    return zh?item.count+' 条回复':item.count+(item.count===1?' reply':' replies')
  }
  function marker(item){
    const b=item.button
    const name=item.closed && item.hint ? item.hint+' · ' : ''
    b.textContent=name+describe(item)+' · '+t(item.closed?'show':'hide')
    b.setAttribute('aria-expanded',!item.closed)
    b.lang=zh?'zh-CN':'en'
  }
  function status(){
    const count=items.filter(x=>x.closed).length
    controls.status.textContent=message?t(message):!items.length?t('none'):
      (zh?'已折叠 '+count+' 处，共 '+items.length+' 处':count+' of '+items.length+' folded')
    controls.note.textContent=t('note')+(limited?' '+t('limited'):'')
  }
  function paint(){
    dock.lang=zh?'zh-CN':'en'
    for(const key of ['apply','scan','restore','title','reveal']) controls[key].textContent=t(key)
    for(const key of ['depth','lines']) controls[key+'Label'].textContent=t(key)
    controls.mini.title=t(root.hidden?'full':'mini')
    controls.mini.setAttribute('aria-label',controls.mini.title)
    controls.mini.textContent=root.hidden?'+':'−'
    controls.left.title=t('left')
    controls.left.setAttribute('aria-label',t('left'))
    const prev=controls.path.selectedIndex
    const options=items.map((item,i)=>{
      marker(item)
      const level=item.code?t('code'):t('level')+' '+(item.depth+1)
      return new Option((i+1)+' · '+level+' · '+(item.hint || describe(item)),i)
    })
    controls.path.replaceChildren(...options)
    controls.path.selectedIndex=prev>=0 && prev<items.length?prev:0
    for(const key of ['path','title','reveal']) controls[key].hidden=!items.length
    status()
  }
  function protectedNode(node){
    return !node.isConnected || node.closest(excluded) || node.querySelector(guard) ||
      node.contains(document.activeElement) || node.isContentEditable
  }
  function toggle(item,closed){
    if(closed && (protectedNode(item.node) || item.mark.nextElementSibling!==item.node)){
      message='skipped'
      closed=false
    }
    item.node.toggleAttribute(token,closed)
    item.closed=closed
    marker(item)
  }
  function clear(){
    for(const item of items){
      item.node.removeAttribute(token)
      item.mark.remove()
    }
    items=[]
  }
  function restore(){
    clear()
    document.adoptedStyleSheets=document.adoptedStyleSheets.filter(sheet=>sheet!==mask)
    dock.remove()
    dock=null
    delete globalThis.lxFoldHickory
  }
  function reveal(){
    const target=items[controls.path.selectedIndex]
    if(!target) return
    message=''
    for(const item of items){
      if(item.closed && item.node.contains(target.mark)) toggle(item,false)
    }
    if(!target.mark.isConnected) message='problem'
    else {
      target.button.focus({preventScroll:true})
      target.mark.scrollIntoView({block:'center',inline:'nearest'})
    }
    status()
  }
  async function breathe(){
    if(globalThis.scheduler?.yield) await scheduler.yield()
    else await new Promise(resolve=>setTimeout(resolve,0))
  }
  async function scan(){
    clear()
    limited=false
    const list=document.querySelectorAll('pre,ul,ol,article,[role="comment"],[itemtype$="/Comment"],[data-comment-id]')
    const candidates=[]
    for(let i=0;i<list.length;i++){
      if(i>=6000 || candidates.length>=1000){limited=true;break}
      if(i%64===0) await breathe()
      const node=list[i]
      const code=node.matches('pre')
      const group=node.matches('ul,ol')
      if(!code && !node.parentElement?.closest(replies)) continue
      if(group && !node.parentElement.closest('li')) continue
      if(node.style.getPropertyPriority('display') || protectedNode(node) || !node.getClientRects().length || getComputedStyle(node).visibility!=='visible') continue
      let depth=0,count=0
      if(code){
        const value=node.innerText.replace(/\r\n?/g,'\n').replace(/\n$/,'')
        count=value.split('\n').length
        if(count<2) continue
      }else{
        let p=node.parentElement.closest(replies)
        while(p && depth<100){depth++;p=p.parentElement?.closest(replies)}
        count=group?node.querySelectorAll('li').length:1+node.querySelectorAll(replies).length
        if(!count) continue
      }
      const title=code?null:node.querySelector(':scope > b,:scope > strong,:scope > header,:scope > [rel="author"]')
      const line=code?'':(title?.innerText || node.innerText).slice(0,65).split('\n')[0].trim()
      const hint=line.length>26?line.slice(0,25)+'…':line
      candidates.push({node,depth,code,count,hint})
    }
    for(const item of candidates){
      if(!item.node.isConnected) continue
      const mark=host('mark',markCss)
      const b=make('button')
      b.type='button'
      b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ') e.stopPropagation()})
      mark.shadowRoot.append(b)
      item.mark=mark
      item.button=b
      b.onclick=e=>{
        if(!e.isTrusted || running) return
        e.stopPropagation()
        message=''
        toggle(item,!item.closed)
        status()
      }
      item.node.before(mark)
      items.push(item)
      if(items.length%64===0) await breathe()
    }
  }
  async function apply(rescan){
    if(running) return
    if(!controls.depth.validity.valid || !controls.lines.validity.valid){
      message='invalid'
      status()
      return
    }
    running=true
    message='busy'
    status()
    const d=controls.depth.valueAsNumber, l=controls.lines.valueAsNumber
    const fields=dock.shadowRoot.querySelectorAll('button,input,select')
    for(const field of fields) field.disabled=true
    try{
      if(rescan) await scan()
      message=''
      for(const [i,item] of items.entries()){
        toggle(item,item.code?l>0 && item.count>=l:d>0 && item.depth>=d)
        if((i+1)%64===0) await breathe()
      }
    }catch{message='problem'}
    finally{
      running=false
      for(const field of fields) field.disabled=false
      paint()
    }
  }
  globalThis.lxFoldHickory=async(chinese,start)=>{
    zh=chinese
    if(dock && !dock.isConnected){restore();return false}
    if(!dock){
      if(!start) return false
      createPanel()
      paint()
      await apply(true)
    }else{
      if(start) root.hidden=false
      paint()
    }
    return true
  }
})()
