const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {batch, hostile} = require('./fixtures.cjs');
const {parse, select, labels, sameTitles, report, validate} = require('../src/core.js');
const read = (text, source = 'sample.html') => parse(text, source);
const mix = () => [...read(batch(true), 'A.html'), ...read(batch(false), 'B.html')];

test('the standalone page carries its license, its own SVG and no active input parser', () => {
  const readFile = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const page = readFile('LXBookmarkWeft.html');
  assert.ok(page.includes(readFile('LICENSE').trim()),'Include the MIT notice in the standalone copy');
  assert.ok(page.includes(readFile('icon.svg').trim()));
  assert.match(page.match(/<div class="brand">[\s\S]*?<\/div>/)[0],/>LXBookmarkWeft</);
  assert.ok(page.slice(0,1024).includes('<meta charset="utf-8">'),'Declare UTF-8 at the start of the file');
  assert.doesNotMatch(page,/DOMParser|innerHTML|document\.write|insertAdjacentHTML|XMLHttpRequest|\bfetch\s*\(/);
  assert.match(page,/connect-src 'none'/);
});
test('one title cannot expand beyond its length limit', () => {
  assert.throws(() => read('<dl><dt><a href=x>'+'<'.repeat(65537)+'</a></dl>'), /limit/);
});
test('1,000 records keep duplicate titles, original addresses and tag gaps', () => {
  const rows = mix();
  assert.equal(rows.length, 1000);
  assert.equal(rows[0].title, rows[500].title);
  assert.equal(rows[500].url, 'https://bay.example/0?a=1&b=2');
  assert.deepEqual(rows[0].path, ['Logs', 'North']);
  assert.equal(rows.filter(r => !r.tags.length).length, 500);
  assert.equal(sameTitles(rows).size, 500);
  assert.equal(sameTitles([rows[0], rows[0]]).size, 0);
});
test('tags, exact folder prefix and every search word intersect', () => {
  const rows = mix();
  const query = {path:['Logs'], tags:['water','冬季'], text:'  FIELD   MAP  delta '};
  assert.equal(select(rows, query).length, 250);
  assert.equal(select(rows, {...query, path:['Log']}).length, 0);
  assert.equal(select(rows, {source:'B.html', text:'北'}).length, 0);
  assert.equal(select(rows, {source:'B.html', mode:'untagged'}).length, 500);
  assert.equal(select(rows, {mode:'same', text:'bay.example/123?'}).length, 1);
  assert.equal(select(rows, {text:'冬季 a.HTml logs'}).length, 250);
  assert.deepEqual(labels('green, blue,green,, 新标签，中文 '), ['green','blue','新标签','中文']);
});
test('a scanner keeps hostile strings inert and ignores active subtrees', () => {
  const rows = read(hostile);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], {source:'sample.html', title:'</template><img src=x> 📖', url:'javascript:alert(1)', path:['A & B'], tags:['one','x>y']});
  assert.equal(rows[1].url, 'https://demo.example/q?z=1');
  assert.equal(rows[1].title, 'Fish & chips');
  assert.deepEqual(rows[2].path, []);
  assert.deepEqual(rows[2].tags, ['__proto__','constructor']);
});
test('folder stack, comments, entities, quoted greater-than, mixed case and root entries', () => {
  const rows = read(`<dl><!-- <dt><a href=x>x</a> --><dt><h3>Reading / 本周</h3>
    <dl><p><dt><a tAgs='guide,field notes' href = "a>b">A&#39;s &quot;map&quot;</a>
    </dl><dt><h3>Second</h3><dl><dt><a HREF=z></a></dl></dl>`);
  assert.equal(rows[0].title, 'A\'s "map"');
  assert.equal(rows[0].url, 'a>b');
  assert.deepEqual(rows[0].tags, ['guide','field notes']);
  assert.deepEqual(rows[0].path, ['Reading / 本周']);
  assert.deepEqual(rows[1].path, ['Second']);
  assert.equal(rows[1].title,'z');
});
test('ordinary pages, truncation, empty exports and resource limits fail safely', () => {
  for (const s of ['', '<a href="x">nav</a>', '<DL></DL>', '<DL><DT><A HREF=x>broken', '<DL>'.repeat(100), '<DL><DT><A href="x">\0</A></DL>']) {
    assert.throws(() => read(s), /format|limit/);
  }
  assert.throws(() => labels('x'.repeat(500)), /limit/);
  assert.throws(() => validate(Array(100001).fill(read(hostile)[0])), /limit/);
});
test('versioned index is inert and reloads exactly, including after edits', () => {
  const rows = [...mix(), ...read(hostile, '<evil>.html')];
  rows[0].tags = labels('🗺, water, </template>, $&');
  const html = report(rows, 'en', {bookmarks:'Bookmarks', tags:'Tags', folder:'Folder', source:'Source', address:'URL'});
  assert.match(html, /Content-Security-Policy/);
  assert.doesNotMatch(html, /<(script|img|link|a|iframe|object)\b/i);
  assert.match(html, /&lt;img src=x&gt;/);
  assert.deepEqual(read(html), rows);
  assert.throws(() => read(html.replace('"tags":[','"tags":[' + 'false,')), /format/);
  assert.throws(() => read(html.slice(0, html.indexOf('</template>'))), /format/);
});
test('browser TAGS use an ASCII comma, preserving Chinese punctuation in a label', () => {
  const [r] = read('<DL><DT><A TAGS="看，海, study" HREF="https://coast.example">Coast</A></DL>');
  assert.deepEqual(r.tags,['看，海','study']);
});
test('limits also apply to reloaded data and edits', () => {
  const row = read(hostile)[0];
  for (const patch of [{url:''}, {source:2}, {tags:[null]}, {path:['a',{}]}, {title:'\0'}]) {
    assert.throws(() => validate([{...row, ...patch}]), /format/);
  }
  assert.throws(() => validate([{...row, path:Array(100).fill('folder')}]), /limit/);
});
