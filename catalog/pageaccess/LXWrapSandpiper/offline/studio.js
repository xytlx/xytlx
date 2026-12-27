'use strict';
const $=id=>document.getElementById(id);
const sample=[
  '// Coastal survey · morning pass',
  'const survey = await readSurvey({',
  '\tstation: "North inlet",',
  '\tsource: "https://example.invalid/data/observations/SpringEstuarySurveyNorthShoreWithExtendedDailyTideAndWeatherReadingsForAllStations.ndjson",',
  '\tfields: ["time", "tide", "count", "weather"],',
  '\twindow: ["06:00", "09:00"],',
  '\tincludeNotes: true',
  '});',
  '',
  'const peaks = survey.filter(row => row.count > 12 && row.tide === "high");',
  'console.table(peaks);',
  '',
  '// Export the morning counts with station names and local observation times.',
  'saveReport(peaks, "morning.csv");'
].join('\n');
const source=$('source');
const slider=$('width');
let t,mode='anywhere',kind='demo',errorKey='',previous=sample,customWidth=null;
source.value=sample;
const settings=()=>Wrap.layout({mode,width:+slider.value,tabSize:+$('tabs').value,lineHeight:+$('leading').value});
function problem(key='') {
  errorKey=key;
  $('error').textContent=t[key] || '';
  $('error').hidden=!key;
}
function draw() {
  const {widthPx,tabSize,lineHeight}=settings();
  const style=document.documentElement.style;
  style.setProperty('--width',widthPx+'px');
  style.setProperty('--tabs',tabSize);
  style.setProperty('--leading',lineHeight);
  $('widthText').textContent=widthPx+' px';
  $('ruler').replaceChildren();
  for(let x=0;x<=widthPx;x+=80) {
    if(widthPx-x<48) break;
    tick(x);
  }
  tick(widthPx);
  function tick(x) {
    const mark=document.createElement('span');
    mark.style.left=x+'px';
    mark.textContent=x;
    $('ruler').append(mark);
  }
  $('word').setAttribute('aria-pressed',String(mode==='word'));
  $('anywhere').setAttribute('aria-pressed',String(mode==='anywhere'));
  const value=source.value;
  $('kind').textContent=t[kind];
  const lines=value?value.split('\n'):[];
  $('numbers').textContent=lines.map((_,i)=>i+1).join('\n');
  const rows=$('rows');
  rows.className=mode;
  const children=lines.map((line,i)=>{
    const item=document.createElement('div');
    item.className='line';
    item.dataset.line=i+1;
    item.textContent=line;
    if(!line) item.append(document.createElement('br'));
    return item;
  });
  rows.replaceChildren(...children);
  // The hidden unwrapped probe uses the same font and measure as the preview.
  const probe=$('probe');
  probe.textContent=value;
  const before=Math.max(0,probe.scrollWidth-widthPx);
  const linePx=parseFloat(getComputedStyle($('preview')).lineHeight);
  const heights=children.map(n=>n.getBoundingClientRect().height);
  const after=children.reduce((max,node)=>Math.max(max,node.scrollWidth-node.clientWidth),0);
  heights.forEach((height,i)=>{if(height>linePx*1.5) children[i].classList.add('fold');});
  $('before').textContent=before+' px';
  $('after').textContent=after+' px';
  $('lines').textContent=lines.length;
  $('rowCount').textContent=heights.reduce((n,h)=>n+Math.round(h/linePx),0);
  $('blank').hidden=!!value;
  $('fit').hidden=!value;
  $('fit').dataset.fit=String(!after);
  $('fit').textContent=after? t.overflow+' +'+after+' px':t.fit;
  const improvement=before?Math.round(100*(1-after/before)):0;
  $('difference').textContent=improvement+'%';
  $('meter').style.width=Math.max(0,improvement)+'%';
  $('status').textContent=after?t.longTip:t.wrapNote;
  $('numbers').style.transform='translateY(-'+source.scrollTop+'px)';
}
function resize() {
  const available=$('preview').clientWidth-88;
  const max=Math.max(160,Math.min(1200,Math.floor(available/8)*8));
  slider.max=max;
  slider.value=Math.min(max,customWidth??512);
  draw();
}
function accepted(value) {
  return value.length<=100000 && value.split('\n').length<=3000;
}
function replace(value,origin) {
  if(kind!=='demo' && source.value && !window.confirm(t.confirm)) return;
  source.value=value;
  previous=source.value;
  source.scrollTop=source.scrollLeft=$('preview').scrollTop=$('preview').scrollLeft=0;
  kind=origin;
  problem();
  draw();
  if(!value) source.focus();
}
source.oninput=()=>{
  if(!accepted(source.value)){
    source.value=previous;
    problem('tooBig');
    return;
  }
  previous=source.value;
  kind='own';
  problem();
  draw();
};
source.onscroll=()=>{$('numbers').style.transform='translateY(-'+source.scrollTop+'px)';};
$('sample').onclick=()=>replace(sample,'demo');
$('clear').onclick=()=>replace('','own');
$('open').onclick=()=>$('file').click();
$('file').onchange=async event=>{
  const file=event.target.files[0];
  if(!file) return;
  event.target.value='';
  if(file.size>262144) return problem('tooBig');
  $('open').disabled=true;
  $('status').textContent=t.working;
  problem();
  try {
    const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(value.includes('\0')) return problem('bad');
    if(!accepted(value.replace(/\r\n?/g,'\n'))) return problem('tooBig');
    replace(value,'file');
  } catch {problem('bad');}
  finally {
    $('open').disabled=false;
    draw();
  }
};
for(const id of ['word','anywhere']) $(id).onclick=()=>{mode=id;$('preview').scrollLeft=0;draw();};
$('tabs').onchange=$('leading').onchange=draw;
slider.oninput=()=>{customWidth=+slider.value;draw();};
$('reset').onclick=()=>{
  customWidth=null;
  mode='anywhere';
  $('tabs').value='4';
  $('leading').value='1.6';
  resize();
};
$('export').onclick=()=>{
  const json=JSON.stringify(settings(),null,2)+'\n';
  const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;
  a.download='LXWrapSandpiper-layout.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  $('status').textContent=t.exported;
};
const dialog=document.querySelector('dialog');
$('install').onclick=$('guide').onclick=()=>dialog.showModal();
$('close').onclick=()=>dialog.close();
Wrap.locale(labels=>{
  t=labels;
  document.title='LXWrapSandpiper · '+t.studio;
  source.placeholder=t.paste;
  problem(errorKey);
  resize();
});
new ResizeObserver(resize).observe($('preview'));
