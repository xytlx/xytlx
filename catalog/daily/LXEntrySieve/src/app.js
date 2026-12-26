(() => {
  const $ = s=>document.querySelector(s);
  const main=$('main'), dialog=$('dialog');
  const key='LXEntrySieve.lang';
  let lang='en';
  try { if (localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
  const t = (k,n)=>messages[lang][k].replace('{n}',String(n));
  const esc = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths={
    shield:'M12 2 3.5 6v5q0 7 8.5 11 8.5-4 8.5-11V6Z M8 12l3 3 5-6',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2.2q-2 1-2 2.8 M12 17v.2',
    reset:'M3 10a9 9 0 1 1 2 8 M3 4v6h6',
    add:'M12 3v12M7 8l5-5 5 5M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5',
    file:'M6 2h8l5 5v15H5V2Z M14 2v6h5 M8 12h8M8 16h8 M11 12v4',
    match:'M5 16H3V3h13v2 M8 8h13v13H8Z',
    refund:'M9 4 3 10l6 6M3 10h11a6 6 0 0 1 6 6v4',
    transfer:'M3 7h17l-4-4M21 17H4l4 4',
    ready:'M4 12l5 5L20 6',
    issue:'M12 3 2 21h20ZM12 10v4M12 17v.3',
    next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7',
    close:'M6 6l12 12M18 6 6 18',
    map:'M3 7h5m4 0h9M3 17h9m4 0h5 M12 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M16 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    export:'M3 16v5h18v-5M12 3v13m-5-5 5 5 5-5',
    in:'M18 6 6 18m0-10v10h10',out:'M6 18 18 6M8 6h10v10',
    trash:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7M14 10v7',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 11v6 M12 7v.2',
    sum:'M18 4H6l7 8-7 8h12',
    folder:'M2 6V4h7l3 3h10v13H2Z',
    sheet:'M3 4h18v16H3Z M3 10h18 M9 10v10 M3 15h18'
  };
  const icon=k=>`<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  const fmt = (n,sign=false)=>(sign && n>0n?'+':'')+Ledger.money(n).replace('-','−')
    .replace(/\B(?=(\d{3})+\.)/g,',');
  const check = b=>b?'checked':'';
  const disable = b=>b?'disabled':'';
  const pageSize=40;
  let sources=[], rows=[], fresh=[], page=0, filter='all', demo=false, sequence=0;
  let selection=new Set(), shown=[], lastError=null, busy=false, notice='', modal=null;
  const filters={all:'all',match:'matches',transfer:'transfers',refund:'refunds',issue:'issues',selected:'selected',old:'past'};
  const has=(r,k)=>k==='all' || (k==='selected'?selection.has(r.id):k==='issue'?!!r.error:!r.error && r.flags.includes(k));
  const sourceName=s=>`<bdi>${esc(s.name)}</bdi>`;
  const rowName=r=>`<bdi>${esc(r.label||t('unnamed'))}</bdi>`;
  const demoNew=`Date,Description,Amount,Direction,Account
2026-04-08,North Pier Coffee · 08:10,6.40,Out,Everyday
2026-04-08,North Pier Coffee · 14:35,6.40,Out,Everyday
2026-04-09,Studio payment,1250.00,In,Everyday
2026-04-10,Move to savings,320.00,Out,Everyday
2026-04-10,From checking,320.00,In,Savings
2026-04-11,Bookshop refund,-18.50,Refund,Everyday
2026-04-12,Harbor Market,48.75,Out,Everyday
2026-04-13,Transit pass,24.00,Out,Everyday`;
  function create(file,role,text) {
    return Object.assign(Ledger.source(++sequence,file.name,role,text),{size:file.size||0});
  }
  function reset(sample) {
    demo=sample;
    sources=sample?[
      create({name:'April statement.csv'},'new',demoNew),
      create({name:'My ledger.csv'},'old','Date,Description,Amount,Account\n2026-04-12,Market groceries,-48.75,Everyday\n2026-04-02,Train,-14.00,Everyday')
    ]:[];
    selection.clear();
    refresh();
  }
  function refresh() {
    rows=Ledger.review(sources);
    fresh=rows.filter(r=>r.src.role==='new');
    const valid=new Set(fresh.filter(r=>!r.error).map(r=>r.id));
    selection=new Set([...selection].filter(id=>valid.has(id)));
    filter='all'; page=0; lastError=null; notice='';
    render();
  }
  async function ingest(files,role) {
    if (!files.length || busy || dialog.open) return;
    busy=true;
    lastError=null;
    main.setAttribute('aria-busy','true');
    main.inert=true;
    $('#error').hidden=true;
    $('#progress').textContent=t('loading');
    const next=demo?[]:[...sources];
    let file;
    try {
      if (next.length+files.length>20 || [...next,...files].reduce((sum,f)=>sum+f.size,0)>10485760) throw Error('limit');
      let count=next.reduce((n,s)=>n+s.data.length,0);
      for (file of files) {
        const buf=await file.arrayBuffer();
        const raw=new TextDecoder('utf-8',{fatal:true}).decode(buf);
        const src=create(file,role,raw);
        count+=src.data.length;
        if (count>10000) throw Error('limit');
        next.push(src);
      }
      if (demo) selection.clear();
      demo=false;
      sources=next;
      refresh();
    } catch(e) {
      lastError={name:file?.name||'',key:['limit','syntax','empty'].includes(e.message)?e.message:'read'};
      render();
    } finally {
      busy=false;
      main.inert=false;
      main.setAttribute('aria-busy','false');
      $('#progress').textContent='';
      const target=lastError?$('#error'):$('[data-issue]')||$('#review');
      target?.focus({preventScroll:true});
      target?.scrollIntoView({block:'nearest'});
    }
  }

  function files(role) {
    const list=sources.filter(s=>s.role===role);
    return `<section class="source ${role}">
      <h3>${t(role)}</h3>
      <button class="drop" id="${role}Drop" data-load="${role}" aria-label="${t(role)} · ${t('add')}">
        ${icon('add')}${t('add')}</button>
      ${list.map(s=>{
        const bad=rows.filter(r=>r.src===s && r.error);
        return `<div class="file">
          <div class="filename">${icon('file')}<div>${sourceName(s)}
          <small>${t('rowCount',s.data.length)}${bad.length?` · <strong class="bad">${t('invalid',bad.length)}</strong>`:''}</small></div>
          <button class="square" data-remove="${s.id}" aria-label="${t('remove')} · ${esc(s.name)}" title="${t('remove')}">${icon('close')}</button></div>
          ${bad.length?`<p class="bad">${t(bad[0].error)}</p>`:''}
          <button class="mapping" data-map="${s.id}" ${bad.length?'data-issue':''} aria-label="${t('map')} · ${esc(s.name)}">${icon('map')}${t('map')}</button>
        </div>`;
      }).join('')}
      ${role==='old'?`<p>${t('oldHint')}</p>`:''}
    </section>`;
  }
  function summary() {
    const sum=Ledger.totals(fresh);
    const currency=fresh.find(r=>!r.error && r.unit)?.unit||'';
    const waves=Array.from({length:20},(_,i)=>`<path d="M0 ${82+i*4} Q100 ${130-i*3} 191 ${70+i*2} T385 ${20+i*4}"/>`).join('');
    return `<div class="summary">
      <svg viewBox="0 0 375 140" aria-hidden="true" class="waves">${waves}</svg>
      <div class="total"><span>${t('total')} ${esc(currency)}</span><strong>${fmt(sum.net,true)}</strong><small>${t('valid',sum.count)}</small></div>
      ${['in','out'].map(k=>`<div class="subtotal"><span>${icon(k)}${t(k)}</span><strong>${fmt(sum[k])}</strong></div>`).join('')}
    </div>`;
  }

  function badges(r) {
    const flags=r.error?['issue']:r.flags.length?r.flags:['ready'];
    return flags.map(k=>`<span class="tag ${k}">${icon(k)}${t(k)}</span>`).join('');
  }
  function rowView(r) {
    const id=esc(r.id);
    const a=`${esc(r.src.name)} · ${t('row',r.record)} · ${esc(r.label)}`;
    return `<tr class="${selection.has(r.id)?'marked':''}">
      <td>${r.src.role==='old'?icon('file'):`<input type="checkbox" data-id="${id}" aria-label="${t('select')} · ${a}" ${disable(r.error)} ${check(selection.has(r.id))}>`}</td>
      <td><button class="inspect" data-detail="${id}" aria-label="${t('details')} · ${a}">${rowName(r)}
        <small><bdi>${esc(r.account || r.src.name)}</bdi> · ${t('row',r.record)}</small></button></td>
      <td class="date">${esc(r.day||r.rawDate||'—')}</td>
      <td class="amount ${r.n>0n?'positive':''}">${r.error?esc(r.rawAmount||'—'):fmt(r.n,true)}</td>
      <td><div class="tags">${badges(r)}</div>${r.error?`<small class="bad">${t(r.error)}</small>`:''}</td>
      <td><button class="square" data-detail="${id}" aria-label="${t('peek')} · ${a}">${icon('next')}</button></td>
    </tr>`;
  }
  function output() {
    const selected=Ledger.totals(fresh,selection);
    return `<div class="selection"><div><strong>${t('chosen',selected.count)}</strong>
      <span>${t('net')} <b id="selectedNet">${fmt(selected.net,true)}</b></span></div>
      ${selection.size?`<button class="link" id="deselect">${t('deselect')}</button>`:''}</div>
      <button class="primary" id="export" ${disable(!selection.size)}>${icon('export')}${t('export')}</button>
      ${notice?`<small role="status">${t(notice,selected.count)}</small>`:''}`;
  }
  function paintTable() {
    const old=rows.filter(r=>r.src.role==='old');
    const filtered=filter==='old'?old:fresh.filter(r=>has(r,filter));
    const pages=Math.ceil(filtered.length/pageSize);
    page=Math.max(0,Math.min(page,pages-1));
    shown=filtered.slice(page*pageSize,(page+1)*pageSize);
    const valid=shown.filter(r=>!r.error && r.src.role==='new');
    const checked=valid.length && valid.every(r=>selection.has(r.id));
    $('#filters').innerHTML=Object.entries(filters).map(([k,label])=>
      `<button data-filter="${k}" aria-pressed="${k===filter}">${t(label)} <span>${k==='old'?old.length:fresh.filter(r=>has(r,k)).length}</span></button>`).join('');
    $('#pageSelect').innerHTML=filter==='old'?`<small>${t('oldHint')}</small>`:`<button id="batch" class="link" ${disable(!valid.length)}>${t(checked?'unbatch':'batch')}</button>`;
    $('tbody').innerHTML=shown.length?shown.map(rowView).join(''):
      `<tr><td colspan="6" class="empty">${icon('sheet')}<p>${t(fresh.length?'none':'emptyView')}</p>
      <button class="mapping" ${fresh.length?'data-filter="all"':'data-load="new"'}>${t(fresh.length?'all':'new')}</button></td></tr>`;
    $('#pages').innerHTML=pages>1?`<button class="square" data-step="-1" aria-label="${t('prev')}" ${disable(!page)}>${icon('prev')}</button>
      ${page+1} / ${pages}<button class="square" data-step="1" aria-label="${t('next')}" ${disable(page+1===pages)}>${icon('next')}</button>`:'';
    $('#output').innerHTML=output();
  }
  function render() {
    document.documentElement.lang=lang;
    document.title='LXEntrySieve · '+t('title');
    $('#en').setAttribute('aria-pressed',lang==='en');
    $('#zh').setAttribute('aria-pressed',lang==='zh-CN');
    $('#help').innerHTML=icon('help')+t('help');
    $('#offline').innerHTML=icon('shield')+t('offline');
    const issues=rows.filter(r=>r.error).length;
    main.innerHTML=`<div class="intro">
      <div><div class="heading"><h1>${t('title')}</h1>${demo?`<span class="sample">${t('sample')}</span>`:''}</div>
      <p>${t('intro')}</p></div>
      <div class="tools">${demo||!sources.length?`<button id="demo">${icon('reset')}${t(demo?'resetDemo':'demo')}</button>`:''}
      <button id="clear" ${disable(!sources.length)}>${icon('trash')}${t('clear')}</button></div>
      </div>
      <div role="alert" id="error" tabindex="-1" ${lastError?'':'hidden'}>${lastError?`${t('failed')} <bdi>${esc(lastError.name)}</bdi> ${t(lastError.key)}`:''}</div>
      <div class="workspace">
        <aside><div class="sourceBox">
          <h2>${icon('folder')}${t('files')}</h2>
          ${files('new')}${files('old')}
        </div>
        <p class="tip">${icon('info')}<span>${t(demo?'demoHint':'realHint')} ${t('oneUnit')}</span></p></aside>
        <section class="ledger">
          ${summary()}
          ${issues?`<div class="warning">${icon('issue')}<span><strong>${t('invalid',issues)}</strong> · ${t('fix')}</span></div>`:''}
          <div class="book">
            <div class="reviewTitle"><h2 id="review" tabindex="-1">${t('review')}</h2><div id="pageSelect"></div></div>
            <div id="filters"></div>
            <table aria-labelledby="review"><colgroup><col><col><col><col><col><col></colgroup>
              <thead><tr><th scope="col"><span class="sr">${t('select')}</span></th>
              <th scope="col">${t('label')}</th><th scope="col">${t('date')}</th><th class="amount" scope="col">${t('amount')}</th>
              <th scope="col">${t('status')}</th><th scope="col"><span class="sr">${t('peek')}</span></th></tr></thead><tbody></tbody>
            </table>
            <div id="pages"></div>
            <div id="output" aria-live="polite"></div>
          </div>
        </section>
      </div>`;
    paintTable();
  }

  function openModal(title,body,actions='') {
    const languages=`<div class="language"><button lang="en" data-locale="en" aria-pressed="${lang==='en'}">English</button>
      <button lang="zh-CN" data-locale="zh-CN" aria-pressed="${lang==='zh-CN'}">简体中文</button></div>`;
    dialog.innerHTML=`<div class="modalTop"><h2 id="modalTitle">${t(title)}</h2>${languages}
      <button class="square" data-close aria-label="${t('close')}">${icon('close')}</button></div>
      <div class="modalBody" tabindex="0" role="region" aria-labelledby="modalTitle">${body}</div>
      <div class="modalBottom"><button data-close>${t(actions?'cancel':'close')}</button>${actions}</div>`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    dialog.querySelector('button').focus({preventScroll:true});
  }
  let dialogView;
  dialog.addEventListener('close',()=>{
    if (dialog.open) return;
    dialog.replaceChildren();
    dialogView=null;
    modal=null;
  });
  function showMap(src) {
    modal=sources.find(s=>s.id===src.id);
    dialogView=()=>showMap(draft());
    const options=(items,current)=>items.map(([value,label])=>
      `<option value="${esc(value)}" ${String(current)===String(value)?'selected':''}>${esc(label)}</option>`).join('');
    const columns=src.head.map((h,i)=>[i,(i+1)+' · '+(h || '—')]);
    const fields=Object.entries(src.map).map(([k,v])=>{
      const required=k==='date'||k==='amount';
      const first=required?'choose':k==='flow'?'sign':'skip';
      return `<label>${t(k)}${required?' *':''}<select id="m-${k}">${options([[-1,t(first)],...columns],v)}</select></label>`;
    }).join('');
    openModal('map',`<strong>${sourceName(src)}</strong><p>${t('guideMap')}</p>
      <div class="form">${fields}
      <label>${t('order')}<select id="order">${options(['auto','dmy','mdy'].map(k=>[k,t(k)]),src.order)}</select></label>
      <label>${t('decimal')}<select id="decimal">${options([['.',t('dot')],[',',t('comma')]],src.decimal)}</select></label>
      </div>
      <label class="check"><input id="refundIn" type="checkbox" ${check(src.refundIn)}>${t('refundIn')}</label>
      <p>${t('signHelp')}</p>
      <div id="mapPreview" role="status"></div>`,
      `<button id="apply" class="primary">${t('apply')}</button>`);
    previewMap();
  }
  function draft() {
    const map=Object.fromEntries(Object.keys(modal.map).map(k=>[k,Number($('#m-'+k).value)]));
    return {...modal,map,order:$('#order').value,decimal:$('#decimal').value,refundIn:$('#refundIn').checked};
  }
  function previewMap() {
    const src=draft();
    const r=Ledger.review([{...src,data:src.data.slice(0,1)}])[0];
    const invalid=['missing','reused'].includes(r.error);
    $('#apply').disabled=invalid;
    $('#refundIn').disabled=src.map.flow<0;
    $('#mapPreview').innerHTML=`<strong>${t('row',2)} · ${t('preview')}</strong>
      <p>${esc(r.rawDate||'—')} → ${esc(r.day||'—')} &nbsp; · &nbsp; ${esc(r.rawAmount||'—')} → ${r.error?'—':fmt(r.n,true)}</p>
      ${r.error?`<span class="bad">${t(r.error)}</span>`:''}`;
  }
  function showDetail(r) {
    dialogView=()=>showDetail(r);
    const info=r.error?[t(r.error)]:r.flags.length?r.flags.map(k=>t('why'+k[0].toUpperCase()+k.slice(1))):[t('whyReady')];
    const peers=r.peers.map(p=>`<li><strong>${rowName(p)}</strong><b class="amount">${fmt(p.n,true)}</b>
      <small>${t(p.src.role)} · ${sourceName(p.src)} · ${t('row',p.record)} · ${esc(p.account)}</small></li>`).join('');
    const fields=Array.from({length:Math.max(r.raw.length,r.src.head.length)},(_,i)=>
      `<dt>${esc(r.src.head[i]||'#'+(i+1))}</dt><dd>${esc(r.raw[i]||'—')}</dd>`).join('');
    openModal('details',`<div class="detail">${badges(r)}<h3>${rowName(r)}</h3>
        <strong>${esc(r.day||r.rawDate)} &nbsp; ${r.error?esc(r.rawAmount):fmt(r.n,true)}</strong>
        ${info.map(s=>`<p>${s}</p>`).join('')}</div>
      ${peers?`<h3>${t('peers',r.peerCount)}</h3><ul>${peers}</ul>${r.peerCount>5?`<p>${t('limited')}</p>`:''}`:''}
      <h3>${t('original')}</h3><p>${sourceName(r.src)} · ${t('row',r.record)}</p><dl>${fields}</dl>`,
      `<button data-map="${r.src.id}">${t('map')}</button>
      ${r.error||r.src.role==='old'?'':`<button data-toggle="${r.id}" class="primary">${t(selection.has(r.id)?'unselect':'select')}</button>`}`);
  }
  function showHelp() {
    dialogView=showHelp;
    openModal('help',[1,2,3].map(i=>`<h3>${i}. ${t('help'+i)}</h3><p>${t('help'+i+'b')}</p>`).join('')+`<p class="detail">${t('privacy')}</p>`);
  }
  function toggle(id,on) {
    if (on) selection.add(id);
    else selection.delete(id);
    notice='';
  }
  function save() {
    try {
      const url=URL.createObjectURL(new Blob([Ledger.csv(fresh,selection)],{type:'text/csv;charset=utf-8'}));
      const a=document.createElement('a');
      a.href=url;
      a.download=demo?'LXEntrySieve-sample.csv':'LXEntrySieve-selected.csv';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      notice='success';
    } catch { notice='downloadFailed'; }
    $('#output').innerHTML=output();
    $('#export').focus({preventScroll:true});
  }

  for (const role of ['new','old']) {
    const input=$('#'+role+'Files');
    input.onchange=()=>{
      ingest([...input.files],role);
      input.value='';
    };
  }
  document.body.insertAdjacentHTML('beforeend','<div id="progress" role="status"></div>');
  document.addEventListener('dragover',e=>{
    e.preventDefault();
    const drop=e.target.closest('[data-load]');
    if (drop) drop.classList.add('over');
  });
  document.addEventListener('dragleave',e=>e.target.closest('[data-load]')?.classList.remove('over'));
  document.addEventListener('drop',e=>{
    e.preventDefault();
    const drop=e.target.closest('[data-load]');
    if (drop) {
      drop.classList.remove('over');
      ingest([...e.dataTransfer.files],drop.dataset.load);
    }
  });
  document.addEventListener('change',e=>{
    if (dialog.open && $('#apply')) return previewMap();
    const id=e.target.dataset.id;
    if (!id) return;
    toggle(id,e.target.checked);
    paintTable();
    ($('[data-id="'+id+'"]') || $('#review')).focus({preventScroll:true});
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if (!b || busy) return;
    const d=b.dataset;
    const find=id=>sources.find(s=>s.id===Number(id));
    if (d.locale) {
      const scroll=$('.modalBody').scrollTop;
      lang=d.locale;
      try { localStorage.setItem(key,lang); } catch {}
      render();
      dialogView();
      $('.modalBody').scrollTop=scroll;
      $('[data-locale="'+lang+'"]').focus();
      return;
    }
    if ('close' in d) return dialog.close();
    if (d.load) return $('#'+d.load+'Files').click();
    if (d.map) return showMap(find(d.map));
    if (d.detail) return showDetail(rows.find(r=>r.id===d.detail));
    if (d.remove) {
      sources=sources.filter(s=>s!==find(d.remove));
      if (!sources.length) demo=false;
      refresh();
      return $('#newDrop').focus();
    }
    if (d.toggle) {
      toggle(d.toggle,!selection.has(d.toggle));
      dialog.close();
      paintTable();
      return ($('[data-id="'+d.toggle+'"]')||$('#review')).focus();
    }
    if (d.filter) {
      filter=d.filter; page=0;
      paintTable();
      return $('[data-filter="'+filter+'"]').focus({preventScroll:true});
    }
    if (d.step) {
      page+=Number(d.step);
      paintTable();
      return $('#review').focus();
    }
    switch (b.id) {
      case 'help': return showHelp();
      case 'en': case 'zh': {
        lang=b.id==='en'?'en':'zh-CN';
        try { localStorage.setItem(key,lang); } catch {}
        render();
        break;
      }
      case 'demo': case 'clear':
        reset(b.id==='demo');
        $('#newDrop').focus({preventScroll:true});
        break;
      case 'apply': {
        const next=draft();
        if (JSON.stringify([next.map,next.order,next.decimal,next.refundIn])!==
          JSON.stringify([modal.map,modal.order,modal.decimal,modal.refundIn])) {
          for (const r of fresh) if (r.src===modal) selection.delete(r.id);
          Object.assign(modal,next);
        }
        dialog.close();
        refresh();
        $('[data-map="'+modal.id+'"]').focus();
        break;
      }
      case 'batch': {
        const valid=shown.filter(r=>!r.error && r.src.role==='new');
        const all=valid.every(r=>selection.has(r.id));
        valid.forEach(r=>toggle(r.id,!all));
        paintTable();
        $('#batch').focus({preventScroll:true});
        break;
      }
      case 'deselect':
        selection.clear();
        notice='';
        paintTable();
        $('#review').focus();
        break;
      case 'export': save(); break;
    }
  });
  reset(true);
})();
