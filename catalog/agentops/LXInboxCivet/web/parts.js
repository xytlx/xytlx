function status(r){
  if(Civet.blocked(r))return r.change;
  if(r.claimed)return 'claimed';
  if(r.confirmed)return 'confirmed';
  if(r.change==='updated')return 'updated';
  if(!r.checks.some(c=>c.trim()))return r.source.acceptance.trim()?'draft':'noChecks';
  return r.goal.trim()&&r.scope.trim()?'ready':'draft';
}
function drawList(){
  const query=$('query').value.toLowerCase().trim();
  const rules={all:()=>true,open:r=>!Civet.blocked(r)&&!r.confirmed,changes:isChanged,claims:r=>r.claimed};
  const rows=review.rows.filter(r=>[r.source.title,r.source.id,...r.source.labels].join(' ').toLowerCase().includes(query));
  visible=rows.filter(rules[filter]);
  $('filters').replaceChildren(...Object.keys(rules).map(k=>{
    const b=button('',k,()=>{filter=k;drawList();select(visible[0]?.source.id);$('filters').querySelector('[aria-pressed=true]').focus()},'filter');
    b.setAttribute('aria-pressed',k===filter);
    if(k==='all'||k==='changes')b.append(node('span','count',String(rows.filter(rules[k]).length)));
    return b;
  }));
  const buttons=visible.map(r=>{
    const s=r.source,kind=status(r);
    const b=node('button','issue'+(r.change==='updated'?' fold':''));
    b.setAttribute('aria-pressed',selected===s.id);
    b.append(line(node('span','code',s.id),tag(t(kind),kind),node('span','grow'),node('span','priority',s.priority)),
      node('span','issueName',s.title));
    b.onclick=()=>select(s.id,true);
    return b;
  });
  $('issues').replaceChildren(...(buttons.length?buttons:[node('p','nothing',t(review.rows.length?'noMatch':'emptyHint'))]));
  const done=review.rows.filter(r=>r.confirmed).length;
  $('stats').replaceChildren(node('strong','',done+' / '+review.rows.length+' '+t('complete')),
    node('small','',summary?t('excluded')+' '+summary.excluded+' · '+t('duplicates')+' '+summary.duplicates:t(sample?'sample':'live')));
}
function select(id,focus=false){
  mode='edit';selected=id;$('sheet').scrollTop=0;notice('');drawList();drawSheet();
  const active=$('issues').querySelector('[aria-pressed=true]');
  if(focus)active?.focus({preventScroll:true});
  active?.scrollIntoView({block:'nearest'});
}
function persistChange(row){
  dirty=true;
  const idx=visible.indexOf(row);
  const badge=$('issues').children[idx]?.querySelector('.tag');
  if(badge){badge.className='tag '+status(row);badge.textContent=t(status(row))}
  const mark=$('sheet').querySelector('.top .tag:last-child');
  if(mark){mark.className='tag '+status(row);mark.textContent=t(status(row))}
}
function area(id,caption,value,limit,handler){
  const el=node('textarea',id?'field':'check');
  if(id)el.id=id;
  el.rows=1;el.maxLength=limit;el.value=value;el.placeholder=t(caption+'Hint');
  el.setAttribute('aria-label',t(caption));
  el.oninput=()=>{handler(el.value);fit(el)};
  return el;
}
function fit(el){
  el.style.height='auto';el.style.height=el.scrollHeight+3+'px';
}
function fitAll(){document.querySelectorAll('#sheet textarea').forEach(fit)}
function editor(r){
  const block=node('div','editor');
  for(const [i,k] of ['goal','scope','checks'].entries()){
    const heading=node('h3','',node('span','num','0'+(i+1)),t(k));
    const section=node('div','part',heading);
    if(k!=='checks'){
      const input=area(k,k,r[k],k==='goal'?2000:4000,v=>{r[k]=v;persistChange(r)});
      section.append(input);
      if(k==='goal'&&!sample&&!r.goal){
        const use=button('useTitle','useTitle',()=>{
          if(input.value)return;
          input.value=r.source.title;input.oninput();input.focus();notice(t('verifySource'));
        },'textBtn','plus');
        input.addEventListener('input',()=>{use.disabled=Boolean(input.value)});
        use.addEventListener('click',()=>{use.disabled=true});
        heading.append(node('span','grow'),use);
      }
    }else{
      const list=node('div','checks');
      function redraw(){
        list.replaceChildren(...(r.checks.length?r.checks:['']).map((v,j)=>{
          const input=area('','check',v,1000,value=>{r.checks[j]=value;persistChange(r)});
          input.setAttribute('aria-label',t('check')+' '+(j+1));
          const remove=button('','remove',()=>{
            r.checks.splice(j,1);persistChange(r);redraw();list.querySelector('.check').focus();
          },'iconButton','minus',true);
          return line(node('span','bullet',String(j+1)),input,remove);
        }));
        add.disabled=r.checks.length>=40;fitAll();
      }
      const add=button('add','add',()=>{
        if(!r.checks.length)r.checks.push('');
        r.checks.push('');persistChange(r);redraw();list.lastChild.querySelector('textarea').focus();
      },'textBtn','plus');
      heading.append(node('span','grow'));
      const suggestions=r.source.acceptance.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
      if(!r.checks.length&&suggestions.length&&suggestions.length<=40&&suggestions.every(v=>v.length<=1000)){
        const use=button('useChecks','useChecks',()=>{
          if(r.checks.some(Boolean))return;
          r.checks=suggestions;persistChange(r);redraw();use.remove();
          list.querySelector('textarea').focus();notice(t('verifySource'));
        },'textBtn','plus');
        list.addEventListener('input',()=>{use.disabled=r.checks.some(Boolean)});
        heading.append(use);
      }
      heading.append(add);section.append(list);redraw();
    }
    block.append(section);
  }
  return block;
}
function receipt(r){
  const headline=line(icon('done'),node('div','',node('h3','',t(r.claimed?'doneTitle':'confirmed')),node('p','',t(r.claimed?'doneText':'confirmText'))));
  headline.classList.add('receipt');
  const box=node('div','summary',headline);
  for(const k of ['goal','scope','checks']){
    const content=k==='checks'?node('ol','',...r.checks.map(v=>node('li','',v))):node('p','',r[k]);
    box.append(node('h3','',t(k)),content);
  }
  return box;
}
function evidence(r){
  const s=r.source,old=prior.get(s.id);
  const box=node('div','evidence');
  const caution=line(icon('shield'),node('div','',node('strong','',t('warn')),node('p','',t('warning'))));
  caution.classList.add('caution');box.append(caution);
  if(r.fields.length){
    box.append(node('h3','',t('delta')),line(...r.fields.map(k=>tag(t(k),'updated'))));
    if(old){
      const diff=node('div','diff');
      for(const [key,source] of [['before',old],['after',s]]){
        const pane=node('div','',node('strong','',t(key)));
        for(const k of r.fields)pane.append(node('small','',t(k)),node('p','',val(source[k])));
        diff.append(pane);
      }
      box.append(diff);
    }
  }
  const dl=node('dl','');
  for(const k of ['description','acceptance','owners','team','state','priority','labels','version','url']){
    if(s[k]?.length)dl.append(node('dt','',t(k)),node('dd','',val(s[k])));
  }
  box.append(dl);return box;
}
