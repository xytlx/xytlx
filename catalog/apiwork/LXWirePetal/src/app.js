(() => {
  const $=id=>document.getElementById(id);
  const all=sel=>document.querySelectorAll(sel);
  const key='LXWirePetal.language';
  const icons={
    shield:'M12 3 4 6v6q0 6 8 9 8-3 8-9V6ZM8.5 12l2.5 2.5 5-5',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 4 3l-1 1v1m0 3h.01',
    layers:'M3 7 12 3 21 7 12 11ZM3 12l9 4 9-4M3 17l9 4 9-4',
    undo:'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v3',
    right:'M4 12h16m-6-6 6 6-6 6',left:'M20 12H4m6-6-6 6 6 6',
    import:'M3 15v5h18v-5M12 15V3M7 8l5-5 5 5',download:'M3 15v5h18v-5M12 3v12m-5-5 5 5 5-5',
    file:'M6 3h8l5 5v13H5V3h1Zm8 0v6h5M9 13l-2 2 2 2m5-4 2 2-2 2',
    code:'M9 3H7Q5 3 5 5v4q0 3-3 3 3 0 3 3v4q0 2 2 2h2M15 3h2q2 0 2 2v4q0 3 3 3-3 0-3 3v4q0 2-2 2h-2',
    format:'M4 5h16M8 10h9M8 15h12M4 20h12',copy:'M8 8h12v13H8ZM4 16H3V3h12v1',
    binary:'M3 4h5v6H3ZM15 4h2v6m-2 0h4M4 14h2v6m-2 0h4m6-6h6v6h-6Z',
    edit:'m4 16 12-12 4 4L8 20H4Zm9-9 4 4',table:'M3 4h18v16H3ZM3 9h18M3 14.5h18M10 9v11',
    close:'M6 6l12 12M18 6 6 18'
  };
  for(const el of all('[data-i]')){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.75','stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':true})) svg.setAttribute(k,v);
    path.setAttribute('d',icons[el.dataset.i]);svg.append(path);el.prepend(svg);
  }
  const copy={
    subtitle:['Protobuf codec','Protobuf 消息编解码'],offline:['Local only','仅在本机处理'],guide:['Guide','使用指南'],
    samples:['Examples','示例'],undo:['Undo last action','撤销上次操作'],encode:['Encode','编码'],decode:['Decode','解码'],
    import:['Import .bin','导入 .bin'],download:['Download .bin','下载 .bin'],
    schema:['Message definition','消息定义'],root:['Root','根消息'],json:['JSON message','JSON 消息'],format:['Format','格式化'],
    copyJson:['Copy JSON','复制 JSON'],wire:['Wire bytes','消息字节'],edit:['Edit hex','编辑十六进制'],view:['Byte view','字节视图'],
    copyHex:['Copy hex','复制十六进制'],tag:['Tag','标签'],length:['Length','长度'],payload:['Payload','数据'],
    tip:['Paste hex bytes, then choose Decode. An empty input is an empty message.','粘贴十六进制字节，点击“解码”。空输入对应空消息。'],
    fields:['Field inspector','字段检查'],pick:['Select a field to inspect','点选字段查看详情'],field:['Field','字段'],type:['Type','类型'],
    tagHex:['Tag (hex)','标签 (hex)'],range:['Bytes','字节范围'],value:['Value','值'],
    hint:['Offsets start at 0 · Ranges include both ends','偏移从 0 开始 · 范围包含首尾字节'],
    close:['Close','关闭'],replace:['Load an example into both editors. Undo restores the previous inputs.','载入示例会替换两个编辑区的内容，可撤销以恢复原输入。'],
    s0:['Telemetry · Nested message and packed readings','遥测数据 · 嵌套消息与打包读数'],
    s1:['Delivery · 64-bit ID, binary data and signed offsets','配送记录 · 64 位编号、二进制数据和有符号偏移'],
    s2:['Counter · Three bytes for the value 150','计数器 · 用三个字节表示字段和值 150'],
    encodeHelp:['Paste a proto3 definition and select a root. Enter JSON using exact field names, decimal strings for 64-bit integers and padded Base64 for bytes. Encode replaces the hex input. Download .bin saves the displayed raw message.','粘贴 proto3 定义并选择根消息。JSON 键名须与字段名相同，64 位整数用十进制字符串，bytes 用带填充的 Base64。编码会替换十六进制输入。下载 .bin 保存当前原始消息。'],
    decodeHelp:['Import .bin to decode immediately, or edit hex and choose Decode. This replaces JSON. Select a row to locate its bytes. Tags are underlined and lengths have dashed borders. Unknown fields remain in the original download but are lost on encoding. Singular defaults are omitted on write.','导入 .bin 会立即解码，也可编辑十六进制后点击“解码”。结果会替换 JSON。点选字段行可定位字节。下划线表示标签，虚线框表示长度。下载原始数据保留未知字段，重新编码会丢弃未知字段并省略单值标量的默认值。'],
    rules:['Supported subset','支持的子集'],
    types:['Start with syntax = "proto3"; then an optional package and messages. Use nested types, repeated arrays and packed=true/false for numbers or bool. Supports int, uint, sint, fixed and sfixed (32/64), finite float/double, bool, string and bytes. No imports, maps, oneof, enum, optional, services or gRPC framing.','以 syntax = "proto3"; 开头，可选 package 和多个消息。支持嵌套类型、repeated 数组，数值与布尔类型可指定 packed=true/false。支持 int、uint、sint、fixed、sfixed（32/64 位）、有限 float/double、bool、string、bytes。不支持导入、映射、oneof、枚举、optional、服务和 gRPC 帧。'],
    limits:['One raw message up to 64 KiB, 16 message levels, 4,096 wire records, 16,384 field values. Up to 65,536 schema and 1,048,576 JSON characters.','每次处理一条不超过 64 KiB 的原始消息，最多 16 层、4,096 条字段记录、16,384 个字段值。定义最多 65,536 字符，JSON 最多 1,048,576 字符。'],
    privacy:['No network or autosave. Only your language choice is remembered if storage is available.','不联网，不自动保存数据。存储可用时仅记住你选择的语言。'],
    schemaPh:['Paste a proto3 message definition','粘贴 proto3 消息定义'],jsonPh:['Enter a JSON object','输入 JSON 对象'],
    ready:['Example encoded','示例已编码'],encoded:['Encoded','编码成功'],decoded:['Decoded','解码成功'],draft:['Inputs changed · Encode or decode to refresh','输入已更改 · 请编码或解码以刷新'],
    failed:['Check the input and try again','请检查输入并重试'],busy:['Processing…','处理中…'],copied:['Copied','已复制'],
    fallback:['Copy unavailable. Select the text and press Ctrl+C or ⌘C.','无法自动复制。请选中文字，按 Ctrl+C 或 ⌘C。'],
    empty:['Empty message','空消息'],noData:['Encode JSON or decode hex to view bytes.','编码 JSON 或解码十六进制后查看字节。'],
    caption:['Select a byte to find its field, or a field to highlight its bytes.','点选字节定位字段，或点选字段高亮对应字节。'],
    unknown:['Unknown','未知'],packed:['packed','已打包'],nested:['message','消息'],prev:['Previous page','上一页'],next:['Next page','下一页'],
    io:['Could not read this file. Choose another .bin file.','无法读取文件，请重新选择 .bin 文件。'],
    reset:['Restored','已恢复'],formatted:['JSON formatted','JSON 已格式化'],save:['Download requested','已请求下载'],
    editFirst:['Use Edit hex to enter bytes, then Decode.','请先编辑十六进制，再解码。'],
    warnUnknown:['unknown fields omitted from JSON. Re-encoding drops them.','个未知字段未写入 JSON，重新编码会丢弃这些字段。'],
    warnDup:['duplicate singular fields merged or replaced.','个重复单值字段已合并或覆盖。'],
    noStore:['Language applies to this tab only.','语言仅在当前页面生效。'],
    dirtyHex:['Decode the edited bytes or choose Undo.','请解码编辑后的字节，或选择撤销。'],
    total:['bytes','字节'],wireType:['Wire type','编码类型'],raw:['Raw data','原始数据']
  };
  const examples=[
    ['Telemetry','syntax = "proto3";\nmessage Telemetry {\n  uint32 id = 1;\n  string station = 2;\n  bool active = 3;\n  repeated sint32 samples = 4;\n  Position position = 5;\n  bytes marker = 6;\n}\n\nmessage Position {\n  sint32 x = 1;\n  sint32 y = 2;\n}',
      '{\n  "id": 150,\n  "station": "Aurora-07",\n  "active": true,\n  "samples": [12, -7, 24, 3, 128],\n  "position": {\n    "x": -42,\n    "y": 108\n  },\n  "marker": "3q2+7w=="\n}'],
    ['Delivery','syntax = "proto3";\n\nmessage Delivery {\n  uint64 parcel = 1;\n  string route = 2;\n  repeated sint32 offsets = 3;\n  bytes seal = 4;\n  repeated string stops = 5;\n  fixed32 revision = 16;\n}',
      '{\n  "parcel": "9007199254740993",\n  "route": "Orbit-4",\n  "offsets": [-25, 180, -64, 7],\n  "seal": "AQIDBA==",\n  "stops": ["Bay A", "Bay B"],\n  "revision": 1024\n}'],
    ['Counter','syntax = "proto3";\n\nmessage Counter {\n  int32 count = 1;\n}','{\n  "count": 150\n}']
  ];
  const palette=['#acacff','#89c3ff','#6fdecf','#b99afb','#8aa1ff','#79d7f7','#d2adff','#88bddc'];
  const schema=$('schema'), json=$('json'), hex=$('hex'), root=$('root'), body=document.querySelector('tbody');
  let zh=false,stored=true,trace=null,selection=-1,bytePage=0,fieldPage=0,editing=false,history=null;
  let mode='ready',problem=null,busy=false,hexDirty=false,cols=16,layoutTimer;
  try{zh=localStorage.getItem(key)==='zh-CN';}catch{stored=false;}
  const t=k=>copy[k][zh?1:0];
  function el(tag,text,cls) {
    const node=document.createElement(tag);
    if(text!==undefined) node.textContent=text;
    if(cls) node.className=cls;
    return node;
  }
  function setText(node,text) {
    let span=node.querySelector('span');
    if(!span){span=el('span');node.append(span);}
    span.textContent=text;
  }
  function language(v,save=false){
    zh=v;
    const code=v?'zh-CN':'en';
    if(save) try{localStorage.setItem(key,code);}catch{stored=false;}
    document.documentElement.lang=code;
    document.title='LXWirePetal · '+t('subtitle');
    $('en').setAttribute('aria-pressed',!zh);$('zh').setAttribute('aria-pressed',zh);
    for(const node of all('[data-t]')) setText(node,t(node.dataset.t));
    for(const node of all('[data-label]')) {
      node.title=t(node.dataset.label);node.setAttribute('aria-label',node.title);
    }
    schema.placeholder=t('schemaPh');json.placeholder=t('jsonPh');
    render();
  }
  function paint(area) {
    const layer=area.previousElementSibling,numbers=layer.previousElementSibling,s=area.value;
    const raw=s.length>24000||s.split('\n',2001).length>2000;
    layer.replaceChildren();
    area.classList.toggle('raw',raw);
    numbers.textContent=raw?'':s.split('\n').map((_,i)=>i+1).join('\n')+'\n';
    if(raw) return;
    const rx=/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"|'[^'\n]*'|-?\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b/g;
    let from=0;
    for(const match of s.matchAll(rx)){
      const v=match[0],i=match.index;
      layer.append(s.slice(from,i));
      const cls=v[0]==='/'?'comment':/^['"]/.test(v)?(/^\s*:/.test(s.slice(i+v.length,i+v.length+20))?'prop':'str'):
        /^[-0-9]/.test(v)?'num':/^(syntax|message|repeated|package|true|false)$/.test(v)?'kw':
        /^(?:[us]?int(?:32|64)|s?fixed(?:32|64)|bool|string|bytes|float|double|[A-Z]\w*)$/.test(v)?'prop':'';
      layer.append(cls?el('span',v,cls):v);from=i+v.length;
    }
    layer.append(s.slice(from)+'\n');
    const sync=()=>{layer.scrollTop=numbers.scrollTop=area.scrollTop;layer.scrollLeft=area.scrollLeft;};
    area.onscroll=sync;sync();
  }
  function refreshTypes(preferred=root.value){
    const types=Wire.compile(schema.value);
    root.replaceChildren(...Array.from(types.keys(),k=>new Option(k,k)));
    if(types.has(preferred)) root.value=preferred;
    return types.get(root.value);
  }
  function snapshot(){
    return {s:schema.value,j:json.value,h:hex.value,r:root.value,editing,hexDirty,trace,selection,bytePage,fieldPage};
  }
  function undo(){
    if(!history||busy) return;
    const prev=history;
    history=null;
    schema.value=prev.s;json.value=prev.j;hex.value=prev.h;
    try{refreshTypes(prev.r);}catch{root.replaceChildren();}
    ({trace,selection,bytePage,fieldPage,editing,hexDirty}=prev);
    problem=null;mode=trace?'reset':'draft';paint(schema);paint(json);render();
  }
  function invalidate(){
    trace=null;problem=null;selection=-1;bytePage=fieldPage=0;mode='draft';
  }
  function accept(bytes,result,action) {
    trace={bytes,...result};
    let group=-1;
    for(const row of trace.rows){
      if(row.level===1) group++;
      row.color=row.unknown?'#ffcf85':palette[group%palette.length];
    }
    selection=-1;bytePage=fieldPage=0;editing=hexDirty=false;
    mode=action;problem=null;
  }
  function convert(direction) {
    const m=refreshTypes();
    const writing=direction==='encode';
    const bytes=writing?Wire.encode(m,Wire.json(json.value)):Wire.unhex(hex.value);
    const decoded=Wire.decode(m,bytes);
    if(!writing){json.value=pretty(decoded.value);paint(json);}
    hex.value=Wire.hex(bytes);
    accept(bytes,decoded,writing?'encoded':'decoded');
  }
  function pretty(value){
    return JSON.stringify(value,null,2).replace(/\[\n(?: +(?:-?[\d.eE+-]+|true|false),?\n)+ *\]/g,
      list=>list.length<220?list.replace(/\s+/g,'').replaceAll(',',', '):list);
  }
  function sample(i,save=true){
    if(busy)return;
    if(save) history=snapshot();
    const [name,s,j]=examples[i];
    schema.value=s;json.value=j;
    refreshTypes(name);
    paint(schema);paint(json);convert('encode');mode='ready';
    $('examples').close();render();
  }

  const PAGE=64;
  const span=(start,end)=>end===start+1?String(start):start+'–'+(end-1);
  function pager(id,page,total,set){
    const box=$(id);box.replaceChildren();
    if(total<=1)return;
    const arrow=(n,name)=>{
      const btn=el('button',n<0?'‹':'›');
      btn.disabled=page+n<0||page+n>=total;
      btn.setAttribute('aria-label',t(name));
      btn.onclick=()=>{set(page+n);render();$(id).querySelector('button:enabled')?.focus();};
      return btn;
    };
    box.append(arrow(-1,'prev'),(page+1)+' / '+total,arrow(1,'next'));
  }
  function octets(){
    const box=$('bytes'),strip=$('strip');
    box.replaceChildren();strip.replaceChildren();
    const rows=trace?.rows||[],buf=trace?.bytes||[],n=buf.length;
    const per=cols*4,first=bytePage*per,last=Math.min(n,first+per);
    pager('bytePages',bytePage,Math.ceil(n/per),p=>{bytePage=p;});
    strip.hidden=!n;
    if(!n){box.append(el('p',t(trace?'empty':'noData')));return;}
    const at=[],selected=rows[selection];
    for(const [i,r] of rows.entries()){
      if(r.start>=last||r.end<=first) continue;
      const lo=Math.max(first,r.start),hi=Math.min(r.end,last);
      if(r.level===1){
        const part=el('div',undefined,'facet');
        part.style.setProperty('--t',r.color);
        part.style.flex=String(hi-lo);
        part.title=r.path+' · '+span(r.start,r.end);
        part.onclick=()=>choose(i);
        if(selected&&selected.start>=r.start&&selected.end<=r.end)part.classList.add('selected');
        if((hi-lo)/(last-first)*box.clientWidth>18+8*String(r.num).length)part.append(el('span','#'+r.num));
        strip.append(part);
      }
      for(let j=lo;j<hi;j++) at[j-first]=i;
    }
    box.style.setProperty('--cols',cols);
    let line;
    for(let j=first;j<last;j++){
      if(j%cols===0){
        line=el('div',undefined,'byteLine');
        line.append(el('span',String(j).padStart(4,'0'),'offset'));box.append(line);
      }
      const index=at[j-first],r=rows[index],kind=j<r.tagEnd?'tag':j<r.payload?'length':'payload';
      const cell=el('span',buf[j].toString(16).toUpperCase().padStart(2,'0'),'octet '+(kind==='length'?'len':kind));
      cell.style.setProperty('--t',r.color);
      cell.title=j+' · '+r.path+' · '+t(kind);
      if(selected&&j>=selected.start&&j<selected.end)cell.classList.add('selected');
      cell.onclick=()=>choose(index);
      line.append(cell);
    }
  }
  function display(r) {
    if(r.message) return '{ '+Object.keys(r.value).length+' }';
    if(r.packed) return '['+r.value.join(', ')+']';
    if(r.type==='string') return JSON.stringify(r.value);
    return String(r.value);
  }
  function info() {
    const box=$('detail'),r=trace?.rows[selection];
    box.replaceChildren();box.removeAttribute('tabindex');
    if(!r){box.textContent=t('caption');return;}
    const raw=Wire.hex(trace.bytes.subarray(r.start,Math.min(r.end,r.start+40)))+(r.end-r.start>40?' …':'');
    const tag=Wire.hex(trace.bytes.subarray(r.start,r.tagEnd));
    box.append(el('strong',r.path),' · '+t('tag')+' '+tag+' ['+span(r.start,r.tagEnd)+'] · '+t('wireType')+' '+r.wire+
      ' · '+(r.end-r.start)+' '+t('total')+' · '+t('raw')+' '+raw);
    box.append(el('div',t('value')+'  '+display(r)));
    if(box.scrollHeight>box.clientHeight)box.tabIndex=0;
    box.scrollTop=0;
  }
  function fields() {
    const rows=trace?.rows||[],top=fieldPage*PAGE;
    const scroller=body.closest('.tableBox'),pos=scroller.scrollTop;
    body.replaceChildren();
    $('count').textContent=rows.length;
    $('empty').hidden=!!rows.length;
    $('empty').textContent=t(trace?'empty':'noData');
    pager('fieldPages',fieldPage,Math.ceil(rows.length/PAGE),p=>{fieldPage=p;scroller.scrollTop=0;});
    rows.slice(top,top+PAGE).forEach((r,j)=>{
      const i=j+top,row=el('tr'),first=el('td'),button=el('button');
      row.style.setProperty('--t',r.color);
      row.dataset.idx=i;
      row.onclick=()=>choose(i,true);
      if(i===selection)row.className='active';
      button.setAttribute('aria-pressed',i===selection);
      button.append(el('span',r.path));
      if(r.level>1)button.className='nested';
      button.title=r.path;first.append(button);row.append(first);
      const type=r.unknown?t('unknown'):r.type+(r.packed?' · '+t('packed'):'');
      const tag=Wire.hex(trace.bytes.subarray(r.start,r.tagEnd));
      for(const s of [type,tag,span(r.start,r.end),display(r)]){
        const td=el('td',s);td.title=s;row.append(td);
      }
      body.append(row);
    });
    scroller.scrollTop=pos;
    info();
  }
  function choose(i,fromTable=false){
    if(!trace||busy) return;
    selection=i===selection?-1:i;
    const r=trace.rows[i];
    if(r){
      bytePage=Math.floor(r.start/(cols*4));
      fieldPage=Math.floor(i/PAGE);
      editing=false;
    }
    render();
    if(r) {
      const node=body.querySelector('tr[data-idx="'+i+'"] button');
      if(fromTable) node?.focus({preventScroll:true});
      node?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  function feedback(){
    const banner=$('notice'),messages=[];
    if(problem)messages.push(problem.code?problem[zh?'zh':'en']:t(problem.key));
    if(trace?.unknown)messages.push(trace.unknown+' '+t('warnUnknown'));
    if(trace?.duplicates)messages.push(trace.duplicates+' '+t('warnDup'));
    banner.textContent=messages.join('  ');
    banner.hidden=!messages.length;banner.classList.toggle('error',!!problem);
    $('status').classList.toggle('draft',!trace||!!problem);
    $('status').textContent=t(busy?'busy':mode)+(stored?'':' · '+t('noStore'));
  }
  function render(){
    $('download').disabled=!trace||busy;
    $('undo').disabled=!history||busy;
    $('copyHex').disabled=!hex.value;
    $('size').textContent=trace?trace.bytes.length+' '+t('total'):'—';
    $('visual').hidden=editing;$('hexBox').hidden=!editing;
    setText($('editHex'),t(editing?'view':'edit'));
    $('editHex').setAttribute('aria-pressed',editing);
    const next=document.querySelector('.binary').clientWidth>=535?16:8;
    if(next!==cols){bytePage=Math.floor(bytePage*cols/next);cols=next;}
    if(!editing)octets();
    fields();feedback();
  }
  async function act(direction,file){
    if(busy)return;
    if(file){
      try{Wire.checkSize(file.size);}
      catch(e){problem=e;mode='failed';feedback();return;}
    }
    const focus=document.activeElement;
    busy=true;
    document.body.setAttribute('aria-busy','true');
    const prev=snapshot();
    for(const id of ['encode','decode','samples','import','editHex','format','undo','download','root']) $(id).disabled=true;
    for(const input of [schema,json,hex])input.readOnly=true;
    feedback();
    try{
      if(file){
        const bytes=new Uint8Array(await file.arrayBuffer());
        hex.value=Wire.hex(bytes);editing=hexDirty=true;
      }
      await new Promise(resolve=>setTimeout(resolve,20));
      convert(direction);
      history=prev;
    }catch(e){
      if(file)history=prev;
      invalidate();mode='failed';
      problem=e.en?e:{key:'io'};
      if(direction==='decode'){editing=true;hexDirty=true;}
    }finally{
      busy=false;
      for(const id of ['encode','decode','samples','import','editHex','format','root'])$(id).disabled=false;
      for(const input of [schema,json,hex])input.readOnly=false;
      document.body.setAttribute('aria-busy','false');render();
      if(document.activeElement===document.body&&focus.tagName==='BUTTON')focus.focus({preventScroll:true});
    }
  }
  function changed(area){
    if(area===schema){
      try{refreshTypes();}catch{root.replaceChildren();}
    }
    if(area===hex)hexDirty=true;
    if(area===schema||area===json)paint(area);
    invalidate();render();
  }
  for(const area of [schema,json,hex])area.oninput=()=>changed(area);
  root.onchange=()=>changed(root);
  $('en').onclick=()=>language(false,true);$('zh').onclick=()=>language(true,true);
  $('guide').onclick=()=>$('help').showModal();
  $('samples').onclick=()=>$('examples').showModal();
  for(const btn of all('.close'))btn.onclick=()=>btn.closest('dialog').close();
  examples.forEach((_,i)=>$('sample'+i).onclick=()=>sample(i));
  $('encode').onclick=()=>act('encode');$('decode').onclick=()=>act('decode');
  $('undo').onclick=undo;
  $('editHex').onclick=()=>{
    if(editing&&hexDirty){problem={key:'dirtyHex'};feedback();return;}
    editing=!editing;render();if(editing)hex.focus();
  };
  $('format').onclick=()=>{
    try{
      const text=Wire.format(json.value);
      history=snapshot();json.value=text;paint(json);problem=null;mode='formatted';render();
    }catch(e){problem=e;mode='failed';feedback();}
  };
  $('import').onclick=()=>$('file').click();
  $('file').onchange=()=>{
    const f=$('file').files[0];$('file').value='';
    if(f)act('decode',f);
  };
  $('download').onclick=()=>{
    if(!trace||busy)return;
    const a=el('a'),url=URL.createObjectURL(new Blob([trace.bytes],{type:'application/octet-stream'}));
    a.download='message-'+root.value.split('.').at(-1)+'.bin';a.href=url;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    mode='save';feedback();
  };
  async function clip(area){
    try{
      await navigator.clipboard.writeText(area.value);mode='copied';
    }catch{
      if(area===hex){editing=true;render();}
      area.focus();area.select();mode='fallback';
    }
    feedback();
  }
  $('copyHex').onclick=()=>clip(hex);$('copyJson').onclick=()=>clip(json);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&selection!==-1)choose(-1);
  });
  window.addEventListener('resize',()=>{
    clearTimeout(layoutTimer);
    layoutTimer=setTimeout(()=>{
      const old=cols;
      const next=$('visual').clientWidth>=535?16:8;
      if(!editing&&old!==next){bytePage=Math.floor(bytePage*old/next);render();}
      paint(schema);paint(json);
    },100);
  });
  language(zh);sample(0,false);
})();
