(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const iconPaths = {
    shield:'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5z M8 12l3 3 5-6',
    help:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    flask:'M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
    edit:'M13 4H5Q3 4 3 6v13q0 2 2 2h13q2 0 2-2v-8M10 14l1-4 8-8 3 3-8 8zM17 4l3 3',
    save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    open:'M3 18V5h6l3 3h8v3M3 20l3-9h16l-3 9z',
    play:'M6 4v16l14-8z',
    yes:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
    gap:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12h8',
    unknown:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17v.1',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
    fold:'M5 3h14M8 7l4 4 4-4M8 17l4-4 4 4M5 21h14',
    expand:'M5 3h14M8 10l4-4 4 4M8 14l4 4 4-4M5 21h14',
    branch:'M8 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M5.5 8v8M8 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M21 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18.5 9C19 16 10 11 6 17',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5M12 7.5v.1',
    folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z',
    arrow:'m9 6 6 6-6 6',
    file:'M5 2h9l5 5v15H5zM14 2v6h5M9 13h6m-6 4h5',
    code:'M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16',
    style:'M10 4 6 20M18 4l-4 16M4 9h17M3 15h17',
    config:'M9 4Q6 4 6 7v2q0 3-3 3 3 0 3 3v2q0 3 3 3M15 4q3 0 3 3v2q0 3 3 3-3 0-3 3v2q0 3-3 3',
    user:'M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 20q0-5 8-5t8 5',
    team:'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20q0-5 7-5t7 5M17 5q5 3 0 6M19 15q3 1 3 5',
    link:'M5 12h14m-5-5 5 5-5 5'
  };
  function icon(name) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('class','ico '+(name==='file'?'fileIcon':name));
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',iconPaths[name]);
    svg.append(path);
    return svg;
  }
  document.querySelectorAll('[data-icon]').forEach(n=>n.replaceWith(icon(n.dataset.icon)));
  function el(tag,cls,value) {
    const n=document.createElement(tag);
    if (cls) n.className=cls;
    if (value !== undefined) n.textContent=value;
    return n;
  }
  function button(label,cls,action) {
    const n=el('button',cls,label);
    n.onclick=action;
    return n;
  }
  function fileType(file) {
    if (/\.(ts|js|jsx|tsx|py|rs|go|c|html)$/.test(file)) return 'code';
    if (/\.(css|scss)$/.test(file)) return 'style';
    if (/\.(yaml|yml|json|cfg)$/.test(file)) return 'config';
    return 'file';
  }

  const exampleRules = [
    '# Source tree',
    '/src/             @fern/core',
    '*.ts              @fern/types',
    '/src/billing/     @fern/payments @fern/risk',
    '/src/generated/',
    '',
    '# Project files',
    '/guide/           @fern/writers',
    '*.css             @fern/design',
    '/ops/*.yml        @fern/platform'
  ].join('\n');
  const examplePaths = [
    'src/billing/totals.ts','src/billing/currency.ts','src/generated/schema.ts',
    'src/router.ts','src/theme.css','guide/setup.md','guide/fees.md',
    'ops/checks.yml','notes.txt'
  ].join('\n');

  const key='LXOwnerBough.lang';
  let lang='en';
  try {if (localStorage.getItem(key)==='zh-CN') lang='zh-CN';}
  catch {$('preference').hidden=false;}
  function t(name,value='') {
    return messages[lang][name].replace(/\{(n|path)\}/g,()=>String(value));
  }
  const groups=['all','owned','unowned','unknown'];
  const pageSize=100;
  let rules=exampleRules, paths=examplePaths, report=OwnerBough.analyze(rules,paths);
  let selected=0, filter='all', page=0, folded=new Set(), folders=new Set();
  let active=false, busy='', error='', lines=rules.split('\n');
  const sample=()=>rules===exampleRules && paths===examplePaths;
  const moveTo=n=>{
    n.focus({preventScroll:true});
    n.scrollIntoView({block:'nearest'});
  };
  function setLocale(next,remember=false) {
    lang=next;
    if (remember) {
      try {localStorage.setItem(key,lang);}
      catch {$('preference').hidden=false;}
    }
    document.documentElement.lang=lang;
    document.title='LXOwnerBough · '+t('title');
    $('en').setAttribute('aria-pressed',String(lang==='en'));
    $('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
    document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
    document.querySelectorAll('[data-ph]').forEach(n=>n.placeholder=t(n.dataset.ph));
    document.querySelectorAll('[data-label]').forEach(n=>n.setAttribute('aria-label',t(n.dataset.label)));
    $('live').textContent='';
    paint();
  }

  function paint() {
    $('results').hidden=active;
    $('actions').hidden=active;
    $('editor').hidden=!active;
    $('sample').hidden=active || !sample();
    $('hint').textContent=t(active?'draft':'hint');
    if (active) return formState();
    $('issues').hidden=!report.issues.length;
    if (report.issues.length) {
      $('issues').querySelector('summary').textContent=t('issues',report.issues.length);
      const ul=$('issues').querySelector('ul');
      ul.replaceChildren();
      for (const issue of report.issues.slice(0,100)) {
        ul.append(el('li','', 'L'+issue.line+' · '+t(issue.code)));
      }
      if (report.issues.length>100) ul.append(el('li','',t('issueLimit')));
    }
    drawTree();
  }

  function drawTree() {
    const query=$('search').value.trim().toLowerCase();
    let all=report.rows;
    if (query) all=all.filter(r=>r.path.toLowerCase().includes(query) ||
      r.owners.some(o=>o.toLowerCase().includes(query)));
    for (const group of groups) {
      $(group).setAttribute('aria-pressed',String(filter===group));
      $(group).querySelector('b').textContent=group==='all'? all.length : all.filter(r=>r.status===group).length;
    }
    const filtered=filter==='all'?all:all.filter(r=>r.status===filter);
    const start=page*pageSize;
    const visible=filtered.slice(start,start+pageSize);
    if (!visible.some(x=>x.id===selected)) selected=visible[0]?.id ?? -1;
    const tree=$('tree'), top=tree.scrollTop;
    tree.replaceChildren();
    $('pages').hidden=filtered.length<=pageSize;
    $('prev').disabled=page===0;
    $('next').disabled=start+pageSize>=filtered.length;
    $('range').textContent=(start+1)+'–'+(start+visible.length)+' / '+filtered.length;
    const root=new Map();
    folders=new Set();
    for (const row of visible) {
      const parts=row.reason==='path'?[row.path]:row.path.split('/');
      const leaf=parts.pop();
      let parent=root, prefix='';
      // Compact deep paths into a single folder without losing their text.
      if (parts.length>3) parts.splice(2,parts.length-2,parts.slice(2).join('/'));
      for (const name of parts) {
        prefix+=name+'/';
        folders.add(prefix);
        if (!parent.has(name)) parent.set(name,{name,prefix,children:new Map(),count:0});
        const folder=parent.get(name);
        folder.count++;
        parent=folder.children;
      }
      parent.set(row.id,{name:leaf,row});
    }
    function show(branch,parent) {
      for (const {name,prefix,children,row,count} of branch.values()) {
        if (!row) {
          const group=el('details','folderGroup'), head=el('summary');
          group.open=!folded.has(prefix);
          head.append(icon('arrow'),icon('folder'),el('span','folderName',name),el('span','num',count));
          group.append(head);
          const list=el('div','nested');
          show(children,list);
          group.append(list);
          group.ontoggle=()=>{
            if (!group.isConnected) return;
            if (group.open) folded.delete(prefix); else folded.add(prefix);
            updateFold();
          };
          parent.append(group);
          continue;
        }
        const btn=button('','file '+row.status,()=>{
          selected=row.id;
          drawDetail();
          if (matchMedia('(max-width: 900px)').matches) moveTo($('trace'));
        });
        btn.dataset.id=row.id;
        const file=el('span','filename');
        file.append(icon(fileType(name)),el('bdi','',name));
        const owner=el('span','owner');
        owner.append(el('bdi','',row.owners[0] || t(row.status)));
        if (row.owners.length>1) owner.append(el('span','extra','+'+(row.owners.length-1)));
        const ref=el('span','line',row.line?'L'+row.line:'—');
        btn.append(file,owner,ref);
        btn.setAttribute('aria-label',t('select',row.path)+' · '+(row.owners.join(' ') || t(row.status))+' · '+ref.textContent);
        btn.title=row.path;
        parent.append(btn);
      }
    }
    show(root,tree);
    if (!visible.length) {
      const note=el('div','empty',t('notFound'));
      note.append(button(t('reset'),'quiet',()=>{
        $('search').value='';
        $('all').click();
        $('search').focus();
      }));
      tree.append(note);
    }
    tree.scrollTop=top;
    updateFold();
    drawDetail();
  }

  function updateFold() {
    $('fold').disabled=!folders.size;
    const closed=folders.size && [...folders].every(id=>folded.has(id));
    const name=closed?'expand':'fold';
    $('fold').replaceChildren(icon(name));
    $('fold').title=t(name);
    $('fold').setAttribute('aria-label',t(name));
  }

  function drawDetail() {
    $('tree').querySelectorAll('.file').forEach(n=>n.setAttribute('aria-pressed',String(Number(n.dataset.id)===selected)));
    const row=report.rows[selected], detail=$('detail'), status=$('status');
    detail.replaceChildren();
    status.replaceChildren();
    status.hidden=!row;
    if (!row) {detail.append(el('p','empty',t('choose')));return;}
    status.className=row.status;
    status.append(icon({owned:'yes',unowned:'gap',unknown:'unknown'}[row.status]),t(row.status));
    const path=el('div','path');
    path.append(icon(fileType(row.path)),el('bdi','',row.path));
    detail.append(path);
    const result=el('div','outcome '+row.status);
    const label=row.line ? t(row.status==='unknown'?'candidate':'winner',row.line)
      : t(row.reason==='path'?'checkPath':'noLine');
    const head=el('div','resultHead');
    head.append(el('strong','',label));
    if (row.pattern) head.append(icon('link'),el('code','',row.pattern));
    result.append(head);
    if (row.owners.length) {
      const owners=el('div','ownerList');
      for (const token of row.owners) {
        const name=el('span','person');
        name.append(icon(token.includes('/')?'team':'user'),el('bdi','',token));
        owners.append(name);
      }
      result.append(owners);
    }
    result.append(el('p','',t(row.reason)));
    detail.append(result);
    const heading=el('div','sectionTitle');
    heading.append(el('h3','','CODEOWNERS'),el('span','',t('source')));
    detail.append(heading);
    const code=el('div','source');
    if (lines.length>999) code.classList.add('longNumbers');
    const candidates=new Set(row.trace);
    // Limit DOM size and retain the relevant physical line numbers.
    const center=row.line || 1;
    const indexes=new Set();
    for (let i=Math.max(1,center-6);i<=Math.min(lines.length,Math.max(12,center+6));i++) indexes.add(i);
    for (const i of row.trace.slice(-8)) indexes.add(i);
    let previous=0;
    for (const i of [...indexes].sort((a,b)=>a-b)) {
      if (i>previous+1) code.append(el('div','ellipsis','…'));
      previous=i;
      const win=row.line===i;
      const kind=win ? 'winner '+row.status : candidates.has(i)?'earlier':'';
      const line=el('div','sourceRow '+kind);
      const num=el('span','number',i);
      if (kind) num.title=win?label:t('earlier');
      const raw=lines[i-1];
      const content=el('code',raw.trim().startsWith('#')?'comment':'');
      if (raw.length>4096) content.textContent=raw.slice(0,4096)+'…';
      else if (content.className) content.textContent=raw;
      else {
        const match=raw.match(/^(\s*(?:\\ |[^ \t])+)(.*)$/);
        if (match) content.append(el('span','glob',match[1]),match[2]);
        else content.textContent=raw;
      }
      line.append(num,content);
      code.append(line);
    }
    if (previous<lines.length) code.append(el('div','ellipsis','…'));
    if (!rules.trim()) code.replaceChildren(el('p','empty',t('noRules')));
    detail.append(code);
    if (row.trace.length) {
      const track=el('div','track');
      track.append(el('span','',t(row.status==='unknown'?'possible':'matchedLines')));
      if (row.trace.length>8) track.append('…');
      for (const n of row.trace.slice(-8)) {
        if (track.childNodes.length>1) track.append(icon('link'));
        track.append(el('b','step '+(n===row.line?row.status:''),'L'+n));
      }
      detail.append(track);
    }
    detail.append(button(t('back'),'back',()=>moveTo($('tree').querySelector('[aria-pressed="true"]') || $('search'))));
    $('live').textContent=row.path+' · '+label+' · '+row.owners.join(' ');
  }

  function formState() {
    const replacing=($('rules').value===exampleRules) !== ($('paths').value===examplePaths);
    const count=$('paths').value.split('\n').filter(Boolean).length;
    $('formStatus').textContent=busy?t(busy):replacing?t('replace'):t('count',count);
    $('formStatus').className=replacing?'warn':'';
    $('error').textContent=error?t(error):'';
    $('error').dataset.code=error;
    $('error').hidden=!error;
    $('editor').querySelectorAll('button,textarea').forEach(n=>n.disabled=!!busy);
  }
  function fill(first,second) {
    $('rules').value=first;
    $('paths').value=second;
    for (const field of [$('paths'),$('rules')]) { field.setSelectionRange(0,0); field.scrollTop=0; }
    error='';
    formState();
  }
  function leave() {
    active=false;
    paint();
    $('edit').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  async function importFiles(input,target) {
    const files=[...input.files];
    input.value='';
    if (!files.length || busy) return;
    busy='reading';
    error='';
    formState();
    try {
      const total=files.reduce((sum,file)=>sum+file.size,0);
      if (total>OwnerBough.limits[target] || files.length>1000) throw Error(target==='rules'?'ruleSize':'pathSize');
      const chunks=[];
      for (const file of files) {
        const buffer=await file.arrayBuffer();
        let text;
        try {text=new TextDecoder('utf-8',{fatal:true}).decode(buffer);}
        catch {throw Error('binary');}
        if (text.includes('\0')) throw Error('binary');
        chunks.push(text);
      }
      $(target).value=chunks.join('\n');
    } catch (e) {error=Object.hasOwn(messages.en,e.message)?e.message:'read';}
    finally {busy='';formState();}
  }
  async function preview() {
    if (busy) return;
    error='';
    busy='computing';
    formState();
    await new Promise(resolve=>setTimeout(resolve,20));
    try {
      const first=$('rules').value, second=$('paths').value;
      const next=OwnerBough.analyze(first,second);
      if (!next.rows.length) throw Error('missing');
      rules=first;
      paths=second;
      report=next;
      lines=rules.split(/\r\n?|\n/);
      selected=0;
      filter='all';
      page=0;
      folded.clear();
      $('issues').open=false;
      $('search').value='';
      $('tree').scrollTop=0;
      leave();
      $('live').textContent=t('ready',report.rows.length);
    } catch (e) {
      if (!Object.hasOwn(messages.en,e.message)) throw e;
      error=e.message;
    } finally {busy='';formState();}
  }
  function download() {
    const data={
      app:'LXOwnerBough',version:'0.1.1',language:lang,note:t('report'),example:sample(),
      rows:report.rows.map(({id,...row})=>({...row,description:t(row.reason)})),
      issues:report.issues.map(x=>({...x,description:t(x.code)}))
    };
    const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'});
    const a=el('a');
    a.href=URL.createObjectURL(blob);
    a.download='LXOwnerBough.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    $('live').textContent=t('saved',data.rows.length);
  }

  for (const group of groups) $(group).onclick=()=>{
    filter=group;
    page=0;
    folded.clear();
    $('tree').scrollTop=0;
    drawTree();
  };
  $('search').oninput=()=>{
    page=0;
    folded.clear();
    $('tree').scrollTop=0;
    drawTree();
  };
  $('fold').onclick=()=>{
    folded=[...folders].every(id=>folded.has(id))?new Set():new Set(folders);
    drawTree();
  };
  function step(by) {
    page+=by;
    folded.clear();
    drawTree();
    moveTo($('tree').querySelector('.file'));
  }
  $('prev').onclick=()=>step(-1);
  $('next').onclick=()=>step(1);
  $('edit').onclick=()=>{
    active=true;
    fill(rules,paths);
    paint();
    $('rules').focus();
    $('rules').scrollTop=0;
  };
  $('cancel').onclick=leave;
  $('clear').onclick=()=>{fill('','');$('rules').focus();};
  $('example').onclick=()=>fill(exampleRules,examplePaths);
  $('paths').oninput=$('rules').oninput=()=>{error='';formState();};
  $('pickRules').onclick=()=>$('ruleFile').click();
  $('pickPaths').onclick=()=>$('pathFiles').click();
  $('ruleFile').onchange=()=>importFiles($('ruleFile'),'rules');
  $('pathFiles').onchange=()=>importFiles($('pathFiles'),'paths');
  $('run').onclick=preview;
  $('export').onclick=download;
  $('en').onclick=()=>setLocale('en',true);
  $('zh').onclick=()=>setLocale('zh-CN',true);
  $('guide').onclick=()=>{$('help').showModal();$('help').scrollTop=0;};
  $('backup').onclick=()=>{$('help').showModal();$('help').scrollTop=$('help').scrollHeight;};
  $('close').onclick=()=>$('help').close();
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && active && !busy && !$('help').open) leave();
  });
  setLocale(lang);
})();
