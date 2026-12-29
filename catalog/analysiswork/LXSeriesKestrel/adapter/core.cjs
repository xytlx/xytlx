'use strict';
// The browser build embeds this file unchanged. Only literal, escaped text enters SVG.
const ChartCore = (() => {
  const ink = ['#0072b2','#d55e00','#009e73','#cc79a7'];
  const words = {
    shape:['Use a chart recipe with data, x and series. Remove unknown options.','请提供包含 data、x 和 series 的图表配方，并移除未知选项。'],
    input:['Paste CSV or tab-separated columns with headers, a JSON array or a recipe.','请粘贴带表头的 CSV、制表符表格、JSON 数组或配方。'],
    limit:['Use 1–120 rows and 2–16 fields with the same headers.','请使用 1–120 行、2–16 列且表头一致的数据。'],
    size:['Input exceeds 512 KiB. Use a smaller table.','输入超过 512 KiB，请缩小表格。'],
    headers:['Use distinct, nonblank headers up to 48 characters without outer spaces.','表头须唯一、非空，最多 48 个字符，去掉首尾空格。'],
    text:['Use plain text up to 160 characters or a number. Remove control characters.','请用不超过 160 字符的纯文本或数字，并去除控制字符。'],
    title:['Use a plain title up to 72 characters.','标题请用 72 字符以内的纯文本。'],
    row:['Check the quotes and number of columns in row ','请检查引号和列数，行号 '],
    x:['Select an X field with a label in every row.','请选择每行均有标签的横轴字段。'],
    mapping:['Choose 1–4 distinct series fields, separate from X. Select style and axis.','请选择 1–4 个不同于横轴且不重复的系列字段，并指定样式和轴。'],
    unit:['Enter a unit of 1–16 characters for each series.','每个系列须填写 1–16 字符的单位。'],
    clash:['Units differ on one axis. Switch sides or match units.','同一轴的单位不同。请换到另一侧，或统一单位。'],
    visible:['Show at least one series to export.','请至少显示一个系列再导出。'],
    empty:['No numbers in this series. Choose another field or enter values.','该系列没有数值，请换字段或输入数据。'],
    num:['Use a decimal number (0 or absolute value 1e-9 to 1e12), or leave blank.','请输入十进制数（0 或绝对值在 1e-9 至 1e12 之间），也可留空。'],
    left:['Left','左轴'], right:['Right','右轴'], gap:['Missing','缺失'],
    dual:['Dual axes use independent scales. Read each series against its own axis.','双轴刻度相互独立，请按各系列对应的坐标轴读数。'],
    chart:['Combination chart','柱线混合图'],bar:['Columns','柱形'],line:['Line','折线']
  };
  const msg = (key,lang) => words[key][lang==='zh-CN'?1:0];
  const obj = v => !!v && typeof v==='object' && !Array.isArray(v);
  const only = (v,names) => obj(v) && Object.keys(v).every(k=>names.includes(k));
  const safe = (v,max) => typeof v==='string' && v.length<=max &&
    !/[\u0000-\u001f\u007f-\u009f\ud800-\udfff\ufffe\uffff\u202a-\u202e\u2066-\u2069]/u.test(v);
  function fail(key,lang,detail='') { throw new Error(msg(key,lang)+detail); }
  function checkData(rows,lang) {
    if(!Array.isArray(rows)||!rows.length||rows.length>120||!obj(rows[0])) fail('limit',lang);
    const keys=Object.keys(rows[0]);
    if(keys.length<2 || keys.length>16) fail('limit',lang);
    if(keys.some(k=>!safe(k,48)||!k.trim()||k!==k.trim()||['__proto__','prototype','constructor'].includes(k)))
      fail('headers',lang);
    rows.forEach((row,i)=>{
      if(!obj(row)||Object.keys(row).length!==keys.length||keys.some(k=>!Object.hasOwn(row,k))) fail('limit',lang);
      for(const k of keys) {
        const v=row[k];
        if(v!==null&&!safe(v,160)&&!Number.isFinite(v)) fail('text',lang,' ('+(i+1)+' · '+k+')');
      }
    });
    return keys;
  }
  // JSON.parse rounds tiny numeric literals to zero. Check their tokens separately
  // while skipping quoted text. Reject duplicate keys instead of losing a column.
  function decode(raw) {
    const value=JSON.parse(raw);
    const stack=[];
    const tokens=/"(?:[^"\\]|\\.)*"|[{}]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    let token;
    while((token=tokens.exec(raw))){
      const v=token[0];
      if(v==='{')stack.push(new Set());
      else if(v==='}')stack.pop();
      else if(v.startsWith('"')){
        let at=tokens.lastIndex;
        while(/\s/.test(raw[at]||''))at++;
        if(raw[at]!==':')continue;
        const key=JSON.parse(v), current=stack[stack.length-1];
        if(current.has(key))throw new SyntaxError();
        current.add(key);
      }else if(!Number.isFinite(Number(v))||(Number(v)===0&&/[1-9]/.test(v.split(/e/i)[0])))throw new SyntaxError();
    }
    return value;
  }
  function parse(raw,lang) {
    if(typeof raw!=='string'||!raw.trim()) fail('input',lang);
    if(new TextEncoder().encode(raw).length>524288) fail('size',lang);
    const text=raw.replace(/^\ufeff/,'').replace(/[\r\n]+$/,'');
    if(/^\s*[\[{]/.test(text)){
      let v;
      try { v=decode(text); } catch { fail('input',lang); }
      if(Array.isArray(v)) checkData(v,lang);
      else render(v,lang);
      return v;
    }
    const sep=text.split(/\r?\n/,1)[0].includes('\t')?'\t':',';
    const lines=[]; let row=[],field='',quoted=false,end=false;
    const invalid=()=>fail('row',lang,String(lines.length+1));
    for(let i=0;i<=text.length;i++){
      const c=i===text.length?'\n':text[i];
      if(quoted){
        if(c==='"'){
          if(text[i+1]==='"'){field+='"'; i++;}
          else {quoted=false; end=true;}
        } else field+=c;
      } else if(c===sep||c==='\r'||c==='\n'){
        row.push(field); field=''; end=false;
        if(row.length>16) fail('limit',lang);
        if(c!==sep){
          if(c==='\r'&&text[i+1]==='\n') i++;
          if(lines.length && row.length!==lines[0].length) invalid();
          lines.push(row); row=[];
          if(lines.length>121) fail('limit',lang);
        }
      } else if(end) invalid();
      else if(c==='"'&&!field) quoted=true;
      else if(c==='"') invalid();
      else field+=c;
    }
    if(quoted) invalid();
    const head=lines.shift();
    if(new Set(head).size!==head.length) fail('headers',lang);
    const rows=lines.map(values=>Object.fromEntries(head.map((h,i)=>[h,values[i]])));
    checkData(rows,lang);
    return rows;
  }
  function numeric(v,lang,where=''){
    if(v===null || (typeof v==='string'&&!v.trim())) return null;
    const s=String(v).trim(), n=Number(s);
    if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s) ||
       !Number.isFinite(n)||Math.abs(n)>1e12||(n!==0&&Math.abs(n)<1e-9)||
       (n===0&&/[1-9]/.test(s.split(/e/i)[0]))) fail('num',lang,where);
    return n;
  }
  function validate(recipe,lang){
    if(!only(recipe,['title','x','data','series','legend'])||('legend' in recipe&&typeof recipe.legend!=='boolean')) fail('shape',lang);
    const {data,x,series,title=''}=recipe, keys=checkData(data,lang);
    if(!safe(title,72)) fail('title',lang);
    if(!keys.includes(x)||data.some(r=>!String(r[x]??'').trim())) fail('x',lang);
    if(new TextEncoder().encode(JSON.stringify(data)).length>520000) fail('size',lang);
    if(!Array.isArray(series)||series.length<1||series.length>4) fail('mapping',lang);
    const used=new Set([x]), units={};
    const entries=series.map((s,i)=>{
      if(!only(s,['field','axis','type','unit','hidden'])||!keys.includes(s.field)||used.has(s.field)||
        !['bar','line'].includes(s.type)||!['left','right'].includes(s.axis)||
        ('hidden' in s && typeof s.hidden!=='boolean')) fail('mapping',lang);
      used.add(s.field);
      if(!safe(s.unit,16)||!s.unit.trim()) fail('unit',lang);
      const unit=s.unit.trim();
      const values=data.map((r,j)=>numeric(r[s.field],lang,' ('+(j+1)+' · '+s.field+')'));
      if(values.every(v=>v===null)) fail('empty',lang,' ('+s.field+')');
      if(!s.hidden){
        if(units[s.axis]&&units[s.axis]!==unit) fail('clash',lang);
        units[s.axis]=unit;
      }
      return {...s,unit,values,i,color:ink[i]};
    }).filter(s=>!s.hidden);
    if(!entries.length) fail('visible',lang);
    return {entries,units};
  }
  // Share a grid and a zero across scales. Reserve a tick interval for each sign present.
  function scales(entries,units) {
    const scale={};
    let positive=false,negative=false,ratio=0;
    for(const side of Object.keys(units)){
      const values=entries.filter(s=>s.axis===side).flatMap(s=>s.values).filter(v=>v!==null);
      const pos=Math.max(0,...values), neg=-Math.min(0,...values);
      scale[side]={pos,neg};
      if(pos>0) positive=true;
      if(neg>0) negative=true;
      if(pos+neg) ratio+=neg/(pos+neg);
    }
    const below=!negative?0:!positive?5:Math.min(4,Math.max(1,Math.round(5*ratio/Object.keys(scale).length)));
    for(const a of Object.values(scale)){
      const rough=Math.max(a.neg/(below||1),a.pos/(5-below||1))||1;
      const power=10**Math.floor(Math.log10(rough));
      const step=[1,1.2,1.5,2,2.5,3,4,5,6,8,10,12].map(v=>+(v*power).toPrecision(12)).find(v=>v>=rough);
      Object.assign(a,{min:-below*step,max:(5-below)*step,step});
    }
    return {scale,below};
  }
  const esc = v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const round = v=>Math.round(v*100)/100;
  const label = v=>Math.abs(v)>=1e6||(v&&Math.abs(v)<0.001)?Number(v.toPrecision(6)).toExponential():String(+v.toPrecision(9));
  function clip(v,n){
    const chars=Array.from(String(v)); let out='',width=0;
    for(const ch of chars){
      width+=/[^\x00-\x7f]|[MW]/.test(ch)?1.8:1;
      if(width>n) return out+'…';
      out+=ch;
    }
    return out;
  }
  function render(recipe,lang='en',compact=false){
    const {entries,units}=validate(recipe,lang);
    const {scale,below}=scales(entries,units);
    const t=k=>msg(k,lang), {data,x}=recipe;
    const title=recipe.title?.trim()||t('chart');
    const width=1000,left=scale.left?100:44,right=scale.right?900:956;
    const top=60, height=350, bottom=top+height, zero=bottom-70*below;
    const pitch=(right-left)/data.length, cx=i=>round(left+pitch*(i+.5));
    const y=(v,s)=>round(zero-v/scale[s.axis].step*70);
    const text=(x,y,v,size=16,fill='#4d5870',anchor='start',weight=500)=>
      `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}">${esc(v)}</text>`;
    const dual=!!(scale.left&&scale.right);
    const lines=[],head=[];
    const heading=clip(title,46);
    const stacked=entries.some(s=>clip(s.field,22)!==s.field||s.unit.length>7);
    head.push(text(42,51,heading,28,'#19213c','start',700));
    entries.forEach((s,i)=>{
      const xx=stacked?44:44+(i%2)*465, yy=87+(stacked?i:Math.floor(i/2))*32;
      head.push(s.type==='bar'?`<rect x="${xx}" y="${yy-13}" width="14" height="14" fill="${s.color}"/>`:
        `<path d="M${xx-4} ${yy-5}h24" stroke="${s.color}" stroke-width="3" stroke-dasharray="${['none','9 5','3 4','10 4 3 4'][s.i]}"/><circle cx="${xx+8}" cy="${yy-5}" r="4" fill="${s.color}"/>`);
      head.push(text(xx+27,yy,clip(s.field,stacked?49:22)+' · '+t(s.axis)+' ('+s.unit+')',15,'#333950'));
    });
    for(let tick=0;tick<=5;tick++){
      const yy=bottom-tick*70;
      lines.push(`<path d="M${left} ${yy}H${right}" fill="none" stroke="${tick===below?'#758099':'#dfe3ef'}" stroke-width="${tick===below?1.6:1}" />`);
      for(const [side,a] of Object.entries(scale)){
        const l=side==='left';
        lines.push(text(l?left-17:right+17,yy+5,label((tick-below)*a.step),16,'#505a73',l?'end':'start'));
      }
    }
    for(const side of Object.keys(scale)){
      const l=side==='left', s=entries.find(s=>s.axis===side);
      lines.push(text(l?left:right,26,t(side)+' · '+units[side],17,['#005883','#993600','#00674b','#893564'][s.i],l?'start':'end',650));
    }
    const count=Math.min(data.length,Math.floor((right-left)/(compact?64:56)));
    const stride=count>1?Math.floor((data.length-1)/(count-1)):1;
    const budget=Math.max(3,Math.min(40,Math.floor(pitch*stride/(compact?13:10))-1));
    const labels=data.map(row=>clip(row[x],budget));
    for(let j=0;j<count;j++){
      const i=count===1?0:Math.round(j*(data.length-1)/(count-1));
      const raw=data[i][x];
      const shown=labels.indexOf(labels[i])===labels.lastIndexOf(labels[i])?labels[i]:'#'+(i+1);
      lines.push(`<g><title>${esc(raw)}</title>${text(cx(i),bottom+32,shown,16,'#454f69','middle')}</g>`);
    }
    lines.push(text(500,482,clip(x,48),16,'#3d4760','middle',650));
    const bars=entries.filter(s=>s.type==='bar');
    const bw=Math.min(72,pitch*.59/bars.length);
    const tip=(i,s,v)=>`<title>${esc(data[i][x])} · ${esc(s.field)} · ${esc(v+' '+s.unit)}</title>`;
    bars.forEach((s,j)=>s.values.forEach((v,i)=>{
      if(v===null) return;
      const xx=round(cx(i)+bw*(j-bars.length/2)+bw*.04), end=y(v,s);
      const w=round(bw*.92), h=round(Math.abs(end-zero)), r=Math.min(5,w/5,h/2);
      lines.push(`<rect data-bar="${s.i}" x="${xx}" y="${Math.min(end,zero)}" width="${w}" height="${h}" rx="${round(r)}" fill="${s.color}">${tip(i,s,v)}</rect>`);
      if(v===0) lines.push(`<path d="M${xx} ${zero}h${w}" stroke="${s.color}" stroke-width="3">${tip(i,s,v)}</path>`);
    }));
    for(const s of entries.filter(s=>s.type==='line')){
      let run=[];
      const flush=()=>{
        if(run.length>1){
          const d='M'+run.join(' L');
          lines.push(`<path d="${d}" fill="none" stroke="white" stroke-width="7" stroke-linejoin="round"/><path data-line="${s.i}" d="${d}" fill="none" stroke="${s.color}" stroke-width="4" stroke-dasharray="${['none','9 5','3 4','10 4 3 4'][s.i]}" stroke-linejoin="round"/>`);
        }
        run=[];
      };
      s.values.forEach((v,i)=>v===null?flush():run.push(cx(i)+' '+y(v,s)));
      flush();
      s.values.forEach((v,i)=>{
        if(v===null)return;
        lines.push(`<circle data-point="${s.i}" cx="${cx(i)}" cy="${y(v,s)}" r="${Math.min(6,pitch*.32)}" fill="white" stroke="${s.color}" stroke-width="3.5">${tip(i,s,v)}</circle>`);
      });
    }
    if(recipe.legend===false) head.length=1;
    const offset=recipe.legend===false?73:stacked?110+32*(entries.length-1):entries.length>2?143:110;
    const attrs='xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Microsoft YaHei, sans-serif" role="img"';
    const alt=`<title>${esc(title)}</title><desc>${esc(entries.map(s=>s.field+' · '+t(s.type)+' · '+t(s.axis)+' · '+s.unit).join(' / '))}</desc>`;
    const body=lines.join(''), h=offset+(dual?565:516);
    const plot=`<svg ${attrs} viewBox="0 0 1000 500">${alt}${body}</svg>`;
    const svg=`<svg ${attrs} width="1000" height="${h}" viewBox="0 0 1000 ${h}">${alt}<rect width="1000" height="${h}" fill="#fff"/>${head.join('')}<g transform="translate(0 ${offset})">${body}</g>${dual?text(44,h-30,t('dual'),16,'#76400a'):''}</svg>`;
    return {svg,plot,scale,zero,dual,left,right,pitch,entries,width};
  }
  return {ink,words,msg,esc,parse,checkData,numeric,render,decode};
})();
if(typeof module!=='undefined') module.exports=ChartCore;
