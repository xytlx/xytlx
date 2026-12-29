'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const core = () => require('../adapter/core.cjs');
test('Markdown leaves ordinary prose readable and neutralizes directives in fence info',()=>{
  const {convert}=core();
  const source='User: Wait, is this 1.25 Hz? Yes!\n```mermaid\nA-->B\n```\n```![bad](https://example.invalid)\nx\n```';
  const md=convert({source,format:'markdown'});
  a.match(md,/Wait, is this 1\.25 Hz\? Yes!/);
  a.doesNotMatch(md,/```mermaid|!\[bad\]/);
});
test('plain text can start with blank lines and time-like text stays intact',()=>{
  const {parse}=core();
  a.equal(parse('\n\nGuest: Notes\n05:30 recording')[0].content,'Notes\n05:30 recording');
});
test('tool result objects preserve nested data as inert literals',()=>{
  const {convert}=core();
  const source=JSON.stringify([{role:'tool',content:{peak:'<img>',series:[2,3]}}]);
  const html=convert({source,format:'html'});
  a.match(html,/peak/);a.match(html,/&lt;img&gt;/);a.doesNotMatch(html,/<img>/);
});
const source = JSON.stringify({messages:[
  {role:'user',content:'Private draft'},
  {role:'assistant',model:'Wave A',content:'A & B\n```js\nalert(0)\n```'},
  {role:'tool',content:'<img src="https://invalid.example/x">'},
  {role:'user',content:'Thanks'}
]});
test('normalize arrays, text parts, BOM JSONL and pasted speaker lines',()=>{
  const {parse}=core();
  a.equal(parse(source)[1].model,'Wave A');
  a.equal(parse('[{"role":"speaker","content":[{"type":"text","text":"Hi"}]}]')[0].content,'Hi');
  a.deepEqual(parse('\uFEFF{"role":"a","text":"1"}\r\n\n{"role":"b","content":"2"}').map(x=>x.content),['1','2']);
  a.deepEqual(parse('Rae: Hello\nagain\nKai： 好').map(x=>x.content),['Hello\nagain','好']);
  a.equal(parse('User: question\nAssistant: \n```\nUser: keep\n```').length,2);
  a.equal(parse('Just a note.')[0].content,'Just a note.');
});
test('reject broken or excessive records without falling back to text',()=>{
  const {parse,convert}=core();
  for (const bad of ['   ','[]','[1]','{}','{"role":"a","content":[]}','{"role":"user","content":"a"}\n{bad}', 'a'.repeat(2097153),Array(2002).fill('A: a').join('\n')]) a.throws(()=>parse(bad));
  a.throws(()=>parse('{"role":"a","text":"ok"}\n{bad}'),/2/);
  for(const v of [{selected:[]},{selected:[5]},{selected:[2,2]},{foldCode:'no'},{format:'pdf'},{aliases:{a:1}},{aliases:{user:'a\nb'}},{title:[]}]) a.throws(()=>convert({source,format:'html',...v}));
});
test('publish only selected turns in source order with literal aliases',()=>{
  const {convert}=core();
  for (const format of ['markdown','html']){
    const out=convert({source,format,title:'Lab',selected:[3,2],aliases:{assistant:'Editor'}});
    a.doesNotMatch(out,/Private draft|Thanks|<img|<script|assistant/i);
    a.match(out,/Editor/); a.match(out,/Wave A/);a.ok(out.indexOf('Editor')<out.indexOf('invalid'));
  }
});
test('HTML has no live markup from data, handles code, tables and folds',()=>{
  const {convert}=core();
  const out=convert({source,format:'html',title:'</title><script>',aliases:{user:'<image>'},foldCode:true,foldTools:true,lang:'zh-CN'});
  a.match(out,/default-src 'none'/);a.match(out,/@media print/);
  a.doesNotMatch(out,/<(?:img|image|script|iframe)|<details open/i);
  a.equal(out.match(/<details/g).length,2); a.match(out,/代码/);a.match(out,/工具/);
  a.match(convert({source,format:'html',foldCode:false}),/<details open/);
  const table='A | B\n--- | ---\n1 | <img>';
  a.match(convert({source:table,format:'html'}),/<td>&lt;img&gt;<\/td>/);
  a.match(convert({source:table,format:'markdown'}),/\| 1 \| /);
});
test('Markdown escapes images, HTML and control syntax, keeps code inert',()=>{
  const {convert}=core();
  const out=convert({source:'User: ![x](https://example.invalid/z)\n<script>\n~~~~html\n```\n</details>\n~~~~',format:'markdown',title:'![bad](x)',foldCode:true});
  a.doesNotMatch(out,/!\[|<script>/);a.match(out,/\n````\n|````html/); a.match(out,/<details>/);
});
test('tool calls are preserved as separate foldable records within the same turn',()=>{
  const input=JSON.stringify([{role:'assistant',content:null,tool_calls:[{function:{name:'measure',arguments:'{}'}}]}]);
  a.match(core().convert({source:input,format:'html'}),/<details[\s\S]+measure/);
});
