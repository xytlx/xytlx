'use strict';
// The browser build encloses this file in a local CommonJS wrapper.
const limits={template:32000, names:64, tokens:512, rows:500, cell:8192, input:1000000, output:1000000};
const messages={
 template:['Enter a template of 1–32,000 characters.','请输入 1 至 32,000 个字符的模板。'],
 token:['Use {{name}} with letters, digits or underscores. Start with a letter or underscore.','用 {{名称}}，只含文字、数字和下划线，首位不能是数字。'],
 close:['Unmatched closing braces.','右侧双花括号没有匹配的开头。'],
 limit:['Limit reached. Use up to 64 fields, 512 placeholders and 500 data rows.','超出上限。最多 64 个字段、512 个占位符和 500 行数据。'],
 rule:['Check the field type, default and unique options.','请检查字段类型、默认值及选项是否重复。'],
 unknown:['This name is absent from the template.','模板中没有此字段。'],
 choice:['Choose one of the listed values.','请选择列出的选项。'],
 date:['Use a real date in YYYY-MM-DD format.','请用 YYYY-MM-DD 格式填写有效日期。'],
 number:['Enter a finite decimal number.','请填写有限的十进制数。'],
 required:['A value is required.','此字段必填。'],
 cell:['Use text or a finite number up to 8,192 characters.','请填写不超过 8,192 个字符的文本或有限数值。'],
 data:['Provide one table or 1–500 data objects.','请提供一张表格或 1 至 500 个数据对象。'],
 size:['Reduce the input or output to 1,000,000 characters or less.','请将输入或输出缩减到 1,000,000 个字符以内。'],
 missingHeader:['Add this required field to the header or define a default.','请在表头添加此必填字段，或为其设置默认值。'],
 header:['Use unique field names in the first row.','首行应为不重复的字段名。'],
 width:['Match the number of cells in the header.','本行单元格数需与表头一致。'],
 quote:['Check quotation marks. Double a quote inside a quoted cell.','请检查引号。带引号单元格内的双引号需写两次。'],
 rows:['Add a header and at least one data row.','请添加表头和至少一行数据。']
};
const record=o=>o!==null && typeof o==='object' && !Array.isArray(o);
const nameOK=n=>/^[\p{L}_][\p{L}\p{N}_]{0,63}$/u.test(n)&&!['__proto__','constructor','prototype'].includes(n);
function issue(lang,code,where={}){
 return {code,message:messages[code][lang==='zh-CN'?1:0],...where};
}
function valueProblem(type,v,options){
 if(type==='choice'&&!options.includes(v))return 'choice';
 if(type==='number'&&(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v)||!Number.isFinite(Number(v))))return 'number';
 if(type==='date'&&(!/^\d{4}-\d\d-\d\d$/.test(v)||v.startsWith('0000')||
    !Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))return 'date';
}
function validRule(r){
 if(!record(r)||Object.keys(r).some(k=>!['type','required','options','default'].includes(k)))return false;
 const {type='text',required=true,options,default:d=''}=r;
 if(!['text','choice','number','date'].includes(type)||typeof required!=='boolean'||typeof d!=='string'||d.length>limits.cell)return false;
 if(type==='choice'){
  if(!Array.isArray(options)||!options.length||options.length>64||new Set(options).size!==options.length||
     options.some(v=>typeof v!=='string'||!v.trim()||v.length>256||/[\r\n]/.test(v)))return false;
 }else if(options!==undefined)return false;
 return !d.trim()||!valueProblem(type,d,options);
}
function inspect({template:t,fields={},language:lang}={}){
 const names=[], tokens=[], errors=[], out={names,tokens,errors};
 function fail(code,pos={}){errors.push(issue(lang,code,pos));return out}
 if(typeof t!=='string'||!t.trim()||t.length>limits.template)return fail('template');
 let line=1,start=0;
 for(let i=0;i<t.length;i++){
  if(t[i]==='\n'){line++;start=i+1;continue}
  if(!t.startsWith('{{',i)&&!t.startsWith('}}',i))continue;
  const pos={index:i,line,column:i-start+1};
  if(t[i]==='}')return fail('close',pos);
  const end=t.indexOf('}}',i+2);
  const name=t.slice(i+2,end).trim();
  if(end<0||!nameOK(name)||/[\r\n]/.test(t.slice(i,end)))return fail('token',pos);
  if(!names.includes(name))names.push(name);
  tokens.push({name,...pos,end:end+2});
  if(tokens.length>limits.tokens||names.length>limits.names)return fail('limit',pos);
  i=end+1;
 }
 if(!record(fields))return fail('rule');
 for(const field of Object.keys(fields)){
  if(!names.includes(field))return fail('unknown',{field:field.slice(0,64)});
  if(!validRule(fields[field]))return fail('rule',{field});
 }
 return out;
}
// Read one record at a time. Offsets are UTF-16 indices usable by textarea.setSelectionRange.
function parseTable(table,names,lang,fields){
 if(typeof table!=='string'||table.length>limits.input)throw issue(lang,'size');
 const sep=table.split(/\r?\n/,1)[0].includes('\t')?'\t':',';
 let i=table.charCodeAt(0)===0xfeff?1:0,line=1,start=i,head;
 const rows=[],points=[];
 const pos=()=>({line,column:i-start+1,index:i});
 function fail(code,where){throw issue(lang,code,{...where,...(head?{row:rows.length+1}:{})})}
 function newline(){
  if(table[i]==='\r')i++;
  if(table[i]==='\n')i++;
  line++;start=i;
 }
 while(i<table.length){
  if(rows.length>=limits.rows)fail('limit',pos());
  const cells=[],locations=[];
  for(;;){
   const at=pos();
   if(cells.length>=limits.names)fail('limit',at);
   let s='';
   if(table[i]==='"'){
    i++;
    for(;;){
     if(i>=table.length)fail('quote',at);
     if(table[i]==='"'){
      i++;
      if(table[i]!=='"')break;
     }
     if(/[\r\n]/.test(table[i])){const old=i;newline();s+=table.slice(old,i)}
     else s+=table[i++];
    }
    if(i<table.length&&table[i]!==sep&&!/[\r\n]/.test(table[i]))fail('quote',pos());
   }else{
    const begin=i;
    while(i<table.length&&table[i]!==sep&&!/[\r\n]/.test(table[i])){
     if(table[i]==='"')fail('quote',pos());
     i++;
    }
    s=table.slice(begin,i);
   }
   cells.push(s);locations.push({...at,end:i});
   if(table[i]!==sep)break;
   i++;
  }
  if(i<table.length)newline();
  if(!head){
   const keys=cells.map(x=>x.trim());
   keys.forEach((field,j)=>{
    if(!nameOK(field)||keys.indexOf(field)!==j)fail('header',locations[j]);
    if(!names.includes(field))fail('unknown',{field,...locations[j]});
   });
   for(const field of names){
    const rule=Object.hasOwn(fields,field)?fields[field]:{};
    if(!keys.includes(field)&&rule.required!==false&&!rule.default?.trim()){
     const end=locations.at(-1).end;
     fail('missingHeader',{field,index:end,end,line:1,column:end+1});
    }
   }
   head=keys;
  }else{
   if(head.length!==cells.length)fail('width',locations[0]);
   rows.push(Object.fromEntries(head.map((k,j)=>[k,cells[j]])));
   points.push({first:locations[0],cells:new Map(head.map((k,j)=>[k,locations[j]]))});
  }
 }
 if(!rows.length)fail('rows',pos());
 return {rows,points};
}
function substitute(t,tokens,values,remaining,row,onSpan){
 const parts=[];let offset=0,length=0;
 for(const {name,index,end} of tokens){
  remaining-=index-offset+values[name].length;
  if(remaining<0)return null;
  length+=index-offset;
  onSpan?.(row,name,length,length+values[name].length);
  length+=values[name].length;
  parts.push(t.slice(offset,index),values[name]);offset=end;
 }
 if(t.length-offset>remaining)return null;
 parts.push(t.slice(offset));return parts.join('');
}
function render(args,onSpan){
 const {template,fields={},language:lang,table}=args;
 const meta=inspect(args);
 const bad=error=>({errors:[error],valid:0,results:[]});
 if(meta.errors.length)return bad(meta.errors[0]);
 let {rows}=args,points=[];
 if(table!==undefined){
  if(rows!==undefined)return bad(issue(lang,'data'));
  try{({rows,points}=parseTable(table,meta.names,lang,fields))}catch(e){if(e.code) return bad(e);throw e}
 }
 if(!Array.isArray(rows)||!rows.length||rows.length>limits.rows)return bad(issue(lang,'data'));
 let remaining=limits.output,input=0,valid=0;
 const results=[];
 for(const [i,values] of rows.entries()){
  if(!record(values)||Object.keys(values).length>limits.names)return bad(issue(lang,'data',{row:i+1}));
  const row=i+1,errors=[],resolved=Object.create(null);
  const push=(code,field)=>errors.push(issue(lang,code,{row,field,...(points[i]?.cells.get(field)||points[i]?.first)}));
  for(const key of Object.keys(values)){
   if(!meta.names.includes(key)){push('unknown',key.slice(0,64));break}
  }
  for(const name of meta.names){
   const r=Object.hasOwn(fields,name)?fields[name]:{};
   let v=Object.hasOwn(values,name)?values[name]:'';
   if(Number.isFinite(v))v=String(v);
   if(typeof v!=='string'||v.length>limits.cell){push('cell',name);continue}
   input+=v.length;
   if(input>limits.input)return bad(issue(lang,'size'));
   if(!v.trim())v=r.default?.trim()?r.default:'';
   const problem=v?valueProblem(r.type,v,r.options):r.required===false?null:'required';
   if(problem)push(problem,name);
   resolved[name]=v;
  }
  const result={row,errors};
  if(!errors.length){
   result.text=substitute(template,meta.tokens,resolved,remaining,row,onSpan);
   if(result.text===null)return bad(issue(lang,'size'));
   valid++;remaining-=result.text.length;
  }
  results.push(result);
 }
 return {errors:[],valid,results};
}
module.exports={inspect,render,limits};
