'use strict';
// Shared by the standalone page, CLI and stdio adapter. No I/O.
const Orchid = (() => {
  const limits = {name:200, version:120, author:300, id:300, date:20, url:1000, accessed:20, key:80};
  const fields = Object.keys(limits);
  const roles = ['model','software'];
  const maxRuns = 20, maxParams = 2000, maxBytes = 1048576;
  const clean = s => s?.replace(/[\r\n\t\u0085\u2028\u2029]+/g,' ').trim() || '';
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  function validate(data,lang) {
    const reject = () => {throw new Error(lang==='zh-CN' ?
      '输入无效。请核对字段、类型、文本长度及组数（1–20）。' :
      'Invalid input. Check fields, types, text limits and run count (1–20).');};
    const shape = (x, allowed) => {
      if(!object(x) || Object.keys(x).some(k=>!allowed.includes(k))) reject();
    };
    const string = (s,limit) => {
      if(typeof s !== 'string' || s.length>limit || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u0084\u0086-\u009f\uD800-\uDFFF]/u.test(s)) reject();
    };
    shape(data,['runs','sample']);
    if(Object.hasOwn(data,'sample') && typeof data.sample !== 'boolean') reject();
    if(!Array.isArray(data.runs) || !data.runs.length || data.runs.length>maxRuns) reject();
    for(const run of data.runs) {
      shape(run,[...roles,'params']);
      if(Object.hasOwn(run,'params')) string(run.params,maxParams);
      for(const role of roles) {
        shape(run[role],fields);
        for(const [k,v] of Object.entries(run[role])) string(v,limits[k]);
      }
    }
  }
  function dateOK(s) {
    if(!/^[1-9]\d{3}-\d\d-\d\d$/.test(s)) return false;
    const d = new Date(s+'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===s;
  }
  function linkOK(s) {
    if(!/^https?:\/\/[^/]/i.test(s) || /[\s\\<>"{}]/.test(s)) return false;
    try {
      const u = new URL(s);
      return !!u.hostname && !u.username && !u.password;
    } catch { return false; }
  }
  // Literal metadata only. Never accept raw TeX markup from a field.
  function tex(s) {
    return s.replace(/[\\{}%$&#_^~]/g,c=>{
      if(c==='\\') return '\\textbackslash{}';
      if(c==='{') return '\\textbraceleft{}';
      if(c==='}') return '\\textbraceright{}';
      if(c==='~') return '\\textasciitilde{}';
      if(c==='^') return '\\textasciicircum{}';
      return '\\'+c;
    });
  }
  function makeKey(value,role,index,used,issues) {
    const valid = value && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/.test(value);
    const base = valid ? value : role+'-'+index;
    if(value && !valid) issues.push({field:'key',reason:'invalid'});
    let key = base;
    for(let n=2;used.has(key.toLowerCase());n++){
      const suffix='-'+n;
      key=base.slice(0,80-suffix.length)+suffix;
    }
    if(key!==base) issues.push({field:'key',reason:'conflict'});
    used.add(key.toLowerCase());
    return key;
  }
  function prepare(raw,role,index,used) {
    const info={},issues=[];
    for(const field of fields) {
      const value=clean(raw[field]);
      if(!value) issues.push({field,reason:'missing'});
      else if((field==='url' && !linkOK(value)) ||
        (['accessed','date'].includes(field) && !dateOK(value)) ||
        (field==='accessed' && info.date && value<info.date)){
        issues.push({field,reason:'invalid'});
      } else info[field]=value;
    }
    const key=makeKey(info.key,role,index,used,issues);
    return {run:index,role,key,issues,info};
  }
  function reference(entry,zh,sample) {
    const {info:f,role,key} = entry;
    if(!f.name) return null;
    const model = role==='model';
    const kind = zh ? (model?'AI 模型':'运行软件') : (model?'AI model':'Software');
    const doi = /^10\.\d{4,9}\/[^\s]+$/i.test(f.id||'') ? f.id : '';
    const year = f.date?.slice(0,4);
    const details = [kind, f.version && (zh?'版本 ':'Version ')+f.version,
      f.id && !doi && 'ID '+f.id, f.accessed && (zh?'检索于 ':'Accessed ')+f.accessed,
      sample && (zh?'虚构示例':'Fictional sample')].filter(Boolean).join(' · ');
    const bib = [];
    function field(k,v,literal=false) {
      if(v) bib.push('  '+k+' = {'+(literal?'{'+tex(v)+'}':tex(v))+'}');
    }
    field('author',f.author,true);
    field('title',f.name,true);
    field('year',year);
    field('date',f.date);
    field('version',f.version);
    field('doi',doi);
    field('url',f.url);
    field('urldate',f.accessed);
    field('note',details);
    const ris = [['TY',model?'GEN':'COMP'],['ID',key],['TI',f.name],['AU',f.author],
      ['PY',year],['DA',f.date?.replaceAll('-','/')],['ET',f.version],['DO',doi],
      ['UR',f.url],['Y2',f.accessed?.replaceAll('-','/')],['N1',details]]
      .filter(([,v])=>v).map(([t,v])=>t+'  - '+v);
    const credit = [f.author, year && '('+year+')'].filter(Boolean).join(' ');
    const title = f.name+(f.version?' ('+(zh?'版本 ':'Version ')+f.version+')':'');
    const text = [credit && credit+'.',title+'.','['+kind+']',
      f.id && (doi?'DOI ':'ID ')+f.id+'.', f.url, f.accessed && (zh?'检索于 ':'Accessed ')+f.accessed+'.'
    ].filter(Boolean).join(' ');
    return {bib:'@misc{'+key+',\n'+bib.join(',\n')+'\n}',ris:ris.join('\r\n')+'\r\nER  -',text};
  }
  function describe(pair,params,zh) {
    const [m,s] = pair.map(({info:f,key})=>f.name &&
      f.name+(f.version?(zh?'（版本 '+f.version+'）':' (version '+f.version+')'):'')+' ['+key+']');
    if(!m && !s) return '';
    let sentence;
    if(zh) {
      sentence=m ? (s?'使用 '+s+' 运行模型 '+m:'使用模型 '+m) : '使用运行软件 '+s;
      return sentence+'。'+(params?'运行参数为 '+params+'。':'');
    }
    sentence=m ? (s?'We ran the model '+m+' using '+s:'We used the model '+m) : 'We used the software '+s;
    return sentence+'.'+(params?' The run settings were '+params+'.':'');
  }
  function format(project,lang='en',only) {
    validate(project,lang);
    const zh=lang==='zh-CN', used=new Set(), entries=[], bib=[], ris=[], paragraphs=[], missingParams=[];
    const sample=project.sample===true;
    const notice=(sample?(zh?'虚构示例。':'Fictional sample. '):'')+(zh?
      '自制草稿。请核对原始资料，优先采用作者指定的引用。':
      'Your draft. Check original sources and prefer the authors’ recommended citations.');
    project.runs.forEach((run,i)=>{
      const pair=roles.map(role=>prepare(run[role],role,i+1,used));
      if(only!==undefined && only!==i) return;
      for(const entry of pair) {
        const ref=reference(entry,zh,sample);
        if(ref) {bib.push(ref.bib);ris.push(ref.ris);}
        entries.push({...entry,text:ref?.text||''});
      }
      const settings=clean(run.params);
      if(!settings) missingParams.push(i+1);
      const paragraph=describe(pair,settings,zh);
      if(paragraph) paragraphs.push((sample?(zh?'[示例] ':'[Sample] '):'')+paragraph);
    });
    return {notice,entries,missingParams,methods:paragraphs.join('\n\n'),
      bibtex:bib.join('\n\n'),ris:ris.length?ris.join('\r\n\r\n')+'\r\n':'',project};
  }
  return {format,limits,fields,roles,maxRuns,maxParams,maxBytes};
})();
if (typeof module !== 'undefined') module.exports = Orchid;
