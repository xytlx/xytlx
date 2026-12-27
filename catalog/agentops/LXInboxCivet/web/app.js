function drawSheet(){
  const r=current(),idx=visible.indexOf(r);
  for(const k of ['edit','source']){
    $(k).setAttribute('aria-pressed',k===mode);$(k).disabled=!r;
  }
  $('previous').disabled=idx<=0;$('next').disabled=idx<0||idx>=visible.length-1;
  $('counter').textContent=(idx+1)+' / '+visible.length;
  const sheet=$('sheet'),footer=$('actions');
  sheet.replaceChildren();footer.replaceChildren();
  if(!r){
    sheet.append(node('div','empty',icon('inbox'),node('h2','',t('empty')),node('p','',t(review.rows.length?'noMatch':'emptyHint'))));
    return;
  }
  const s=r.source,blocked=Civet.blocked(r);
  const top=line(tag(s.id,'primaryCode'),node('span','meta',icon('stack'),s.team||s.state),
    node('span','grow'),tag(t(status(r)),status(r)));
  top.classList.add('top');
  const info=line(node('span','meta',icon('user'),val(s.owners)),node('span','meta',icon('signal'),s.priority||'—'),
    node('span','meta',icon('tag'),val(s.labels)));
  info.classList.add('info');
  sheet.append(top,node('h2','headline',s.title),info);
  if(blocked)sheet.append(node('p','alert',t(r.change==='missing'?'absent':'blocked')));
  else if(r.change==='updated'&&!r.confirmed&&mode==='edit')
    sheet.append(node('div','alert',t(r.fields.length?'changed':'returned'),button('','viewDelta',()=>$('source').click(),'textBtn')));
  sheet.append(mode==='source'||blocked?evidence(r):r.confirmed?receipt(r):editor(r));
  const hint=blocked?'readOnly':r.claimed?'claimedHint':r.confirmed?'confirmed':mode==='source'?'warn':'confirmHint';
  footer.append(node('span','hint',icon(blocked?'shield':r.confirmed?'done':'pencil'),t(hint)),node('span','grow'));
  if(!blocked){
    if(mode==='source')footer.append(button('','edit',()=>$('edit').click(),'primary','file'));
    else if(!r.confirmed)footer.append(button('confirm','confirm',()=>act('prepare'),'primary','check'));
    else{
      if(!r.claimed)footer.append(button('revise','revise',()=>{
        r.confirmed=false;dirty=true;paint();
      },'textBtn'));
      footer.append(button('packet','download',()=>{
        download('task-'+s.id.replace(/[^a-zA-Z0-9_-]/g,'_')+'.json',{...Civet.packet(review,s.id),trust:t('trust')});
        notice(t('downloaded'));
      },r.claimed?'primary':'secondary','save'));
      if(!r.claimed)footer.append(button('claim','claim',()=>act('claim'),'primary','claim'));
    }
  }
  fitAll();
}
function act(name){
  const r=current();
  try{
    const args={review,id:r.source.id};
    if(name==='prepare')Object.assign(args,{goal:r.goal,scope:r.scope,checks:r.checks,confirm:true});
    review=Civet.run(name,args).review;
    if(filter==='open')filter='all';
    dirty=true;notice('');paint();$('sheet').scrollTop=0;
    $('issues').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    $(name==='prepare'?'claim':'packet').focus({preventScroll:true});
  }catch(e){notice(t(e.message==='large'?'large':'reviewError'),true)}
}
function download(name,obj){
  const href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));
  const a=node('a','');a.href=href;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(href),30000);
}
function paint(){
  document.documentElement.lang=language;
  document.title='LXInboxCivet · '+t('work');
  $('en').setAttribute('aria-pressed',language==='en');$('zh').setAttribute('aria-pressed',language==='zh-CN');
  $('offline').textContent=t('offline');$('inbox').textContent=t('inbox');
  label($('sample'),sample?'sample':'useSample','redo');$('sample').title=t('reset');
  label($('load'),'load','import');label($('save'),'save','save');label($('help'),'help','help');
  label($('edit'),'edit','file');label($('source'),'source','link');
  label($('previous'),'previous','left',true);label($('next'),'next','right',true);
  $('lens').replaceChildren(icon('lens'));$('query').placeholder=t('search');$('query').setAttribute('aria-label',t('search'));
  drawList();drawSheet();
}
function languageChange(lang,remember=true){
  const positions=[$('issues').scrollTop,$('sheet').scrollTop,scrollY];
  language=lang;
  if(remember)try{localStorage.setItem(langKey,lang)}catch{}
  notice('');paint();$('issues').scrollTop=positions[0];$('sheet').scrollTop=positions[1];scrollTo(0,positions[2]);
}
$('zh').onclick=()=>languageChange('zh-CN');$('en').onclick=()=>languageChange('en');
addEventListener('storage',e=>{if(e.key===langKey)languageChange(e.newValue==='zh-CN'?'zh-CN':'en',false)});
$('sample').onclick=example;
$('save').onclick=()=>{
  try{download('Civet-review.json',Civet.validate(review));dirty=false;notice(t('saved'))}
  catch{notice(t('large'),true)}
};
$('query').oninput=()=>{drawList();select(visible[0]?.source.id)};
$('previous').onclick=()=>select(visible[visible.indexOf(current())-1]?.source.id);
$('next').onclick=()=>select(visible[visible.indexOf(current())+1]?.source.id);
for(const k of ['source','edit'])$(k).onclick=()=>{mode=k;drawSheet();$('sheet').scrollTop=0};
$('help').onclick=()=>{
  $('guideTitle').textContent=t('helpTitle');label($('close'),'close');
  $('steps').replaceChildren(...[1,2,3,4].map(n=>node('li','',t('step'+n))));
  $('guide').showModal();
};
$('close').onclick=()=>$('guide').close();
addEventListener('resize',fitAll);
addEventListener('beforeunload',e=>{if(!sample&&dirty){e.preventDefault();e.returnValue=true}});
