'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const {compose,query,compare} = require('../adapter/core.cjs');
const src = (text,name='base.editorconfig')=>({name,text});
const base=src('\uFEFFroot = TRUE\r\n# keep\r\n[*]\r\nindent_style = space\r\nindent_size = 2\r\nend_of_line = lf\r\n[*.{js,ts}]\r\nindent_size=4\r\n');
const local=src('root=false\n[src/**/a?.ts]\nINDENT_SIZE = tab\ntab_width=8\nend_of_line=CRLF\nindent_style=unset\nCustom = Value # a;b=c\nempty=\n','local.editorconfig');
const check=(t,path='f')=>query(compose([src(t)]),path);
test('ordered matches, changed keys, provenance and independent root',()=>{
  const doc=compose([base,local]), r=query(doc,'src/a1.ts');
  a.equal(r.root,false);
  a.deepEqual(r.history.filter(x=>x.key==='indent_size').map(x=>[x.layer,x.source,x.line,x.value]),[
    [1,base.name,5,'2'],[1,base.name,8,'4'],[2,local.name,3,'tab']]);
  a.deepEqual({...r.values},{indent_size:'tab',tab_width:'8',end_of_line:'crlf',custom:'Value # a;b=c',empty:''});
  a.deepEqual(r.conflicts.sort(),['end_of_line','indent_size','indent_style','root']);
  a.equal(r.format.indent,8);
  a.equal(r.format.eol,'crlf');
  a.equal(r.history.find(x=>x.value==='unset').line,6);
  const rev=query(compose([local,base]),'src/b/a2.ts');
  a.equal(rev.root,true);a.equal(rev.format.indent,4);a.equal(rev.values.indent_style,'space');
  a.equal(query(doc,'lib/a1.ts').format.tab,4);
});
test('one preamble, preserve custom fields & comments, equivalent after reparse',()=>{
  const d=compose([base,local]);
  a.equal(d.text.match(/^root\s*=/gmi).length,1);a.match(d.text,/# keep/);
  a.equal(compose([src(d.text)]).text,d.text);
  a.match(d.text,/Custom = Value # a;b=c/);a.doesNotMatch(d.text,/\r/);
  for(const p of ['src/a1.ts','src/y/a2.ts','a.js','X.TS','note.md']){
    const r=check(d.text,p);a.deepEqual(r.values,query(d,p).values);a.equal(r.root,false);
  }
  a.deepEqual(compare(d,'src/a1.ts','src/y/a2.ts'),[]);
  a.ok(compare(d,'a.ts','b.md').some(x=>x.key==='indent_size'&&x.left==='4'&&x.right==='2'));
});
test('no matches, same values, changed lines, prototype names, tab fallback',()=>{
  a.equal(check('[*.bat]\nend_of_line=cr').history.length,0);
  const r=check('[*]\nindent_style=tab\nend_of_line=lf\nEND_OF_LINE=LF\n__proto__=Ok\nconstructor=Ok');
  a.deepEqual(r.conflicts,[]);a.equal(r.values.__proto__,'Ok');a.equal(r.values.constructor,'Ok');
  a.equal(r.format.indent,null);
  a.equal(check('[*]\nindent_style=tab\ntab_width=6').format.indent,6);
  a.equal(check('[*]\nindent_size=3\ntab_width=unset').format.tab,3);
  a.equal(check('[*]\nx=1\nx=unset\nx=1').values.x,'1');
  a.equal(check('root=true\nroot=unset\n[*]\nx=1').root,false);
  a.equal(check('  # empty').root,false);
});
for(const [g,yes,no] of [
  ['*.js',['.js','src/app.js'],['.jsx','foo.JS']],
  ['/a?.txt',['ab.txt','a文.txt'],['dir/ab.txt','a/b.txt']],
  ['sub/*.c',['sub/x.c'],['top/sub/x.c','sub/lib/x.c']],
  ['/src/**/a[!09].{js,{t,m}s}',['src/ab.ts','src/x/y/ax.ms'],['src/a9.js','src/ab.css']],
  ['**/v{-2..3}/[ab-].md',['v-2/a.md','d/v3/-.md'],['v4/b.md','v2/c.md']],
  ['[a-z].txt',['-.txt','a.txt'],['m.txt']],
  ['a\\*\\?.txt',['a*?.txt'],['axy.txt']],
  ['{one}',['{one}'],['one']],
  ['dir/',[],['dir/a','dir']],
  ['**.txt',['a/b.txt','x.txt'],['a.md']]
]) test('glob '+g,()=>{
  const doc=compose([src('['+g+']\nkey=yes')]);
  for(const p of yes)a.equal(query(doc,p).values.key,'yes',p);
  for(const p of no)a.equal(query(doc,p).values.key,undefined,p);
});
test('reject unsupported syntax, invalid values and illegal paths with location',()=>{
  for(const line of ['x: y','[bad','[a{1..0}]','[a{1..999999}]','[a{a,b]','[a[ab]','root=true','end_of_line=lf # inline','indent_size=-1','indent_style=wide','extends=pack','x=\0']){
    a.throws(()=>check('[*]\n'+line),e=>!!e.code&&e.line===2&&e.layer===1,line);
  }
  for(const t of ['include=outside','indent_size=3','[*]\rx=1','['+'*'.repeat(1025)+']','['+'{a,b}'.repeat(20)+']']) a.throws(()=>check(t));
  for(const p of ['','../a','/dir/x','dir//x','dir/','C:/doc','a\\b','./file','x\nf'])a.throws(()=>check('[*]\nx=1',p));
  a.throws(()=>compose([]));
});
