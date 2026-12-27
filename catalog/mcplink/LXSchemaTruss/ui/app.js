(() => {
  const $=id=>document.getElementById(id);
  const key='LXSchemaTruss.lang';
  let lang='en';
  try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
  const t=(id,args={})=>messages[lang][id].replace(/\{(\w+)\}/g,(_,k)=>args[k]);
  const fmt=n=>n.toLocaleString('en-US');
  const b=n=>fmt(n)+' B';
  const icons={
    shield:'M12 3 4 6v5q0 6 8 10 8-4 8-10V6z M8 12l3 3 5-6',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 5 2l-2 2v1 M12 17h.01',
    sample:'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3 M8 14h8',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    folder:'M3 8V5h6l3 3h8v3M3 8v11h16l3-8H6l-3 8',
    chart:'M3 4v16h18M6 7h5v2H6zM11 11h5v2h-5zM16 15h5v2h-5z',
    sliders:'M3 7h5m4 0h9M3 17h10m4 0h4M8 4v6h4V4zM13 14v6h4v-6z',
    undo:'M4 4v6h6M4 10a8 8 0 1 1 2 8',
    compare:'M3 4h18v16H3zM3 9h18m-9 0v11M3 14h18',
    lens:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6',
    up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',new:'M5 3h10l4 4v14H5zM9 13h6m-3-3v6',
    changed:'M3 8h17l-4-4M21 16H4l4 4',added:'M12 5v14M5 12h14',
    missing:'M4 12h16',same:'M4 12l5 5L20 6',unknown:'M9 8a3.5 3.5 0 1 1 5.5 3L12 13v1M12 18h.01'
  };
  function node(tag,cls='',value) {
    const n=document.createElement(tag);
    if(cls) n.className=cls;
    if(value!==undefined) n.textContent=value;
    return n;
  }
  function icon(id,i=node('i')) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    path.setAttribute('d',icons[id]);
    i.setAttribute('aria-hidden','true');
    svg.append(path);i.append(svg);
    return i;
  }
  document.querySelectorAll('[data-icon]').forEach(i=>icon(i.dataset.icon,i));
  const colors=['#62d4f5','#7c9ff8','#57d6bc','#b79af5','#f09bac'];
  function example() {
    const groups=[
      ['Archive',['find_notes','read_note','list_tags','export_bundle']],
      ['Atlas',['lookup_place','trace_route','list_layers','get_bounds']],
      ['Ledger',['list_entries','group_totals','export_bundle']],
      ['Studio',['list_assets','render_tile','inspect_color','save_preset']]
    ];
    const descriptions=[
      'Find matching notes by a phrase in their title or body and return short extracts in date order.',
      'Read the selected note with its metadata and a list of links to related records.',
      'List tags in the chosen collection and show how often each tag occurs.',
      'Prepare a bundle containing the selected records and an index of their original identifiers.',
      'Resolve a place name into a set of candidate locations with coordinates and region names.',
      'Calculate the route between two locations and return ordered segments with distances.',
      'Show all available map layers with a short description of the data each layer contains.',
      'Return the bounding rectangle for a geographic feature in decimal degrees.',
      'Retrieve entries for the selected month and include the associated category labels.',
      'Summarize amounts by category and show the number of entries in each group.',
      'Create a structured extract of the ledger entries selected for review.',
      'List assets in a collection and include the dimensions and format of each item.',
      'Render a preview tile at the requested resolution using the specified color profile.',
      'Read a color sample from the chosen location on a canvas and return the color channels.',
      'Save the current working settings under a new preset name for later reuse.'
    ];
    const params=['query','note_id','collection','selection','place','origin','map_id','feature','month','category','batch','collection','asset','point','preset'];
    let id=0;
    return groups.map(([name,names])=>{
      const reported=names.map(name=>{
        const k=params[id];
        return {name,description:descriptions[id++],inputSchema:{type:'object',properties:{
          [k]:{type:'string'},limit:{type:'integer',minimum:1,maximum:100}},required:[k]}};
      });
      const visible=JSON.parse(JSON.stringify(reported.filter(x=>!['list_tags','trace_route','render_tile','save_preset'].includes(x.name))));
      if(name==='Archive') visible[1].inputSchema.properties.note_id.type='integer';
      if(name==='Atlas') visible[1]=visible[1].name;
      if(name==='Ledger') visible.push({name:'read_summary',inputSchema:{type:'object'}});
      if(name==='Studio') visible[1].inputSchema.properties.limit.maximum=50;
      return {name,reported:{tools:reported},visible};
    });
  }
  let sources,order,report,sample,selected,filter,base,timer,error=null;
  const rows=()=>report.rows;
  const records=new Map();
  function notify(id) {
    clearTimeout(timer);
    $('notice').textContent=t(id);
    timer=setTimeout(()=>$('notice').textContent='',2700);
  }
  function setData(next,isSample) {
    sources=next;sample=isSample;
    records.clear();
    sources.forEach((s,i)=>records.set(s.name,{
      color:colors[i%colors.length],reported:Truss.list(s.reported,false),visible:Truss.list(s.visible,true)
    }));
    base=isSample?3200:64000;
    order=sources.map(s=>s.name);filter='all';selected=null;
    $('budget').value=base;$('keep').value='';
    $('tableRegion').scrollTop=0;
    calculate();
  }
  function calculate(){
    const cap=$('budget'), length=$('keep');
    const valid=cap.value!=='' && cap.validity.valid && length.validity.valid;
    $('export').disabled=!valid;
    if(!valid){
      $('outcome').replaceChildren(node('p','err',t('invalid')));
      return;
    }
    report=Truss.audit({sources,order,budget:+cap.value,keep:length.value===''?null:+length.value});
    render();
  }
  function render(){
    $('origin').textContent=t(sample?'example':'custom');
    $('origin').className=sample?'':'custom';
    draw();
    const {summary:s,budget,firstOver}=report;
    const result=node('div','flex');
    result.append(node('strong','',t('fits',{n:s.fit,m:s.reported})),
      node('span',firstOver?'warn':'good',t(firstOver?'over':'left',{n:fmt(Math.abs(s.simBytes-budget))})));
    const note=node('p','',t(firstOver?'first':'none'));
    if(firstOver) note.append('  ',node('code','',firstOver.source+' / '+firstOver.name));
    $('outcome').replaceChildren(result,note);
    $('count').textContent=t('count',{a:s.reported,b:s.visible});
    compare();
  }
  function draw() {
    const chart=$('chart'), {budget,summary}=report;
    chart.replaceChildren();
    $('graphValue').replaceChildren(t('total'),node('strong','',b(summary.simBytes)));
    const max=Math.max(1,budget,summary.simBytes);
    const pct=num=>100*num/max;
    const axis=node('div','axis');
    const cut=pct(budget);
    for(let j=0;max>=4 && j<=4;j++){
      if(Math.abs(j*25-cut)<17 || (max>=1000000 && j%2)) continue;
      const tick=node('span','',fmt(Math.round(max*j/4)));
      tick.style.left=j*25+'%';
      if(j===0) tick.style.transform='none';
      if(j===4) tick.style.transform='translateX(-100%)';
      axis.append(tick);
    }
    const pin=node('span','quota',t('boundary')+' '+b(budget));
    pin.style.left=cut+'%';
    pin.style.transform='translateX(-'+cut+'%)';
    axis.append(pin);chart.append(axis);
    const bySource=new Map(order.map(n=>[n,[]]));
    for(const row of rows()) if(row.bytes!==null) bySource.get(row.source).push(row);
    report.sources.forEach((s,i)=>{
      const name=s.source, left=node('div','src'), track=node('div','track'), pair=node('div','pair');
      left.style.setProperty('--source',records.get(name).color);
      track.style.setProperty('--source',records.get(name).color);
      for(const [dir,shift] of [['up',-1],['down',1]]) {
        const btn=node('button'), j=i+shift;
        btn.disabled=j<0 || j>=order.length || $('export').disabled;
        btn.title=t(dir,{s:name});
        btn.setAttribute('aria-label',btn.title);
        btn.dataset[dir]=i;
        btn.append(icon(dir));
        btn.onclick=()=>{
          if($('export').disabled)return;
          [order[i],order[j]]=[order[j],order[i]];
          calculate();
          const newDir=j===0?'down':j===order.length-1?'up':dir;
          document.querySelector('[data-'+newDir+'="'+j+'"]').focus({preventScroll:true});
        };
        pair.append(btn);
      }
      left.append(pair,node('b','dot'),node('span','',name));
      function bar(lo,hi,cls,title) {
        if(hi<=lo)return;
        const segment=node('span','bar '+cls);
        segment.title=title;
        segment.style.left=pct(lo)+'%';
        segment.style.width=pct(hi-lo)+'%';
        track.append(segment);
      }
      for(const r of bySource.get(name)){
        const title=r.name+' · '+b(r.simBytes)+' · '+fmt(r.start+1)+'–'+b(r.end);
        bar(r.start,Math.min(budget,r.end),'',title);
        bar(Math.max(r.start,budget),r.end,'stripe',title);
      }
      const line=node('em');
      line.style.left=cut+'%';track.append(line);
      const value=node('div','bytes',b(s.simBytes));
      value.title=t('original')+' '+b(s.bytes)+' · '+fmt(s.start)+'–'+b(s.end);
      chart.append(left,track,value);
    });
  }
  function badge(status){
    const tag=node('span','badge '+status,t(status));
    tag.prepend(icon(status));return tag;
  }
  function matches(row,kind) {
    return kind==='all'||(kind==='names'?(row.shared||row.duplicate):row.status===kind);
  }
  function compare(){
    const options=['all','missing','changed','added','names','unknown'];
    const filters=options.map(kind=>{
      const btn=node('button','',t(kind));
      btn.dataset.filter=kind;
      btn.setAttribute('aria-pressed',filter===kind);
      btn.append(node('span','',rows().filter(r=>matches(r,kind)).length));
      btn.onclick=()=>{
        filter=kind;selected=null;
        $('tableRegion').scrollTop=0;
        compare();
        document.querySelector('[data-filter="'+kind+'"]').focus({preventScroll:true});
      };
      return btn;
    });
    $('filters').replaceChildren(...filters);
    const view=rows().filter(r=>matches(r,filter));
    const match=view.find(r=>selected&&r.source===selected.source&&r.name===selected.name&&r.occurrence===selected.occurrence);
    selected=match||view.find(r=>r.status==='changed')||view[0];
    $('empty').hidden=!!view.length;
    $('empty').textContent=t(rows().length?'noMatch':'empty');
    const body=document.createDocumentFragment();
    for(const r of view){
      const tr=node('tr',r===selected?'active':'');
      const src=node('td');
      src.style.setProperty('--source',records.get(r.source).color);
      src.append(node('b','dot'),r.source);
      tr.append(src);
      for (const side of ['reported','visible']) {
        const td=node('td');
        if(r[side+'Index']===null) td.append('—');
        else if(side==='reported'||r.reportedIndex===null){
          const btn=node('button','',r.name+(r.duplicate?' #'+r.occurrence:''));
          btn.setAttribute('aria-label',t('check',{s:r.source,n:btn.textContent}));
          btn.setAttribute('aria-pressed',r===selected);
          td.append(btn);
        } else td.append(node('code','',r.name));
        tr.append(td);
      }
      const state=node('td');state.append(badge(r.status));
      tr.append(state,node('td',r.fits===false?'warn':'',r.end===null?'—':fmt(r.end)));
      tr.onclick=()=>{
        const old=$('rows').querySelector('.active');
        old?.classList.remove('active');
        old?.querySelector('button').setAttribute('aria-pressed','false');
        selected=r;tr.classList.add('active');tr.querySelector('button').setAttribute('aria-pressed','true');
        inspect();
      };
      body.append(tr);
    }
    $('rows').replaceChildren(body);
    inspect();
  }
  function valueAt(obj,path) {
    const val=path.slice(1).split('/').reduce((o,k)=>{
      k=k.replaceAll('~1','/').replaceAll('~0','~');
      return o!=null && Object.hasOwn(o,k)?o[k]:undefined;
    },obj);
    return val===undefined?t('notSet'):JSON.stringify(val);
  }
  function inspect(){
    const el=$('inspector'), r=selected;
    el.replaceChildren();
    if(!r){el.append(node('p','',t(rows().length?'noMatch':'empty')));return;}
    const rec=records.get(r.source);
    const a=rec.reported[r.reportedIndex], v=rec.visible[r.visibleIndex];
    const summary=node('div','flex');
    summary.append(badge(r.status),r.source);
    const dl=node('dl');
    const total=report.sources.find(s=>s.source===r.source);
    for(const [key,value] of [['original',r.bytes===null?'—':b(r.bytes)],['sim',r.simBytes===null?'—':b(r.simBytes)],
      ['position',r.fits===null?'—':fmt(r.start+1)+'–'+fmt(r.end)],['sourceTotal',b(total.simBytes)]]){
      const entry=node('div');
      entry.append(node('dt','',t(key)),node('dd',key==='position'&&r.fits===false?'warn':'',value));
      dl.append(entry);
    }
    el.append(node('h3','',r.name),summary,dl);
    if(r.duplicate)el.append(node('p','warn',t('duplicate',{n:r.occurrence})));
    if(r.shared)el.append(node('p','warn',t('shared')));
    if(r.descriptionChanged)el.append(node('p','',t('descriptionDiff')));
    if(r.changes.length){
      el.append(node('div','changeTitle',t('schema')));
      for(const path of r.changes){
        const diff=node('div','diff',path);
        diff.append(node('span','err','− '+valueAt(a,path)),node('span','good','+ '+valueAt(v,path)));
        el.append(diff);
      }
      if(r.moreChanges)el.append(node('p','',t('extra')));
    } else el.append(node('p','',t(r.status==='unknown'?'noSchema':r.status+'Help')));
    const details=node('details');
    details.append(node('summary','',t('raw')));
    for(const [side,item] of [['reported',a],['visible',v]]) if(item){
      details.append(node('p','',t(side)),node('pre','',JSON.stringify(side==='visible'&&r.visibleBytes===null?item.name:item,null,2)));
    }
    el.append(details);
  }
let draft=[],current=0,dirty=false;
  const inputIds=['sourceName','reported','visible'];
  const fresh=()=>({name:'',reported:'[]',visible:'[]'});
  function sync(){
    const d=draft[current];
    d.name=$('sourceName').value;
    d.reported=$('reported').value;
    d.visible=$('visible').value;
    $('sourcePicker').options[current].text=(current+1)+' · '+(d.name||t('source'));
    dirty=true;
    $('problem').textContent='';
  }
  function show(index) {
    current=index;
    const d=draft[index];
    $('sourcePicker').replaceChildren(...draft.map((item,i)=>new Option((i+1)+' · '+(item.name||t('source')),i)));
    $('sourcePicker').selectedIndex=index;
    $('sourceName').value=d.name;
    $('reported').value=d.reported;
    $('visible').value=d.visible;
    $('remove').disabled=draft.length===1;
    $('add').disabled=draft.length>=32;
    $('problem').textContent='';
  }
  $('edit').onclick=()=>{
    const format=value=>{
      const pretty=JSON.stringify(value,null,2);
      return new TextEncoder().encode(pretty).length<=Truss.MAX ? pretty : JSON.stringify(value);
    };
    draft=sources.map(s=>({name:s.name,reported:format(s.reported),visible:format(s.visible)}));
    dirty=false;show(0);$('editor').showModal();
  };
  for(const id of inputIds) $(id).oninput=sync;
  $('sourcePicker').onchange=e=>show(+e.target.value);
  $('blank').onclick=()=>{
    if((dirty||!sample)&&!confirm(t('replace')))return;
    draft=[fresh()];dirty=true;show(0);$('sourceName').focus();
  };
  $('add').onclick=()=>{
    draft.push(fresh());dirty=true;show(draft.length-1);$('sourceName').focus();
  };
  $('remove').onclick=()=>{
    if(!confirm(t('delete')))return;
    draft.splice(current,1);dirty=true;show(Math.min(current,draft.length-1));
  };
  function discard() {
    if(dirty&&!confirm(t('discard')))return;
    $('editor').close();
  }
  $('cancel').onclick=discard;
  $('editor').oncancel=e=>{e.preventDefault();discard();};
  function busy(state){
    $('editor').setAttribute('aria-busy',state);
    $('editor').querySelectorAll('button,select,textarea,input').forEach(n=>n.disabled=state);
    if(!state){
      $('remove').disabled=draft.length===1;
      $('add').disabled=draft.length>=32;
    }
  }
  for(const [code,id] of [['A','reported'],['B','visible']]){
    const file=$('read'+code);
    $('pick'+code).onclick=()=>file.click();
    file.onchange=async()=>{
      const f=file.files[0];if(!f)return;
      file.value='';
      if($(id).value.trim() && $(id).value.trim()!=='[]' && !confirm(t('replace')))return;
      $('problem').textContent=t('busy');
      busy(true);
      try {
        if(f.size>Truss.MAX)throw new Error();
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
        $(id).value=text;
        sync();
      }catch{$('problem').textContent=t('fileError');}
      finally{busy(false);$(id).focus();}
    };
  }
  $('apply').onclick=()=>{
    let at=0,field='sourceName';
    try{
      const names=new Set();
      const next=draft.map((d,i)=>{
        at=i;field='sourceName';
        if(!d.name.trim()||names.has(d.name))throw {code:'shape'};
        names.add(d.name);
        const result={name:d.name};
        for(const side of ['reported','visible']){
          field=side;
          result[side]=Truss.parse(d[side]);
          Truss.list(result[side],side==='visible',side);
        }
        return result;
      });
      // Reserve space for the largest valid settings before replacing the current session.
      Truss.audit({sources:next,order:next.map(s=>s.name),budget:1e9,keep:Truss.MAX});
      if(dirty)setData(next,false);
      $('editor').close();notify('loaded');
    }catch(e){
      const idx=e.at?.match(/^sources\[(\d+)\]/);
      if(idx){at=+idx[1];field='sourceName';}
      show(at);
      $('problem').textContent=(at+1)+' · '+t(field==='sourceName'?'name':field)+' · '+Truss.explain(e,lang);
      $(field).focus();
    }
  };
  $('sample').onclick=()=>{
    if(!sample&&!confirm(t('replace')))return;
    setData(example(),true);
  };
  $('reset').onclick=()=>{
    order=sources.map(s=>s.name);
    $('budget').value=base;$('keep').value='';calculate();
  };
  $('budget').oninput=$('keep').oninput=calculate;
  $('help').onclick=()=>$('guide').showModal();
  $('close').onclick=()=>$('guide').close();
  $('export').onclick=()=>{
    try{
      const legend={};
      for(const k of ['missing','added','changed','same','unknown','model','body2','body3'])legend[k]=t(k);
      const blob=new Blob([JSON.stringify({app:'LXSchemaTruss',version:'0.1.0',lang,sample,legend,report},null,2)+'\n'],{type:'application/json'});
      const link=node('a');link.download='LXSchemaTruss-report.json';link.href=URL.createObjectURL(blob);
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      notify('done');
    }catch{notify('failed');}
  };
  function translate(){
    document.documentElement.lang=lang;
    document.title='LXSchemaTruss · '+t('title');
    document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    $('keep').placeholder=t('full');$('sourceName').placeholder=t('name');
    $('sourcePicker').setAttribute('aria-label',t('picker'));
    $('sourceName').setAttribute('aria-label',t('name'));
    $('tableRegion').setAttribute('aria-label',t('reported')+' / '+t('visible'));
    $('guideText').replaceChildren();
    for(let i=1;i<=4;i++)$('guideText').append(node('h3','',t('help'+i)),node('p','',t('body'+i)));
    $('notice').textContent='';
    if(report){
      const box=$('tableRegion'), top=box.scrollTop, left=box.scrollLeft;
      const expanded=$('inspector').querySelector('details')?.open;
      render();
      if($('export').disabled)$('outcome').replaceChildren(node('p','err',t('invalid')));
      if(expanded)$('inspector').querySelector('details').open=true;
      box.scrollTop=top;box.scrollLeft=left;
    }
  }
  for(const [id,value] of [['en','en'],['zh','zh-CN']])$(id).onclick=()=>{
    lang=value;
    try{localStorage.setItem(key,lang);}catch{}
    translate();
  };
  translate();setData(example(),true);
})();
