'use strict';
(() => {
const messages={
 offline:['Offline','离线'],find:['Find action','查找操作'],help:['Help','帮助'],
 import:['Import JSON','导入 JSON'],operations:['Operations','接口操作'],demo:['Restore demo','恢复内置示例'],
 save:['Export sample','导出样例'],preview:['URL preview','地址预览'],copyUrl:['Copy URL','复制地址'],copyQuery:['Copy query','复制查询串'],
 params:['Query parameters','查询参数'],sources:['Sources','来源记录'],fill:['Fill examples','填入示例'],clear:['Clear','清空'],
 parameter:['Parameter','参数'],source:['Source','取值来源'],value:['Value','取值'],rules:['Serialization','序列化规则'],
 hint:['Only checked parameters appear in the URL. Use JSON for arrays and objects.','仅勾选的参数会写入地址。数组和对象请使用 JSON 格式。'],
 loadTitle:['Import a specification or sample','导入接口规范或样例'],
 loadHint:['Choose an OpenAPI 3.0 / 3.1 JSON file or paste its contents. To reuse an exported sample, load its specification first.','选择 OpenAPI 3.0 / 3.1 JSON 文件或粘贴内容。重用导出样例前，请先载入对应规范。'],
 choose:['Choose file','选择文件'],replace:['Applying replaces the current document or operation edits.','应用后将替换当前规范或对应接口的编辑内容。'],
 apply:['Apply JSON','应用 JSON'],manual:['Select and copy with Ctrl+C or ⌘C','请选中内容并按 Ctrl+C 或 ⌘C 复制'],
 confirm:['Replace this workspace with the demo?','用内置示例替换当前工作区？'],cancel:['Cancel','取消'],
 close:['Close','关闭'],filter:['Filter by path or method','筛选路径或方法'],json:['Paste JSON here','在此粘贴 JSON'],
 required:['Required','必填'],example:['Example','示例'],default:['Default','默认值'],custom:['Custom','自定义'],
 schema:['Schema example','模式示例'],select:['Choose…','选择来源…'],type:['Enter a value','输入值'],
 match:['No matching operations.','没有匹配的接口。'],empty:['No query parameters on this operation.','此接口没有查询参数。'],
 noOps:['No operations','没有可用接口'],none:['Nothing selected','尚未选择参数'],sample:['Demo','内置示例'],pasted:['Pasted JSON','粘贴的 JSON'],
 invalid:['Invalid JSON. Check quotes and commas.','JSON 无效，请检查引号与逗号。'],
 reading:['Reading…','读取中…'],failed:['Could not read the file. Try pasting JSON.','无法读取文件，请尝试粘贴 JSON。'],
 limit:['Choose a file up to 2,000,000 bytes.','请选择不超过 2,000,000 字节的文件。'],
 badSample:['Open the matching specification first.','请先打开与此样例匹配的规范。'],
 loaded:['Imported','导入成功'],restored:['Demo restored','已恢复内置示例'],copied:['Copied','已复制'],saved:['Sample download started','已开始下载样例'],
 skip:['Skip to parameters','跳到查询参数'],selected:['selected','已选'],missing:['Needs attention','请检查'],bytes:['bytes','字节'],
 notSupported:['Unsupported','暂不支持'],exploded:['Explode on','展开'],joined:['Explode off','不展开'],
 sourceHint:['Included values and their original JSON pointers. Custom values show the parameter location.','以下是已启用的值及其 JSON 指针。自定义值显示参数所在位置。'],
 noHit:['No matching actions','没有匹配的操作'],inspect:['Choose values to preview an encoded relative URL. No request is sent.','选择参数值以预览编码后的相对地址。工具不会发出请求。'],
 how1:['Import an OpenAPI JSON file. Pick a method and path. Optional examples are hints until you select, edit or check them. Required values must be included.','导入 OpenAPI JSON，选择方法和路径。选填示例只作提示，选值、编辑或勾选后才会加入。必填参数必须启用。'],
 how2:['Fill examples adds the first suggestion, falling back to a default, for unchecked rows. Clear removes this operation’s selections. Strings are plain text. Other types use JSON.','“填入示例”只补充未勾选行，优先用首个示例，其次用默认值。“清空”清除当前接口的选择。字符串输入纯文本，其余类型使用 JSON。'],
 how3:['Supported rules include form, spaceDelimited and pipeDelimited arrays with explode off, and flat deepObject with explode on. The path stays literal, including placeholders. No server is contacted.','支持 form、关闭展开的 spaceDelimited 与 pipeDelimited 数组、开启展开的扁平 deepObject 对象。地址保留路径占位符，不访问服务器。'],
 how4:['Export saves values and source records, without the specification. Check for sensitive values before sharing. Reloading clears all work except the language. Press Alt+/ to find an action.','导出包含取值和来源记录，不含规范本身。分享前请检查敏感值。刷新仅保留语言偏好。按 Alt+/ 查找操作。'],
 demoGet:['Find bird sightings by region, species and observation details.','按地区、鸟种及观测条件筛选鸟类记录。'],
 fileLabel:['OpenAPI or sample JSON','OpenAPI 或样例 JSON'],retry:['Check the input structure and size.','请检查输入结构和大小。'],
 nothing:['No eligible suggestions to add.','没有可添加的候选值。'],sampleName:['Field Atlas','Field Atlas'],
 notice:['Only the language preference is saved locally.','仅语言偏好保存在本机。']
};
const $=id=>document.getElementById(id);
const el=(tag,cls='',text='')=>{const node=document.createElement(tag);node.className=cls;node.textContent=text;return node};
const icons={
 lock:'M6 10h12v11H6z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 0-1 2 M12 17h.1',
 upload:'M4 15v5h16v-5 M12 15V3 M7 8l5-5 5 5',download:'M4 15v5h16v-5 M12 3v12 M7 10l5 5 5-5',
 file:'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h4',reset:'M3 10a9 9 0 1 1 1 7 M3 4v6h6',
 link:'M9 15l6-6 M14 14l-5 5a4.3 4.3 0 0 1-6-6l4-4 M10 10l5-5a4.3 4.3 0 0 1 6 6l-4 4',
 copy:'M8 8h13v13H8z M4 16H3V3h13v1',terminal:'M4 6l6 6-6 6 M13 18h7',
 layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
 spark:'M10 4l2.4 6.6L19 13l-6.6 2.4L10 22l-2.4-6.6L1 13l6.6-2.4Z M19 2v6 M16 5h6',
 clear:'M3 15l11-12 8 8-9 10H9z M8 10l9 8 M11 21h10',close:'M6 6l12 12 M6 18L18 6'
};
const svgNS='http://www.w3.org/2000/svg';
function svg(tag,attrs){
  const node=document.createElementNS(svgNS,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  return node;
}
for(const button of document.querySelectorAll('.close')){
  const i=el('i');i.dataset.i='close';button.append(i);button.onclick=()=>button.closest('dialog').close();
}
for(const i of document.querySelectorAll('[data-i]')){
  const s=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true'});
  s.append(svg('path',{d:icons[i.dataset.i]}));i.append(s);
}
for(let i=-3;i<=19;i++)$('ridges').append(svg('use',{href:'#ridge',y:8*i}));
const key='lxqq.lang';
let lang='en';
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
const t=k=>messages[k][lang==='en'?0:1];
let data,index,builtin,filename,drafts,result,timer;
const op=()=>data.operations[index];
const format=x=>typeof x==='string'?x:JSON.stringify(x);
function source(s){
  if(s.startsWith('named:'))return t('example')+' · '+s.slice(6);
  if(s.startsWith('schema:'))return t('schema')+' '+(Number(s.slice(7))+1);
  return t(s);
}
function notify(k){
  clearTimeout(timer);$('message').textContent=k?t(k):'';
  timer=setTimeout(()=>$('message').textContent='',3200);
}
function label(id,k){
  $(id).setAttribute('aria-label',t(k));
  if($(id).type!=='file')$(id).placeholder=t(k);
}
function localize(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
  document.querySelectorAll('.close').forEach(n=>n.setAttribute('aria-label',t('close')));
  $('en').setAttribute('aria-pressed',lang==='en');$('zh').setAttribute('aria-pressed',lang==='zh-CN');
  label('filter','filter');label('find','find');label('json','json');label('file','fileLabel');
  $('copyText').setAttribute('aria-label',t('manual'));
  $('ops').setAttribute('aria-label',t('operations'));
  notify();render();
}
function changeLanguage(next){
  lang=next;
  try{localStorage.setItem(key,lang)}catch{}
  localize();
}
$('en').onclick=()=>changeLanguage('en');$('zh').onclick=()=>changeLanguage('zh-CN');
function badge(method){return el('span','badge '+method.toLowerCase(),method)}
function list(){
  const filter=$('filter').value.toLowerCase().trim(),nav=$('ops');
  const scroll=nav.scrollTop;nav.replaceChildren();
  data.operations.forEach(({method,path},i)=>{
    if(!(method+' '+path).toLowerCase().includes(filter))return;
    const b=el('button');b.id='op'+i;b.append(badge(method),el('span','',path));b.setAttribute('aria-current',i===index);
    b.onclick=()=>{index=i;notify();render();$(b.id).focus({preventScroll:true})};
    nav.append(b);
  });
  if(!nav.childElementCount)nav.append(el('p','empty',t('match')));
  nav.scrollTop=scroll;
}
$('filter').oninput=list;
$('skip').onclick=()=>$('workspace').focus();
function blank(){return {enabled:false,source:'',text:''}}
function start(d,example,name=''){
  data=d;index=0;builtin=example;filename=name;drafts=new Map();$('filter').value='';
  if(example)draft().slice(0,3).forEach((r,i)=>choose(r,op().parameters[i].choices[0]));
}
function draft(){
  if(!drafts.has(index))drafts.set(index,(op()?.parameters||[]).map(blank));
  return drafts.get(index);
}
function choose(r,c){
  r.source=c?.source||'custom';r.text=c?format(c.value):'';r.enabled=true;
}
function selections(){
  const out=[];
  draft().forEach((r,i)=>{
    if(!r.enabled)return;
    const p=op().parameters[i],s={name:p.name,source:r.source};
    if(r.source==='custom'){
      if(p.type==='string')s.value=r.text;
      else try{s.value=JSON.parse(r.text)}catch{throw new QueryKit.InputError(p.name+' · '+t('invalid'))}
    }
    out.push(s);
  });
  return out;
}
const problem=e=>e instanceof QueryKit.InputError?e.message:t('retry');
function update(){
  result=null;
  let error='';
  if(op())try{result=QueryKit.serialize(op(),selections(),lang)}catch(e){error=problem(e)}
  $('status').textContent=error?t('missing'):result?result.sources.length+' / '+draft().length+' '+t('selected'):t('noOps');
  $('problem').textContent=error?'⚠ '+error:'';
  $('prefix').textContent=result?.sample.path||'';
  $('query').textContent=result?.query||'';
  $('url').hidden=!result;
  $('length').textContent=result?QueryKit.bytes(result.query)+' '+t('bytes'):'';
  $('copyUrl').disabled=$('save').disabled=$('sources').disabled=!result;
  $('copyQuery').disabled=!result?.query;
  $('fill').disabled=$('clear').disabled=!draft().length;
}
function render(){
  $('docTitle').textContent=data.title||(filename||t('pasted'));
  $('fileInfo').textContent=(builtin?t('sample'):filename||t('pasted'))+' · OpenAPI '+data.version;
  $('total').textContent=data.operations.length;list();
  const o=op();
  $('method').replaceChildren(...o?[badge(o.method)]:[]);$('method').hidden=!o;
  $('path').textContent=o?.path||t('noOps');
  $('summary').textContent=(builtin&&index===0?t('demoGet'):o?.summary)||t('inspect');
  $('rows').replaceChildren();
  if(!draft().length)$('rows').append(el('p','empty',t('empty')));
  draft().forEach((r,i)=>{
    const p=o.parameters[i],row=el('div','row'),a=el('input'),s=el('select'),v=el('input'),name=el('label');
    a.type='checkbox';a.id='a'+i;a.setAttribute('aria-label',p.name+(p.required?' · '+t('required'):''));
    const meta=el('span'),sub=el('small','',p.type);
    if(p.required)sub.append(el('span','req',' · '+t('required')));
    meta.append(el('b','',p.name),sub);name.append(a,meta);
    s.id='s'+i;s.setAttribute('aria-label',p.name+' · '+t('source'));
    s.add(new Option(t('select'),''));
    for(const c of p.choices)s.add(new Option(source(c.source),c.source));
    s.add(new Option(t('custom'),'custom'));
    v.type='text';v.id='v'+i;v.spellcheck=false;v.autocomplete='off';v.maxLength=16384;
    v.setAttribute('aria-label',p.name+' · '+t('value'));
    if(p.required)v.setAttribute('aria-required','true');
    v.placeholder=p.choices.length?format(p.choices[0].value):t('type');
    const rule=el('div','rule',p.style);
    rule.append(el('small',p.supported?'':'req',p.supported?t(p.explode?'exploded':'joined'):t('notSupported')));
    if(!p.supported)a.disabled=s.disabled=v.disabled=true;
    if(p.description)name.title=p.description;
    function sync(){
      a.checked=r.enabled;s.value=r.source;
      if(v.value!==r.text)v.value=r.text;
      row.classList.toggle('enabled',r.enabled);
      s.title=p.choices.map(c=>source(c.source)+' · '+format(c.value)).join('\n');
    }
    a.onchange=()=>{
      r.enabled=a.checked;
      if(r.enabled&&!r.source){choose(r,p.choices[0]);if(!p.choices.length)v.focus()}
      sync();update();
    };
    s.onchange=()=>{
      if(s.value)choose(r,p.choices.find(c=>c.source===s.value));else Object.assign(r,blank());
      sync();if(r.source==='custom')v.focus();update();
    };
    v.oninput=()=>{r.text=v.value;r.source='custom';r.enabled=true;sync();update()};
    sync();row.append(name,s,v,rule);$('rows').append(row);
  });
  update();
}
$('clear').onclick=()=>{drafts.delete(index);render()};
$('fill').onclick=()=>{
  let added=0;
  draft().forEach((r,i)=>{
    const p=op().parameters[i];
    if(!r.enabled&&p.supported&&p.choices.length){if(!r.source)choose(r,p.choices[0]);r.enabled=true;added++}
  });
  render();if(!added)notify('nothing');
};
function info(title,content){
  $('infoTitle').textContent=t(title);$('details').replaceChildren(...content);$('info').showModal();
}
$('sources').onclick=()=>{
  const nodes=[el('p','',t('sourceHint'))];
  for(const s of result.sources){
    const row=el('div','sourceLine');
    row.append(el('strong','',s.name),el('b','',source(s.source)),el('code','',s.encoded),
      el('small','',s.pointer||s.parameter));
    nodes.push(row);
  }
  if(!result.sources.length)nodes.push(el('p','',t('none')));
  info('sources',nodes);
};
$('help').onclick=()=>info('help',['how1','how2','how3','how4'].map(k=>el('p','',t(k))));
$('demo').onclick=()=>$('confirm').showModal();
$('cancel').onclick=()=>$('confirm').close();
$('yes').onclick=()=>{$('confirm').close();start(QueryKit.inspect(demo,lang),true);render();notify('restored')};
let readId=0;
function busy(on){
  $('apply').disabled=$('choose').disabled=$('json').disabled=on;
  $('apply').textContent=t(on?'reading':'apply');
}
$('import').onclick=()=>{
  $('importError').textContent=$('filename').textContent=$('json').value=$('file').value='';
  busy(false);$('loader').showModal();
};
$('loader').onclose=()=>{readId++};
$('choose').onclick=()=>$('file').click();
$('json').oninput=()=>{$('filename').textContent='';$('importError').textContent=''};
$('file').onchange=async()=>{
  const file=$('file').files[0];
  if(!file)return;
  const id=++readId;busy(true);
  $('json').value=$('file').value=$('filename').textContent=$('importError').textContent='';
  try{
    if(file.size>2000000)throw new QueryKit.InputError(t('limit'));
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(id===readId){$('json').value=text;$('filename').textContent=file.name}
  }catch(e){if(id===readId)$('importError').textContent=e instanceof QueryKit.InputError?e.message:t('failed')}
  finally{if(id===readId)busy(false)}
};
function replay(sample){
  const target=data.operations.findIndex(o=>o.method===sample?.method&&o.path===sample?.path);
  if(target<0)throw new QueryKit.InputError(t('badSample'));
  const o=data.operations[target];
  const validated=QueryKit.serialize(o,sample.selections,lang);
  const values=o.parameters.map(p=>{
    const found=validated.sources.find(s=>s.name===p.name),r=blank();
    if(found)choose(r,found);
    return r;
  });
  index=target;drafts.set(target,values);$('filter').value='';
}
$('apply').onclick=()=>{
  const text=$('json').value;
  try{
    if(QueryKit.bytes(text)>2000000)throw new QueryKit.InputError(t('limit'));
    let content;
    try{content=JSON.parse(text)}catch{throw new QueryKit.InputError(t('invalid'))}
    if(content?.sample||content?.selections)replay(content.sample||content);
    else start(QueryKit.inspect(content,lang),false,$('filename').textContent);
    $('loader').close();render();notify('loaded');
  }catch(e){$('importError').textContent=problem(e)}
};
async function copy(value){
  try{await navigator.clipboard.writeText(value);notify('copied')}
  catch{$('copyText').value=value;$('manual').showModal();$('copyText').select()}
}
$('copyUrl').onclick=()=>copy(result.url);
$('copyQuery').onclick=()=>copy(result.query);
$('save').onclick=()=>{
  const blob=new Blob([JSON.stringify(result)],{type:'application/json'});
  const a=el('a');a.href=URL.createObjectURL(blob);a.download='LXQueryQuilldew-sample.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);notify('saved');
};
let previous,targets=[],active=0;
function focusAction(action){$('palette').close();action.focus()}
function hits(){
  const filter=$('find').value.trim().toLowerCase();
  targets=['import','copyQuery','copyUrl','fill','clear','save','sources','filter','demo','help'].map($)
    .filter(n=>!n.disabled&&(n.textContent||t('filter')).toLowerCase().includes(filter));
  $('hits').replaceChildren();active=0;
  targets.forEach((n,i)=>{
    const b=el('button',i===0?'current':'',n.textContent||t('filter'));
    b.onclick=()=>focusAction(n);$('hits').append(b);
  });
  if(!targets.length)$('hits').append(el('p','empty',t('noHit')));
}
function palette(){
  previous=document.activeElement;$('find').value='';hits();$('palette').showModal();$('find').focus();
}
$('palette').oncancel=e=>{e.preventDefault();$('palette').close();previous.focus()};
$('search').onclick=palette;
$('find').oninput=hits;
$('find').onkeydown=e=>{
  if(!targets.length)return;
  if(e.key==='Enter'){e.preventDefault();focusAction(targets[active])}
  else if(['ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault();active=(active+(e.key==='ArrowDown'?1:-1)+targets.length)%targets.length;
    Array.from($('hits').children).forEach((x,i)=>x.classList.toggle('current',active===i));
    $('hits').children[active].scrollIntoView({block:'nearest'});
  }
};
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!document.querySelector('dialog[open]')){
    e.preventDefault();palette();
  }
});
start(QueryKit.inspect(demo),true);localize();
})();
