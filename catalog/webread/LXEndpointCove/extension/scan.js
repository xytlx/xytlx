'use strict';
// Self-contained: executeScript serializes this function into an isolated world.
// Use only document labels. Never inspect page variables, links, forms or examples.
function readDocumentation(target=null, demo=false) {
  const scope=demo ? document.getElementById('demoRows') : document;
  const blocked='input,textarea,select,option,form,script,style,template,code,iframe,[contenteditable],[role=textbox],[hidden],[inert],[aria-hidden=true],.auth-container,.auth-wrapper,.authorization__btn,.curl,.responses-wrapper,.try-out,.execute-wrapper,.examples-select,.live-responses-table';
  const usable=e=>e && !e.closest(blocked) && e.getClientRects().length>0 &&
    (e.checkVisibility ? e.checkVisibility({opacityProperty:true,visibilityProperty:true}) : getComputedStyle(e).visibility==='visible');
  function label(e) {
    if(!usable(e))return '';
    let value='';
    const collect=(p,depth)=>{
      if(depth>16)return;
      for(const child of p.childNodes){
        if(child.nodeType===3)value+=child.nodeValue;
        else if(child.nodeType===1 && child.localName!=='pre' && usable(child))collect(child,depth+1);
        if(value.length>4096)break;
      }
    };
    collect(e,0);
    return value.length<=4096 ? value.replace(/\s+/g,' ').trim() : '';
  }
  const pairs=[];
  function add(element,method,name,tag,summary,params=[],description='') {
    if (!name || pairs.length>10000)return;
    const id=element.id;
    const anchor=id && id.length<=300 && /^[\w.:{}-]+$/u.test(id) && document.getElementById(id)===element
      ? '#'+encodeURIComponent(id) : '';
    pairs.push({element,row:{kind:method?'op':'schema',name,method,tags:tag?[tag]:[],
      summary,anchor,params,fields:[],responses:[],id:'',description,type:''}});
  }
  for(const el of scope.querySelectorAll('.opblock')){
    if(!usable(el))continue;
    const head=el.querySelector('.opblock-summary');
    if(!usable(head))continue;
    const method=label(head.querySelector('.opblock-summary-method')).toUpperCase();
    const pathElement=head.querySelector('.opblock-summary-path, .opblock-summary-path__deprecated');
    if(!usable(pathElement))continue;
    const path=pathElement.getAttribute('data-path') || label(pathElement);
    if(!/^(GET|PUT|DELETE|POST|PATCH|OPTIONS|HEAD|TRACE|QUERY)$/.test(method) ||
        !/^\/[^\s?#]*$/.test(path) || path.length>2048)continue;
    const tag=el.closest('.opblock-tag-section')?.querySelector('.opblock-tag');
    const group=usable(tag) ? tag.getAttribute('data-tag') || label(tag.querySelector('span')) : '';
    const params=[];
    // Deliberately ignore the value cell, examples, cookies and authorization fields.
    for(const tr of el.querySelectorAll('tr[data-param-name][data-param-in]')){
      if(!usable(tr))continue;
      const name=tr.getAttribute('data-param-name'),place=tr.getAttribute('data-param-in');
      if(!name || name.length>256 || !['query','path','header'].includes(place) ||
        /authorization|cookie|token|password|api[-_]?key|secret/i.test(name))continue;
      params.push({name,place,type:label(tr.querySelector('.parameter__type')),
        required:place==='path'||!!tr.querySelector('.parameter__name.required'),description:''});
    }
    add(el,method,path,group.slice(0,256),label(head.querySelector('.opblock-summary-description')),
      params,label(el.querySelector('.opblock-description-wrapper .opblock-description')));
  }
  for (const el of scope.querySelectorAll('.models .model-container, .models .json-schema-2020-12')){
    if(!usable(el) || el.parentElement?.closest('.model-container, .json-schema-2020-12'))continue;
    const name=el.getAttribute('data-name') || label(el.querySelector('.model-title__text, .json-schema-2020-12__title, .json-schema-2020-12-accordion__title') || el.querySelector('.model-title'));
    if (name && name.length<=1024) add(el,'',name,'','');
  }
  if (pairs.length>10000)return {overflow:true};
  if(target){
    const matches=pairs.filter(p=>p.row.method===target.method && p.row.name===target.name);
    if (matches.length!==1)return false;
    const el=matches[0].element;
    el.scrollIntoView({block:'center',behavior:'instant'});
    const style={outline:'4px solid #079b9b',outlineOffset:'3px',backgroundColor:'#c5f9f2'};
    el.animate([style,style],{duration:3200});
    return true;
  }
  const heading=scope.querySelector('.swagger-ui .info .title');
  const version=label(heading?.querySelector('small:not(.version-stamp) .version'));
  return {rows:pairs.map(p=>p.row),version};
}
