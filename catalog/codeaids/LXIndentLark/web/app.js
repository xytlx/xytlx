const $=id=>document.getElementById(id);
const main=document.querySelector('main');
const fields=['target','snippet'];
const key='LXIndentLark.language';
const samples={
  python:{
    target:'def build_report(orders):\n  rows = []\n  for order in orders:\n    total = order.amount\n    rows.append((order.id, total))\n  return rows',
    line:5,
    snippet:'if order.is_member:\n    discount = total * 0.10\n    if discount > 25:\n        discount = 25\n    total -= discount\n    log_saving(order.id, discount)'
  },
  js:{
    target:'function collect(events) {\n    const items = [];\n    for (const event of events) {\n        items.push(event);\n    }\n    return items;\n}',
    line:4,
    snippet:'if (event.kind === "alert") {\n  const label = event.label.trim();\n  if (label.length > 0) {\n    notify(label);\n  } else {\n    notify("Untitled");\n  }\n}'
  },
  tabs:{
    target:'function sync(tasks: Task[]) {\n\tfor (const task of tasks) {\n\t\tconst id = task.id;\n\t\tqueue.add(id);\n\t}\n}',
    line:4,
    snippet:'if (!task.ready) {\n  if (task.retries < 3) {\n    retry(id);\n  }\n  continue;\n}'
  }
};
let locale='en', example='python', level, line=1, context=true, guides=true;
let output, timer, copiedTimer, pending, revision=0, busyFile=false;
const raw={target:'',snippet:''};
const custom=new Set();
try { if(localStorage.getItem(key)==='zh-CN') locale='zh-CN'; } catch {}
const t=(id,count)=>labels[locale][id].replace('{count}',count);
const alertText=id=>alerts[locale][id]||alerts[locale].invalid;
const normalized=text=>text.replace(/\r\n?/g,'\n');
function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','icon');
  svg.setAttribute('aria-hidden','true');
  const use=document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','#i-'+name);
  svg.append(use);
  return svg;
}
function translate(next,persist=false) {
  locale=next;
  if(persist) try { localStorage.setItem(key,locale); } catch {}
  document.documentElement.lang=locale;
  document.title='LXIndentLark · '+t('title');
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  document.querySelectorAll('[data-a]').forEach(e=>{
    e.title=t(e.dataset.a);
    e.setAttribute('aria-label',e.title);
  });
  document.querySelectorAll('[data-ph]').forEach(e=>e.placeholder=t(e.dataset.ph));
  $('en').setAttribute('aria-pressed',locale==='en');
  $('zh').setAttribute('aria-pressed',locale==='zh-CN');
  if(!busyFile) render();
}

