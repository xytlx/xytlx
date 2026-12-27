(() => {
  'use strict';
  const labels=@@LOCALES@@;
  const key='LXShadeBirch.language', $=id=>document.getElementById(id);
  const icons={
    plug:'M5 4h5a3 3 0 1 1 6 0h4v6a3 3 0 1 0 0 6v5h-6a3 3 0 1 0-6 0H4v-6a3 3 0 1 0 0-6V4Z',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    arrow:'M4 12h16m-6-6 6 6-6 6',fold:'m7 3 5 5 5-5M4 12h16m-13 9 5-5 5 5',
    expand:'m7 8 5-5 5 5M4 12h16m-13 4 5 5 5-5', up:'m5 15 7-7 7 7',down:'m5 9 7 7 7-7',
    sample:'M4 3h16v18H4zM8 8h8M8 12h8M8 16h5',trash:'M4 6h16M9 6V3h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7',
    folder:'M3 6V4h7l2 3h9v13H3V6ZM3 10h18',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3'
  };
  function icon(id){
    const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'), p=document.createElementNS(ns,'path');
    for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
    p.setAttribute('d',icons[id]);svg.append(p);return svg;
  }
  for(const i of document.querySelectorAll('i[data-icon]'))i.append(icon(i.dataset.icon));
  const source=$('source');
  const paths=['ridge.example/divide','ridge.example/pines','delta.example/water','maps.example/river','dusk.example/stars'];
  let lang='en', t, limited=false, items=[], active=new Set(), sample=false, dirty=false;
  let skipped=0, state='empty', pending, busy=false;
  function status(code){
    state=code;
    $('status').classList.toggle('error',['max','read','invalid','skipped'].includes(code));
    $('status').textContent=t[code].replace('{n}',skipped);
    $('limited').textContent=limited?t.limited:'';
  }
  function node(tag,text,cls){
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  }
  function draw(){
    $('collection').replaceChildren(document.createTextNode(sample?t.sampleName:t.listName),
      node('span',items.length===1?t.one:t.n.replace('{n}',items.length)));
    const target=$('index');
    target.replaceChildren();
    $('fold').disabled=$('expand').disabled=$('save').disabled=!items.length||busy;
    if(!items.length)target.append(node('p',state==='update'?t.update:t.empty,'empty'));
    items.forEach((item,i)=>{
      const entry=node('div','','entry'), summary=node('div','','summary'), toggle=node('button','','toggle');
      const title=node('strong',item.title);title.dir='auto';
      summary.append(node('span',String(i+1).padStart(2,'0'),'number'),title,node('span',item.host,'domain'),toggle);
      const detail=node('div','','detail'), content=node('div','','detailText');
      if(sample){
        if(!i){
          const picture=node('img');picture.alt='';picture.src='data:image/svg+xml;base64,@@SCENE@@';
          detail.append(picture);
        }
        content.append(node('p',t['desc'+(i+1)]));
      }
      const link=node('a',item.url);
      link.href=item.url;link.rel='noreferrer noopener';link.target='_blank';
      content.append(link);detail.append(content);
      entry.append(summary,detail);target.append(entry);
      toggle.onclick=()=>{
        if(active.has(i))active.delete(i);else active.add(i);
        show(entry,i);measure();
      };
      show(entry,i);
    });
    measure();status(state);
  }
  function show(entry,i){
    const open=active.has(i), button=entry.querySelector('button');
    entry.classList.toggle('open',open);
    const label=open?t.hide:t.show;
    button.setAttribute('aria-expanded',open);button.setAttribute('aria-label',label+' · '+items[i].title);
    button.replaceChildren(label,icon(open?'up':'down'));
  }
  // Measure the same entries in the full layout without cloning user data.
  function measure(){
    $('ruler').hidden=!items.length;
    if(!items.length){$('height').textContent='';return}
    const entries=Array.from($('index').children);
    const current=$('index').offsetHeight;
    const folded=entries.filter(e=>!e.classList.contains('open'));
    for(const e of folded)e.classList.add('open');
    const full=$('index').offsetHeight;
    for(const e of folded)e.classList.remove('open');
    const percent=Math.round((1-current/full)*100);
    $('height').textContent=(folded.length?t.height:t.full).replace('{a}',full).replace('{b}',current).replace('{c}',percent);
    $('ruler').firstChild.style.width=Math.min(100,100-percent)+'%';
  }
  function parse(code){
    items=[];skipped=0;
    try{
      const out=LXBirch.parse(source.value);
      items=out.items;skipped=out.skipped;
      state=!source.value.trim()?'empty':!items.length?'invalid':skipped?'skipped':code;
    }catch{state='max'}
  }
  function loadSample(){
    source.value=paths.map((url,i)=>t['sample'+(i+1)]+' https://'+url).join('\n');
    sample=true;dirty=false;active=new Set([0]);parse('example');draw();
  }
  function translate(next){
    lang=LXBirch.language(next);t=labels[lang];document.documentElement.lang=lang;
    document.title='LXShadeBirch · '+t.heading;
    for(const el of document.querySelectorAll('[data-key]'))el.textContent=t[el.dataset.key];
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');$('en').setAttribute('aria-pressed',lang==='en');
    source.placeholder=t.placeholder;
    if(sample){
      const previous=state;
      source.value=paths.map((url,i)=>t['sample'+(i+1)]+' https://'+url).join('\n');
      parse(previous);
    }
    draw();
  }
  for(const [id,value] of [['en','en'],['zh','zh-CN']]){
    $(id).onclick=()=>{
      try{localStorage.setItem(key,value)}catch{limited=true}
      translate(value);
    };
  }
  window.addEventListener('storage',e=>{if(e.key===key)translate(e.newValue)});
  function protect(fn){
    if(!dirty || !source.value)return fn();
    pending=fn;$('protect').showModal();$('cancel').focus();
  }
  $('cancel').onclick=()=>$('protect').close();
  $('confirm').onclick=()=>{const action=pending;$('protect').close();action()};
  $('protect').onclose=()=>{pending=null};
  $('guide').onclick=()=>$('help').showModal();
  $('sample').onclick=()=>protect(loadSample);
  $('clear').onclick=()=>protect(()=>{
    source.value='';items=[];sample=false;dirty=false;active.clear();state='empty';draw();source.focus();
  });
  source.onfocus=()=>{if(sample)source.select()};
  source.oninput=()=>{
    sample=false;dirty=true;active.clear();items=[];state=source.value.trim()?'update':'empty';draw();
  };
  source.onkeydown=e=>{
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$('build').click()}
  };
  $('build').onclick=()=>{parse(sample?'example':'done');active.clear();draw()};
  $('fold').onclick=()=>{active.clear();draw()};
  $('expand').onclick=()=>{active=new Set(items.keys());draw()};
  $('open').onclick=()=>$('file').click();
  $('file').onchange=()=>{
    const file=$('file').files[0];$('file').value='';
    if(!file)return;
    if(file.size>1000000)return status('max');
    if(!/\.(txt|md|tsv)$/i.test(file.name))return status('read');
    protect(async()=>{
      busy=true;
      for(const id of ['source','clear','sample','build','open','save'])$(id).disabled=true;
      status('wait');
      try{
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
        if(text.includes('\0'))throw new TypeError();
        const result=LXBirch.parse(text);
        if(!result.items.length){state='invalid';return}
        source.value=text;sample=false;dirty=true;active.clear();items=result.items;skipped=result.skipped;
        state=skipped?'skipped':'done';
      }catch(e){state=e instanceof RangeError?'max':'read'}
      finally{
        busy=false;
        for(const id of ['source','clear','sample','build','open'])$(id).disabled=false;
        draw();
      }
    });
  };
  $('save').onclick=()=>{
    const blob=new Blob([LXBirch.draft(items)],{type:'text/plain;charset=utf-8'});
    const url=URL.createObjectURL(blob), a=node('a');
    a.download='LXShadeBirch.txt';a.href=url;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);status('saved');
  };
  let next;
  try{next=localStorage.getItem(key)}catch{limited=true}
  translate(next);loadSample();
  window.addEventListener('resize',measure);
})();
