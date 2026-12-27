'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {scan, render, restore, mask} = require('../adapter/core.cjs');

test('repeats, pre-existing markers, punctuation and literal terms', () => {
  const text = 'Hi [NAME_01] Σ+Q (Σ+Q)\n张宁，张宁。<a+b@example.test>!';
  const result = mask({text, terms:['Σ+Q','张宁','张宁']});
  assert.deepEqual(result, {
    text:'Hi [NAME_01] [NAME_02] ([NAME_02])\n[NAME_03]，[NAME_03]。<[EMAIL_01]>!',
    counts:{name:4,email:1,home:0,phone:0}
  });
  assert.equal(restore(scan({text,terms:['Σ+Q','张宁']}), result.text), text);
});
test('common home prefixes, including spaces in quotes and non-Latin names', () => {
  const text = 'C:\\Users\\Mira\\A "D:\\Users\\Pat Lane\\b.txt" /home/林/资料 /Users/eli/bin C:/Users/mira/docs';
  assert.equal(mask({text}).text, '[HOME_01]\\A "[HOME_02]\\b.txt" [HOME_03]/资料 [HOME_04]/bin [HOME_05]/docs');
});
test('phones vs dates, Chinese punctuation, no name guess', () => {
  const text = '2026-08-12 李明，电话：13800138000，+1 (202) 555-0146 / 020-12345678. Tel (202) 555-0199';
  assert.equal(mask({text}).text,'2026-08-12 李明，电话：[PHONE_01]，[PHONE_02] / [PHONE_03]. Tel [PHONE_04]');
});
test('handle overlapping terms without exposing tails of an email', () => {
  const text='Alex Doe / Alex@example.test /home/Alex/note';
  assert.equal(mask({text,terms:['Alex','Alex Doe','Doe','lex D']}).text,'[NAME_01] / [EMAIL_01] [HOME_01]/note');
  assert.equal(mask({text:'abcde',terms:['abc','cde']}).text,'[NAME_01]');
});
test('individual exclusions never enable unrelated reverse lookup', () => {
  const d=scan({text:'Yao Yao Kit [NAME_04]',terms:['Yao','Kit']});
  const keep=new Set([0,2]);
  assert.equal(render(d,keep).text,'Yao [NAME_01] Kit [NAME_04]');
  assert.equal(restore(d,'[NAME_01] [NAME_02] [NAME_04]',keep),'Yao [NAME_02] [NAME_04]');
  assert.equal(restore(d,'[NAME_01]',new Set([0,1])),'[NAME_01]');
  const next=scan({text:'Sky',terms:['Sky']},d.next);
  assert.equal(restore(next,'[NAME_01]'),'[NAME_01]');
});
test('untrusted input is plain text, invalid and excessive work rejected', () => {
  assert.equal(mask({text:'<img src=x> /etc/hosts'}).text,'<img src=x> /etc/hosts');
  for(const v of [null,{}, {text:''},{text:'  '},{text:'x\0'}, {text:'x',file:'z'},
    {text:1},{text:'x',terms: [1]}, {text:'x',terms:[' ']},{text:'x',terms:['x\ny']},
    {text:'x',terms:['x'.repeat(121)]},{text:'x',terms:Array(101).fill('a')},
    {text:'x'.repeat(50001)},{text:'x '.repeat(1001),terms:['x']}]){
    assert.throws(()=>mask(v));
  }
  assert.equal(mask({text:'x'.repeat(50000)}).text.length,50000);
});
test('limit reply expansion, no cascading substitution', () => {
  const d=scan({text:'a'.repeat(118),terms:['a'.repeat(118)]});
  assert.throws(()=>restore(d,'[NAME_01]'.repeat(4000)));
  assert.equal(restore(d,'[NAME_010]'),'[NAME_010]');
});
test('quoted home names with spaces and bare Windows paths at end of line',()=>{
  const text='Open "C:\\Users\\Ivy Lane" or "/Users/Jean Lee" and check\nD:\\Users\\Pat Fox';
  assert.equal(mask({text}).text,'Open "[HOME_01]" or "[HOME_02]" and check\n[HOME_03]');
});
test('hyphenated home names and unquoted paths do not hide the next sentence',()=>{
  assert.equal(mask({text:'/home/ivy has the notes.'}).text,'[HOME_01] has the notes.');
  const text='Try /home/lee-test or /Users/rose/bin and C:\\Users\\ivy\\docs';
  assert.equal(mask({text}).text,'Try [HOME_01] or [HOME_02]/bin and [HOME_03]\\docs');
});
