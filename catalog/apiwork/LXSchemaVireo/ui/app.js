'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const element=(tag,cls='',text='')=>{
    const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
  };
  const paths={
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
    edit:'m5 15 12-12 4 4L9 19l-5 1zM14 6l4 4M13 20h8',
    braces:'M8 3C3 3 9 12 3 12c6 0 0 9 5 9M16 3c5 0-1 9 5 9-6 0 0 9-5 9',
    schema:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    copy:'M8 8h12v13H8zM4 16V3h12',
    route:'M4 3h6v6H4zM14 15h6v6h-6zM7 9v6q0 3 3 3h4',
    pointer:'m4 3 6 17 3-7 7-3zM14 14l6 6',
    shield:'m12 2 9 4v5q0 7-9 11-9-4-9-11V6zM8 11l3 3 5-5',
    warn:'m12 3 10 17H2zM12 9v4m0 3h.01',
    arrow:'m9 6 6 6-6 6',
    box:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10'
  };
  function icon(key) {
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('class','glyph');svg.setAttribute('aria-hidden','true');
    p.setAttribute('d',paths[key]);svg.append(p);return svg;
  }
  document.querySelectorAll('[data-icon]').forEach(i=>i.replaceWith(icon(i.dataset.icon)));
  const sample={
    query:[
      'query NightSky($id: ID!) {',
      '  target: star(id: $id) {',
      '    name',
      '    constellation',
      '    planets(first: 3, confirmed: true) {',
      '      name',
      '      radius',
      '      orbitalPeriod',
      '      discovery {',
      '        year',
      '        method',
      '      }',
      '    }',
      '    legacyCode',
      '    magnitudeV',
      '  }',
      '}'
    ].join('\n'),
    schema:[
      'type Query {','  "Look up a star by its catalog identifier."',
      '  star("Catalog identifier" id: ID!): Star','}',
      'type Star {','  "Preferred name of the host star."','  name: String!',
      '  "Constellation that contains this star."','  constellation: String',
      '  "Planets orbiting this star, ordered by orbital period."',
      '  planets(','    "Maximum number of planets" first: Int = 10',
      '    "Only verified discoveries" confirmed: Boolean = false','  ): [Planet!]!',
      '  "Identifier from the original star catalog."',
      '  legacyCode: String @deprecated(reason: "Use catalogId for the current identifier.")',
      '  "Stable identifier for this star."','  catalogId: ID!',
      '  "Apparent magnitude in the visual band."','  visualMagnitude: Float','}',
      'type Planet {','  "Catalog name of the planet."','  name: String!',
      '  "Planetary radius relative to Earth."','  radius: Float',
      '  "Time to complete one orbit, in days."','  orbitalPeriod: Float',
      '  "First reported observation."','  discovery: Discovery','}',
      'type Discovery {','  "Year of first detection."','  year: Int!',
      '  "Observation technique."','  method: String!','}'
    ].join('\n')
  };
  const pref='LXSchemaVireo.language';
  let lang='en';
  try { if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN'; } catch {}
  const t=k=>messages[lang][k];
  const lineText=n=>lang==='en'?'Line '+n:'第 '+n+' 行';
  let data=sample,doc=SchemaVireo.trace(data.schema,data.query),index=3,issues=false,mode='query',timer;
  let lastError=null,working=false;
  const current=()=>doc.rows[index];
  const review=r=>r.status!=='ok'||r.deprecated||r.unknownArgs.length||r.args.some(a=>a.missing||(a.deprecated&&a.value!==null));
  const warning=r=>r.status!=='ok'?r.status:r.deprecated?'deprecated':review(r)?'attention':'';
  const pressed=(id,v)=>$(id).setAttribute('aria-pressed',String(v));
  function toast(msg) {
    $('toast').textContent=msg; clearTimeout(timer);
    timer=setTimeout(()=>$('toast').textContent='',2600);
  }
  async function copy(text) {
    try {await navigator.clipboard.writeText(text);toast(t('copied'));}
    catch {toast(t('copyFail'));}
  }
  function button(cls,label,action) {
    const b=element('button',cls,label);b.onclick=action;return b;
  }
  function jump(i,focus=false) {
    index=i;
    if(mode!=='query') {mode='query';renderSource();}
    selectSource(true,focus);detail();markRows();
  }
  const position=r=>data.query.slice(r.start,r.fieldStart).includes('\n')?r.fieldStart:r.start;
  function selectSource(scroll,focus) {
    const source=$('code');
    source.querySelectorAll('.selected').forEach(e=>e.classList.remove('selected'));
    source.querySelectorAll('[aria-current]').forEach(e=>e.removeAttribute('aria-current'));
    const b=source.querySelector('[data-pos="'+position(current())+'"]');
    if(!b) return;
    b.parentElement.classList.add('selected'); b.setAttribute('aria-current','true');
    if(scroll) {
      const a=b.getBoundingClientRect(),s=source.getBoundingClientRect();
      if(a.top<s.top||a.bottom>s.bottom||a.left<s.left||a.right>s.right) b.scrollIntoView({block:'nearest',inline:'center'});
      if(focus) b.focus({preventScroll:true});
    }
  }
  function syntax(line,text) {
    const re=/#[^\n]*|"(?:[^"\\]|\\.)*"|\$\w+|\b(?:query|mutation|subscription|fragment|on|true|false|null)\b|\b\d+(?:\.\d+)?\b|[{}()[\]!:,=]/g;
    let from=0;
    for(const m of text.matchAll(re)) {
      const s=m[0];
      line.append(text.slice(from,m.index),element('span',s[0]==='#'?'comment':s[0]==='$'?'variable':/^[{}()[\]!:,=]$/.test(s)?'punct':/^["\d]|^(true|false|null)$/.test(s)?'literal':'keyword',s));
      from=m.index+s.length;
    }
    if(from<text.length) line.append(text.slice(from));
  }
  function renderSource() {
    const box=$('code'),isQuery=mode==='query';
    pressed('queryTab',isQuery);pressed('schemaTab',!isQuery);
    box.setAttribute('aria-label',t(mode));box.replaceChildren();box.scrollTop=box.scrollLeft=0;
    $('format').textContent=isQuery?'GraphQL':doc.format;
    $('hint').textContent=t(isQuery?'click':'schemaHint');
    document.querySelector('.viewer').classList.toggle('sky',isQuery&&data===sample);
    if(!isQuery) {box.append(element('pre','raw',data.schema));return;}
    const positions=new Map();
    doc.rows.forEach((r,i)=>{const start=position(r);if(!positions.has(start)) positions.set(start,i);});
    const sorted=Array.from(positions.keys()).sort((a,b)=>a-b);
    const lines=data.query.split('\n');
    let offset=0,next=0;
    const group=document.createDocumentFragment();
    lines.forEach((text,k)=>{
      const line=element('div','codeLine');
      line.dataset.line=k+1;
      let pos=0;
      while(next<sorted.length && sorted[next]<offset+text.length) {
        const start=sorted[next++], i=positions.get(start),row=doc.rows[i];
        syntax(line,text.slice(pos,start-offset));
        const b=button('field '+row.status,'',()=>jump(i));
        const value=data.query.slice(start,row.end);
        if(row.alias&&start===row.start) {
          b.append(element('span','alias',row.alias),value.slice(row.alias.length));
        } else b.textContent=value;
        b.dataset.row=i;b.dataset.pos=start;
        b.title=row.path+' · '+(row.type||t(row.status));
        if(review(row)) {
          b.classList.add('flagged');b.title+=' · '+t(warning(row));
          b.setAttribute('aria-label',b.title);
        }
        line.append(b);
        pos=row.end-offset;
      }
      syntax(line,text.slice(pos));group.append(line);
      offset+=text.length+1;
    });
    box.append(group);selectSource(false,false);
  }
  function detail() {
    const r=current(),trail=$('trail'),body=$('detail');
    body.replaceChildren();body.scrollTop=0;trail.replaceChildren();
    const lineage=[...r.ancestors,index];
    lineage.forEach((id,i)=>{
      const field=doc.rows[id];
      if(i) trail.append(icon('arrow'));
      const name=field.parent||'?';
      trail.append(i?button('crumb',name,()=>jump(lineage[i-1])):element('span','',name));
    });
    trail.append(icon('arrow'),element('strong','',r.field));trail.scrollLeft=trail.scrollWidth;
    $('line').textContent=lineText(r.line);$('line').title=t('back');
    const title=element('div','fieldTitle');
    title.append(element('h2','',r.field));
    if(r.type) title.append(element('code','return',r.type));
    const copyBtn=button('iconButton','',()=>copy(r.path));copyBtn.append(icon('copy'));
    copyBtn.title=t('copyPath');copyBtn.setAttribute('aria-label',t('copyPath'));
    const response=element('div','response');
    response.append(element('span','',t('path')),element('code','',r.path),copyBtn);
    body.append(title,response);
    if(r.alias) body.append(element('div','aliasLabel',t('alias')+' · '+r.alias+' → '+r.field));
    if(r.status==='ok') body.append(element('p','desc',r.description||t('noDesc')));
    if(r.typeDescription) body.append(element('p','typeDesc',t('typeDesc')+' · '+r.typeDescription));
    function alert(label,text) {
      const note=element('div','notice');
      note.append(icon('warn'),element('strong','',t(label)),element('span','',text));body.append(note);
    }
    if(r.status!=='ok') alert(r.status,t(r.status==='missing'?'check':'parent'));
    if(r.deprecated) alert('deprecated',r.implicitReason?t('defaultReason'):r.reason??t('noReason'));
    if(r.unknownArgs.length) alert('unknown',r.unknownArgs.join(', '));
    if(r.args.length) {
      const table=element('table'),head=table.createTHead().insertRow();
      for(const k of ['arguments','type','default','supplied']) head.append(element('th','',t(k)));
      const tbody=table.createTBody();
      for(const a of r.args) {
        const tr=tbody.insertRow();
        const cell=element('th','',a.name);
        if(a.description) cell.append(element('small','',a.description));
        if(a.deprecated) cell.append(element('small','argWarn',t('deprecated')+' · '+(a.implicitReason?t('defaultReason'):a.reason??t('noReason'))));
        tr.append(cell,element('td','argType',a.type),element('td','',a.defaultValue??'—'),
          element('td',a.missing?'argWarn':'supplied',a.missing?t('missingArg'):(a.value??'—')));
      }
      body.append(table);
    }
  }
  function markRows() {
    $('rows').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.row===index)));
  }
  function list() {
    const text=$('search').value.trim().toLowerCase(),rows=$('rows'),group=document.createDocumentFragment();
    const multi=new Set(doc.rows.map(r=>r.operation)).size>1;
    rows.replaceChildren();
    pressed('issues',issues);pressed('all',!issues);
    $('issues').textContent=t('issues')+'  '+doc.rows.filter(review).length;
    doc.rows.forEach((r,i)=>{
      if(issues&&!review(r)) return;
      if(text&&![r.operation,r.path,r.field,r.type,r.parent].some(x=>x?.toLowerCase().includes(text))) return;
      const b=button('pathRow','',()=>jump(i));
      b.dataset.row=i;
      const label=(multi?r.operation+' / ':'')+r.path;
      const caption=element('code','pathText',label);
      const mark=warning(r);
      b.append(icon(mark?'warn':'box'),caption);
      if(mark) b.append(element('span','tag warn',t(mark)));
      else if(r.alias) b.append(element('span','tag',t('alias')));
      b.append(element('code','rowType',r.type??'—'));
      b.title=label+' · '+(r.type||t(r.status));group.append(b);
    });
    $('count').textContent=group.childElementCount;
    if(!group.childElementCount) group.append(element('p','noResults',t('none')));
    rows.append(group);markRows();
  }

  function showError() {
    $('error').textContent=lastError?(lastError.local?lastError.local(lang):t('fileError')):'';
  }
  function draw() {
    document.documentElement.lang=lang;
    document.title='LXSchemaVireo · '+t('title');
    document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
    document.querySelectorAll('[data-label]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.label)));
    pressed('en',lang==='en');pressed('zh',lang==='zh-CN');
    $('editLang').textContent=lang==='en'?'简体中文':'English';
    $('source').textContent=t(data===sample?'sampleLabel':'userLabel');
    $('search').placeholder=t('search');$('find').placeholder=t('find');
    $('summary').textContent=doc.rows.length+' '+t('fields')+'   ·   '+doc.format;
    $('exportHint').textContent=doc.rows.length+' '+t('fields')+'. '+t('out');
    $('toast').textContent='';showError();
    renderSource();detail();list();
  }
  function language(v) {
    const keep=['rows','code','detail'].map(id=>[$(id),$(id).scrollTop,$(id).scrollLeft]);
    lang=v;
    try { localStorage.setItem(pref,v); } catch {}
    draw();
    for(const [e,top,left] of keep) {e.scrollTop=top;e.scrollLeft=left;}
  }
  $('en').onclick=()=>language('en');$('zh').onclick=()=>language('zh-CN');
  $('editLang').onclick=()=>language(lang==='en'?'zh-CN':'en');
  $('queryTab').onclick=()=>{mode='query';renderSource();selectSource(true,false);};
  $('schemaTab').onclick=()=>{mode='schema';renderSource();};
  $('line').onclick=()=>jump(index,true);
  $('copyCode').onclick=()=>copy(data[mode]);
  $('all').onclick=()=>{issues=false;list();};
  $('issues').onclick=()=>{issues=true;list();};
  $('search').oninput=list;
  $('help').onclick=()=>$('guide').showModal();
  $('export').onclick=()=>$('output').showModal();
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  for(const ext of ['json','md']) $(ext).onclick=()=>{
    const payload=ext==='json'?JSON.stringify(doc,null,2):SchemaVireo.markdown(doc,lang);
    const link=element('a');
    link.href=URL.createObjectURL(new Blob([payload],{type:ext==='json'?'application/json':'text/markdown;charset=utf-8'}));
    link.download='LXSchemaVireo.'+ext;link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    $('output').close();
  };

  const draft=()=>({schema:$('schema').value,query:$('query').value});
  function setDraft(pair) {
    $('schema').value=pair.schema;$('query').value=pair.query;
    lastError=null;showError();
  }
  function confirmReplace() {
    return (!draft().schema&&!draft().query)||confirm(t('replace'));
  }
  $('edit').onclick=()=>{setDraft(data);$('editor').showModal();$('schema').focus();};
  $('sample').onclick=()=>{if(confirmReplace()) setDraft(sample);};
  $('clear').onclick=()=>{if(confirmReplace()) setDraft({schema:'',query:''});};
  $('cancel').onclick=()=>$('editor').close();
  $('editor').oncancel=e=>{if(working) e.preventDefault();};
  function busy(v) {
    working=v;
    $('editor').setAttribute('aria-busy',String(v));
    $('editor').querySelectorAll('button,textarea').forEach(b=>b.disabled=v);
    $('apply').textContent=t(v?'busy':'apply');
  }
  for(const id of ['schema','query']) {
    const input=$(id+'File');
    $(id==='query'?'importQuery':'importSchema').onclick=()=>input.click();
    input.onchange=async()=>{
      const file=input.files[0];input.value='';
      if(!file || ($(id).value&&!confirm(t('replace')))) return;
      busy(true);
      try {
        if(file.size>SchemaVireo.limits[id]*4) throw new Error();
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
        if(text.length>SchemaVireo.limits[id]) throw new Error();
        $(id).value=text;lastError=null;
      } catch {lastError={};}
      finally {busy(false);showError();$(id).focus();}
    };
  }
  $('apply').onclick=()=>{
    const pair=draft();busy(true);lastError=null;showError();
    setTimeout(()=>{
      try {
        const next=SchemaVireo.trace(pair.schema,pair.query);
        data=pair.schema===sample.schema&&pair.query===sample.query?sample:pair;
        index=data===sample?3:0;
        doc=next;mode='query';issues=false;$('search').value='';
        $('editor').close();draw();
        $('rows').scrollTop=0;
      } catch(e) {
        lastError=e;showError();
      } finally {
        busy(false);
        if(lastError) {
          const input=$(lastError.code==='sdl'||lastError.code==='json'||!pair.schema.trim()?'schema':'query');
          input.focus();
          if(lastError.line) {
            const lines=input.value.split('\n');
            const pos=lines.slice(0,lastError.line-1).reduce((sum,x)=>sum+x.length+1,0);
            input.setSelectionRange(pos,pos+(lines[lastError.line-1]?.length||0));
          }
        }
      }
    },35);
  };
  let choices=[],active=0;
  function focusAction(id) {
    $('palette').close();$(id).focus();
  }
  function options() {
    const needle=$('find').value.trim().toLowerCase();
    const ids=['edit','export','queryTab','schemaTab','copyCode','search','issues','all','en','zh','help'];
    const label=id=>id==='search'?t('search'):$(id).textContent.trim();
    choices=ids.filter(id=>label(id).toLowerCase().includes(needle));
    const box=$('options');box.replaceChildren();
    choices.forEach((id,i)=>{
      const btn=button(i===active?'active':'',label(id),()=>focusAction(id));
      if(i===active) btn.setAttribute('aria-current','true');
      box.append(btn);
    });
    if(!choices.length) box.append(element('p','',t('noActions')));
    box.children[active]?.scrollIntoView({block:'nearest'});
  }
  function palette() {
    if(document.querySelector('dialog[open]')) return;
    active=0;$('find').value='';$('palette').showModal();options();$('find').focus();
  }
  $('commands').onclick=palette;
  document.addEventListener('keydown',e=>{
    if(e.altKey&&(e.key==='/'||e.code==='Slash')) {e.preventDefault();palette();}
  });
  $('find').oninput=()=>{active=0;options();};
  $('find').onkeydown=e=>{
    if(e.key==='Escape') {e.preventDefault();$('palette').close();}
    if(!choices.length) return;
    if(e.key==='Enter') {e.preventDefault();focusAction(choices[active]);}
    if(e.key==='ArrowUp'||e.key==='ArrowDown') {
      e.preventDefault();active=(active+choices.length+(e.key==='ArrowUp'?-1:1))%choices.length;options();
    }
  };
  draw();
})();
