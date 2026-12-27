const test = require('node:test');
const assert = require('node:assert/strict');
const {parse, clean, views, duration, date, sort, encode, url, LIMIT} = require('../extension/core.js');

test('counts use explicit units, grouping and exact zero', () => {
  assert.deepEqual(['0','3,405 views','1.25K','2M views','1.1b','2.3万次观看','播放量：1.2亿','4千次播放'].map(views),
    [0,3405,1250,2000000,1100000000,23000,120000000,4000]);
  for (const x of ['1,2,3','1,00','-2','LIVE','1.5','3 days ago','','42 likes','9007199254740992']) assert.equal(views(x),null,x);
});
test('duration accepts clock or labeled units, never guesses', () => {
  assert.deepEqual(['0:00','38:10','1:09:05','1h 5m 12s','3分8秒','59s'].map(duration),[0,2290,4145,3912,188,59]);
  for (const x of ['','LIVE','9:9','5:70','1:60:00','10','3x','-3:30']) assert.equal(duration(x),null,x);
});
test('calendar days, no timezone shift or silent rollover', () => {
  for (const x of ['2024-02-29','2024年2月29日','2024/2/29','Feb 29, 2024','29 February 2024']) assert.equal(date(x),'2024-02-29');
  for (const x of ['2025-02-29','03/05/26','2 days ago','昨天','2025-13-01','']) assert.equal(date(x),null,x);
});
test('strict http links only, no credentials or protocol tricks', () => {
  for (const x of ['file:///a','javascript:alert(1)','data:text/html,A','https://a:b@host.test','//evil.test','https:example.org','https://a.test\nb','https://']) assert.equal(url(x),null,x);
  assert.equal(url('https://film.test/3?x=2'),'https://film.test/3?x=2');
});
test('CSV escapes and JSON edits round-trip without rewriting user fields', () => {
  const r=parse('\ufefftitle,views,duration,date,url\r\n"A, ""Q""",4K,4:09,2024/11/3,https://clip.test/4\r\n雪,0,LIVE,,');
  assert.equal(r.rows[0].title,'A, "Q"');
  assert.equal(r.rows[1].duration,'LIVE');
  assert.deepEqual(parse(encode(r.rows)).rows,r.rows);
  assert.equal(parse('标题,观看数,时长,日期,链接\n花,1万,3:40,,').rows[0].views,'1万');
});
test('reject broken input, no hidden truncation or unsafe leftovers', () => {
  for(const x of ['[{}]','[]','hello','title,title\nx,x','title\n"unclosed','title,url\nx,y,z','[{"title":"x","views":{}}]','title\n'+ 'x'.repeat(500),'[{"title":"z","url":"javascript:void(0)"}]','[{"title":"t","url":false}]',' '.repeat(LIMIT+1)+'[]']) assert.throws(()=>parse(x));
  assert.throws(()=>clean(Array.from({length:501},(_,i)=>({title:String(i)}))));
});
test('skip bad urls and duplicates, retain first, allow same title with different url', () => {
  const x=clean([{title:'a',url:'https://a.test'},{title:'b',url:'https://a.test/'},{title:'a',url:'https://b.test'},{title:'x',url:'javascript:alert(2)'},{title:'a'},{title:'a'}]);
  assert.equal(x.rows.length,3);
  assert.equal(x.skipped,3);
  assert.equal(x.rows[0].title,'a');
});
test('stable sort, unknown last in both directions, raw data unchanged', () => {
  const x=parse('title,views,duration,date\nx,?,live,now\nA,2K,2:20,2025/3/4\nB,2000,2分20秒,2025-03-04\nC,0,0:00,2024-03-04').rows;
  for (const key of ['views','date','duration']) for (const dir of [1,-1])
    assert.deepEqual(sort(x,key,dir).map(r=>r.title),dir===1?['C','A','B','x']:['A','B','C','x']);
  assert.equal(x[0].title,'x');
});