'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const {parse, merge, validate, align, plan} = require('../adapter/core.cjs');
const source = '\uFEFFtop\n<<<<<<< one\r\nA\r\n||||||| common\r\nold\r\n=======\r\nB\r\n>>>>>>> two\r\nmid\n<<<< next\nX\n====\nY\n>>>> end';
const d = (choice, id=1) => ({id,choice});
const custom = text => ({...d('manual'), text});
const apply = (doc,...choices) => merge(doc,plan(doc,choices));

test('mixed widths, labels and endings with unavailable vs empty base',async()=>{
  const doc = await parse(source);
  const [x,y] = doc.blocks;
  a.equal(x.base,'old\r\n');
  a.equal(x.ours,'A\r\n');
  a.deepEqual(x.labels,['one','common','two']);
  a.equal(y.base,null);
  a.equal(y.line,10);
  a.equal(y.width,4);
  a.equal(doc.blocks.length,2);
  a.equal(apply(doc,d('ours'),d('theirs',2)), '\uFEFFtop\nA\r\nmid\nY');
  a.equal(apply(doc,d('theirs'),d('ours',2)), '\uFEFFtop\nB\r\nmid\nX');
  a.equal(apply(doc,d('ours-first'),d('theirs-first',2)), '\uFEFFtop\nA\r\nB\r\nmid\nY\nX');
  a.equal(apply(doc,custom('a\nb'),d('ours',2)), '\uFEFFtop\na\r\nb\r\nmid\nX');
  a.equal(apply(doc,custom(''),d('ours',2)), '\uFEFFtop\nmid\nX');
});
test('empty sections, Unicode, CR and literal embedded markers',async()=>{
  const doc=await parse('<<<\r|||\r===\r中文 😃\r>>>\rtext =======\r');
  a.equal(doc.blocks[0].base,'');
  a.equal(apply(doc,d('theirs-first')),'中文 😃\rtext =======\r');
  a.equal(apply(doc,d('ours')),'text =======\r');
});
test('zdiff3 keeps shared edges, inserted lines align with true matches',async()=>{
  const doc=await parse('common\n<<<<<<<\nx\na\nb\n|||||||\na\nb\n=======\na\nc\n>>>>>>>\ntail');
  a.equal(apply(doc,d('ours')), 'common\nx\na\nb\ntail');
  a.deepEqual(align(doc.blocks[0]).map(row=>row.map(v=>v?.text??null)),
    [['x',null,null],['a','a','a'],['b','b','c']]);
});
test('invalid or incomplete decisions never yield a result',async()=>{
  const doc=await parse(source);
  const p=plan(doc,[d('ours')]);
  validate(doc,p);
  a.throws(()=>merge(doc,p),/incomplete/);
  for(const bad of [{...p,version:0},{...p,extra:0},{...p,choices:[d('ours'),d('ours')]},
    {...p,choices:[d('base',2)]},{...p,choices:[d('ours',0)]},{...p,choices:[custom('<<<<<<< another')]},
    {...p,choices:[custom('z\0')]},{...p,choices:[d('manual')]},{...p,choices:[d('ours','1')]}])
    a.throws(()=>validate(doc,bad));
  const changed=await parse(source+' ');
  a.throws(()=>validate(changed,p),/stale/);
});
test('truncated, mismatched, nested and orphan blocks, oversized and invalid text fail closed',async()=>{
  for(const bad of ['no markers','=======\n',source.slice(0,-9),source.replace('=======','========'),
    source.replace('old','<<<<<<< nested'),source.replace('=======','|||||||'),source.replace('mid','>>>>>>>'),
    'a'.repeat(524289)+source,source+'\0',source+'\ud800',source.replace('=======','======= trailing')])
    await a.rejects(parse(bad));
});
test('insertion on both sides stays aligned when one following field changed',()=>{
  const b={ours:'a: 1\nadded: 2\nlast: 0\n',base:'a: 0\nlast: 0\n',theirs:'a: 2\nadded: 3\nlast: 1\n'};
  a.deepEqual(align(b).map(row=>row.map(v=>v?.text??null)),
    [['a: 1','a: 0','a: 2'],['added: 2',null,'added: 3'],['last: 0','last: 0','last: 1']]);
});
test('manual content cannot smuggle a marker through a BOM',async()=>{
  const doc=await parse('<<<<<<<\nx\n=======\ny\n>>>>>>>');
  a.throws(()=>apply(doc,custom('\uFEFF<<<<<<< oops')),/residual/);
});
test('reconstructed segments preserve all untouched text across generated inputs',async()=>{
  for(let i=1;i<=60;i++){
    const nl=['\n','\r\n','\r'][i%3];
    const marker=s=>s.repeat(3+i);
    const wrap=(l,m,r)=>[marker('<')+' left',l,marker('|')+' root',m,marker('='),r,marker('>')+' right'].join(nl);
    const raw='start'+nl+wrap('α'+i,'old','β')+nl+' \t'+nl+wrap('2','3','4')+nl+'end';
    const doc=await parse(raw);
    a.equal(apply(doc,d('theirs',2),d('ours-first')),['start','α'+i,'β',' \t','4','end'].join(nl));
    a.equal(apply(doc,custom(''),d('theirs',2)),['start',' \t','4','end'].join(nl));
  }
});
test('limits block excessive work, invalid IDs and stale CRLF replays',async()=>{
  const doc=await parse(source);
  const stale=await parse(source.replaceAll('\r\n','\n'));
  a.throws(()=>validate(stale,plan(doc,[d('ours')])),/stale/);
  for(const bad of [null,{},[],{...d('ours'),extra:1},d('ours',1.5),d('ours',3),custom('x'.repeat(524289))])
    a.throws(()=>validate(doc,plan(doc,[bad])));
  for(const s of ['a'.repeat(8193)+source,'\n'.repeat(30000)+source,'<<<\n===\n>>>\n'.repeat(501),
    '<<<\n'+'x\n'.repeat(1999)+'===\n>>>\n','<'.repeat(129)+' a\n===\n>>>\n'])await a.rejects(parse(s),/size/);
});
test('marker sizes and final newline stay independent',async()=>{
  for(const w of [3,5,7,12,48]) for(const end of ['\r\n','\n','\r','']){
    const text='<'.repeat(w)+' ours\nleft\n'+'='.repeat(w)+'\nright\n'+'>'.repeat(w)+' theirs'+end;
    const doc=await parse(text);
    a.equal(apply(doc,d('theirs')), 'right'+(end?'\n':''));
    a.equal(apply(doc,custom('x')), 'x'+(end?'\n':''));
  }
});
