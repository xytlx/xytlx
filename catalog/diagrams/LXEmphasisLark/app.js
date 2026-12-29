const $=id=>document.getElementById(id);
const all=selector=>Array.from(document.querySelectorAll(selector));
const node=(tag,cls='',value='')=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=value;return el;
};
const icons={
  undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  redo:'m15 5 6 6-6 6m6-6H10a6 6 0 0 0-6 6v2',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2Q4 12 12 22Q20 12 12 2',
  folder:'M2 18V5q0-1 1-1h6l3 3h8v4M2 19l3-8h17l-3 9H3z',
  save:'M4 3h13l4 4v14H3V3h1m3 0v6h9V3m-9 18v-7h10v7',
  down:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  newDoc:'M14 2H5v20h14V7l-5-5v5h5M12 10v8m-4-4h8',
  book:'M12 6Q9 3 2 4v15q7-1 10 2 3-3 10-2V4q-7-1-10 2v15',
  marker:'m7 13 10-10 5 5-10 10-5-5Zm1 2-4 4h6l1-2M3 22h18',
  close:'m6 6 12 12M6 18 18 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10h.01',
  check:'m4 12 5 5L20 6',text:'M4 8V4h16v4M12 4v16m-5 0h10',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'
};
function icon(key){
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const p=document.createElementNS(s.namespaceURI,'path');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',stroke:'currentColor',fill:'none','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))s.setAttribute(k,v);
  p.setAttribute('d',icons[key]);s.append(p);return s;
}
all('[data-i]').forEach(el=>el.prepend(icon(el.dataset.i)));
const copy={
  undo:'Undo|撤销',redo:'Redo|重做',find:'Find an action|查找操作',help:'How to use|使用帮助',
  lang:'简体中文|English',open:'Open JSON|打开 JSON',save:'Save JSON|保存 JSON',export:'Export SVG|导出 SVG',
  source:'Source text|原文',samples:'Examples|示例',newLabel:'New|新建',newDoc:'New paragraph|新建段落',
  placeholder:'Type or paste a paragraph…|输入或粘贴一段文字…',selection:'Highlight selection|标注所选文字',highlights:'Highlights|重点标注',add:'Add|添加',
  face:'Typeface|字体',serif:'Serif|衬线体',sans:'Sans serif|无衬线体',mono:'Monospace|等宽体',size:'Size|字号',leading:'Line height|行距',width:'Width|宽度',paper:'Background|背景',white:'White|白色',clear:'Transparent|透明',
  preview:'Live preview|实时预览',minus:'Zoom out|缩小',plus:'Zoom in|放大',fit:'Fit width|适应宽度',start:'Enter text|输入原文',
  byPhrase:'Exact phrase|精确词组',byRange:'Character range|字符范围',phrase:'Phrase (case-sensitive)|词组（区分大小写）',
  exact:'Type the exact phrase|输入要匹配的原文',nth:'Occurrence|出现序号',all:'All matches|全部匹配',
  from:'Start|起点',to:'End|终点',rangeInfo:'Count from 1, including both ends. A combined character counts as one.|从 1 起，含首尾。组合字符计作一个字符。',
  color:'Highlight color|高亮颜色',teal:'Teal|青色',blue:'Blue|蓝色',violet:'Violet|紫色',green:'Green|绿色',
  cancel:'Cancel|取消',replace:'Replace this paragraph?|替换当前段落？',unsaved:'Your text and highlights will be replaced. Cancel to save a JSON copy first.|当前原文和标注将被替换。可先取消并保存 JSON 副本。',continue:'Replace|替换',
  helpText:'Start a new paragraph or try an example. Select text and choose Highlight selection. Use Alt + / to find and focus a control.|新建段落或载入示例。选中文字后点“标注所选文字”。按 Alt + / 查找并定位操作。',
  helpMarks:'Add an exact phrase. Leave occurrence empty for all matches, or enter 1, 2, … to pick one. Matches can overlap. A later rule sets the color. Ranges stay at fixed positions when you edit the text. Click a rule to change it.|添加精确词组。序号留空匹配全部，输入 1、2 等可指定某次出现。允许重叠，后面的规则决定颜色。范围标注在修改原文后仍指向固定位置。点击规则可编辑。',
  helpExport:'Save JSON to edit again. SVG contains native text and highlights. Fonts may vary by viewer. Zoom and rulers do not affect the file. Up to 8,000 characters, 64 rules and 512 lines.|保存 JSON 可再次编辑。SVG 包含文字和高亮，字体显示依赖查看器。缩放与标尺不写入文件。最多 8000 字符、64 条规则、512 行。',
  offline:'Only language is remembered locally. Save before closing.|仅在本机记住语言。关闭前请保存。',
  count:'{0} characters|{0} 个字符',sample:'Example|示例',custom:'Your text|自定义',loaded:'Imported|已导入',
  priority:'Later highlights take priority where they overlap.|重叠时，列表中靠后的标注优先。',
  overlap:'{0} overlapping characters. Later highlights take priority.|{0} 个字符重叠，列表中靠后的标注优先。',
  noRules:'Select text above or add a phrase to begin.|选中上方原文或添加词组，开始标注。',noText:'A blank page|空白清样',
  missing:'No match|未匹配',single:'1 match|匹配 1 处',matches:'{0} matches|匹配 {0} 处',occ:'Occurrence {0}|第 {0} 次',positions:'Characters {0}–{1}|第 {0}–{1} 个字符',
  edit:'Edit highlight|编辑标注',remove:'Remove highlight|删除标注',create:'Add highlight|添加标注',update:'Save changes|保存修改',
  lines:'{0} lines|{0} 行',oneLine:'1 line|1 行',limit:'Use up to 64 highlights. Remove one to continue.|最多 64 条标注。请先删除一条。',
  selectFirst:'Select a word or phrase in the source text first.|请先在原文中选中文字。',noMatch:'Check the spelling, occurrence or range.|请检查词组、出现序号或字符范围。',
  format:'Check the JSON file and its highlight rules.|请检查 JSON 文件与标注规则。',text:'Use 1–8,000 characters and remove invalid control characters.|请输入 1 至 8000 个字符，移除无效控制字符。',
  marks:'Enter up to 64 highlights.|请输入最多 64 条标注。',ordinal:'Enter a positive occurrence or leave it blank.|序号应为正整数或留空。',range:'Enter a start and end within the text.|请输入原文内的起止位置。',
  layout:'Width 240–1800 px, size 14–64 px, line height 1.2–2.4.|宽度 240 至 1800 像素，字号 14 至 64 像素，行距 1.2 至 2.4。',
  tooMany:'Over 512 lines. Increase the width or shorten the text.|超过 512 行，请增大宽度或缩短原文。',longPhrase:'Use 1–500 characters.|词组须为 1 至 500 个字符。',
  ready:'Download requested for {0}.|已请求下载 {0}。',busy:'Reading JSON…|正在读取 JSON…',large:'Choose a JSON file up to 512 KiB.|请选择不超过 512 KiB 的 JSON 文件。',
  opened:'Project opened.|已打开标注文件。',emptyResults:'No matching actions.|没有匹配的操作。',error:'Check your paragraph|请检查原文',
  sky:'Northern lights|北极光',water:'Tide pools · Chinese|潮池观察 · 中文',mixed:'Light · Mixed text|光 · 中英混排',
  unavailable:'Language changed for this session only.|语言仅在本次使用中生效。',notFound:'{0} unmatched rules. Edit them in the list.|有 {0} 条规则未匹配，请在列表中修改。'
};
const key='LXEmphasisLark.language';
let lang='en';
try {if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'} catch {}
const t=(id,...args)=>copy[id].split('|')[Number(lang==='zh-CN')].replace(/\{(\d+)\}/g,(_,i)=>args[i]);
const failure=e=>t(({phrase:'longPhrase',lines:'tooMany'})[e.message] ||
  (Object.hasOwn(copy,e.message)?e.message:'format'));
const examples=[
  {text:'The northern lights begin with a stream of charged particles from the Sun. Guided by Earth’s magnetic field, they collide with gases high in the atmosphere. Oxygen gives off green light, while nitrogen paints the sky in violet.',
    marks:[{phrase:'northern lights'},{phrase:'charged particles',color:'violet'},{phrase:'magnetic field',color:'blue'},{phrase:'green light',color:'green'},{phrase:'violet',color:'violet'}]},
  {text:'潮水退去，礁石间留下一个个浅浅的潮池。阳光穿过水面，照亮了石缝里的小鱼。等到下一次涨潮，潮池又与大海连成一片。',
    marks:[{phrase:'潮池'},{phrase:'阳光穿过水面',color:'violet'},{phrase:'下一次涨潮',color:'green'},{phrase:'潮池',occurrence:2,color:'blue'}]},
  {text:'Light travels through a prism. White light spreads into a band of colors.\n一束白光穿过棱镜，不同颜色的光偏折角度不同，形成一条光谱。',
    marks:[{start:1,end:5,color:'blue'},{phrase:'a band of colors',color:'violet'},{phrase:'白光穿过棱镜'},{phrase:'光谱',color:'green'}]}
];
let state={...normalize(examples[0]),origin:'sample'},result,zoom=null,scale=1;
const past=[],future=[];
const layout=['face','size','leading','width','paper'];
const current=()=>{const {origin,...project}=state;return project};
const original=$('source');
let timer;
function inform(message=''){
  clearTimeout(timer);$('status').textContent=message;
  if(message)timer=setTimeout(()=>inform(),4800);
}
function tip(el,s){el.title=s;el.setAttribute('aria-label',s)}
function translate(){
  document.documentElement.lang=lang;
  all('[data-t]').forEach(el=>{
    const s=t(el.dataset.t);
    if(el.dataset.i){
      if(!el.querySelector('span'))el.append(node('span'));
      el.querySelector('span').textContent=s;
    }else el.textContent=s;
  });
  all('[data-tip]').forEach(el=>tip(el,t(el.dataset.tip)));
  all('[data-placeholder]').forEach(el=>el.placeholder=t(el.dataset.placeholder));
  tip($('lang'),lang==='en'?'English → 简体中文':'简体中文 → English');
  $('lang').lang=lang==='en'?'zh-CN':'en';
  inform(); refresh();
}
$('lang').onclick=()=>{
  lang=lang==='en'?'zh-CN':'en';translate();
  try{localStorage.setItem(key,lang)}catch{inform(t('unavailable'))}
};
function axis(el,length,horizontal) {
  const ticks=document.createDocumentFragment();
  const stride=scale<.32?50:scale<.7?20:10;
  for(let at=0;at<=length;at+=stride) {
    const major=at%(stride*5)===0;
    const tick=node('span',major?'tick major':'tick');
    tick.style[horizontal?'left':'top']=(100*at/length)+'%';
    if(major && (at!==0||horizontal))tick.append(node('b','',at));
    ticks.append(tick);
  }
  el.replaceChildren(ticks);
}
function resize(){
  if(!result){$('zoom').textContent='—';return}
  const area=$('stage');
  const fit=Math.max(.1,Math.min(1.15,(area.clientWidth-146)/state.width));
  scale=zoom??fit;
  $('proof').style.width=(scale*state.width)+'px';
  $('zoom').textContent=Math.round(scale*100)+'%';
  axis($('xAxis'),state.width,true);axis($('yAxis'),result.height,false);
  $('minus').disabled=scale<=.1;$('plus').disabled=scale>=3;
}
new ResizeObserver(resize).observe($('stage'));
for(const [id,factor] of [['plus',1.2],['minus',1/1.2]])$(id).onclick=()=>{
  zoom=Math.min(3,Math.max(.1,scale*factor));resize();
};
$('fit').onclick=()=>{zoom=null;resize();$('stage').scrollTo(0,0)};
function matches(n){return n>1?t('matches',n):t(n?'single':'missing')}
function drawList(){
  const glyphs=graphemes(state.text);
  $('count').textContent=t('count',glyphs.length);
  $('origin').textContent=t(state.origin);
  $('markCount').textContent=state.marks.length;
  $('list').replaceChildren();
  if(!state.marks.length)$('list').append(node('p','',t('noRules')));
  const miss=result?.counts.filter(n=>!n).length;
  $('priority').textContent=miss?t('notFound',miss):result?.overlap?t('overlap',result.overlap):t('priority');
  state.marks.forEach((m,i)=>{
    const row=node('div','mark'),edit=node('button','edit'),remove=node('button','remove');
    const name=m.phrase||glyphs.slice(m.start-1,m.end).join('')||t('positions',m.start,m.end);
    const badge=node('span','badge'),details=node('span','details');
    badge.style.backgroundColor='color-mix(in srgb, '+colors[m.color]+' 46%, white)';badge.append(icon('marker'));
    const n=result?.counts[i]||0;
    const detail=m.phrase?m.occurrence?t('occ',m.occurrence):t('all'):t('positions',m.start,m.end);
    details.append(node('span','label',name),node('span','sub',detail+'  ·  '+matches(n)));
    edit.append(badge,details);remove.append(icon('close'));
    tip(edit,[t('edit'),name,detail,t(m.color),matches(n)].join(' · '));tip(remove,t('remove')+' · '+name);
    edit.onclick=()=>editor(i);
    remove.onclick=()=>{change({marks:state.marks.filter((_,j)=>j!==i)});(all('.remove')[i]||$('add')).focus()};
    row.append(edit,remove);$('list').append(row);
  });
}
function refresh(){
  if(original.value!==state.text)original.value=state.text;
  layout.forEach(k=>$(k).value=state[k]);
  $('undo').disabled=!past.length;$('redo').disabled=!future.length;
  result=null;
  let message='';
  try{result=render(current())}catch(e){if(state.text.trim())message=failure(e)}
  $('proof').hidden=!result;$('empty').hidden=!!result;
  $('metrics').textContent='';
  for(const id of ['save','export','plus','fit','minus'])$(id).disabled=!result;
  $('sheet').replaceChildren();
  if(result){
    const svg=new DOMParser().parseFromString(result.svg,'image/svg+xml').documentElement;
    $('sheet').append(document.importNode(svg,true));
    $('sheet').className=state.paper==='clear'?'clear':'';
    const n=result.lines.length;
    $('metrics').textContent=state.width+' × '+result.height+' px    ·    '+(n===1?t('oneLine'):t('lines',n))+'    ·    '+matches(result.counts.reduce((a,b)=>a+b,0));
  }else{
    $('empty').querySelector('h2').textContent=t(message?'error':'noText');
    $('empty').querySelector('p').textContent=message||t('placeholder');
  }
  resize();drawList();
}

function change(patch,origin='custom'){
  past.push(state);if(past.length>60)past.shift();future.length=0;
  state={...state,...patch,origin};inform();refresh();
}
function travel(stack,other){
  if(stack.length){other.push(state);state=stack.pop();inform();refresh()}
}
$('undo').onclick=()=>travel(past,future);
$('redo').onclick=()=>travel(future,past);
original.oninput=()=>{
  if(original.value.length>16000 || [...original.value].length>8000){
    original.value=state.text;inform(t('text'));return;
  }
  change({text:original.value});
};
layout.forEach(k=>$(k).onchange=()=>{
  const value=$(k).type==='number'?$(k).valueAsNumber:$(k).value;
  try{normalize({...current(),text:'x',[k]:value})}
  catch{$(k).value=state[k];inform(t('layout'));return}
  change({[k]:value});
});
function replaceWith(project,origin){
  const replace=()=>{
    $('confirm').close();zoom=null;change(project,origin);$('stage').scrollTo(0,0);
    if(origin==='loaded')inform(t('opened'));else original.focus();
  };
  if(state.origin==='sample'||(!state.text&&!state.marks.length))replace();
  else{$('yes').onclick=replace;$('confirm').showModal()}
}
$('newDoc').onclick=()=>replaceWith({...normalize({text:'x'}),text:''},'custom');
$('samples').onclick=()=>{
  $('choices').replaceChildren();
  examples.forEach((item,i)=>{
    const b=node('button','',t(['sky','water','mixed'][i]));
    b.append(node('span','sub',item.text.slice(0,65)+'…'));
    b.onclick=()=>{$('examples').close();replaceWith(normalize(item),'sample')};
    $('choices').append(b);
  });
  $('examples').showModal();
};
$('start').onclick=()=>original.focus();
$('help').onclick=()=>$('guide').showModal();
all('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
let editIndex,mode,tone,draft;
const palette=Object.keys(colors);
function evaluateRule(){
  draft=null;$('apply').disabled=true;
  const m=mode==='phrase'?{phrase:$('phrase').value,color:tone}:
    {start:$('from').valueAsNumber,end:$('to').valueAsNumber,color:tone};
  if(mode==='phrase' && $('nth').value)m.occurrence=$('nth').valueAsNumber;
  try{
    const {counts}=render({...current(),marks:[m]});
    $('ruleInfo').textContent=counts[0]?matches(counts[0]):t('missing')+' · '+t('noMatch');
    if(counts[0]){draft=m;$('apply').disabled=false}
  }catch(e){$('ruleInfo').textContent=failure(e)}
}
function chooseMode(next){
  mode=next;
  $('ranges').hidden=mode!=='range';$('phrases').hidden=mode!=='phrase';
  $('byPhrase').setAttribute('aria-pressed',mode==='phrase');
  $('byRange').setAttribute('aria-pressed',mode==='range');
  for (const k of ['phrase','nth'])$(k).disabled=mode!=='phrase';
  for (const k of ['from','to'])$(k).disabled=mode!=='range';
  evaluateRule();$(mode==='phrase'?'phrase':'from').focus();
}
function chooseTone(value){
  tone=value;
  all('.swatch').forEach(b=>{
    const active=b.dataset.color===tone;
    b.setAttribute('aria-pressed',active);
    b.replaceChildren(active?icon('check'):node('span',''),node('span','',t(b.dataset.color)));
  });
  evaluateRule();
}
function editor(index=-1,selection=null){
  if(!state.text.trim()){original.focus();inform(t('text'));return}
  if(index<0 && state.marks.length>=64){inform(t('limit'));return}
  editIndex=index;
  const m=state.marks[index]||selection||{phrase:''};
  $('editTitle').textContent=t(index<0?'create':'edit');
  $('apply').textContent=t(index<0?'create':'update');
  $('phrase').value=m.phrase??graphemes(state.text).slice(m.start-1,m.end).join('');
  $('nth').value=m.occurrence||'';$('from').value=m.start||1;$('to').value=m.end||1;
  $('swatches').replaceChildren();
  palette.forEach(c=>{
    const b=node('button','swatch');b.type='button';b.dataset.color=c;
    b.style.backgroundColor='color-mix(in srgb, '+colors[c]+' 60%, white)';b.onclick=()=>chooseTone(c);$('swatches').append(b);
  });
  $('editor').showModal();
  chooseMode(m.start?'range':'phrase');chooseTone(m.color||palette[state.marks.length%palette.length]);
}
$('byPhrase').onclick=()=>chooseMode('phrase');
$('byRange').onclick=()=>chooseMode('range');
$('rule').oninput=e=>{if(!e.isComposing)evaluateRule()};
$('rule').onsubmit=e=>{
  e.preventDefault();evaluateRule();if(!draft)return;
  const marks=state.marks.slice();
  marks[editIndex<0?marks.length:editIndex]=draft;
  $('editor').close();change({marks});
  const el=all('.edit')[editIndex<0?marks.length-1:editIndex];
  el?.focus({preventScroll:true});el?.scrollIntoView({block:'nearest'});
};
$('add').onclick=()=>editor();
$('selection').onclick=()=>{
  const a=original.selectionStart,b=original.selectionEnd;
  if(a===b){original.focus();inform(t('selectFirst'));return}
  let start=0,end=0,offset=0;
  graphemes(original.value).forEach(g=>{
    if(offset<b)end++;
    offset+=g.length;if(offset<=a)start++;
  });
  editor(-1,{start:start+1,end});
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value='';
  if(!file)return;
  if(file.size>524288){inform(t('large'));return}
  $('open').disabled=true;inform(t('busy'));
  try{
    const input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
    const p=render(input).project;
    inform();replaceWith(p,'loaded');
  }catch(e){inform(failure(e))}
  finally{$('open').disabled=false}
};
function download(ext,data,type){
  const url=URL.createObjectURL(new Blob([data],{type}));
  const a=node('a');a.href=url;a.download='LXEmphasisLark.'+ext;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  inform(t('ready',a.download));
}
$('save').onclick=()=>download('json',JSON.stringify(result.project,null,2),'application/json');
$('export').onclick=()=>download('svg',result.svg,'image/svg+xml;charset=utf-8');
const actions=['source','selection','add','samples','newDoc',...layout,'save','open','export','fit','minus','plus','help','lang','undo','redo'];
function search(){
  const q=$('query').value.trim().toLowerCase();
  const results=$('results');results.replaceChildren();
  for(const id of actions){
    const label=t(id);
    if($(id).disabled || !label.toLowerCase().includes(q))continue;
    const b=node('button','',label);
    b.onclick=()=>{$('commands').close();$(id).focus()};
    results.append(b);
  }
  if(!results.children.length)results.append(node('p','',t('emptyResults')));
}
$('find').onclick=()=>{
  $('query').value='';search();$('commands').showModal();$('query').focus();
};
$('query').oninput=search;
$('query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('results').querySelector('button')?.click()}};
document.addEventListener('keydown',e=>{
  if(e.altKey && (e.key==='/'||e.code==='Slash') && !document.querySelector('dialog[open]')){
    e.preventDefault();$('find').click();
  }
});
translate();
