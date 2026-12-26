'use strict';
const $=id=>document.getElementById(id);
const el=(tag,cls='',content='')=>{
  const n=document.createElement(tag);
  if(cls) n.className=cls;
  n.textContent=content;
  return n;
};
const named=(node,name)=>{
  node.setAttribute('aria-label',name);
  node.title=name;
};
const pref='LXPromptTiller.lang';
let lang='en';
try { if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN'; } catch {}
const t=key=>labels[key][lang==='en'?0:1];
const sample={
  name:'gallery-guide', title:'Gallery audio guide',
  description:'Write a short museum tour for a specific audience.',
  arguments:[
    {name:'work',description:'Title of the artwork',required:true},
    {name:'audience',description:'Who is listening?',required:true},
    {name:'note',description:'Extra direction for the narrator',required:false}
  ],
  messages:[
    {role:'user',text:'Create a 60-second audio guide for “{{work}}”. Write for {{audience}}.'},
    {role:'assistant',text:'What should the listener notice first, and how should the narration sound?'},
    {role:'user',text:'Start with the light in the painting. {{note}} End with a question for {{audience}}.'}
  ]
};
let pack={format:Tiller.format,prompts:[sample]};
let inputs=[{work:'The Apricot Grove',audience:'first-time visitors',note:'Use a warm voice.'}];
let current=0, last=0, jsonView=false, clipboard='', timer, isExample=true;
const active=()=>pack.prompts[current];
const values=()=>inputs[current];
const dialog=document.querySelector('dialog');
function notify(message,event=''){
  clearTimeout(timer);
  $('status').hidden=false;
  $('status').dataset.event=event;
  $('status').textContent=message;
  timer=setTimeout(()=>$('status').hidden=true,4800);
}
function diagnostic(e){
  const label=Object.hasOwn(labels,e.code)?t(e.code):t('failed');
  return [e.prompt,e.at?t('message')+' '+e.at:'',label,e.key].filter(Boolean).join(' · ');
}
function resize(node){
  node.style.height='auto';
  node.style.height=(node.scrollHeight+node.offsetHeight-node.clientHeight)+'px';
}
function autoSize(){
  document.querySelectorAll('[data-value],[data-message]').forEach(resize);
}
function textButton(id,desc,symbol,handler){
  const button=el('button','bare small');
  button.id=id;
  button.type='button';
  named(button,desc);
  button.append(icon(symbol));
  button.onclick=handler;
  return button;
}
function staticLabels(){
  document.documentElement.lang=lang;
  document.title='LXPromptTiller · '+t('subtitle');
  for(const node of document.querySelectorAll('[data-label],[data-icon]')){
    node.replaceChildren();
    if(node.dataset.icon) node.append(icon(node.dataset.icon));
    if(node.dataset.label) node.append(t(node.dataset.label));
  }
  named($('details'),t('details'));
  named($('x'),t('close'));
  named($('templates'),t('select'));
  for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',String(id===(lang==='en'?'en':'zh')));
}
function redraw(focus){
  last=Math.min(last,Math.max(0,active().messages.length-1));
  $('templates').replaceChildren(...pack.prompts.map((p,i)=>new Option(p.title+' · '+p.name,i)));
  $('templates').value=current;
  $('headline').textContent=active().title;
  $('sample').hidden=active()!==sample||!isExample;
  $('description').textContent=active().description;
  $('pack-info').replaceChildren(icon('box'),t('count')+' · '+pack.prompts.length);
  $('param-count').textContent=active().arguments.length;
  $('msg-count').textContent=active().messages.length;
  $('insert').disabled=!active().messages.length||!active().arguments.length;
  $('fields').replaceChildren(...active().arguments.map(field));
  if(!active().arguments.length) $('fields').append(el('p','hint',t('noArgs')));
  $('messages').replaceChildren(...active().messages.map(turn));
  autoSize();
  preview();
  if(focus) $(focus)?.focus();
}
function dirty(){
  if(active()===sample) isExample=false;
  $('sample').hidden=true;
}
function field(arg,i){
  const box=el('div','field'), row=el('div','row'),name=el('label','',arg.name);
  const edit=textButton('edit-arg-'+i,t('arg')+' '+arg.name,'edit',()=>editArg(i));
  const tag=el('span','flag'+(arg.required?'':' optional'),t(arg.required?'required':'optional'));
  row.append(name,tag,edit);
  const hint=el('div','sub',arg.description);
  hint.id='desc-'+i;
  const input=el('textarea');
  input.id=name.htmlFor='value-'+i;
  input.dataset.value=arg.name;
  input.rows=1;
  input.maxLength=262144;
  input.required=arg.required;
  input.placeholder=t('value');
  input.setAttribute('aria-describedby',hint.id);
  input.value=Object.hasOwn(values(),arg.name)?values()[arg.name]:'';
  input.oninput=()=>{
    Object.defineProperty(values(),arg.name,{value:input.value,configurable:true,enumerable:true,writable:true});
    resize(input);
    preview();
  };
  box.append(row,hint,input);
  return box;
}
function roleLabel(role){
  const node=el('span','role '+role);
  node.append(icon(role),t(role));
  return node;
}
function turn(m,i){
  const wrap=el('div','turn'),sheet=el('div','sheet'),row=el('div','row');
  const role=roleLabel(m.role),select=el('select');
  select.append(new Option(t('user'),'user'),new Option(t('assistant'),'assistant'));
  select.value=m.role;
  select.id='role-'+i;
  named(select,t('role')+' '+(i+1));
  select.onchange=()=>{m.role=select.value;dirty();redraw(select.id)};
  role.append(icon('down'),select);
  row.append(role,el('div','push'));
  const list=active().messages;
  for(const [op,delta] of [['up',-1],['down',1]]){
    const j=i+delta;
    const move=textButton(op+'-'+i,t(op)+' · '+t('message')+' '+(i+1),op,()=>{
      [list[i],list[j]]=[list[j],list[i]];
      dirty();last=j;redraw('message-'+j);
    });
    move.disabled=j<0||j>=list.length;
    row.append(move);
  }
  row.append(textButton('remove-'+i,t('delete')+' · '+t('message')+' '+(i+1),'trash',()=>{
    confirmDelete(t('message')+' '+(i+1),()=>{
      list.splice(i,1);dirty();last=0;redraw(list.length?'message-0':'add-message');
    });
  }));
  const paper=el('div','writing'),mirror=el('div','mirror'),input=el('textarea');
  mirror.setAttribute('aria-hidden','true');
  input.id='message-'+i;
  input.dataset.message=i;
  input.maxLength=32768;
  named(input,t('message')+' '+(i+1)+' · '+t(m.role));
  input.spellcheck=false;
  input.placeholder=t('emptyHint');
  input.rows=1;
  input.value=m.text;
  input.onfocus=()=>last=i;
  function color(){
    mirror.replaceChildren();
    for(const part of Tiller.parts(input.value)){
      if(part.key || part.invalid){
        const known=active().arguments.some(a=>a.name===part.key);
        mirror.append(el('mark',known?'':'bad',part.raw));
      } else mirror.append(part.raw);
    }
  }
  input.oninput=()=>{dirty();m.text=input.value;color();resize(input);preview()};
  color();
  paper.append(mirror,input);
  sheet.append(row,paper);
  wrap.append(el('span','number',String(i+1).padStart(2,'0')),sheet);
  return wrap;
}
function preview(){
  const p=active(),v=values();
  const {errors,messages,unused}=Tiller.check(p,v);
  const out=$('output'),checks=$('checks');
  out.replaceChildren();
  $('view-text').setAttribute('aria-pressed',String(!jsonView));
  $('view-json').setAttribute('aria-pressed',String(jsonView));
  $('copy').replaceChildren(icon('copy'),t(jsonView?'copyJSON':'copy'));
  $('copy').disabled=!!errors.length;
  checks.classList.toggle('danger',!!errors.length);
  for(const n of document.querySelectorAll('[data-value]'))
    n.setAttribute('aria-invalid',String(errors.some(e=>e.code==='missing' && e.key===n.dataset.value)));
  if(errors.length){
    clipboard='';
    out.append(el('h3','danger',t('issue')));
    for(const e of errors) out.append(el('p','warn',diagnostic(e)));
    checks.replaceChildren(icon('info'),t('fix'));
    return;
  }
  if(jsonView){
    const lines=messages.map(m=>'    '+JSON.stringify(m));
    clipboard='{\n  "description": '+JSON.stringify(p.description)+',\n  "messages": [\n'+lines.join(',\n')+'\n  ]\n}';
    const pre=el('pre');
    for(const token of clipboard.matchAll(/"(?:\\.|[^"\\])*":?|[^"]+/g)){
      const s=token[0];
      pre.append(s.startsWith('"')&&s.endsWith(':')?el('strong','',s):s);
    }
    pre.tabIndex=0;
    out.append(pre);
  } else {
    clipboard=messages.map(m=>t(m.role)+'\n'+m.content.text).join('\n\n');
    for(const [i,m] of messages.entries()){
      const block=el('div','preview-turn'),body=el('p','bodyText');
      body.dataset.role=m.role;
      for(const {key,raw} of Tiller.parts(p.messages[i].text)){
        if(!key) body.append(raw);
        else if(Object.hasOwn(v,key)) body.append(el('mark','',v[key]));
      }
      block.append(roleLabel(m.role),body);
      out.append(block);
    }
  }
  if(unused.length) out.append(el('p','warn',t('unused')+' · '+unused.join(', ')));
  const count=messages.reduce((n,m)=>n+m.content.text.length,0);
  checks.replaceChildren(icon('check'),t('valid'),el('span','',count+' '+t('chars')));
}

