(()=>{
'use strict';
const $=id=>document.getElementById(id);
const all=s=>[...document.querySelectorAll(s)];
const icons={
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 list:'M4 5h2m3 0h11M4 12h2m3 0h11M4 19h2m3 0h11',
 upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
 download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
 wave:'M1 13h5l3-10 5 18 3-12 2 4h4',
 tune:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
 play:'M6 4l13 8L6 20z',
 search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3h.1',
 chart:'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
 check:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
 alert:'M12 4 2 21h20zM12 10v4m0 3h.1',
 shield:'M12 2 3 6v5q1 8 9 11 8-3 9-11V6zM8 12l3 3 5-6'
};
function icon(k){
 return '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
}
const escape=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const pref='LXPollAvocet.language';
let lang='en';
try{if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN'}catch{}
const t=k=>messages[lang][k]||k;
const fmt=n=>n===null?'—':n.toLocaleString(lang,{maximumFractionDigits:3});
const sec=n=>n===null?'—':fmt(n)+' '+t('second');
const sample=[];
function example(task,start,finish,ticks,outputs,missing=[],gap){
 sample.push({task,type:'start',at:start});
 for(const [i,at] of ticks.entries()){
   const id='req-'+String(i+1).padStart(2,'0');
   sample.push({task,type:'poll',id,at});
   const status=i===ticks.length-1&&finish!==null?'done':outputs.includes(i)?'output':'empty';
   if(finish===null&&i===ticks.length-1)continue;
   const event={task,type:'return',id,at:at+.25,status};
   if(!missing.includes(i))event.tokens=176+(i*13+start*3)%110;
   sample.push(event);
 }
 if(gap)sample.push({task,type:'gap',at:gap[0],until:gap[1]});
 if(finish!==null)sample.push({task,type:'complete',at:finish});
}
example('build-api',0,83,[4,8,12,16,20,24,28,32,36,40,44,48,52,56,60,64,68,72,76,80,84],[2,9,16]);
example('index-assets',6,49,[11,16,21,26,31,36,41,46,51],[0,3],[5]);
example('test-suite',14,106,[19,24,29,34,39,44,49,54,59,64,69,74,79,84,89,94,99,104,109],[2,5,13,15]);
example('sync-cache',32,68,[38,44,50,56,62,68],[1,4]);
example('worker-04',20,null,[25,30,35,40,45,70,75,80,85,90,95,100,105,110,115],[1,6,11],[3,10],[48,66]);
const sampleText=sample.map(x=>JSON.stringify(x)).join('\n');
$('example').textContent=[
 {task:'job',at:0,type:'start'},{task:'job',at:2,type:'poll',id:'p1'},
 {task:'job',at:2.3,type:'return',id:'p1',status:'empty',tokens:81},
 {task:'job',at:11,type:'complete'}
].map(x=>JSON.stringify(x)).join('\n');
let log=sampleText,report=Avocet.analyze(log),view='overview',page=0,settingsError='',pending=null,importError=null;
let source='sample',draftSource='user';
const keys=Object.keys(Avocet.defaults);
$('fields').innerHTML=keys.map(k=>{
 const [lo,hi,v]=Avocet.limits[k];
 return '<label><span data-t="'+k+'Label"></span><input id="'+k+'" type="number" value="'+v+'" min="'+lo+'" max="'+hi+'" step="1" required></label>';
}).join('');
const renderText=()=>{
 document.documentElement.lang=lang;
 document.title='LXPollAvocet · '+t('title');
 for(const node of all('[data-t]'))node.textContent=t(node.dataset.t);
 for(const node of all('[data-icon]')){
   node.querySelector('svg')?.remove();
   node.insertAdjacentHTML('afterbegin',icon(node.dataset.icon));
 }
 for(const node of all('[data-label]')){
   node.setAttribute('aria-label',t(node.dataset.label));
   node.title=t(node.dataset.label);
 }
 for(const node of all('[data-placeholder]'))node.placeholder=t(node.dataset.placeholder);
 for(const k of keys)$(k).title=t('range')+' '+Avocet.limits[k].slice(0,2).join('–');
 $('en').setAttribute('aria-pressed',lang==='en');
 $('zh').setAttribute('aria-pressed',lang==='zh-CN');
 $('status').textContent='';
};
const statuses=['empty','output','done','unknown'];
function timeline(){
 const {tasks,observed:o}=report;
 $('legend').innerHTML=statuses.map(k=>'<span><i class="'+k+'"></i>'+t(k)+'</span>').join('');
 const times=tasks.flatMap(x=>[x.start,x.complete,...x.gaps.flatMap(g=>[g.at,g.until]),...x.polls.flatMap(p=>[p.at,p.returned])]).filter(x=>x!==null);
 const base=Math.min(...times),span=Math.max(.005,Math.max(...times)-base);
 const unit=Math.pow(10,Math.floor(Math.log10(span/5)));
 const step=[1,2,2.5,3,4,5,6,8,10].map(n=>n*unit).find(n=>n*5>=span)||unit*10;
 const x=v=>((v-base)*1000/(step*5)).toFixed(3);
 const grid=Array.from({length:21},(_,i)=>'<path stroke="#769ace" opacity="'+(i%4?.12:.33)+'" d="M'+i*50+' 0v40"/>').join('');
 const lane=(row,index)=>{
   const points=[row.start,row.complete,...row.polls.map(p=>p.at),...row.gaps.flatMap(g=>[g.at,g.until])].filter(v=>v!==null);
   const left=x(Math.min(...points)),right=x(Math.max(...points));
   const gaps=row.gaps.map(g=>{
     const l=x(g.at??g.until),r=x(g.until??g.at);
     return '<rect x="'+l+'" y="4" width="'+Math.max(7,r-l)+'" height="32" fill="url(#h'+index+')" stroke="#c7a8ee"><title>'+t(g.reason)+' · '+sec(g.at)+' – '+sec(g.until)+'</title></rect>';
   }).join('');
   const dots=row.polls.map(p=>{
     const text=escape(p.id)+' · '+sec(p.at-base)+' · '+t(p.status)+' · '+t('tokens')+' '+fmt(p.tokens);
     const shape={empty:'<path d="M0 -11v22" stroke="#56b4e9" stroke-width="5" stroke-linecap="round"/>',
       output:'<path d="M0 -13v26" stroke="#67e9ba" stroke-width="3"/><circle r="6" fill="#6af0c2"/>',
       done:'<path d="M0 -8 8 0 0 8 -8 0Z" fill="#f0e442"/>',unknown:'<path d="M-5 -5 5 5m0-10L-5 5" stroke="#ebddff" stroke-width="3"/>'};
     return '<g transform="translate('+x(p.at)+' 20)"><title>'+text+'</title>'+shape[p.status]+'</g>';
   }).join('');
   const desc=row.task+' · '+t('requests')+' '+row.requests+' · '+t('empties')+' '+row.empty+' · '+t('longest')+' '+row.longest;
   return '<button class="lane" data-lane="'+index+'" aria-label="'+escape(desc)+'"><span title="'+escape(row.task)+'">'+escape(row.task)+'</span>'+
    '<svg aria-hidden="true" viewBox="0 0 1000 40" preserveAspectRatio="none"><defs><pattern id="h'+index+'" patternUnits="userSpaceOnUse" width="9" height="9"><path d="M0 9L9 0" stroke="#baa0ed" stroke-width="2"/></pattern></defs>'+
    grid+'<path d="M0 20h1000" stroke="#38517b" stroke-dasharray="3 5"/><path d="M'+left+' 20H'+right+'" stroke="#588bc7" stroke-width="2"/>'+gaps+dots+'</svg></button>';
 };
 $('timeline').innerHTML='<div class="lanes">'+tasks.map(lane).join('')+'</div><div class="axis"><div></div><div>'+
   Array.from({length:6},(_,i)=>'<span style="left:'+i*20+'%">'+fmt(i*step)+'</span>').join('')+'</div></div>';
 $('clock').textContent=t('time')+' ('+t('second')+')';
 const metric=(label,n,id='')=>'<div><small>'+t(label)+'</small><b'+(id?' id="'+id+'"':'')+'>'+fmt(n)+'</b></div>';
 $('metrics').innerHTML=metric('requests',o.requests,'count')+metric('empties',o.empty)+metric('longest',o.longest)+metric('gaps',o.unknown)+
  '<div class="wide">'+metric('recorded',o.knownTokens)+metric('idleCost',o.emptyTokens)+'</div>'+
  '<small class="coverage">'+t('missing')+' · '+o.missingTokens+' / '+o.requests+'</small>';
}
function strategy(){
 const {simulation:s,tasks,observed:o}=report,{fixed:f,backoff:b,recommendation:r,assumptions:v}=s;
 let html='<div class="flex"><h2>'+icon('chart')+t('compare')+'</h2><span class="badge">'+t('model')+'</span></div>'+
  '<p>'+t('eligible')+' · '+s.included+' / '+tasks.length+' &nbsp; · &nbsp; '+t('limit')+' '+sec(v.budget)+'</p>';
 if(f){
   html+='<div class="key flex" style="margin-top:16px"><span><i></i>'+t('fixed')+' · '+sec(v.fixed)+'</span><span><i class="back"></i>'+t('backoff')+' · '+sec(v.initial)+' × '+v.factor+' → '+sec(v.cap)+'</span></div><div class="chart">';
   for(const [k,label] of [['requests','req'],['estimatedTokens','cost'],['meanDelay','delay'],['maxDelay','max']]){
     html+='<div class="metric"><h3>'+t(label)+'</h3>';
     for(const [key,n] of [['fixed',f[k]],['backoff',b[k]]]){
       const val=k.endsWith('Delay')?sec(n):fmt(n);
       const scale=k.endsWith('Delay')?'maxDelay':k;
       html+='<div class="barRow '+(key==='backoff'?'back':'')+'" title="'+t(key)+' · '+val+'"><span class="sr">'+t(key)+' </span><b>'+val+'</b><div class="track"><i style="width:'+100*n/Math.max(.001,f[scale],b[scale])+'%"></i></div></div>';
     }
     html+='</div>';
   }
   html+='</div>';
 }
 if(r){
   const diff=f.requests-b.requests;
   html+='<div class="recommend">'+icon('check')+'<div><b>'+t('best')+' · '+t(r.policy)+'</b><small>'+t('max')+' '+sec(r.maxDelay)+' ≤ '+sec(v.budget)+'</small></div>'+
     (r.policy==='backoff'&&diff>0?'<div class="delta"><strong>−'+fmt(Math.round(diff/f.requests*1000)/10)+'%</strong><small>'+t('save').replace('{n}',fmt(diff))+'</small></div>':'')+'</div>';
 }else html+='<div class="recommend warn">'+icon('alert')+t(f?'neither':'none')+'</div>';
 $('analysis').innerHTML=html;
 const counts=t('missing')+' '+o.missingTokens+' · '+t('lostEmpty')+' '+o.missingEmptyTokens+' · '+t('skipped')+' '+report.skipped;
 $('taskDetails').innerHTML='<h2>'+t('details')+'</h2><p>'+counts+'</p>'+table(['task','duration','checks','delays','longest','idleCost','coverage'],tasks.map(row=>{
   const sim=s.details.find(d=>d.task===row.task);
   return [escape(row.task),sim?sec(sim.duration):t(row.reason),sim?sim.fixed.requests+' / '+sim.backoff.requests:'—',
    sim?sec(sim.fixed.delay)+' / '+sec(sim.backoff.delay):'—',row.longest,fmt(row.emptyTokens),row.requests-row.missingTokens+' / '+row.requests];
 }));
}
function table(columns,rows){
 return '<div class="scroll"><table><thead><tr>'+columns.map(c=>'<th scope="col">'+t(c)+'</th>').join('')+
   '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function filters(){
 const task=$('taskFilter').value,filter=$('filter').value;
 $('taskFilter').innerHTML='<option value="">'+t('all')+'</option>'+report.tasks.map((row,i)=>'<option value="'+i+'">'+escape(row.task)+'</option>').join('');
 $('filter').innerHTML='<option value="">'+t('any')+'</option>'+statuses.map(k=>'<option value="'+k+'">'+t(k)+'</option>').join('');
 $('taskFilter').value=task;$('filter').value=filter;
}
function ledger(){
 const task=$('taskFilter').value,status=$('filter').value;
 const tasks=report.tasks.filter((x,i)=>task===''||i===Number(task));
 const rows=tasks.flatMap(x=>x.polls.filter(p=>!status||status===p.status).map(p=>({...p,task:x.task}))).sort((a,b)=>a.at-b.at);
 const pages=Math.max(1,Math.ceil(rows.length/10));
 page=Math.min(page,pages-1);
 $('rows').innerHTML=rows.length?table(['task','id','at','returned','status','streak','tokens'],rows.slice(page*10,page*10+10).map(p=>[
  escape(p.task),escape(p.id),fmt(p.at),fmt(p.returned),'<span class="outcome '+p.status+'">'+t(p.status)+'</span>',p.streak?'<b>'+p.streak+'</b>':'—',fmt(p.tokens)
 ])):'<p>'+t('noRows')+'</p>';
 $('prev').disabled=!page;$('next').disabled=page+1===pages;
 $('page').textContent=t('page')+' '+(page+1)+' / '+pages+' · '+t('requests')+' '+rows.length;
 const gaps=tasks.flatMap(x=>x.gaps.map(g=>[escape(x.task),escape(g.id??'—'),sec(g.at)+' – '+sec(g.until),t(g.reason)]));
 $('gapTable').innerHTML=gaps.length?'<h2>'+t('gaps')+'</h2><p>'+t('gapsNote')+'</p>'+table(['task','id','range','status'],gaps):'';
}

function choose(next){
 view=next;
 for(const k of ['overview','ledger'])$(k).setAttribute('aria-pressed',view===k);
 $('summary').hidden=view!=='overview';
 $('inspect').hidden=view!=='ledger';
 if(view==='ledger')ledger();
}
function showSettingError(code){
 settingsError=code;
 $('settingError').hidden=!code;
 const invalid=keys.find(k=>!$(k).validity.valid);
 $('settingError').textContent=code?'! '+t(code)+(code==='options'&&invalid?' '+t(invalid+'Label')+' · '+$(invalid).title:''):'';
 $('export').disabled=!!code;
}
function showImportError(error){
 importError=error;$('message').hidden=!error;
 if(error){
   let k=error.code;
   if(k==='empty'||k==='duration')k+='Error';
   $('message').textContent='! '+(error.line?t('line')+' '+error.line+' · ':'')+t(k||'readError');
 }
}
function render(){
 renderText();
 $('source').textContent=t(source);
 $('source').classList.toggle('user',source==='user');
 filters();timeline();strategy();choose(view);
 showSettingError(settingsError);showImportError(importError);
}
function switchLanguage(l,save){
 lang=l;
 if(save)try{localStorage.setItem(pref,l)}catch{}
 const scroll=window.scrollY,top=document.querySelector('.lanes')?.scrollTop||0;
 render();document.querySelector('.lanes').scrollTop=top;window.scrollTo(0,scroll);
}
$('zh').onclick=()=>switchLanguage('zh-CN',true);
$('en').onclick=()=>switchLanguage('en',true);
addEventListener('storage',e=>{if(e.key===pref)switchLanguage(e.newValue==='zh-CN'?'zh-CN':'en',false)});
$('overview').onclick=()=>choose('overview');
$('ledger').onclick=$('more').onclick=()=>choose('ledger');
$('timeline').onclick=e=>{
 const btn=e.target.closest('[data-lane]');
 if(!btn)return;
 $('taskFilter').value=btn.dataset.lane;$('filter').value='';page=0;choose('ledger');$('taskFilter').focus();
};
$('filter').onchange=$('taskFilter').onchange=()=>{page=0;ledger()};
$('prev').onclick=()=>{page--;ledger()};
$('next').onclick=()=>{page++;ledger()};
$('options').oninput=()=>showSettingError('draft');
function simulate(){
 const input=Object.fromEntries(keys.map(k=>[k,$(k).valueAsNumber]));
 try{
   report=Avocet.analyze(log,input);
   showSettingError('');strategy();
 }catch(e){showSettingError(e.code)}
}
$('options').onsubmit=e=>{e.preventDefault();simulate()};
$('reset').onclick=()=>{for(const k of keys)$(k).value=Avocet.defaults[k];simulate()};
$('help').onclick=()=>$('guide').showModal();
for(const close of all('[data-close]'))close.onclick=()=>close.closest('dialog').close();
$('load').onclick=()=>{$('importer').showModal();$('raw').focus()};
$('sampleLoad').onclick=()=>{
 if($('raw').value&&$('raw').value!==sampleText&&!confirm(t('replace')))return;
 $('raw').value=sampleText;draftSource='sample';clearPending();showImportError(null);
};
function clearPending(){pending=null;$('pending').hidden=true;$('file').value='';$('analyze').disabled=false}
$('pick').onclick=()=>$('file').click();
$('file').onchange=()=>{
 const f=$('file').files[0];
 clearPending();if(!f)return;
 if(f.size>1048576){showImportError({code:'size'});return}
 pending=f;$('filename').textContent=f.name;$('pending').hidden=false;$('analyze').disabled=true;
 showImportError(null);
};
$('acceptFile').onclick=async()=>{
 const f=pending;if(!f)return;
 try{
   const content=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
   if(f===pending){$('raw').value=content;draftSource='user';showImportError(null)}
 }catch{showImportError({code:'readError'})}
 finally{if(f===pending)clearPending()}
};
$('raw').oninput=()=>{draftSource='user';showImportError(null);clearPending()};
$('importer').addEventListener('close',clearPending);
$('analyze').onclick=async()=>{
 const button=$('analyze');
 button.disabled=true;button.textContent=t('busy');
 await new Promise(resolve=>setTimeout(resolve,40));
 try{
   if(!$('importer').open)return;
   const text=$('raw').value;
   const next=Avocet.analyze(text,report.simulation.assumptions);
   log=text;source=draftSource;report=next;page=0;view='overview';
   $('filter').value='';$('taskFilter').value='';showImportError(null);
   $('importer').close();render();
 }catch(error){showImportError(error)}
 finally{button.disabled=false;button.textContent=t('analyze')}
};
$('export').onclick=()=>{
 const data={version:'0.1.0',source,language:lang,
   notes:[t('explain'),t('assume')],...report};
 const anchor=document.createElement('a');
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
 anchor.href=url;anchor.download='LXPollAvocet-report.json';anchor.click();
 setTimeout(()=>URL.revokeObjectURL(url),10000);
 $('status').textContent=t('saveDone');
};
let previous;
function results(){
 const q=$('query').value.toLowerCase().trim();
 const commands=['load','export','overview','ledger','apply','reset','help','en','zh'];
 $('results').replaceChildren();
 for(const k of commands){
   const action=$(k),label=action.innerText||action.textContent;
   if(action.disabled||!label.trim().toLowerCase().includes(q))continue;
   const btn=document.createElement('button');btn.textContent=label;
   btn.onclick=()=>{
     if(k==='apply'||k==='reset')choose('overview');
     $('palette').close();action.focus();action.scrollIntoView({block:'center'});
   };
   $('results').append(btn);
 }
 if(!$('results').childElementCount)$('results').textContent=t('nothing');
}
function find(){
 if(document.querySelector('dialog[open]'))return;
 previous=document.activeElement;$('query').value='';results();$('palette').showModal();$('query').focus();
}
$('palette').addEventListener('cancel',e=>{e.preventDefault();$('palette').close();previous?.focus()});
$('palette').addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();$('palette').close();previous?.focus()}
});
$('query').oninput=results;
$('query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('results').querySelector('button')?.click()}};
$('search').onclick=find;
document.addEventListener('keydown',e=>{if(e.altKey&&(e.key==='/'||e.code==='Slash')){e.preventDefault();find()}});
render();
})();