// Build the highlighting layer from text nodes. Code is never injected as HTML.
const token=/\/\/.*|#.*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:if|else|elif|for|of|in|return|def|function|const|let|var|while|from|import|continue|async|await|new|class|break|try|except|not|and|or|true|false)\b|\b[\w$]+(?=\()|\b\d+(?:\.\d+)?\b/g;
function span(parent,cls,text) {
  const part=document.createElement('span');
  part.className=cls;
  part.textContent=text;
  parent.append(part);
  return part;
}
function drawLine(parent,text,n,kind,step) {
  const row=document.createElement('div');
  row.className='row '+kind;
  const num=span(row,'num',String(n));
  num.setAttribute('aria-hidden','true');
  const body=span(row,'code','');
  if (text.length>2500) {body.textContent=text;parent.append(row);return;}
  const indent=/^[ \t]*/.exec(text)[0];
  // Mixed prefixes use native tab stops to stay aligned with the editing surface.
  if(indent.includes('\t') && indent.includes(' ')) body.append(indent);
  else if(indent.length>96) body.append(indent);
  else {
    const tab=indent.startsWith('\t');
    const stride=tab?1:step;
    for(let i=0;i<indent.length;i+=stride) {
      const part=indent.slice(i,i+stride);
      span(body,tab?'ind tab':'ind',guides?(tab?'→':'·'.repeat(part.length)):part);
    }
  }
  const rest=text.slice(indent.length);
  let offset=0;
  if(!kind.includes('context') && rest.length<1000) {
    for (const match of rest.matchAll(token)) {
      const word=match[0];
      body.append(rest.slice(offset,match.index));
      const cls=/^[#/]/.test(word)?'comment':/^["']/.test(word)?'str':
        /^\d/.test(word)?'digit':rest[match.index+word.length]==='('?'fn':'kw';
      span(body,cls,word);
      offset=match.index+word.length;
    }
  }
  body.append(rest.slice(offset));
  parent.append(row);
}
function sync(id) {
  const field=$(id),mirror=$(id+'Mirror');
  mirror.scrollTop=field.scrollTop;
  mirror.scrollLeft=field.scrollLeft;
}
function mirror(id,step) {
  const field=$(id), layer=$(id+'Mirror');
  layer.replaceChildren();
  const tooLong=field.value.length>65536 || field.value.split('\n',2001).length>2000;
  field.style.color=tooLong?'var(--ink)':'';
  if(tooLong) return;
  const fragment=document.createDocumentFragment();
  field.value.split('\n').forEach((v,i)=>drawLine(fragment,v,i+1,id==='target' && i+1===line?'anchor':'',step));
  layer.append(fragment);
  sync(id);
}
function preview(r) {
  const pane=$('preview');
  const oldTop=pane.scrollTop,oldLeft=pane.scrollLeft;
  const fragment=document.createDocumentFragment();
  const step=r.analysis.target.step;
  const target=normalized(raw.target).split('\n');
  const added=normalized(r.code).split('\n');
  if (added.at(-1)==='') added.pop();
  const combined=context && !r.protected;
  const insert=combined?line-1:0;
  if(combined) target.slice(0,insert).forEach((v,i)=>drawLine(fragment,v,i+1,'context',step));
  added.forEach((v,i)=>{
    const cls=context && raw.target && !r.protected ? 'inserted'+(i===0?' start':'')+(i===added.length-1?' end':''):'standalone';
    drawLine(fragment,v,i+1+insert,cls,step);
  });
  if(combined && raw.target) target.slice(insert).forEach((v,i)=>drawLine(fragment,v,i+1+insert+added.length,'context',step));
  pane.replaceChildren(fragment);
  pane.scrollLeft=oldLeft;
  pane.scrollTop=oldTop;
  const first=pane.querySelector('.inserted');
  if(first && pane.dataset.line!==String(line)) {
    const y=first.offsetTop;
    if(y<oldTop || y+48>oldTop+pane.clientHeight) pane.scrollTop=Math.max(0,y-76);
  }
  pane.dataset.line=String(line);
}
function describe(part) {
  if(part.style==='tabs') return t('tab');
  if(part.style==='mixed') return t('mixed');
  return part.step===1?t('oneSpace'):t('unit',part.step);
}
function numberLines(n) { return n===1?t('oneLine'):t('lineCount',n); }
function resetCopy() {
  clearTimeout(copiedTimer);
  $('copy').replaceChildren(icon('copy'),t('copy'));
}
function showNotice(text) {
  $('notice').hidden=!text;
  $('notice').textContent=text;
}
function status(text,caution=false) {
  $('status').classList.toggle('caution',caution);
  $('status').replaceChildren(icon(caution?'warn':'ok'),text);
}
function render() {
  clearTimeout(timer);
  revision++;
  resetCopy();
  $('example').value=example;
  $('sampleTag').hidden=example==='custom';
  $('guides').setAttribute('aria-pressed',guides);
  $('auto').setAttribute('aria-pressed',level===undefined);
  $('levels').value=level>6?String(level):'';
  $('levels').classList.toggle('chosen',level>6);
  const request={...raw,line};
  if(level!==undefined) request.level=level;
  for(const k of ['style','step','sourceStep']) if($(k).value) request[k]=k==='style'?$(k).value:Number($(k).value);
  $('step').disabled=request.style==='tabs';
  $('settings').classList.toggle('active',!!(request.style||request.step||request.sourceStep));
  const n=$('target').value.split('\n',2001).length;
  $('line').max=n;
  $('line').value=line||'';
  let error;
  $('line').setAttribute('aria-invalid',!Number.isInteger(line)||line<1||line>n);
  try { output=matchIndent(request); }
  catch (e) { output=null;error=alertText(e.message); }
  const a=output?.analysis;
  $('context').disabled=!!output?.protected;
  $('context').setAttribute('aria-pressed',context && !output?.protected);
  $('only').setAttribute('aria-pressed',!context || !!output?.protected);
  mirror('target',a?.target.step||4);
  mirror('snippet',a?.source.step||4);
  for(let i=0;i<=6;i++){
    $('lv'+i).setAttribute('aria-pressed',level===i);
    $('lv'+i).classList.toggle('current',level===undefined && a?.level===i);
  }
  const marker=id=>example==='custom' && !custom.has(id) && raw[id] ? t('example')+' · ' : '';
  $('snippetCount').textContent=marker('snippet')+numberLines($('snippet').value.split('\n').length);
  $('targetRead').textContent=a?describe(a.target):'—';
  $('snippetRead').textContent=a?describe(a.source):'—';
  $('targetMeta').textContent=marker('target')+t('targetLine');
  $('snippetMeta').textContent=[...new Set(raw.snippet.match(/\r\n?|\n/g)||[])].map(e=>e==='\n'?'LF':e==='\r'?'CR':'CRLF').join(' / ');
  const empty=output?.warnings.includes('empty');
  const locked=!output || output.protected;
  $('copy').disabled=$('save').disabled=locked;
  if(!output || empty) {
    $('preview').replaceChildren();
    span($('preview'),'placeholder',error||alertText('empty'));
    status(t(error?'problem':'empty'),Boolean(error));
    $('summary').textContent='';
    showNotice(error||'');
  } else {
    preview(output);
    const warnings=output.warnings.map(alertText);
    showNotice(warnings.join(' '));
    status(locked?t('protected'):warnings.length?t('warning'):a.changed===0?t('same'):a.changed===1?t('one'):t('changed',a.changed),warnings.length>0);
    $('summary').textContent=locked?'':describe(a.source)+' → '+describe(a.target)+'  ·  '+(a.level===null?t('precise'):t('level')+' '+a.level);
  }
  main.setAttribute('aria-busy','false');
}
function pendingRender() {
  revision++;
  main.setAttribute('aria-busy','true');
  $('copy').disabled=$('save').disabled=true;
  $('status').textContent=t('loading');
  clearTimeout(timer);
  timer=setTimeout(render,45);
}
function setLineFromCaret() {
  const field=$('target');
  const next=field.value.slice(0,field.selectionStart).split('\n').length;
  if(next!==line) {line=next;render();}
}
function setInput(id,text) {
  raw[id]=text;
  $(id).value=text;
  $(id).scrollTop=$(id).scrollLeft=0;
}
function resetOptions() {
  level=undefined;
  for (const k of ['style','step','sourceStep']) $(k).value='';
}
function loadExample(name) {
  const sample=samples[name];
  example=name;
  custom.clear();
  for(const id of fields) setInput(id,sample?.[id]||'');
  resetOptions();
  context=true;
  line=sample?.line||1;
  $('preview').scrollTop=$('preview').scrollLeft=0;
  render();
  if(!sample) $('target').focus();
}
function protect(ids,act) {
  if(!ids.some(id=>custom.has(id) && raw[id])) return act();
  pending=act;
  $('ask').showModal();
}
function changed(id) {
  custom.add(id);
  example='custom';
  if(id==='target') line=$('target').value.slice(0,$('target').selectionStart).split('\n').length;
  pendingRender();
}
for(const id of fields) {
  const field=$(id);
  field.addEventListener('input',()=>{
    // Native text controls use LF. Keep the original separators for unchanged
    // lines when editing an imported or pasted block.
    const before=normalized(raw[id]),after=field.value;
    const previous=raw[id].split(/\r\n?|\n/);
    const endings=raw[id].match(/\r\n?|\n/g)||[];
    const next=after.split('\n');
    let tail=0;
    while(tail<Math.min(previous.length,next.length) && previous.at(-1-tail)===next.at(-1-tail)) tail++;
    if(before!==after) raw[id]=next.map((v,i)=>{
      const old=i>=next.length-tail-1?i+previous.length-next.length:i;
      return v+(i===next.length-1?'':endings[old]||'\n');
    }).join('');
    changed(id);
  });
  field.addEventListener('paste',e=>{
    const pasted=e.clipboardData?.getData('text/plain');
    if(pasted && field.selectionStart===0 && field.selectionEnd===field.value.length && normalized(pasted)!==field.value) {
      // Retain the paste event's exact separators while allowing native undo.
      raw[id]=pasted;
    }
  });
  field.addEventListener('scroll',()=>sync(id));
  $(id+'Open').onclick=()=>$(id+'File').click();
  $(id+'File').onchange=async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if(!file || busyFile) return;
    clearTimeout(timer);
    busyFile=true;
    main.inert=true;
    main.setAttribute('aria-busy','true');
    $('status').textContent=t('busy');
    let text, fileError;
    try {
      if(file.size>262144) throw Error();
      text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
      rows(text);
    } catch (error) {
      fileError=alerts[locale][error.message] || t('invalidFile');
      text=undefined;
    } finally {
      main.inert=false;
      busyFile=false;
      render();
    }
    if(text===undefined) return showNotice(fileError);
    protect([id],()=>{
      setInput(id,text);
      example='custom';
      custom.add(id);
      if(id==='target') line=1;
      render();
    });
  };
}
$('target').onclick=setLineFromCaret;
$('target').onkeyup=e=>{if(/^(Arrow|Page|End|Home)/.test(e.key)) setLineFromCaret()};
$('line').oninput=()=>{
  line=Number($('line').value);
  render();
  $('target').scrollTop=Math.max(0,(line-3)*parseFloat(getComputedStyle($('target')).lineHeight));
};

