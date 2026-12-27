'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {parseSkill, catalog, validate, validRole} = require('../adapter/core.cjs');

test('standalone HTML carries the license and remains self-contained',()=>{
  const fs=require('node:fs');
  const root=require('node:path').resolve(__dirname,'..');
  const html=fs.readFileSync(root+'/LXSkillParterre.html','utf8');
  assert.ok(html.includes(fs.readFileSync(root+'/LICENSE','utf8').trim()),'license missing');
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+href="https?:/i);
});

test('Markdown without metadata retains whitespace, heading or basename supplies name', () => {
  assert.equal(typeof parseSkill, 'function');
  assert.deepEqual(parseSkill('# Dawn\r\n\r\nText  \r\n','SKILL.md','s1'),
    {id:'s1',name:'Dawn',description:'',body:'# Dawn\r\n\r\nText  \r\n'});
  assert.equal(parseSkill('notes','草稿.md','s1').name,'草稿');
});
test('BOM, CRLF, nested metadata, folded and quoted values stay inert', () => {
  const raw = '\ufeff---\r\nname: "Field: A"\r\nmetadata:\r\n  name: Nested\r\ndescription: >-\r\n  Line 1\r\n  Line 2\r\nallowed-tools: Ignore\r\n---\r\n<x> & 中文\r\n';
  assert.deepEqual(parseSkill(raw,'SKILL.md','s2'), {id:'s2',name:'Field: A',description:'Line 1 Line 2',body:'<x> & 中文\r\n'});
  assert.equal(parseSkill("---\nname: 'It''s'\ndescription: |\n  first\n  next\n---\nText",'a.md','s1').description,'first\nnext');
});
test('blank, incomplete, duplicate headers, bad fields, binary and over-limit data fail', () => {
  for (const text of [' ','---\nname: X','---\nname: a\nname: b\n---\nx','---\nname: "broken\n---\nx',
    '---\nname: a\n---\n','a\u0000b','中'.repeat(90000)]) {
    assert.throws(()=>parseSkill(text,'a.md','s1'));
  }
});
test('same names stay distinct and no unchecked skill leaks into a role', () => {
  const a=parseSkill('alpha','same.md','s1'), b=parseSkill('beta','same.md','s2');
  const subset=catalog('Role A',[a,b],new Set(['s2']));
  assert.deepEqual(subset,{version:1,role:'Role A',skills:[b]});
  assert.equal(validate(subset,'Role A'),subset);
  assert.deepEqual(catalog('B',[a,b],new Set()).skills,[]);
  assert.throws(()=>validate(subset,'Role B'));
});
test('reject foreign catalog shape, duplicate ids, unsafe roles and excessive sizes', () => {
  const s={id:'s1',name:'X',description:'',body:'read'};
  const base={version:1,role:'评审 2',skills:[s]};
  assert.ok(validRole(base.role));
  for(const r of ['',' ','-switch','../a','a\nb','a '.repeat(40),'a"','a\u202Eb',{},null]) assert.equal(validRole(r),false);
  for(const change of [{skills:[s,s]}, {version:'1'}, {path:'skip'}, {skills:{}},
    ...[{id:'../a'}, {body:' '}, {name:4}, {description:null}, {body:'a'.repeat(262145)}, {body:'\u0000'}, {file:'x'}]
      .map(x=>({skills:[{...s,...x}]}))]) assert.throws(()=>validate({...base,...change},base.role));
});
