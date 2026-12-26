const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const file = require('node:path').join(__dirname, '../src/core.js');
const api = fs.existsSync(file) ? require(file) : {};
const scan = (...args) => {
  assert.equal(typeof api.scan, 'function', 'A batch scanner is required');
  return api.scan(...args);
};
const names = rows => rows.map(r => r.suggestion);
const has = (row, issue) => assert.ok(row.issues.includes(issue), row.original + ' needs ' + issue);
function recheck(rows) {
  const valid = rows.filter(r => r.suggestion);
  const again = scan(names(valid));
  assert.deepEqual(names(again), names(valid));
  for (const r of again) assert.deepEqual(r.issues.filter(x => x !== 'length'), []);
}

test('line intake preserves spaces, blank lines are skipped', () => {
  assert.equal(typeof api.lines, 'function');
  assert.deepEqual(api.lines('\uFEFFBox\\a \r\n\n \rBox/b.'), ['Box\\a ', ' ', 'Box/b.']);
});
test('each component is checked and a shared directory stays shared', () => {
  const rows = scan(['aux. /log?.txt', 'aux. \\sub\\Lpt².TAR.gz', 'aux. /']);
  assert.deepEqual(names(rows), ['_aux/log_.txt', '_aux/sub/_Lpt².TAR.gz', '_aux/']);
  for (const r of rows) { has(r,'device'); has(r,'trailing'); }
  has(rows[0], 'illegal');
  recheck(rows);
});
test('reserved devices include superscript digits and extensions', () => {
  for (const s of ['cOn', 'PRN', 'aux', 'nul', 'com9', 'LPT1', 'COM¹','Lpt³','conin$', 'conout$', 'nul ']) {
    const row = scan([s+'.txt'])[0];
    has(row, 'device');
    recheck([row]);
  }
});
test('ordinary lookalikes and names in different folders remain untouched', () => {
  const files = ['COM10', 'Nulled.txt', '.aux', 'lpt20', 'a/log', 'b/log', '世/界 😀'];
  assert.deepEqual(names(scan(files)), files);
  scan(files).forEach(r => assert.equal(r.issues.length,0));
});
test('forbidden symbols and controls anywhere, lone dots and space-only names', () => {
  const rows = scan(['folder/x<>:"|?*\u0001\u0000', ' ...', '   ']);
  has(rows[0], 'illegal');
  assert.equal(rows[0].suggestion, 'folder/x_________');
  recheck(rows);
});
test('rejects absolute, drive-relative, empty and traversal components without resolving them', () => {
  for (const s of ['/root','D:\\log','Z:maybe','\\\\box\\doc','../x','x/./y','a//b','a//','.','..']) {
    const r = scan([s])[0];
    has(r,'relative'); assert.equal(r.suggestion,''); assert.ok(r.pending);
  }
});
test('case clashes affect both peers, including ancestor spellings', () => {
  const rows = scan(['Raw/A.txt', 'raw/a.TXT', 'Raw/B.txt', 'raw/B.txt']);
  for (const row of rows) has(row,'case');
  assert.deepEqual(names(rows),['Raw/A.txt','raw (2)/a.TXT','Raw/B.txt','raw (2)/B.txt']);
  assert.equal(rows[0].details.find(d => d.code === 'case').peer, 2);
  recheck(rows);
});
test('combined and precomposed accents cannot overwrite a later clean path', () => {
  const rows = scan(['Cafe\u0301.tif','Café.tif','café (2).TIF']);
  has(rows[0],'unicode'); has(rows[1],'unicode');
  assert.equal(rows[0].suggestion,'Café (3).tif');
  assert.equal(rows[1].suggestion,'Café.tif');
  recheck(rows);
});
test('secondary checks cover cleaned names, suffix chains and directory branches', () => {
  const rows = scan(['ab?.txt','ab*.txt','ab_.txt','ab_ (2).txt','ab_ (3).txt/inside']);
  assert.deepEqual(names(rows), ['ab_ (4).txt','ab_ (5).txt','ab_.txt','ab_ (2).txt','ab_ (3).txt/inside']);
  has(rows[0],'suffix'); has(rows[1],'suffix');
  recheck(rows);
});
test('directories outrank same-named files, including implicit parents', () => {
  const rows = scan(['Box','Box/in','Box/','box/other','box/IN']);
  rows.forEach(r => has(r,'overlap'));
  assert.equal(rows[1].suggestion,'Box/in');
  assert.ok(rows[0].suggestion !== 'Box');
  recheck(rows);
});
test('duplicate entries remain visible and get distinct suggestions', () => {
  const rows = scan(['x/','x/','x/.env','x/.env','x/.env (2)']);
  rows.slice(0,4).forEach(r => has(r,'duplicate'));
  assert.equal(rows[3].suggestion,'x/.env (3)');
  recheck(rows);
});
test('trailing variants and raw names already occupying suggestions', () => {
  const rows = scan(['pkg. /NUL', 'pkg/_NUL','pkg/other','pkg (2)/stuff']);
  assert.equal(rows[0].suggestion,'pkg (3)/_NUL');
  has(rows[1],'alias');
  recheck(rows);
});
test('folder API uses literal backslashes in a component', () => {
  const r = scan(['sample/a\\b.md'],'windows',true)[0];
  has(r,'illegal'); assert.equal(r.suggestion,'sample/a_b.md');
});
test('unknown targets never become confirmed, even on otherwise clean paths', () => {
  const rows = scan(['ok.txt','aux'],'unknown');
  rows.forEach(r => assert.equal(r.pending,true));
  assert.equal(scan(['ok.txt'])[0].pending,false);
});
test('long, bidirectional and very deep names stay reviewable', () => {
  const rows = scan(['x/'.repeat(500)+'a', 'emoji'+'🙂'.repeat(130)+'.md','fake\u202Efdp']);
  rows.forEach(r => assert.ok(r.pending));
  assert.ok(rows[1].suggestion.length <= 255 && rows[1].suggestion.isWellFormed());
  has(rows[2], 'direction'); recheck(rows);
});
test('export quotes delimiters and guards spreadsheet formula prefixes', () => {
  assert.equal(typeof api.csv, 'function');
  assert.equal(api.csv([['x',' y, "z"'],[' =cmd','+1','@x','-3','\tA','正常']]),
    '\uFEFF"x"," y, ""z"""\r\n"\' =cmd","\'+1","\'@x","\'-3","\'\tA","正常"\r\n');
});
test('large repeated batches have unique outputs and a stable second pass', () => {
  const rows = scan(Array.from({length:3000},()=> 'same/a?.png'));
  assert.equal(new Set(names(rows)).size,3000);
  recheck(rows);
});
test('removing direction controls does not leave a decomposed or reserved name', () => {
  const rows = scan(['e\u202e\u0301.md', 'C\u202eON.txt']);
  assert.equal(rows[0].suggestion,'é.md');
  assert.equal(rows[1].suggestion,'_CON.txt');
  recheck(rows);
});
test('retain simple colon misuse as a risk even at a drive-like prefix', () => {
  const [r] = scan(['x:notes.txt']);
  has(r,'illegal');
  has(r,'relative');
  assert.equal(r.suggestion,'');
});
test('a sibling that already uses the clean spelling is reported as a peer', () => {
  const rows = scan(['a*.mov','a_.mov']);
  assert.ok(rows[1].details.some(d=>d.peer===1));
  assert.equal(rows[1].suggestion,'a_.mov');
  recheck(rows);
});
