'use strict'
;(()=>{
  const $=q=>document.querySelector(q)
  const root=$('#root'), modal=$('#modal'), notice=$('#notice'), file=$('#file')
  const pref='LXHeaderTwill.language'
  let lang='en',m=Twill.sample(),group=0,request=0,filter='all',expanded=-1,draft=null
  let sampleMode=true,undo=[],timer,previous=null,busy=false,feedback='',feedbackDetail=''
  try{if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN'}catch{}
  const t=(en,zh)=>lang==='en'?en:zh
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const paths={
    plus:'M12 5v14M5 12h14', cross:'M6 6l12 12M6 18L18 6',right:'M9 5l7 7-7 7',
    up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',check:'M4 12l5 5L20 6',
    active:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
    folder:'M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM4 10h16',
    layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
    box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4.5l9 5',
    request:'M9 5H5v14h4M15 5h4v14h-4M9 12h6',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    external:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    override:'M5 18h2c5 0 5-12 10-12h3M16 2l4 4-4 4M5 6h2l3 3M14 15l3 3h3M16 14l4 4-4 4',
    disabled:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 9v6M14 9v6',
    excluded:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 6l12 12',
    error:'M12 3L2 21h20zM12 10v4m0 3v.1',
    edit:'M4 16L16 4q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4',
    trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    import:'M12 15V3M7 8l5-5 5 5M4 14v6h16v-6',
    export:'M12 15V3M7 10l5 5 5-5M4 15v5h16v-5',
    undo:'M4 4v7h7M4 11c5-7 16-6 16 3q0 6-8 6',
    sample:'M4 6h16M4 12h16M4 18h16M9 3v6m6 0v6m-6 0v6',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.5 9a2.5 2.5 0 1 1 4 2l-1.5 1.5v1m0 3v.2',
    shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6',
    env:'M9 4H7v5l-3 3 3 3v5h2m6-16h2v5l3 3-3 3v5h-2'
  }
  const icon=(name,size=17)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
  function btn(action,label,symbol,cls='flat',attr=''){
    return `<button type="button" data-act="${action}" class="${cls}" ${attr} aria-label="${esc(label)}" title="${esc(label)}">${symbol?icon(symbol):''}${cls.includes('tiny')?'':'<span>'+esc(label)+'</span>'}</button>`
  }
  const tiny=(action,label,symbol,attr='')=>btn(action,label,symbol,'tiny',attr)
  const tier=i=>[t('Collection','集合'),t('Group','分组'),t('Request','请求')][i]
  const state=s=>({
    override:t('Override','覆盖'),active:t('Active','生效'),excluded:t('Excluded','已排除'),disabled:t('Disabled','已禁用'),
    external:t('Placeholder','占位符'),error:t('Check value','检查值')
  })[s]
  const errorText=(code,detail='')=>({
    json:t('Invalid JSON. Check quotes and commas, then retry.','JSON 格式错误，请检查引号、逗号后重试。'),
    schema:t('Use a synthetic LXHeaderTwill/1 file. Remove unknown fields, scripts or conflicting flags.','请用 LXHeaderTwill/1 合成文件，移除额外字段、脚本或互斥标志。'),
    required:t('Enter a name and fill in each key and path.','请填写名称、各字段名和路径。'),
    sensitive:t('Use an unbound placeholder such as {{ACCESS_TOKEN}} for sensitive headers. Remove sensitive variables and literal credentials.','敏感头只能用未绑定的占位符，如 {{ACCESS_TOKEN}}。请移除敏感变量和明文凭据。'),
    limit:t('Limit reached. Reduce file size, row count, text length or reference depth. See Help.','超过限制。请减少文件大小、行数、文本长度或引用深度，详见帮助。'),
    path:t('Use a relative path starting with one slash, without query, fragment or spaces.','请用单斜线开头的相对路径，不带查询、片段或空格。'),
    control:t('Remove line breaks, encoded newlines and control characters.','请移除换行符、编码换行和控制字符。'),
    duplicate:t('Group and environment names must be unique in their lists.','同类分组或环境名称不可重复。'),
    key:t('Use a valid HTTP field name or a variable like store_id. Spaces are invalid.','请输入合法的 HTTP 字段名或 store_id 这样的变量名，不含空格。'),
    syntax:t('Use double braces around a variable, for example {{region}}.','变量请用双花括号包裹，例如 {{region}}。'),
    bulk:t('Check each line and separator before adding rows.','请检查各行及分隔符后再添加。'),
    missing:t('Missing variable','缺少变量'),cycle:t('Circular reference','循环引用'),
    stale:t('Resolved headers differ. Remove the derived resolved arrays before editing a copy.','解析结果不一致。手动编辑副本前请移除自动生成的 resolved 数组。'),
    io:t('Could not open the file. Choose a readable UTF-8 JSON file.','无法读取文件，请选择可读取的 UTF-8 JSON 文件。')
  }[code]||t('Check the data and try again.','请检查数据后再试。'))+(detail?' · '+detail:'')
  const current=()=>m.groups[group].requests[request]
  const tiers=()=>[m,m.groups[group],current()]
  function languages(dialog=false){
    return `<div class="lang" role="group" aria-label="${t('Language','语言')}">${['en','zh'].map((k,i)=>
      `<button id="${dialog?'d-':''}${k}" data-act="lang:${k}" lang="${i?'zh-CN':'en'}" aria-pressed="${i?lang==='zh-CN':lang==='en'}">${i?'简体中文':'English'}</button>`).join('')}</div>`
  }
  function sidebar(){
    return `<aside><div class="brand row"><img alt="" src="${$('link[rel=icon]').href}">LXHeaderTwill</div>
      <section class="side-section">
        <div class="kicker row"><h2 class="grow">${t('Collection','请求集合')}</h2>${tiny('newGroup',t('Add group','添加分组'),'plus')}</div>
        <div class="row collection">${icon('box',19)}<strong class="grow break">${esc(m.name)}</strong>${tiny('layer:0',t('Edit collection','编辑集合'),'edit')}</div>
        ${m.groups.map((g,i)=>`<div class="group">
          <div class="row folder">${icon('folder',16)}<strong class="grow break">${esc(g.name)}</strong>
          ${tiny('group:'+i,t('Edit group','编辑分组')+' · '+g.name,'edit')}
          ${tiny('newReq:'+i,t('Add request','添加请求')+' · '+g.name,'plus')}</div>
          <div class="tree">${g.requests.map((r,j)=>`<button class="req" data-act="select:${i}:${j}" aria-current="${group===i&&request===j}">
            <span class="method ${r.method.toLowerCase()}">${r.method}</span><span class="break">${esc(r.name)}</span></button>`).join('')}</div>
        </div>`).join('')}
      </section>
      <section class="side-section">
        <div class="kicker row"><h2 class="grow">${t('Environments','环境层')}</h2>${tiny('newEnv',t('Add environment','添加环境'),'plus')}</div>
        ${m.environments.map((e,i)=>`<div class="row env">
          <button data-act="toggle:${i}" class="toggle" aria-pressed="${!e.disabled}" aria-label="${esc(t('Enable','启用')+' '+e.name)}"><span class="switch"></span></button>
          <button class="env-name grow" data-act="env:${i}" title="${t('Edit variables','编辑变量')}"><span class="break">${esc(e.name)}</span></button>
          ${tiny('up:'+i,t('Move up','上移')+' · '+e.name,'up',i===0?'disabled':'')}
          ${tiny('down:'+i,t('Move down','下移')+' · '+e.name,'down',i===m.environments.length-1?'disabled':'')}</div>`).join('')}
        <p class="aside-hint">${m.environments.length?t('Lower layers take priority.','越靠下的环境优先级越高。'):t('Use + to add variables.','点 + 添加环境变量。')}</p>
      </section>
      <div class="local"><strong class="row">${icon('shield',17)}${t('Offline workspace','离线工作区')}</strong><p>${t('Synthetic data only. Export to keep your work.','仅使用合成数据，请导出以保留工作。')}</p></div></aside>`
  }
  const connector=`<svg aria-hidden="true" viewBox="0 0 60 38" preserveAspectRatio="none" class="connector">
    <g fill="none" stroke-width="2"><path d="M0 7C25 7 25 31 60 31" stroke="#85c9cc"/>
    <path d="M0 31C24 31 25 7 60 7" stroke="#989bdd"/><path d="M0 19H60" stroke="#6564b2"/></g>
    <path d="M28 13l7 6-7 6" fill="none" stroke="#444296" stroke-width="3"/></svg>`
  function pipeline(){
    return `<div class="section-title row wrap"><h2>${t('Header priority','请求头优先级')}</h2><span class="subtle">${t('Select a layer to edit. Later layers win.','点击层级即可编辑，后层优先。')}</span></div>
      <div class="pipe">${tiers().map((layer,i)=>`<button class="layer" data-act="layer:${i}">
        <span class="glyph g${i}">${icon(['layers','folder','request'][i],23)}</span>
        <span class="grow"><strong>${tier(i)}</strong><span class="subtle">${layer.headers.length} ${t(layer.headers.length===1?'rule':'rules','条规则')}</span></span>${icon('edit',16)}
      </button>`).join(connector)}</div>`
  }
  function trace(row,variables){
    const refs=new Set()
    function visit(value){
      for(const match of value.matchAll(/\{\{([\w.-]+)\}\}/g)){
        const k=match[1]
        if(refs.has(k)) continue
        refs.add(k)
        if(variables.get(k)?.active)visit(variables.get(k).raw)
      }
    }
    if(row.status!=='external')visit(row.raw)
    return `<tr><td class="trace" colspan="5">
      <strong>${t('Resolution path','取值过程')}</strong>
      <div class="history">${row.history.map(h=>`<div class="row wrap step"><b>${tier(h.layer)}</b>
        <code class="grow">${esc(h.key)} ${h.exclude?'×':'= '+esc(h.value)}</code>
        <span class="subtle">${h.disabled?state('disabled'):h.exclude?state('excluded'):h.layer===row.layer&&h.index===row.index?t('Selected','已采用'):t('Replaced','已覆盖')}</span>
        ${tiny('layer:'+h.layer,t('Edit','编辑')+' · '+tier(h.layer),'edit')}</div>`).join('')}
        ${[...refs].map(k=>{
          const item=variables.get(k)
          if(!item?.active)return `<div class="error break">${esc(errorText('missing',k))}</div>`
          return item.history.filter(x=>!x.disabled).map(h=>`<div class="row step wrap"><b class="break">${esc(m.environments[h.layer].name)}</b>
            <code class="grow">${esc(k)} = ${esc(h.value)}</code><span class="subtle">${item.layer===h.layer&&item.index===h.index?t('Selected','已采用'):t('Replaced','已覆盖')}</span>
            ${tiny('env:'+h.layer,t('Edit variables','编辑变量'),'edit')}</div>`).join('')
        }).join('')}</div>
      <div class="row wrap">${btn('override',t('Override on request','在请求层覆盖'),'edit','')}
      ${btn('exclude',t('Exclude on request','从请求中排除'),'excluded','')}
      ${btn('layer:'+row.layer,t('Edit source','编辑来源'),'layers')}</div>
    </td></tr>`
  }
  function preview({rows,variables}){
    const groups={all:rows,changes:rows.filter(r=>r.conflict||r.exclude),issues:rows.filter(r=>r.issue)}
    const labels={all:t('All','全部'),changes:t('Changes','变更'),issues:t('Issues','异常')}
    const issues=[...variables.values()].filter(v=>v.issue)
    return `${issues.length?`<div class="warn">${t('Environment','环境')} · ${issues.map(v=>esc(v.key+' / '+errorText(v.issue,v.detail))).join(' · ')}</div>`:''}
      <section class="panel"><div class="row panelhead wrap">
        <h2 class="grow">${t('Header preview','请求头预览')}</h2>
        <div class="row filters">${Object.keys(groups).map(k=>`<button class="flat" data-act="filter:${k}" aria-pressed="${filter===k}">${labels[k]} <span>${groups[k].length}</span></button>`).join('')}</div>
        ${btn('add',t('Add header','添加请求头'),'plus','primary')}
      </div>
      ${groups[filter].length?`<table aria-label="${t('Resolved request headers','请求头解析结果')}">
        <thead><tr>${[t('Header','请求头'),t('Resolved value','解析值'),t('Source','来源层'),t('Status','状态')].map(label=>`<th scope="col">${label}</th>`).join('')}<th scope="col"><span class="sr">${t('Details','详情')}</span></th></tr></thead>
        <tbody>${groups[filter].map(row=>{
          const i=rows.indexOf(row),open=i===expanded
          return `<tr class="data ${open?'open':''} ${!row.active||row.exclude?'inactive':''}" data-row="${i}">
            <td><code>${esc(row.key)}</code></td>
            <td>${row.issue?`<span class="error">${esc(errorText(row.issue,row.detail))}</span>`:
              row.exclude||!row.active?'—':`<code>${esc(row.value)||'""'}</code>`}</td>
            <td><span class="source">${icon(['layers','folder','request'][row.layer],14)}${tier(row.layer)}</span></td>
            <td><span class="status ${row.status}">${icon(row.status,15)}${state(row.status)}</span></td>
            <td>${btn('trace:'+i,t('Details','详情')+' · '+row.key,'right','tiny detail','aria-expanded="'+open+'"')}</td>
          </tr>${open?trace(row,variables):''}`
        }).join('')}</tbody></table>`:`<div class="empty">${!rows.length?t('No headers yet. Choose a layer or add a request header.','暂无请求头。请选择层级或添加请求头。'):t('No matching headers. Select All to see every field.','本项无匹配字段。选择“全部”查看所有请求头。')}</div>`}
      </section>
      <div class="bottom row wrap"><span class="row">${icon('help',15)}${t('Select a row to trace its value or override it.','点击任意行可追溯取值或设置本地覆盖。')}</span>
      ${btn('variables',t('Variable priority','变量优先级'),'env')}</div>`
  }
  function render(){
    const r=current()
    document.documentElement.lang=lang
    document.title='LXHeaderTwill · '+t('Request headers','接口公共请求头编排')
    root.innerHTML=`<a href="#work" class="skip">${t('Skip to request','跳到请求')}</a>${sidebar()}<main>
      <div class="row bar">
        ${btn('new',t('New','新建'),'plus','')}${btn('import',t('Import JSON','导入 JSON'),'import','')}
        ${btn('sample',t('Sample','示例'),'sample')}${btn('undo',t('Undo','撤销'),'undo','flat',undo.length?'':'disabled')}
        <div class="grow"></div>${tiny('help',t('Help','帮助'),'help')}${languages()}${btn('export',t('Export','导出'),'export','primary')}
      </div>
      <div class="workspace" id="work" tabindex="-1">
        <div class="row crumb wrap">${icon('box',16)}<span class="break">${esc(m.name)}</span>${icon('right',13)}<span class="break">${esc(m.groups[group].name)}</span>${sampleMode?`<span class="sample">${t('Sample','示例')}</span>`:''}</div>
        <div class="row title wrap"><h1 class="break">${esc(r.name)}</h1>${tiny('layer:2',t('Edit request','编辑请求'),'edit')}
        <div class="row endpoint"><span class="verb">${r.method}</span><code>${esc(r.path)}</code></div></div>
        ${pipeline()}${preview(Twill.inspect(m,group,request))}
      </div></main>`
  }
  function hint(code,detail=''){
    return ({
      saved:t('Changes applied.','已应用更改。'),undone:t('Last change undone.','已撤销上一步。'),
      imported:t('Imported. Undo restores the previous workspace.','已导入，撤销可恢复之前的工作区。'),
      reading:t('Reading synthetic JSON…','正在读取合成 JSON…'),
      done:t('Download prepared. Check your browser downloads.','已准备下载，请检查浏览器下载列表。'),
      storage:t('Language changed for this session. Storage is unavailable.','存储不可用，本次切换仅在当前会话生效。')
    })[code]||errorText(code,detail)
  }
  function toast(code,detail=''){
    feedback=code;feedbackDetail=detail
    notice.textContent=hint(code,detail)
    notice.hidden=false
    clearTimeout(timer)
    if(code!=='reading')timer=setTimeout(()=>notice.hidden=true,4000)
  }
  function focus(action,scope=document){
    scope.querySelector(`button[data-act="${action}"]`)?.focus({preventScroll:true})
  }
  function hide(){
    modal.close()
    modal.innerHTML=''
    draft=null
    if(previous)focus(previous)
  }
  function open(d){
    previous=document.activeElement?.dataset.act
    notice.hidden=true
    draft={...d,err:null,bulk:'',showBulk:false}
    modal.showModal()
    draw()
    modal.scrollTop=0
    const first=draft.focusRow!=null?$('#key'+draft.focusRow):modal.querySelector('input')||modal.querySelector('[data-act=close]')
    first?.focus()
  }
  function dialogError(e){
    draft.err=e
    const error=$('#err')
    error.hidden=false
    error.textContent=errorText(e.code,e.detail)
    error.focus()
  }
  function options(list,selected){
    return list.map(([k,v])=>`<option value="${k}" ${selected===k?'selected':''}>${v}</option>`).join('')
  }
  const input=(label,prop,value)=>`<label class="grow">${label}<input id="d-${prop}" data-prop="${prop}" autocomplete="off" spellcheck="false" value="${esc(value)}"></label>`
  function editor(d){
    const env=d.type==='env',newDoc=d.type==='new'
    const requestEdit=d.type==='request'
    const fields=d.data[env?'variables':'headers']
    let content=`<div class="nameblock">${input(t('Name','名称'),'name',d.data.name)}</div>`
    if(newDoc)return content+`<p>${t('Start with one empty request. Undo restores the previous workspace.','从一条空请求开始。撤销可恢复之前的工作区。')}</p>`
    if(requestEdit)content+=`<div class="row nameblock"><label>${t('Method','方法')}<select id="method" data-prop="method">${options(Twill.methods.map(k=>[k,k]),d.data.method)}</select></label>${input(t('Path','路径'),'path',d.data.path)}</div>`
    if(env)content+=`<label class="row nameblock"><input type="checkbox" id="enabled" ${d.data.disabled?'':'checked'}>${t('Enable this environment','启用此环境')}</label>`
    content+=`<p>${env?t('Names are case-sensitive. Refer to a variable with {{name}}. Use synthetic, non-secret values only.','变量名区分大小写。用 {{name}} 引用变量。仅填非机密的合成值。'):
      t('Names ignore case. Disabled rows are skipped. Exclude removes an inherited field. Use unbound placeholders like {{ACCESS_TOKEN}} for sensitive headers.','字段名不区分大小写。禁用会跳过该行，排除会移除继承字段。敏感头只能用 {{ACCESS_TOKEN}} 等未绑定占位符。')}</p>
      ${fields.map((f,i)=>`<div class="grid">
        <label>${env?t('Variable','变量'):t('Header','请求头')} ${i+1}<input id="key${i}" data-key="${i}" value="${esc(f.key)}" autocomplete="off" spellcheck="false"></label>
        <label>${t('Value','值')} ${i+1}<textarea id="value${i}" data-value="${i}" spellcheck="false" rows="1" ${f.exclude?'disabled':''}>${esc(f.value)}</textarea></label>
        <label>${t('Mode','模式')} ${i+1}<select id="mode${i}" data-mode="${i}">${options([['set',t('Set','设置')],['disabled',t('Disable','禁用')],...(env?[]:[['exclude',t('Exclude','排除')]])],f.disabled?'disabled':f.exclude?'exclude':'set')}</select></label>
        ${tiny('remove:'+i,t('Remove row','移除行')+' '+(i+1),'trash')}
      </div>`).join('')}
      ${btn('append',env?t('Add variable','添加变量'):t('Add header','添加请求头'),'plus','addline')}
      <details ${d.showBulk?'open':''}><summary>${t('Add multiple rows','批量添加')}</summary>
      <label>${env?t('One NAME=value per line','每行填写 NAME=value'):t('One Header: value per line','每行填写 Header: value')}<textarea id="bulk" spellcheck="false">${esc(d.bulk)}</textarea></label>
      ${btn('bulk',t('Append rows','追加各行'),'plus','')}</details>`
    return content
  }
  function guidance(){
    return `<h3>${t('Start with a request','从请求开始')}</h3>
    <p>${t('Choose a request on the left. Select Collection, Group or Request to edit rules. Use + next to a group to add a request. A new group starts with one request. Expand any preview row to compare values.','在左边选择请求。点击集合、分组或请求编辑规则。分组后的 + 可新增请求，新组自带一个请求。展开预览行可对照各层取值。')}</p>
    <h3>${t('Priority and conflicts','优先级与冲突')}</h3>
    <p>${t('Collection → Group → Request. For the same case-insensitive header, the last enabled row wins, including duplicates within one layer. A disabled row leaves earlier rules in effect. An exclusion blocks earlier values until a later row sets a new value.','集合 → 分组 → 请求。大小写不同的同名头视为同一字段，含同层重复项，最后启用的规则胜出。禁用保留之前的结果。排除会阻断之前的值，后续仍可重新设置。')}</p>
    <p>${t('Click an environment name to edit variables. Lower enabled layers win. Names are case-sensitive. Move Staging above Defaults to see X-Region change. Resolve all missing variables and cycles before exporting a collection.','点击环境名编辑变量。已启用的环境越靠下优先级越高，变量名区分大小写。把 Staging 移到 Defaults 上方，观察 X-Region。导出集合前请修复缺失变量和循环引用。')}</p>
    <h3>${t('Keep a local copy','保存本地副本')}</h3>
    <p>${t('Only use synthetic LXHeaderTwill/1 JSON. Export a sample to learn its structure. The app sends no requests and saves only your chosen language. No scripts, credentials, authentication bindings or actual traffic. Undo holds up to 15 edits in memory. Export before closing.','仅用 LXHeaderTwill/1 合成 JSON。可导出示例了解格式。程序不发请求，仅记住你选择的语言。禁止脚本、凭据、身份绑定或真实流量。内存中可撤销最近 15 次操作，关闭前请导出。')}</p>
    <p>${t('Max 1 MiB per file, 32 groups, 128 requests, 16 environments and 100 rows per layer. Names ≤80, keys ≤96 (variables ≤64), paths ≤256 and values ≤1024 characters. Expansion ≤24 references deep and ≤4096 characters.','文件上限 1 MiB，最多 32 组、128 个请求、16 个环境，每层最多 100 行。名称 80、字段名 96（变量 64）、路径 256、值 1024 字符。引用最多 24 层，展开结果最多 4096 字符。')}</p>`
  }
  function variableList(){
    const {variables}=Twill.inspect(m,group,request)
    return `<p>${t('Layers run from top to bottom. The last enabled definition wins. Click a source to edit it.','按环境从上到下依次应用，最后启用的同名定义胜出。点击来源可编辑。')}</p>`+
      ([...variables.values()].map(v=>`<div class="history"><strong class="break">${esc(v.key)}</strong> ·
        <code>${esc(v.issue?errorText(v.issue,v.detail):v.active?v.value:state('disabled'))}</code>
        ${v.history.map(h=>`<div class="row wrap step">${btn('env:'+h.layer,m.environments[h.layer].name,'env','break')}
        <code class="grow">${esc(h.value)}</code><span class="subtle">${h.disabled?state('disabled'):v.layer===h.layer&&v.index===h.index?t('Selected','已采用'):t('Replaced','已覆盖')}</span></div>`).join('')}</div>`).join('')||t('No variables.','没有变量。'))
  }
  function exportOptions(){
    return `<p>${t('Downloads a new synthetic JSON file. External placeholders stay unbound. Review all values before sharing.','下载新的合成 JSON 文件。外部占位符保持未绑定，分享前请复核全部内容。')}</p>`+
      ['collection','rules'].map((k,i)=>{
        let problem=''
        try{Twill.pack(m,k)}catch(e){problem=errorText(e.code,e.detail)}
        return `<button class="choice" data-act="download:${k}" ${problem?'disabled':''}>
          <span class="glyph">${icon(i?'layers':'box',22)}</span>
          <span class="grow"><strong>${i?t('Shared rules only','仅共享规则'):t('Collection copy','集合副本')}</strong>
          <span class="subtle">${i?t('Collection, group rules and environments. No requests or local overrides.','包括集合与分组规则、环境，不含请求或本地覆盖。'):t('All requests, original layers and final headers for every request.','所有请求、原始层级和每条请求最终生效的请求头。')}</span></span>${icon('export',20)}</button>
          ${problem?`<div class="warn">${esc(problem)}</div>`:''}`
      }).join('')
  }
  function draw(){
    const d=draft
    const titles={env:t('Environment variables','环境变量'),group:t('Group rules','分组规则'),collection:t('Collection rules','集合规则'),
      request:t('Request rules','请求规则'),new:t('New collection','新建集合'),help:t('How to use','使用帮助'),export:t('Export JSON','导出 JSON'),
      variables:t('Variable priority','变量优先级'),import:t('Import JSON','导入 JSON')}
    const importing=d.type==='import',editing=!!d.data
    let content
    if(editing)content=editor(d)
    else if(d.type==='help')content=guidance()
    else if(d.type==='variables')content=variableList()
    else if(d.type==='export')content=exportOptions()
    else content=`<p>${t('Choose a synthetic LXHeaderTwill/1 JSON file up to 1 MiB. Never load private collections or secrets. Export the sample for a template.','选择不超过 1 MiB 的 LXHeaderTwill/1 合成 JSON 文件。禁止载入私有集合和密钥。可先导出示例作为模板。')}</p>
      <p>${t('A collection replaces the workspace. Rules replace shared headers and environments, update groups with matching names and add missing groups. Existing requests and unmatched groups stay intact. Undo can restore your work.','导入集合会替换工作区。导入规则会替换公共请求头、环境和同名组规则，补建缺少的分组。原请求及未匹配分组保留，可撤销恢复。')}</p>`
    const removable=!d.adding&&((d.type==='group'&&m.groups.length>1)||(d.type==='request'&&m.groups[group].requests.length>1)||d.type==='env')
    modal.innerHTML=`<div class="row dialogbar wrap"><h2 class="grow" id="dialogTitle">${titles[d.type]}</h2>${languages(true)}${tiny('close',t('Close','关闭'),'cross')}</div>
      <div class="content">${content}</div>
      <div id="err" role="alert" tabindex="-1" class="warn" ${d.err?'':'hidden'}>${d.err?esc(errorText(d.err.code,d.err.detail)):''}</div>
      <div class="actions row wrap">
        ${removable?btn('delete',t('Delete','删除'),'trash','flat danger'):''}<div class="grow"></div>
        ${btn('close',editing||importing?t('Cancel','取消'):t('Close','关闭'),null,'')}
        ${editing?btn('save',d.type==='new'?t('Create','创建'):t('Apply','应用'),'check','primary'):importing?btn('choose',busy?t('Reading…','正在读取…'):t('Choose file','选择文件'),'import','primary',busy?'disabled':''):''}
      </div>`
    const details=modal.querySelector('details')
    if(details)details.ontoggle=()=>{if(details.isConnected)d.showBulk=details.open}
  }
  function fields(){return draft.type==='env'?draft.data.variables:draft.data.headers}
  modal.addEventListener('input',e=>{
    const target=e.target,{prop,key,value,mode}=target.dataset
    if(prop)draft.data[prop]=target.value
    else if(target.id==='bulk')draft.bulk=target.value
    else if(target.id==='enabled')draft.data.disabled=!target.checked
    else if(key!=null)fields()[key].key=target.value
    else if(value!=null)fields()[value].value=target.value
    else if(mode!=null){
      const f=fields()[mode]
      f.disabled=target.value==='disabled'
      if(draft.type!=='env'){
        f.exclude=target.value==='exclude'
        $('#value'+mode).disabled=f.exclude
      }
    }
  })
  modal.addEventListener('paste',e=>{
    if(e.target.tagName==='INPUT' && /[\r\n]/.test(e.clipboardData.getData('text'))){
      e.preventDefault();dialogError({code:'control'})
    }
  })
  modal.addEventListener('cancel',e=>{e.preventDefault();hide()})
  function switchLanguage(choice){
    lang=choice==='zh'?'zh-CN':'en'
    const position=modal.scrollTop,scroll=window.scrollY
    render()
    if(draft){draw();modal.scrollTop=position}
    window.scrollTo(0,scroll)
    focus('lang:'+choice,draft?modal:root)
    if(!notice.hidden)notice.textContent=hint(feedback,feedbackDetail)
    try {localStorage.setItem(pref,lang)}catch{if(!draft)toast('storage')}
  }
  function commit(data,g=group,r=request,msg='saved',isSample=false){
    Twill.validate(data)
    undo.push({m,group,request,filter,expanded,sampleMode})
    if(undo.length>15)undo.shift()
    m=data;group=g;request=r;filter='all';expanded=-1;sampleMode=isSample
    if(draft)hide()
    render()
    toast(msg)
  }
  function layer(type,i,record,adding=false,extra=null){
    const data=structuredClone(record)
    if(extra)data.headers.push(extra)
    open({type,i,data,adding,focusRow:extra?data.headers.length-1:null})
  }
  function save(remove=false){
    const {type,data,i,adding}=draft
    if(type==='new'){
      data.groups[0].name=t('Group 1','分组 1')
      data.groups[0].requests[0].name=t('Request 1','请求 1')
      commit(data,0,0);return
    }
    if(draft.bulk.trim()&&!remove)throw {code:'bulk'}
    const out=structuredClone(m),copy=structuredClone(data)
    for(const h of copy.headers||[]) if(h.exclude)h.value=''
    let g=group,r=request
    if(type==='collection'){
      out.name=copy.name
      out.headers=copy.headers
    }else if(type==='group'){
      if(remove){out.groups.splice(i,1);g=0;r=0}
      else {
        if(adding){g=i;r=0;copy.requests[0].name=t('Request 1','请求 1')}
        out.groups[i]=copy
      }
    }else if(type==='request'){
      if(remove){out.groups[g].requests.splice(i,1);r=0}
      else {g=draft.target??g;out.groups[g].requests[i]=copy;r=i}
    }else if(type==='env'){
      if(remove)out.environments.splice(i,1)
      else out.environments[i]=copy
    }
    commit(out,g,r)
  }
  function dispatch(action){
    const [op,arg,index]=action.split(':'),i=Number(arg),j=Number(index)
    if(op==='lang'){switchLanguage(arg);return}
    if(op==='close'){hide();return}
    if(op==='undo' && undo.length){
      const a=undo.pop()
      ;({m,group,request,filter,expanded,sampleMode}=a)
      render();toast('undone');return
    }
    if(op==='new'){open({type:'new',data:{...Twill.blank(),name:t('Untitled','未命名')}});return}
    if(op==='sample'){commit(Twill.sample(),0,0,'saved',true);return}
    if(['import','export','help','variables'].includes(op)){open({type:op});return}
    if(op==='choose'){file.value='';file.click();return}
    if(op==='download'){
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([Twill.pack(m,arg)],{type:'application/json'}))
      link.download='LXHeaderTwill-'+arg+'.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      hide();toast('done');return
    }
    if(op==='select'){group=i;request=j;filter='all';expanded=-1;render();return}
    if(op==='filter'){filter=arg;expanded=-1;render();return}
    if(op==='trace'){expanded=expanded===i?-1:i;render();return}
    if(op==='layer'){layer(['collection','group','request'][i],[0,group,request][i],tiers()[i]);return}
    if(op==='group'){layer('group',i,m.groups[i]);return}
    if(op==='env'){
      if(draft)hide()
      layer('env',i,m.environments[i]);return
    }
    if(op==='newGroup'){layer('group',m.groups.length,{name:'',headers:[],requests:[Twill.request('Request 1')]},true);return}
    if(op==='newReq'){
      layer('request',m.groups[i].requests.length,Twill.request(''),true)
      draft.target=i;return
    }
    if(op==='newEnv'){layer('env',m.environments.length,{name:'',disabled:false,variables:[Twill.variable('')]},true);return}
    if(['add','override','exclude'].includes(op)){
      const row=Twill.inspect(m,group,request).rows[expanded]
      const extra=op==='add'?Twill.field(''):Twill.field(row.key,op==='exclude'?'':row.raw,false,op==='exclude')
      layer('request',request,current(),false,extra);return
    }
    if(['up','down','toggle'].includes(op)){
      const result=structuredClone(m),list=result.environments
      if(op==='toggle')list[i].disabled=!list[i].disabled
      else {
        const k=i+(op==='up'?-1:1)
        ;[list[i],list[k]]=[list[k],list[i]]
      }
      commit(result);return
    }
    if(op==='append'||op==='bulk'||op==='remove'){
      const list=fields(),env=draft.type==='env'
      if(op==='remove')list.splice(i,1)
      else if(op==='append')list.push(env?Twill.variable(''):Twill.field(''))
      else {list.push(...Twill.bulk(draft.bulk,env));draft.bulk='';draft.showBulk=false}
      draft.err=null
      draw()
      if(op==='remove')focus('append',modal)
      else $('#key'+(list.length-1)).focus()
      return
    }
    if(op==='save'||op==='delete')save(op==='delete')
  }
  document.addEventListener('click',e=>{
    const target=e.target.closest('[data-act]'),row=e.target.closest('[data-row]')
    const action=target?.dataset.act || (row?'trace:'+row.dataset.row:'')
    if(!action || target?.disabled || (row&&!target&&!getSelection().isCollapsed))return
    const origin=previous
    try{
      dispatch(action)
      if(!draft){
        const restore=['save','delete','close','download'].includes(action)?origin:action
        if(restore)focus(restore,root)
        if(document.activeElement===document.body)$('h1').parentElement.closest('#work').focus({preventScroll:true})
      }
    }catch(e){if(draft)dialogError(e);else toast(e.code,e.detail)}
  })
  file.addEventListener('change',async()=>{
    const f=file.files[0],source=draft
    if(!f||!source||busy)return
    busy=true;draw()
    try{
      if(f.size>Twill.maxBytes)throw {code:'limit'}
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
      if(draft!==source)return
      commit(Twill.unpack(raw,m,t('Request 1','请求 1')),0,0,'imported')
    }catch(e){
      if(draft===source){
        busy=false;draw();dialogError(e.code?e:{code:'io'})
      }
    }finally{busy=false;file.value=''}
  })
  render()
})()
