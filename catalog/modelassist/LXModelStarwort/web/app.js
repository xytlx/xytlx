'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const key='LXModelStarwort.lang';
  let lang='en';
  try {if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'} catch {}
  const t=(en,cn)=>lang==='en'?en:cn;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths={
    lock:'M6 10h12v10H6z M8 10V7a4 4 0 0 1 8 0v3 M12 14v2',
    help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2 M12 17v.2',
    add:'M12 5v14M5 12h14',minus:'M5 12h14',
    copy:'M8 8h12v13H8z M4 16H3V3h12v1',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    up:'M12 16V3M6 9l6-6 6 6M4 15v5h16v-5',
    down:'M12 3v13M6 10l6 6 6-6M4 15v5h16v-5',
    sample:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
    tune:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h5m4 0h9M8 4h4v4H8zM14 10h4v4h-4zM8 16h4v4H8z',
    formula:'M19 4H5l8 8-8 8h14',
    chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
    layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    stack:'M3 4h18v6H3zM3 14h18v6H3zM7 7h1m-1 10h1',
    within:'M4 12l5 5L20 6',edge:'M4 9h16M4 15h16',
    uncertain:'M12 4v10M12 19v1',over:'M6 6l12 12M18 6 6 18',
    arrow:'M7 10l5 5 5-5'
  };
  const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
  const label=(k,v)=>icon(k)+'<span>'+v+'</span>';
  const modeNames=()=>({gpu:t('Dedicated GPU','独显'),cpu:t('CPU only','仅 CPU'),unified:t('Unified memory','统一内存'),split:t('GPU + CPU split','GPU 与 CPU 拆分')});
  const poolName=k=>({gpu:t('GPU memory','显存'),cpu:t('CPU memory','系统内存'),unified:t('Unified memory','统一内存')})[k];
  function blank() {
    return {name:'',unit:'GiB',mode:'gpu',weightKind:'size',cacheKind:'rate',source:'manual'};
  }
  function unpack(c,source='import') {
    const {weights:w,cache:k,cpu,...rest}=c;
    return {...rest,source,weightKind:'bytes' in w?'bytes':'size' in w?'size':'params',
      weightBytes:w.bytes,size:w.size,parameters:w.parameters,bits:w.bits,
      cacheKind:'bytesPerToken' in k?'rate':'measured',bytesPerToken:k.bytesPerToken,
      measuredBytes:k.measuredBytes,tokens:k.tokens,measuredSessions:k.sessions,
      cpuBudget:cpu?.budget,cpuFixed:cpu?.fixed,cpuReserve:cpu?.reserve,
      weightPercent:cpu?.weightPercent,cachePercent:cpu?.cachePercent};
  }
  function examples() {
    const base={mode:'gpu',unit:'GiB',budget:16,fixed:1,reserve:1.5,
      cache:{bytesPerToken:196608},context:8192,sessions:2,uncertainty:5};
    return [
      {...base,name:'Cedar 8B · Q6',weights:{size:6.25}},
      {...base,name:'Willow 14B · Q6',weights:{parameters:14000000000,bits:6.5},uncertainty:8},
      {...base,name:'Spruce 24B · Q5',weights:{bytes:16106127360},cache:{bytesPerToken:262144}}
    ].map(c=>unpack(c,'example'));
  }
  let drafts=examples(), index=0,dirty=false,busy=false;
  const d=()=>drafts[index];
  const read=v=>typeof v==='number'?v:/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v??'')?Number(v):NaN;
  function pack(c) {
    const n=k=>read(c[k]);
    const p={name:c.name,unit:c.unit,mode:c.mode,budget:n('budget'),fixed:n('fixed'),reserve:n('reserve'),
      context:n('context'),sessions:n('sessions'),uncertainty:n('uncertainty'),
      weights:c.weightKind==='params'?{parameters:n('parameters'),bits:n('bits')}:
        c.weightKind==='bytes'?{bytes:n('weightBytes')}:{size:n('size')},
      cache:c.cacheKind==='rate'?{bytesPerToken:n('bytesPerToken')}:
        {measuredBytes:n('measuredBytes'),tokens:n('tokens'),sessions:n('measuredSessions')}};
    if(c.mode==='split') p.cpu={budget:n('cpuBudget'),fixed:n('cpuFixed'),reserve:n('cpuReserve'),
      weightPercent:n('weightPercent'),cachePercent:n('cachePercent')};
    return p;
  }
  const format=n=>n.toLocaleString('en-US',{maximumFractionDigits:3});
  function amount(n,unit) {
    const v=Math.abs(n)/Starwort.units[unit];
    return v>0&&v<0.01?'<0.01':v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  }
  const signed=(n,u)=>(n<0?'−':n>0?'+':'')+esc(amount(n,u));
  const status=k=>`<span class="badge ${k}">${icon(k)}${({
    within:t('Within budget','预算内'),over:t('Over budget','超出预算'),
    uncertain:t('At risk','可能超限'),edge:t('At limit','恰好用尽')})[k]}</span>`;
  const fields=()=>({
    name:t('Scenario name','方案名称'),mode:t('Memory type','内存类型'),unit:t('Unit','单位'),
    budget:t('Available','可用空间'),fixed:t('Fixed cost','固定开销'),reserve:t('Reserve','安全预留'),
    context:t('Context per session','每路上下文'),sessions:t('Parallel sessions','并发路数'),
    weightKind:t('Model weights','模型权重'),size:t('Weight size','权重大小'),weightBytes:t('Weight bytes','权重字节数'),
    parameters:t('Parameters','参数总数'),bits:t('Effective bits','有效位宽'),
    cacheKind:t('KV cache','KV 缓存'),bytesPerToken:t('Bytes per token','每词元字节数'),
    measuredBytes:t('Cache bytes','缓存总字节'),tokens:t('Tokens / session','每路词元数'),
    measuredSessions:t('Sessions','实测路数'),uncertainty:t('Uncertainty','浮动比例'),
    cpuBudget:t('Available','可用空间'),cpuFixed:t('Fixed cost','固定开销'),cpuReserve:t('Reserve','安全预留'),
    weightPercent:t('Weights on CPU','CPU 权重占比'),cachePercent:t('Cache on CPU','CPU 缓存占比')
  });
  function field(k,suffix='',hidden=false){
    return `<label class="field"><span${hidden?' class="sr"':''}>${fields()[k]}</span><span class="control">
      <input id="${k}" data-key="${k}" value="${esc(d()[k]??'')}" autocomplete="off" ${k==='name'?'maxlength="128"':'inputmode="decimal" maxlength="28"'}>${suffix?`<small>${suffix}</small>`:''}</span></label>`;
  }
  function select(k,options,hidden=false){
    return `<label class="field"><span${hidden?' class="sr"':''}>${fields()[k]}</span>
      <select id="${k}" data-key="${k}">${Object.entries(options).map(([v,name])=>
        `<option value="${v}" ${d()[k]===v?'selected':''}>${name}</option>`).join('')}</select></label>`;
  }
  const grid=(...items)=>`<div class="grid g${items.length}">${items.join('')}</div>`;
  const caption=(k,title)=>`<h3>${label(k,title)}</h3>`;
  function editor(){
    const c=d(), split=c.mode==='split';
    const w=select('weightKind',{size:t('Known size','已知大小'),bytes:t('Exact bytes','实际字节'),params:t('Parameters × bits','参数量 × 位宽')},true);
    const k=select('cacheKind',{rate:t('Per token','按词元'),measured:t('Measured total','实测总量')},true);
    $('inputs').innerHTML=field('name')+
      grid(select('mode',modeNames()),select('unit',{GiB:'GiB',GB:'GB'}))+
      caption('chip',(split?poolName('gpu'):poolName(c.mode))+' · '+c.unit)+
      grid(field('budget'),field('fixed'),field('reserve'))+
      (split?caption('chip',poolName('cpu')+' · '+c.unit)+
        grid(field('cpuBudget'),field('cpuFixed'),field('cpuReserve'))+
        grid(field('weightPercent','%'),field('cachePercent','%'))+
        `<p>${t('Remaining shares go to the GPU.','剩余比例分配给 GPU。')}</p>`:'')+
      caption('layers',fields().weightKind)+
      (c.weightKind==='params'?w+grid(field('parameters'),field('bits')):
       grid(w,c.weightKind==='bytes'?field('weightBytes','B',true):field('size',c.unit,true)))+
      caption('stack',fields().cacheKind)+
      (c.cacheKind==='rate'?grid(k,field('bytesPerToken',t('B/token','B/词元'),true)):
        k+field('measuredBytes','B')+grid(field('tokens'),field('measuredSessions')))+
      `<div class="stress">${field('uncertainty','± %')}<p>${t('Vary weights and cache together. Use 0 for a fixed estimate.','权重与缓存同步浮动。填 0 可按固定值试算。')}</p></div>
       <div id="issue" role="status"></div>`;
    $('adjust').innerHTML=`<div class="scope">
      <div class="row"><label for="range">${fields().context}</label>${field('context',t('tokens','词元'),true)}</div>
      <input type="range" id="range" min="1" max="32768" step="1">
      <div class="row ends" aria-hidden="true"><span>1</span><span id="end"></span></div></div>
      <div class="parallel"><label for="sessions">${fields().sessions}</label>
      <div class="step"><button id="less" aria-label="${t('One fewer session','减少一路')}">${icon('minus')}</button>
      <input data-key="sessions" id="sessions" value="${esc(c.sessions??'')}" maxlength="10" inputmode="numeric" autocomplete="off">
      <button id="more" aria-label="${t('One more session','增加一路')}">${icon('add')}</button></div></div>`;
    $('range').oninput=e=>{$('context').value=e.target.value; edit($('context'),true)};
    for(const [id,inc] of [['less',-1],['more',1]]) $(id).onclick=()=>{
      const n=read(c.sessions);
      $('sessions').value=Number.isInteger(n)?Math.min(4096,Math.max(1,n+inc)):1;
      edit($('sessions'));
    };
  }
  function meter(p,u) {
    const a=p.nominal,cap=p.budgetBytes,span=Math.max(cap,a.plannedBytes);
    const segments=[
      ['weight',t('Weights','权重'),a.weightBytes],
      ['cache',t('KV cache','KV 缓存'),a.cacheBytes],
      ['fixed',t('Fixed','固定开销'),p.fixedBytes],
      ['reserve',t('Reserve','安全预留'),p.reserveBytes],
      ['free',t('Free','空余'),Math.max(0,a.remainingBytes)]
    ];
    const blocks=segments.map(([k,title,n])=>`<i class="${k}" style="width:${100*n/span}%" title="${title} · ${format(n)} B"></i>`).join('');
    const gap=a.remainingBytes<0;
    const legend=segments.slice(0,4).map(([k,title,n])=>`<div><span><i class="${k}"></i>${title}</span><b>${esc(amount(n,u))} <small>${u}</small></b></div>`).join('');
    const marks=Array.from({length:5},(_,i)=>`<span>${format(span/Starwort.units[u]*i/4)}</span>`).join('');
    return `<div class="pool">
      <div class="row capacity"><span>${poolName(p.pool)}</span><span>${t('Planned','计划占用')} <b>${esc(amount(a.plannedBytes,u))} / ${esc(amount(cap,u))} ${u}</b></span></div>
      <div class="bar" aria-hidden="true">${blocks}${gap?`<i class="gap" style="width:${100*a.shortfallBytes/span}%"></i>`:''}</div>
      <div class="ticks" aria-hidden="true">${marks}</div>
      <div class="legend">${legend}<div class="${gap?'lost':'left'}"><span><i></i>${gap?t('Over by','超量'):t('Free','空余')}</span><b>${esc(amount(a.remainingBytes,u))} <small>${u}</small></b></div></div>
    </div>`;
  }
  function equation(c,r) {
    const w=c.weights,k=c.cache,u=c.unit;
    const weight=w.parameters?`${format(w.parameters)} × ${w.bits} ÷ 8`:w.size?`${w.size} × ${format(Starwort.units[u])}`:format(w.bytes);
    const rate=k.measuredBytes?`${format(k.measuredBytes)} ÷ (${format(k.tokens)} × ${k.sessions})`:k.bytesPerToken;
    return `<p>${t('Weights','权重')} = ${weight} = ${format(r.weightBytes)} B</p>
      <p>${t('KV cache','KV 缓存')} = (${rate}) × ${format(c.context)} × ${c.sessions} ≈ ${format(r.bytesPerToken*c.context*c.sessions)} B</p>`+
      r.pools.map(p=>`<p>${poolName(p.pool)} · ${t('Available − weights − cache − fixed − reserve','可用 − 权重 − 缓存 − 固定 − 预留')}<br>${[p.budgetBytes,p.nominal.weightBytes,p.nominal.cacheBytes,p.fixedBytes,p.reserveBytes].map(v=>format(v/Starwort.units[u])).join(' − ')} ≈ ${format(p.nominal.remainingBytes/Starwort.units[u])} ${u}</p>`).join('')+
      `<p>${t('Maximum per session = floor((available − weights − fixed − reserve) ÷ (cache bytes per token × sessions)). The tightest pool sets the limit.','每路上限 = 向下取整（（可用 − 权重 − 固定 − 预留）÷（每词元缓存 × 并发路数））。取所有内存池中最低上限。')}</p>
        <p>±${c.uncertainty}% · ${t('Context limit range','上下文上限范围')} ${format(r.maxContextLow)} – ${format(r.maxContextHigh)} ${t('tokens','词元')}</p>`;
  }
  function reading(c,r) {
    const u=c.unit,negative=r.remainingBytes<0;
    return `<div class="row titleline"><strong>${esc(c.name)} <small>${d().source==='example'?t('Example','示例'):d().source==='edited'?t('Edited example','已改示例'):''}</small></strong>${status(r.status)}</div>
      <div class="metrics"><div><span>${negative?t('Shortfall','缺口'):t('Headroom','剩余空间')}</span>
        <div class="big ${negative?'lost':''}">${esc(amount(r.remainingBytes,u))} <small>${u}</small></div>
        <span class="band">±${c.uncertainty}% · ${signed(r.remainingLowBytes,u)} … ${signed(r.remainingHighBytes,u)} ${u}</span></div>
        <div class="maximum"><span>${t('Max context / session','每路最大上下文')}</span>
        <div class="big">${format(r.maxContext)} <small>${t('tokens','词元')}</small></div>
        <span class="band">${t('Conservative limit','保守上限')} · ${format(r.maxContextLow)}</span></div>
      </div>${r.pools.map(p=>meter(p,u)).join('')}`;
  }
  function row(c,r,i) {
    let usage='',text='',state='';
    if(r) {
      const p=r.pools.find(p=>p.pool===r.limitingPool);
      const ratio=p.nominal.plannedBytes/p.budgetBytes;
      usage=`<span class="usage"><span class="mini ${r.status}"><i style="width:${Math.min(100,ratio*100)}%"></i></span>
        <span>${format(Math.round(ratio*100))}%</span></span>`;
      text=signed(r.remainingBytes,c.unit)+' '+c.unit;
      state=status(r.status);
    }
    const source=c.source==='example'?t('Example','示例'):c.source==='edited'?t('Edited example','已改示例'):
      c.source==='import'?t('Imported','导入'):t('Manual','自填');
    return `<button class="item" data-row="${i}" aria-pressed="${i===index}">
      <span class="ident"><span class="mark"></span><span><b>${esc(c.name||t('New scenario','新方案'))}</b><small>${source} · ${modeNames()[c.mode]}${r?' · '+format(r.context)+' × '+r.sessions:''}</small></span></span>
      ${r?usage+`<b class="balance ${r.remainingBytes<0?'red':''}">${text}</b>${state}`:`<span class="pending">${t('Check inputs','请检查输入')}</span>`}</button>`;
  }
  function refresh(){
    const c=d();
    const context=read(c.context);
    const slider=$('range');
    slider.max=c.rangeMax||(Number.isInteger(context)&&context>32768?Math.min(Starwort.MAX,2**Math.ceil(Math.log2(context))):32768);
    slider.value=Number.isFinite(context)?context:1;
    slider.style.setProperty('--pos',100*slider.value/slider.max+'%');
    $('end').textContent=format(+slider.max);
    $('less').disabled=read(c.sessions)===1;
    $('more').disabled=read(c.sessions)===4096;
    let problem='';
    const results=drafts.map((item,i)=>{
      try{return Starwort.compare({cases:[pack(item)]},lang).results[0]}
      catch(e){if(i===index) problem=e.message;return null}
    });
    const r=results[index];
    $('list').innerHTML=drafts.map((item,i)=>row(item,results[i],i)).join('');
    $('export').disabled=results.includes(null)||busy;
    $('duplicate').disabled=$('new').disabled=drafts.length>=32;
    const path=problem.split(' — ')[0].replace(/^input\.cases\[0\]\.?/,'');
    const id=({'weights.bytes':'weightBytes','cache.sessions':'measuredSessions','cpu.budget':'cpuBudget',
      'cpu.fixed':'cpuFixed','cpu.reserve':'cpuReserve'})[path]||path.split('.').pop();
    const invalid=Array.from(document.querySelectorAll('[data-key]')).filter(el=>{
      const bad=el.id===id||!el.value.trim();
      if(bad) el.setAttribute('aria-invalid','true');else el.removeAttribute('aria-invalid');
      return bad;
    });
    const empty=invalid.some(el=>!el.value.trim());
    const feedback=empty?t('Fill every highlighted field. Enter 0 for no fixed cost, reserve or uncertainty.','请补全标记的项目。无固定开销、预留或浮动时填 0。'):
      fields()[id]+' · '+problem.split(' — ').pop();
    $('issue').textContent=r?(results.includes(null)?t('Complete the other scenarios before exporting.','请补全其余方案再导出。'):''):feedback;
    $('reading').innerHTML=r?reading(c,r):
      `<div class="empty">${icon('tune')}<h2>${t('Complete this scenario','补全当前方案')}</h2><p>${esc(feedback)}</p></div>`;
    $('formula').hidden=!r;
    $('equation').innerHTML=r?equation(pack(c),r):'';
    $('remove').disabled=drafts.length===1&&!dirty&&c.source==='manual';
  }
  function render(){
    document.documentElement.lang=lang;
    const title=t('Memory planner','本地模型内存试算');
    document.title='LXModelStarwort · '+title;
    document.querySelector('h1').textContent=title;
    $('offline').innerHTML=label('lock',t('Offline','离线'));
    $('help').innerHTML=label('help',t('Guide','指南'));
    for(const b of ['en','zh']) $(b).setAttribute('aria-pressed',String(lang.startsWith(b)));
    $('example').innerHTML=label('sample',t('Load example','载入示例'));
    $('import').innerHTML=label('up',t('Import','导入'));
    $('export').innerHTML=label('down',t('Export JSON','导出 JSON'));
    $('math').innerHTML=icon('formula')+t('Show calculations','查看算式')+icon('arrow');
    $('listTitle').textContent=t('Scenarios','候选方案')+'  ('+drafts.length+')';
    $('editTitle').innerHTML=label('tune',t('Scenario inputs','方案参数'));
    $('new').innerHTML=label('add',t('New scenario','新建方案'));
    $('duplicate').innerHTML=label('copy',t('Duplicate','复制方案'));
    $('remove').innerHTML=icon('trash');
    $('remove').title=t('Remove scenario','移除方案');
    $('remove').setAttribute('aria-label',$('remove').title);
    document.querySelector('footer').textContent=t(
      'Estimates only. No hardware scan or model loading. Export your work before closing.',
      '仅供估算。不会检测设备或加载模型。关闭前请导出方案。');
    editor();refresh();
  }
  function edit(el,fromSlider=false) {
    if(el.id==='context')d().rangeMax=fromSlider?Number($('range').max):0;
    d()[el.dataset.key]=el.value;
    if(d().source==='example') d().source='edited';
    $('notice').textContent='';
    dirty=true;
    if(el.tagName==='SELECT') {const id=el.id;editor();$(id).focus({preventScroll:true})}
    refresh();
  }
  document.addEventListener('input',e=>{if(e.target.dataset.key)edit(e.target)});
  $('list').onclick=e=>{
    const target=e.target.closest('[data-row]');
    if(!target)return;
    index=Number(target.dataset.row);render();
    document.querySelector('[data-row="'+index+'"]').focus({preventScroll:true});
  };
  const dialog=document.querySelector('dialog');
  function ask(title,body,action,yes){
    $('dialogTitle').textContent=title;
    $('detail').innerHTML=body;
    $('cancel').hidden=!action;
    $('cancel').textContent=t('Cancel','取消');
    $('cancel').onclick=()=>dialog.close();
    $('confirm').textContent=yes||t('Close','关闭');
    $('confirm').onclick=()=>{dialog.close();if(action) action()};
    dialog.showModal();
  }
  $('help').onclick=()=>ask(t('Plan a run','试算一次运行'),t(
    '<p>Change context or parallel sessions to try the built-in examples. Use New scenario for your own values. Duplicate a scenario to compare a change.</p><p>Choose GiB (1,073,741,824 bytes) or GB (1,000,000,000 bytes). Changing units reinterprets the numbers. Enter currently available space, fixed runtime cost and a reserve to keep free. Use 0 only for costs you intend to exclude.</p><p>Choose a single pool or a split. For a split enter both budgets and the CPU percentages of weights and KV separately. The rest goes to the GPU. The displayed balance and comparison bar use the pool with the least space left.</p><p>Enter total weight size, exact bytes or full parameter count and effective bits. Use cache bytes per token, or a measured cache-only total across equal sessions. It scales linearly without sharing. Weights count once.</p><p>Uncertainty varies weights and cache together. The conservative token limit uses the highest cost. At risk means the range crosses the budget. Max context is per session, capped at 2,147,483,647. Model limits and allocation spikes still apply.</p><p>Export saves inputs, assumptions and results. Import reloads inputs only. Up to 32 scenarios. Only your language choice is remembered.</p>',
    '<p>调整上下文或并发路数即可试用示例。点“新建方案”填写自己的数值，点“复制方案”可对照一项改动。</p><p>1 GiB 为 1,073,741,824 字节，1 GB 为 1,000,000,000 字节。切换单位会按新单位解读原数值。请填当前可用空间、运行时固定开销和安全预留。确定不计入的项目才填 0。</p><p>独显、仅 CPU 和统一内存都使用单个内存池。拆分时分别填写两个池的预算，以及 CPU 承担的权重和缓存百分比，余下归 GPU。主余量和比较条取剩余空间最少的池。</p><p>权重可填大小、实际字节或完整参数个数与有效位宽。缓存可填每词元字节，或填写等长并发时单独测得的缓存总量并换算。各路缓存按线性累加，权重只计一次。</p><p>权重与缓存同步浮动，保守上限按最高开销计算。“可能超限”表示浮动区间跨过预算。每路最多计算到 2,147,483,647 个词元。模型限制和分配峰值仍会影响实际运行。</p><p>导出文件包含输入、假设和结果。导入只取输入并重新计算。最多 32 个方案。仅记住语言偏好。</p>'));
  for(const id of ['en','zh']) $(id).onclick=()=>{
    lang=id==='en'?'en':'zh-CN';
    $('notice').textContent='';
    try{localStorage.setItem(key,lang)}catch{
      $('notice').textContent=t('Language changed for this session only.','语言切换仅本次有效。');
    }
    render();
  };
  function add(c){
    if(drafts.length>=32)return;
    index=drafts.push(c)-1;dirty=true;
    $('notice').textContent='';render();$('name').focus();$('name').select();
  }
  $('new').onclick=()=>{
    if(!dirty&&drafts.every(c=>c.source==='example'))drafts=[];
    add(blank());
  };
  $('duplicate').onclick=()=>add({...d(),name:[...d().name].slice(0,60).join('')+' (2)'});
  $('remove').onclick=()=>ask(t('Remove this scenario?','移除当前方案？'),
    `<p>${esc(d().name)} · ${t('Unexported values will be lost.','未导出的内容将丢失。')}</p>`,()=>{
      drafts.splice(index,1);
      if(!drafts.length)drafts.push(blank());
      index=Math.min(index,drafts.length-1);dirty=true;
      $('notice').textContent='';render();
    },t('Remove','移除'));
  function replace(items,imported) {
    const apply=()=>{
      drafts=items;index=0;dirty=imported;
      $('notice').textContent=imported?t('Imported and recalculated.','已导入并重新计算。'):'';
      render();
    };
    if(dirty||imported)ask(t('Replace all scenarios?','替换全部方案？'),
      `<p>${t('Cancel and export first to keep your work.','若需保留原有工作，请取消并先导出。')}</p>`,
      apply,t('Replace','替换'));
    else apply();
  }
  $('example').onclick=()=>replace(examples(),false);
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    if(!file||busy)return;
    $('file').value='';busy=true;$('import').disabled=true;
    $('notice').textContent=t('Reading inputs…','正在读取输入…');
    try{
      if(file.size>524288)throw Error();
      const data=JSON.parse(await file.text());
      Starwort.compare({cases:data.cases},lang);
      const items=data.cases.map((c,i)=>unpack(c,['example','edited'].includes(data.sources?.[i])?data.sources[i]:'import'));
      $('notice').textContent='';
      replace(items,true);
    }catch {
      $('notice').textContent=t('Import failed. Choose a valid exported JSON or a cases batch up to 512 KiB. Existing inputs are unchanged.',
        '导入失败。请选择不超过 512 KiB 的有效导出文件或包含 cases 的 JSON。原输入已保留。');
    }finally{busy=false;$('import').disabled=false;refresh()}
  };
  $('export').onclick=()=>{
    const batch={cases:drafts.map(pack)};
    const report={...batch,sources:drafts.map(c=>c.source),...Starwort.compare(batch,lang)};
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
    a.download='LXModelStarwort.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    $('notice').textContent=t('Export requested. Check your downloads for LXModelStarwort.json.','已发起导出。请在下载目录查看 LXModelStarwort.json。');
  };
  render();
})();
