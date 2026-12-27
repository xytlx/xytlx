'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const popup = document.documentElement.classList.contains('popup');
  const key = 'LXStripQuince.language';
  const examples = [
    'https://fieldnotes.example/journal/citrus?issue=28&utm_source=letter&utm_medium=email&lang=en&utm_campaign=orchard#harvest',
    'https://atlas.example/trails?q=lime+grove&tag=walk&tag=fruit&fbclid=spring&map=%2fnorth',
    'https://archive.example/prints/54?size=A4&ref=studio&gclid=demo&edition=#details'
  ].join('\n');
  let lang = 'en', sample = !popup, rows = [], index = 0, input = '';
  let feedback = '', notice = '', copying = false;
  try { if (localStorage.getItem(key) === 'zh-CN') lang = 'zh-CN'; } catch {}
  const t = (name,a,b,c) => words[lang][name].replace(/\{([abc])\}/g, (_,k)=>({a,b,c})[k]);
  const row = () => rows[index];
  const node = (tag,txt,cls) => {
    const element = document.createElement(tag);
    element.textContent = txt;
    if (cls) element.className = cls;
    return element;
  };
  const say = (id,name,...args) => { $(id).textContent = name ? t(name,...args) : ''; };
  function language(value, save) {
    lang = value === 'zh-CN' ? value : 'en';
    document.documentElement.lang = lang;
    document.title = 'LXStripQuince · ' + t('title');
    if (save) { try { localStorage.setItem(key,lang); } catch {} }
    for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    render();
  }
  function drawFields(r) {
    const fields = $('fields');
    const scroll = fields.scrollTop;
    const focus = document.activeElement.dataset.field;
    fields.replaceChildren();
    if (!r.parts.length) fields.append(node('p',t('none'),'empty'));
    r.parts.forEach((part,i)=>{
      const button = node('button','', 'field');
      button.dataset.field = i;
      button.setAttribute('aria-pressed',part.remove);
      const name = part.name || t('unnamed');
      const value = part.value === null ? t('missing') : part.value || t('blank');
      const state = t(part.remove?'remove':'keep');
      button.setAttribute('aria-label', t('label',i+1,name+' · '+value,state)+(part.match?' · '+t('suggestion'):''));
      const number = node('span',String(i+1).padStart(2,'0'),'num');
      const k = node('bdi',name,'name');
      const v = node('bdi',value,part.value?'value':'value muted');
      const tag = node('span',state,'tag');
      button.append(number,k,v,tag);
      button.onclick = () => {
        Quince.choose(r,i,!part.remove);
        feedback = notice = '';
        render();
      };
      fields.append(button);
    });
    if (focus !== undefined) fields.children[focus]?.focus({preventScroll:true});
    fields.scrollTop = scroll;
  }
  function drawQueue() {
    const count = rows.filter(r=>r.confirmed).length;
    say('count','count',count,rows.length);
    $('export').disabled = !count;
    const list=$('list'), scroll=list.scrollTop;
    const focused = document.activeElement.dataset.index;
    list.replaceChildren();
    rows.forEach((r,i)=>{
      const item = node('button','','item');
      const status = r.error?'blocked':r.confirmed?'checked':'pending';
      item.dataset.index = i;
      item.dataset.status = status;
      item.setAttribute('aria-current',i===index?'true':'false');
      item.append(node('span',String(i+1).padStart(2,'0'),'num'),
        node('bdi',r.host||t('attention',i+1)),node('span',t(status),'itemState'));
      item.onclick = () => {
        index=i;
        $('fields').scrollTop=0;
        feedback=notice='';
        render();
      };
      list.append(item);
    });
    if (focused !== undefined) list.children[focused]?.focus({preventScroll:true});
    list.scrollTop=scroll;
    say('status',notice,count);
  }
  function render() {
    say('source',popup?'current':sample?'examples':'personal');
    say('addLabel',sample?'paste':'edit');
    say('sample',sample?'next':'sample');
    if (!rows.length) {
      $('decisions').hidden = true;
      say('status','loading');
      $('copy').disabled=$('confirm').disabled=true;
      return;
    }
    const r = row();
    const blocked = !!r.error;
    $('original').hidden = $('decisions').hidden = blocked;
    $('problem').hidden = !blocked;
    $('original').replaceChildren();
    if (blocked) $('fields').replaceChildren();
    say('position',popup?'current':'position',index+1,rows.length);
    say('problem',r.error);
    if (!blocked) {
      const original = $('original');
      original.append(r.base);
      r.parts.forEach((part,i)=>{
        original.append(i?'&':'?');
        original.append(part.remove?node('mark',part.field):part.field);
      });
      original.append(r.fragment);
      $('reset').disabled=r.parts.every(p=>p.match===p.remove);
      drawFields(r);
      const removed = r.parts.filter(p=>p.remove).length;
      say('stats','summary',removed,r.parts.length-removed);
    } else {
      $('stats').textContent='';
    }
    $('preview').textContent = blocked?t('unavailable'):Quince.preview(r);
    $('confirm').checked=!!r.confirmed;
    $('confirm').disabled=blocked;
    $('copy').disabled=!r.confirmed || copying;
    say('copyLabel',copying?'copying':feedback==='copied'?'copied':'copy');
    say('feedback',feedback==='failed'?feedback:'');
    if (!popup) drawQueue();
    else say('status','');
  }
  function useBatch(text,demo) {
    const parsed = Quince.batch(text);
    if (parsed.error) { say('inputError',parsed.error); return; }
    sample=demo;
    input=demo?'':text;
    rows=parsed.rows;
    index=0;
    feedback=notice='';
    $('editor').close();
    $('input').value='';
    $('list').scrollTop=$('fields').scrollTop=0;
    render();
  }
  $('en').onclick = ()=>language('en',true);
  $('zh').onclick = ()=>language('zh-CN',true);
  window.addEventListener('storage',e=>{ if (e.key===key || e.key===null) language(e.newValue,false); });
  $('reset').onclick=()=>{
    const r=row();
    r.parts.forEach((p,i)=>Quince.choose(r,i,p.match));
    feedback=notice='';
    render();
    $('fields').querySelector('button')?.focus();
  };
  $('confirm').onchange=()=>{
    Quince.approve(row(),$('confirm').checked);
    feedback=notice='';
    render();
  };
  $('copy').onclick=async()=>{
    const r=row();
    if (!r.confirmed || copying) return;
    const value=Quince.approvedText([r]);
    copying=true;
    feedback=notice='';
    render();
    try {
      await navigator.clipboard.writeText(value);
      if (r===row() && r.confirmed && value===Quince.preview(r)) feedback='copied';
    } catch {
      if (r===row() && r.confirmed && value===Quince.preview(r)) {
        feedback='failed';
        $('preview').focus();
      }
    } finally {
      copying=false;
      render();
      if (feedback==='failed') window.getSelection().selectAllChildren($('preview'));
      if (feedback==='copied') $('copy').focus({preventScroll:true});
    }
  };
  $('add').onclick=()=>{
    $('input').value=input;
    $('replace').checked=false;
    $('replaceLine').hidden=sample;
    say('inputError','');
    $('editor').showModal();
    $('input').focus();
  };
  $('review').onclick=()=>{
    if (!sample && !$('replace').checked) { say('inputError','replaceNotice'); return; }
    useBatch($('input').value,false);
  };
  $('cancel').onclick=()=>$('editor').close();
  $('editor').onclose=()=>{ $('input').value=''; };
  $('sample').onclick=()=>{
    if (sample) $('list').children[(index+1)%rows.length].click();
    else if (window.confirm(t('examplesNotice'))) useBatch(examples,true);
  };
  $('install').onclick=()=>$('guide').showModal();
  $('close').onclick=()=>$('guide').close();
  $('export').onclick=()=>{
    const text=Quince.approvedText(rows);
    if (!text) return;
    try {
      const url=URL.createObjectURL(new Blob([text+'\n'],{type:'text/plain;charset=utf-8'}));
      const link=document.createElement('a');
      link.href=url;
      link.download='LXStripQuince.txt';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      notice='done';
    } catch { notice='exportFailed'; }
    drawQueue();
  };
  async function start() {
    language(lang,false);
    if (!popup) { useBatch(examples,true); return; }
    try {
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      const address=tab?.url;
      if (!/^https?:\/\//i.test(address) || tab.pendingUrl ||
          /^(?:chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons)(?:\/|$)/i.test(address.split('://')[1])) {
        rows=[{error:'restricted'}];
      } else rows=[Quince.inspect(address)];
    } catch { rows=[{error:'restricted'}]; }
    render();
  }
  start();
})();