$('confirm').onclick=()=>{const task=pending;$('ask').close();task?.()};
$('ask').onclose=()=>{pending=undefined};
document.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
$('example').onchange=e=>{
  const next=e.target.value;
  e.target.value=example;
  protect(fields,()=>loadExample(next));
};
$('clear').onclick=()=>protect(fields,()=>loadExample('custom'));
$('help').onclick=()=>$('guide').showModal();
$('settings').onclick=()=>$('prefs').showModal();
$('reset').onclick=()=>{resetOptions();render()};
for(const id of ['step','sourceStep']) for(let i=1;i<=8;i++) $(id).add(new Option(i,i));
for(const id of ['style','step','sourceStep']) $(id).onchange=render;
$('guides').onclick=()=>{guides=!guides;render()};
$('context').onclick=()=>{context=true;$('preview').dataset.line='';render()};
$('only').onclick=()=>{context=false;render()};
$('auto').onclick=()=>{level=undefined;render()};
for(let i=0;i<=6;i++) $('lv'+i).onclick=()=>{level=i;render()};
for(let i=7;i<=32;i++) $('levels').add(new Option(i,i));
$('levels').onchange=()=>{level=Number($('levels').value)||undefined;render()};
$('en').onclick=()=>translate('en',true);
$('zh').onclick=()=>translate('zh-CN',true);
$('copy').onclick=async()=>{
  if(!output || output.protected) return;
  const value=output.code,at=revision;
  try {
    await navigator.clipboard.writeText(value);
    if(revision!==at) return;
    resetCopy();
    $('copy').replaceChildren(icon('check'),t('copied'));
    copiedTimer=setTimeout(resetCopy,1800);
  } catch {
    if(revision!==at) return;
    $('copyArea').value=value;
    $('manual').showModal();
    $('copyArea').select();
  }
};
$('save').onclick=()=>{
  if(!output || output.protected) return;
  const link=document.createElement('a');
  link.download='snippet.txt';
  link.href=URL.createObjectURL(new Blob([output.code],{type:'text/plain;charset=utf-8'}));
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
translate(locale);
loadExample('python');