function modal(title,items,submit,action='save',remove){
  $('dialog-title').textContent=t(title);
  $('dialog-body').replaceChildren(...items);
  $('error').textContent='';
  $('delete').hidden=!remove;
  $('delete').onclick=remove||null;
  $('save').textContent=t(action);
  $('cancel').hidden=!submit;
  dialog.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    if(!submit){dialog.close();return}
    const result=submit();
    if(typeof result==='string') $('error').textContent=result;
    else {
      dialog.close();
      if(result) result();
    }
  };
  if(!dialog.open) dialog.showModal();
  (dialog.querySelector('input,textarea,#dialog-body button')||$('save')).focus();
}
function confirmDelete(name,commit){
  modal('remove',[el('p','',t('removeBody')),el('strong','',name)],()=>commit,'delete');
  $('cancel').focus();
}
function entry(id,key,value,max,tag='input'){
  const label=el('label','',t(key)),input=el(tag);
  input.id=id;
  input.maxLength=max;
  input.value=value;
  label.append(input);
  return label;
}
function editTemplate(fresh){
  if(fresh && pack.prompts.length>=32) return notify(t('limit'));
  const p=fresh?{title:'',name:'',description:'',messages:[{role:'user',text:''}],arguments:[]}:active();
  modal(fresh?'create':'details',[
    entry('template-title','titleLabel',p.title,100),
    entry('template-name','nameLabel',p.name,64),el('p','hint',t('nameHelp')),
    entry('template-desc','description',p.description,512,'textarea')
  ],()=>{
    const name=$('template-name').value, title=$('template-title').value;
    if(!title.trim()) return t('title');
    if(!Tiller.validName(name)) return t('name');
    if(pack.prompts.some(item=>item!==p && item.name===name)) return t('duplicate');
    Object.assign(p,{name,title,description:$('template-desc').value});
    if(fresh){
      current=pack.prompts.push(p)-1;
      inputs.push(Object.create(null));last=0;
    }
    dirty();
    return ()=>redraw(fresh?'message-0':'details');
  },'save',!fresh && pack.prompts.length>1?()=>confirmDelete(p.title,()=>{
    pack.prompts.splice(current,1);
    inputs.splice(current,1);
    current=last=0;redraw('templates');
  }):null);
}
function editArg(index){
  const p=active(),args=p.arguments,v=values(),fresh=index===undefined;
  if(fresh && args.length>=64) return notify(t('limit'));
  const a=fresh?{name:'',description:'',required:true}:args[index];
  const check=el('input'),required=el('label');
  check.id='required';check.type='checkbox';check.checked=a.required;
  required.append(check,t('required'));
  const items=[entry('arg-name','nameLabel',a.name,64),el('p','hint',t('nameHelp')),
    entry('arg-desc','description',a.description,256,'textarea'),required];
  if(!fresh) items.push(el('p','hint',t('rename')));
  modal(fresh?'addArg':'arg',items,()=>{
    const name=$('arg-name').value;
    if(!Tiller.validName(name)) return t('name');
    if(args.some(item=>item!==a && item.name===name)) return t('duplicate');
    if(fresh) index=args.push(a)-1;
    else if(name!==a.name){
      const updated=p.messages.map(m=>Array.from(Tiller.parts(m.text),s=>
        s.key===a.name?'{{'+name+'}}':s.raw).join(''));
      if(updated.some(s=>s.length>32768)) return t('limit');
      updated.forEach((text,i)=>p.messages[i].text=text);
      if(Object.hasOwn(v,a.name)){
        Object.defineProperty(v,name,{value:v[a.name],writable:true,configurable:true,enumerable:true});
        delete v[a.name];
      }
    }
    Object.assign(a,{name,description:$('arg-desc').value,required:check.checked});
    dirty();
    return ()=>redraw('value-'+index);
  },'save',fresh?null:()=>{
    if(p.messages.some(m=>Array.from(Tiller.parts(m.text)).some(s=>s.key===a.name))){
      $('error').textContent=t('inUse');return;
    }
    confirmDelete(a.name,()=>{
      args.splice(index,1);delete v[a.name];dirty();redraw('add-arg');
    });
  });
}
$('insert').onclick=()=>{
  const input=$('message-'+last);
  const options=active().arguments.map(a=>{
    const token='{{'+a.name+'}}';
    const b=el('button','add',token);
    b.type='button';
    b.onclick=()=>{
      if(input.value.length+token.length-input.selectionEnd+input.selectionStart>32768){
        $('error').textContent=t('limit');return;
      }
      dialog.close();input.focus();
      input.setRangeText(token,input.selectionStart,input.selectionEnd,'end');
      input.dispatchEvent(new Event('input'));
    };
    return b;
  });
  modal('insert',[el('p','',t('target')+' '+(last+1)),...options],null,'close');
};
$('templates').onchange=()=>{
  current=Number($('templates').value);last=0;redraw();
};
$('new').onclick=()=>editTemplate(true);
$('details').onclick=()=>editTemplate(false);
$('add-arg').onclick=()=>editArg();
$('add-message').onclick=()=>{
  const list=active().messages;
  if(list.length>=64) return notify(t('limit'));
  last=list.push({role:'user',text:''})-1;
  dirty();redraw('message-'+last);
};
$('view-text').onclick=()=>{jsonView=false;preview()};
$('view-json').onclick=()=>{jsonView=true;preview()};
$('x').onclick=$('cancel').onclick=()=>dialog.close();
$('help').onclick=()=>modal('help',['steps','safety','use','limits'].map(k=>el('p','',t(k))),null,'close');
$('connect').onclick=()=>modal('connect',[el('p','',t('setup')),el('pre','','node main.cjs "LXPromptTiller.json"'),el('p','',t('support'))],null,'close');
$('copy').onclick=async()=>{
  const text=clipboard;
  try {
    await navigator.clipboard.writeText(text);
    notify(t('copied'),'copied');
  } catch {
    const box=el('textarea');
    box.rows=8;box.readOnly=true;box.value=text;named(box,t('copyHelp'));
    modal('copyHelp',[el('p','',t('manual')),box],null,'close');
    box.select();
  }
};
$('export').onclick=()=>{
  try{
    const content=Tiller.encode(pack);
    const link=el('a');
    link.download='LXPromptTiller.json';
    link.href=URL.createObjectURL(new Blob([content],{type:'application/json'}));
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    notify(t('exported'));
  }catch(e){notify(diagnostic(e))}
};
$('import').onclick=()=>$('import-file').click();
$('import-file').onchange=async e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(!file) return;
  if(file.size>Tiller.maxBytes) return notify(t('limit'));
  $('import').disabled=true;
  notify(t('loading'));
  try {
    const next=Tiller.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
    $('status').hidden=true;
    modal('replace',[el('p','',t('replaceBody')),el('p','',file.name+' · '+t('count')+' '+next.prompts.length)],()=>{
      pack=next;inputs=pack.prompts.map(()=>Object.create(null));current=last=0;
      return ()=>{redraw('templates');notify(t('imported'))};
    },'replace');
  } catch(error){notify(diagnostic(error))}
  finally{$('import').disabled=false}
};
function language(next){
  const editor=$('message-'+last);
  const start=editor?.selectionStart,end=editor?.selectionEnd;
  const y=window.scrollY,scroll=$('output').querySelector('pre')?.scrollTop;
  lang=next;
  $('status').hidden=true;
  staticLabels();redraw();
  if(editor) $('message-'+last).setSelectionRange(start,end);
  if(scroll && $('output').querySelector('pre')) $('output').querySelector('pre').scrollTop=scroll;
  window.scrollTo(0,y);
  try{localStorage.setItem(pref,lang)}catch{notify(t('blocked'))}
}
$('en').onclick=()=>language('en');
$('zh').onclick=()=>language('zh-CN');
window.addEventListener('resize',autoSize);
staticLabels();
redraw();
