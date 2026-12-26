const { test } = require('node:test');
const assert = require('node:assert/strict');
const { source, review, amount, money, date, totals, csv, parse } = require('../src/core.js');
const input = (s, role = 'new', id = 1) => source(id, 'batch' + id + '.csv', role, s);
const header = 'Date,Amount,Direction,Account,Description\n';
const sample = header + [
  '2026-04-08,17.25,Out,A,Tea morning',
  '2026-04-08,17.25,Out,A,Tea afternoon',
  '2026-04-09,130,out,A,Move',
  '2026-04-09,130,in,B,Move',
  '2026-04-10,-8.25,refund,A,Return',
  '2026-04-10,100.04,in,A,Work'
].join('\r\n');
test('BOM, escaped quotes, embedded newlines, tabs and empty cells', () => {
  assert.deepEqual(parse('\ufeffA;B;C\r\n"a""b";"x\ny";\n'), [['A','B','C'],['a"b','x\ny','']]);
  assert.deepEqual(parse('"a,b"\tx\n,\ty'), [['a,b','x'],[',','y']]);
  for (const bad of ['A,B\n"x,3','a,b\n"x"Z,y','a,b\na"b,c','x\0,a\n1,2']) assert.throws(() => parse(bad));
  assert.throws(() => input('Date,Amount\n'));
  assert.throws(() => input('a,b\n' + 'x,y\n'.repeat(10001)));
});
test('exact 8-place coefficients never pass through floating point', () => {
  assert.equal(money(amount('0.1') + amount('0.20')), '0.30');
  assert.equal(money(amount('123456789012345678.00000001') - 1n), '123456789012345678.00');
  assert.equal(money(amount('1,234.56')), '1234.56');
  assert.equal(money(amount('(1.234,56)', ',')), '-1234.56');
  for (const s of ['1e3','0.000000009','--3','Infinity','', '1,20','1,234','1 2','-1+1']) assert.equal(amount(s), null);
});
test('calendar validation and day/month ambiguity', () => {
  assert.equal(date('2024/2/29'), '2024-02-29');
  assert.equal(date('13.04.2026'), '2026-04-13');
  assert.equal(date('04/05/2026'), 'ambiguous');
  assert.equal(date('04/05/2026','dmy'), '2026-05-04');
  assert.equal(date('04/05/2026','mdy'), '2026-04-05');
  for (const d of ['2023-02-29','2026-04-31','13/13/26','00/01/2026','']) assert.equal(date(d), 'badDate');
});
test('two purchases stay separate, old matches and cross-account pairs have evidence', () => {
  const old = input('日期;金额;账户;摘要\n2026/4/8;-17.25;A;Tea old','old',2);
  const rows = review([input(sample), old]);
  assert.equal(rows.length, 7);
  assert.deepEqual(rows[0].flags, ['match']);
  assert.deepEqual(rows[0].peers.map(r => r.label), ['Tea afternoon','Tea old']);
  for (const r of rows.slice(2,4)) {
    assert.deepEqual(r.flags,['transfer']);
    assert.equal(r.peers.length,1);
  }
  assert.deepEqual(rows[4].flags,['refund']);
  assert.deepEqual(totals(rows), {in:amount('230.04'),out:amount('172.75'),net:amount('57.29'),count:6});
  assert.equal(money(totals(rows, new Set([rows[0].id,rows[1].id])).net), '-34.50');
  assert.equal(totals(rows,new Set()).count, 0);
  const src = input(sample);
  src.refundIn = true;
  assert.equal(money(totals(review([src])).net),'73.79');
});
test('required mapping, invalid values, reused columns and row length block export', () => {
  const src = input('When,Sum,Direction\n04/05/2026,2,Out');
  const issue = () => review([src])[0].error;
  assert.equal(issue(),'missing');
  Object.assign(src.map,{date:0,amount:1});
  assert.equal(issue(),'ambiguous');
  src.order = 'mdy';
  assert.equal(issue(),null);
  src.map.amount = 0;
  assert.equal(issue(),'reused');
  const rows = review([input('Date,Amount,Direction\n2026-06-30,-30,in\n2026-06-30,3,?\n2026-06-30,3\n2026-06-30,+x,out')]);
  assert.deepEqual(rows.map(r=>r.error),['conflict','badFlow','width','badAmount']);
  assert.equal(totals(rows).count,0);
  assert.throws(()=>csv(rows,new Set(rows.map(r=>r.id))));
});
test('Chinese headers and per-file decimal convention, signed refund note', () => {
  const f = input('日期;金额;收支方向;备注\n2026-01-01;-10,23;支出;部分退款\n2026-01-01;16,81;收入;小计');
  f.decimal = ',';
  const rows = review([f]);
  assert.ok(rows[0].flags.includes('refund'));
  assert.equal(money(totals(rows).net),'6.58');
});
test('mixed mapped currencies blocked, no silent conversion', () => {
  const rows = review([input('date,amount,currency\n2026-05-21,9,EUR\n2026-05-22,8,USD')]);
  assert.equal(totals(rows).count,0);
  assert.equal(rows[0].error,'mixed');
});
test('only checked new rows are exported, formula-like text guarded even after whitespace', () => {
  const a = input(header+'2026-01-01,25.01,Out,@SUM,"  =2+3"\n2026-01-01,99,Out,A,Hidden');
  a.name = '+file.csv';
  const rows = review([a,input(sample,'old',2)]);
  assert.throws(()=>csv(rows,new Set()));
  const data = parse(csv(rows,new Set([rows[0].id,rows[2].id])));
  assert.equal(data.length,2);
  assert.deepEqual(data[1].slice(0,5), ['2026-01-01','-25.01','out',"'  =2+3","'@SUM"]);
  assert.ok(data[1].includes("'+file.csv"));
  assert.ok(!data.flat().includes('Hidden'));
});
test('reopening the selected copy respects zero and signed values', () => {
  const a=input('date,amount\n2026-01-01,0\n2026-01-02,-0.001');
  const rows=review([a]);
  const copy=input(csv(rows,new Set(rows.map(r=>r.id))));
  assert.deepEqual(totals(review([copy])),totals(rows));
});
test('duplicate required names do not silently guess; near matches never collapse', () => {
  const a=input('date,date,amount\n2026-01-01,2026-01-02,-4.50');
  assert.equal(review([a])[0].error,'missing');
  a.map.date=1;
  assert.equal(review([a])[0].day,'2026-01-02');
  const b=input('date,amount,account\n2026-01-02,-4.50000001,A\n2026-01-02,4.50000001,A');
  assert.deepEqual(review([b]).map(r=>r.flags),[[],[]]);
});
test('matching evidence is bounded for repetitive statements', () => {
  const rows = review([input('date,amount\n'+'2026-10-01,-3\n'.repeat(2000))]);
  assert.equal(rows[128].peerCount,1999);
  assert.ok(rows[128].peers.length <= 5);
  assert.equal(totals(rows).net,amount('-6000'));
});
