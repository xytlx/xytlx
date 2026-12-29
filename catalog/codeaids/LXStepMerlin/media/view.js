'use strict';
const host = acquireVsCodeApi();
const $ = selector => document.querySelector(selector);
const format = n => n.toLocaleString('en-US');
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
const paths = {
  clear:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  back:'M19 12H5m6-6-6 6 6 6', next:'m9 6 6 6-6 6', prev:'m15 6-6 6 6 6',
  apply:'m4 12 5 5L20 6', skip:'M5 5l10 7L5 19ZM19 5v14',
  warn:'M12 8v5m0 4v.1M12 3 2 21h20L12 3Z',
  record:'M12 3a9 9 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0',
  lines:'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2',
  stop:'M5 5h14v14H5Z', arrow:'M3 12h17m-5-5 5 5-5 5', tab:'M3 12h13m-5-5 5 5-5 5M21 6v12',
  review:'M3 4h18v16H3ZM12 4v16M6 9h3m6 0h3M6 13h3m6 0h3'
};
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path = document.createElementNS(ns,'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
let model;
function button(action, value, text, glyph, cls = '', tip = '') {
  const b = el('button', cls);
  b.type = 'button';
  b.dataset.action = action;
  b.dataset.key = action + '-' + (value ?? '');
  if (tip) { b.setAttribute('aria-label',tip); b.title = tip; }
  if (glyph) b.append(icon(glyph));
  if (text) b.append(el('span','',text));
  const rev = model.rev;
  b.onclick = () => host.postMessage({action, value, rev});
  return b;
}
function selected(b, yes) {
  b.setAttribute('aria-pressed', String(yes));
  return b;
}
function t(key, fields = {}) {
  return model.t[key].replace(/\{(\w+)\}/g, (match,k) => fields[k] ?? match);
}
function literal(x) {
  if (x === '\t') return t('tab');
  if (x === ' ') return t('space');
  return x.replaceAll('\t','⇥');
}
function detail(s) {
  if (s.kind === 'move') return t('fromTo',{a:s.from+1,b:s.to+1});
  const change = [s.old,s.text].filter(Boolean).map(literal).join(' → ');
  return s.kind === 'delimiter' ? t('field',{n:s.field+1}) + '  ' + change : change;
}

function timeline() {
  const {rules,step,state} = model;
  const rail = el('aside');
  const head = el('div','section');
  head.append(el('h2','',t('steps')),el('span','count',rules.length));
  if (rules.length && !['working','busy'].includes(state))
    head.append(button('clear',null,'','clear','plain',t('clear')));
  const list = el('ol');
  rules.forEach((rule,i) => {
    const li = el('li');
    const b = selected(button('step',i+1),i+1 === step);
    const labels = el('span','labels');
    const desc = detail(rule);
    labels.append(el('strong','',t(rule.kind)),el('bdi','literal',desc));
    b.title = desc;
    b.disabled = state !== 'preview';
    b.append(el('span','dot',i+1),labels);
    li.append(b);
    list.append(li);
  });
  rail.append(head,list);
  return rail;
}

function textCell(row, original) {
  const cell = el('td', original ? 'original' : 'result');
  if (row.reason && !original) {
    const msg = el('span','reason', t('reason',{n:row.at,reason:t(row.reason)}));
    msg.prepend(icon('skip'));
    cell.append(msg);
    return cell;
  }
  const text = original ? row.before : row.after;
  const code = el('code');
  function append(s, mark) {
    const span = el(mark ? 'mark' : 'span');
    const parts = s.split('\t');
    parts.forEach((p,i) => {
      if (i) {
        const tab = el('span','tab');
        tab.setAttribute('aria-label',t('tab'));
        tab.append(icon('tab'));
        span.append(tab);
      }
      span.append(document.createTextNode(p));
    });
    code.append(span);
  }
  const rule = model.rules[model.step-1];
  if (row.before !== row.after && rule.kind === 'move') {
    const indent = text.match(/^[ \t]*/)[0].length;
    const fields = text.slice(indent).split(/[|,;\t]/);
    const idx = original ? rule.from : rule.to;
    const a = fields.slice(0,idx).reduce((n,x)=>n+x.length+1,indent);
    const b = a + (fields[idx]?.length || 0);
    append(text.slice(0,a)); append(text.slice(a,b),true); append(text.slice(b));
  } else if (row.before !== row.after) {
    let a = 0, end = 0;
    const x = row.before, y = row.after;
    const limit = Math.min(x.length,y.length);
    while (a < limit && x[a] === y[a]) a++;
    while (end < limit-a && x.at(-end-1) === y.at(-end-1)) end++;
    if (a && /[\uD800-\uDBFF]/.test(x[a-1])) a--;
    if (end && /[\uDC00-\uDFFF]/.test(x[x.length-end])) end--;
    append(text.slice(0,a)); append(text.slice(a,text.length-end),true); append(text.slice(text.length-end));
  } else append(text);
  cell.append(code);
  return cell;
}

function comparison() {
  const area = el('section','comparison');
  const {filter,counts,data,step,rules,pages,page} = model;
  const filters = el('div','filters');
  filters.setAttribute('role','group');
  filters.setAttribute('aria-label',t('filter'));
  for (const k of ['all','changed','skips','same']) {
    if (!counts[k] && k === 'same') continue;
    const b = selected(button('filter',k,t(k)),filter === k);
    b.append(el('span','count',format(counts[k])));
    filters.append(b);
  }
  const scroller = el('div','scroller');
  scroller.tabIndex = 0;
  const table = el('table');
  const head = table.createTHead().insertRow();
  for (const title of [t('line'),t('before'),step === rules.length ? t('after') : t('stepResult',{n:step})])
    head.append(el('th','',title));
  const body = table.createTBody();
  for (const row of data) {
    const tr = body.insertRow();
    if (row.reason) tr.className = 'skipped';
    tr.append(el('td','index',format(row.line)),textCell(row,true),textCell(row,false));
  }
  scroller.append(table);
  if (!data.length) scroller.append(el('p','empty',t('none')));
  const nav = el('nav');
  const range = el('span','range',t('range',{a:format(model.first),b:format(model.last)}));
  range.prepend(icon('lines'));
  const prev = button('page',page-1,'','prev','plain',t('prev'));
  const next = button('page',page+1,'','next','plain',t('next'));
  prev.disabled = !page;
  next.disabled = page+1 >= pages;
  nav.append(range,prev,el('span','',t('page',{n:page+1,total:pages})),next);
  area.append(filters,scroller,nav);
  return area;
}

function message() {
  const {state,issue,sample,edits,completed,changed,number} = model;
  const box = el('section','message');
  const key = {idle:'waiting',working:'working',recording:'recording',ready:'select',busy:'busy',applied:'complete'}[state];
  const glyph = issue ? 'warn' : state === 'applied' ? 'apply' : state === 'recording' ? 'record' : 'review';
  box.append(icon(glyph),el('h2','',issue ? t(issue,{n:number}) : t(key,{n:state === 'recording' ? sample : format(changed)})));
  if (state === 'recording') box.append(el('span','',t('editCount',{n:edits})));
  box.setAttribute('role','status');
  return box;
}
function actions() {
  const {state,changed,skipped,step,rules,issue} = model;
  const footer = $('footer');
  footer.replaceChildren();
  const status = el('div','status');
  status.setAttribute('role','status');
  footer.append(status);
  const primary = (key,glyph) => button(key,null,t(key),glyph,'primary');
  if (state === 'preview') {
    const count = el('strong','',changed ? t('affected',{n:format(changed)}) : t('noChange'));
    count.prepend(icon('apply'));
    const skips = el('span','',t('ignored',{n:format(skipped)}));
    skips.prepend(icon('skip'));
    status.append(count,skips);
    const actionLabel = model.filter === 'all' ? t('apply') : t('applyAll',{n:format(changed)});
    const apply = step === rules.length ? button('apply',null,actionLabel,'apply','primary') :
      button('step',rules.length,t('final'),'arrow','primary');
    apply.disabled = !changed && step === rules.length;
    footer.append(button('cancel',null,t('cancel'),null,'secondary'), apply);
  } else if (state === 'working') footer.append(button('cancel',null,t('cancel'),null,'secondary'));
  else if (state === 'recording') footer.append(button('cancel',null,t('discard')), primary('stop','stop'));
  else if (state === 'ready' || state === 'applied') {
    footer.append(button('back',null,t('goBack'),'back','secondary'), primary('preview','review'));
  } else if (state === 'idle') footer.append(primary('record','record'));
  if (issue && state === 'preview') status.replaceChildren(el('strong','',t(issue,{n:model.number})));
}
window.addEventListener('message', event => {
  const fresh = event.data;
  const keep = model && model.rev === fresh.rev && model.filter === fresh.filter && model.page === fresh.page;
  const y = keep ? $('.scroller')?.scrollTop : 0;
  const x = keep ? $('.scroller')?.scrollLeft : 0;
  const oldFocus = document.activeElement?.dataset?.key;
  const timelineTop = $('ol')?.scrollTop || 0;
  const timelineLeft = $('ol')?.scrollLeft || 0;
  model = fresh;
  document.documentElement.lang = model.lang;
  const lang = $('#language');
  lang.setAttribute('role','group');
  lang.setAttribute('aria-label',t('language'));
  lang.replaceChildren(...['en','zh-CN'].map((k,i) =>
    selected(button('language',k,i ? '简体中文' : 'English'), model.lang === k)));
  $('#storage')?.remove();
  if (!model.saved) {
    const msg = el('span','',t('session'));
    msg.id = 'storage';
    lang.before(msg);
  }
  const main = $('main');
  main.replaceChildren();
  if (model.rules.length) main.append(timeline());
  main.append(model.state === 'preview' ? comparison() : message());
  actions();
  if ($('.scroller')) $('.scroller').scrollTo(x || 0,y || 0);
  if ($('ol')) {
    $('ol').scrollTo(timelineLeft,timelineTop);
    $('li [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  if (oldFocus) [...document.querySelectorAll('button')].find(b=>b.dataset.key===oldFocus)?.focus({preventScroll:true});
});
host.postMessage({action:'ready'});
