'use strict';
const test=require('node:test'), a=require('node:assert/strict');
const {inspect,render}=require('../adapter/core.cjs');
const base={template:'To {{团队}} / {{tone}} / {{团队}} {{date}}', fields:{
  tone:{type:'choice',options:['dry','warm'],default:'dry'},date:{type:'date',required:false}
}};
const one=(v,d=base)=>render({...d,rows:[v]}).results[0];
test('order, repetition, precise positions and literal values',()=>{
 const r=inspect(base);
 a.deepEqual(r.names,['团队','tone','date']);
 a.equal(r.tokens[0].column,4); a.equal(r.tokens.length,4);
 a.equal(one({'团队':'{{tone}}$&'}).text,'To {{tone}}$& / dry / {{tone}}$& ');
 a.equal(one({'团队':' A '}).text,'To  A  / dry /  A  ');
 a.equal(one({}, {template:'Plain'}).text,'Plain');
});
test('typed fields, defaults, strict calendar and unknown columns',()=>{
 const r=render({...base,rows:[{'团队':'  '},{'团队':'A',tone:'bad'},{'团队':'B',date:'2023-02-29'},{'团队':'C',date:'2024-02-29'},{'团队':'d',x:'?'}]});
 a.deepEqual(r.results.map(x=>x.errors[0]?.code),['required','choice','date',undefined,'unknown']);
 a.equal(r.valid,1); a.equal(r.results[1].errors[0].row,2);
 const d={template:'{{n}}',fields:{n:{type:'number'}}};
 a.equal(one({n:'-0.75'},d).text,'-0.75');a.equal(one({n:'1e999'},d).errors[0].code,'number');
 a.equal(one({n:0},d).text,'0');
});
test('malformed tokens and rules stay inert',()=>{
 for(const template of ['','{{','{{x','{{}}','{{1+1}}','{{process.exit()}}','{{a{{b}}','}}','{{__proto__}}','{{constructor}}']){
  a.ok(inspect({template}).errors.length,template);
 }
 a.equal(inspect({template:'a\n b{{ a+b }}'}).errors[0].column,3);
 for(const fields of [{x:{type:'date',default:'now'}},{x:{required:1}},{x:{type:'choice',options:['a','a']}},{y:{}},{x:{eval:1}},null]){
  a.ok(inspect({template:'{{x}}',fields}).errors.length);
 }
});
test('quoted CSV and pasted TSV, BOM and multiline values',()=>{
 let r=render({...base,table:'\ufeff团队,tone\r\n"A, ""B""\nC",warm\r\nD,\r\n'});
 a.equal(r.valid,2);a.ok(r.results[0].text.includes('A, "B"\nC'));
 r=render({...base,table:'团队\ttone\n甲\tdry\n乙\tbogus'});
 a.equal(r.results[1].errors[0].line,3);a.equal(r.results[1].errors[0].column,3);
 for(const table of ['团队','团队,团队\na,b','bad\na','团队,tone\nx','团队\n"open','团队\n"ok"x','团队\nb"c'])
  a.ok(render({...base,table}).errors.length,table);
});
test('bounded parser and expansion',()=>{
 for(const data of [{template:'x'.repeat(32001)},{template:'{{a}}'.repeat(513)},{template:Array.from({length:65},(_,i)=>'{{n'+i+'}}').join('')}]) a.ok(inspect(data).errors.length);
 const template='{{x}}';
 for(const data of [{rows:[]},{rows:Array(501).fill({x:'a'})},{table:'x'.repeat(1000001)},{rows:[{x:'a'.repeat(8193)}]},{rows:[{}],table:'x\na'},{template:template.repeat(512),rows:[{x:'a'.repeat(5000)}]}]){
  const r=render({template,...data});a.ok(r.errors.length||r.results[0]?.errors.length);
 }
});
test('optional proof ranges follow literal lengths without rescanning values',()=>{
 const spans=[];
 const r=render({template:'a{{x}}/{{y}}',rows:[{x:'{{z}}',y:'：'}]},(row,name,start,end)=>spans.push([row,name,start,end]));
 a.equal(r.results[0].text,'a{{z}}/：');
 a.deepEqual(spans,[[1,'x',1,6],[1,'y',7,8]]);
});
test('an absent required header points to the header, not an unrelated value',()=>{
 const r=render({template:'{{topic}} {{date}}',table:'topic\nOcean\nForest'});
 a.equal(r.errors[0]?.code,'missingHeader');a.equal(r.errors[0].field,'date');a.equal(r.errors[0].line,1);
});
test('empty optional fields and defaults can be omitted in a table',()=>{
 const r=render({template:'{{α}} {{β}} {{γ}}',fields:{β:{required:false},γ:{default:'B'}},table:'α\nfirst'});
 a.equal(r.results[0].text,'first  B');
});
test('a malformed larger JSON payload never coerces objects or nested arrays',()=>{
 const x={template:'{{x}}'};
 for(const v of [false,null,['a'],{}, {toString:'x'}])a.equal(one({x:v},x).errors[0].code,'cell');
});
test('the generated HTML permits only its embedded script',()=>{
 const path=require('node:path'),fs=require('node:fs');
 const html=fs.readFileSync(path.resolve(__dirname,'../LXPromptAcanthus.html'),'utf8').replace(/\r\n/g,'\n');
 const hash=require('node:crypto').createHash('sha256').update(html.match(/<script>([\s\S]+)<\/script>/)[1]).digest('base64');
 a.ok(html.includes("script-src 'sha256-"+hash+"'"));
});
