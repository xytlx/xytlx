'use strict'
const test = require('node:test')
const a = require('node:assert/strict')
const { guard, safeURL, project, encode, compare } = require('../src/core.js')
const feed = (id, name = id) => ({ name, url: 'https://example.invalid/' + id })
const dir = (name, ...children) => ({ name, children })
const file = (...children) => ({ name: 'notes.opml', children })
const first = dir('Water', dir('South', dir('News', feed('a'), feed('x', '共用'))))
const second = dir('Air', dir('West', dir('News', feed('b'), feed('x', '共用'))))
const tree = [file(first, second)]

test('full paths, counts and multiple placements across three levels', () => {
  const p = project(tree)
  a.deepEqual(p.rows.map(g => g.label), ['Water / South / News','Air / West / News'])
  a.equal(p.count, 4)
  a.equal(p.urls.size, 3)
  a.equal(p.urls.get(feed('x').url), 2)
  a.equal(p.depth, 3)
  a.equal(encode(p).match(/example.invalid\/x"/g).length, 2)
  a.equal(encode(p).includes('notes.opml'), false)
})

test('same paths across inputs, separator embedded in a name, reserved suffixes', () => {
  const files = [file(dir('A',dir('B',feed('a')))), file(dir('A / B',feed('b')),dir('A / B (2)',feed('c')))]
  const p = project(files)
  a.deepEqual(p.rows.map(g => g.label), ['A / B','A / B (3)','A / B (2)'])
  a.equal(p.rows[1].file, 1)
  a.equal(p.renamed, 1)
  a.deepEqual(project(files, ' › ').rows[0].path, ['A','B'])
  a.equal(project(files, ' › ').renamed, 0)
})

test('case and Unicode equivalence, literal names and alternate suffixes', () => {
  const p = project([file(dir('É'),dir('e\u0301'),dir('é'))], ' - ', 'hash')
  a.deepEqual(p.rows.map(g => g.label), ['É','e\u0301 #2','é #3'])
})

test('root, empty leaf and mixed branch retain each occurrence', () => {
  const p = project([file(feed('a'),dir('D',feed('b'),dir('E'),feed('c'))),file(feed('a'))])
  a.deepEqual(p.rows.map(g => [g.label, g.feeds.length]), [['',2],['D',2],['D / E',0]])
  a.equal(p.count,4)
  a.equal(p.depth,2)
  a.equal((encode(p).match(/xmlUrl=/g)||[]).length, 4)
})

test('XML encodes labels and URL query once, omits unrelated fields', () => {
  const p = project([file(dir('A" & <>', {...feed('a?x=1&y=2', "B'\n猫"),secret:'hidden'}))])
  const xml = encode(p)
  a.match(xml,/text="A&quot; &amp; &lt;&gt;"/)
  a.match(xml,/text="B&apos;&#10;猫"/)
  a.match(xml,/a\?x=1&amp;y=2"/)
  a.doesNotMatch(xml,/hidden|DOCTYPE|&amp;amp;/)
})

test('compare ignores order, counts placement losses and extra folders', () => {
  const p = project(tree)
  const flat = file(...p.rows.map(g => dir(g.label,...g.feeds)).reverse())
  a.deepEqual(compare(p, [flat]), {missing:[],extra:[]})
  flat.children[0].children.pop()
  flat.children.push(dir('Other'))
  const diff = compare(p, [flat])
  a.equal(diff.missing[0].url, feed('x').url)
  a.equal(diff.extra.length,1)
  a.ok(compare(p,tree).missing.length)
})

test('a single repeated entry removed in place is detected', () => {
  const p = project([file(feed('a'),feed('a'))])
  a.equal(compare(p,[file(feed('a'))]).missing.length,1)
  a.equal(compare(p,[file(feed('a','other'),feed('a'))]).extra.length,1)
})

test('safe HTTP(S) hostnames and international names stay unchanged', () => {
  for (const url of ['https://news.example.org/f?q=1&v=2','http://example.invalid/rss','https://例子.测试/a'])
    a.equal(safeURL(url),url)
})

for (const url of ['javascript:1','data:text/plain,hi','file:///a','//host.net','https://localhost/a',
  'https://LOCALHOST./a','https://site.local/rss','https://127.1','http://0x7f000001','https://[::1]',
  'http://10.0.0.1','http://user:pass@host.com','https://a.com@b.com','https://a.com\\@b.com',
  'https://a.net/\tx','https://a.net/%0afoo','http://a','https://a.net:25/','https://a.com/ a','ftp://a.com/rss']) {
  test('reject URL ' + JSON.stringify(url), () => a.throws(()=>safeURL(url),/unsafe/))
}

test('refuse external declarations and instructions before XML parsing', () => {
  guard('<?xml version="1.0"?><opml><body/></opml>')
  for (const s of ['<!DOCTYPE opml>','<!ENTITY x SYSTEM "file:///a">','<?xml-stylesheet href="a"?>','<?run?>'])
    a.throws(()=>guard(s+'<opml/>'),/directive/)
})

test('limit depth, size and outline count', () => {
  let node = feed('f')
  for(let i=0;i<33;i++) node=dir('D',node)
  a.throws(()=>project([file(node)]),/limit/)
  a.throws(()=>project([file(...Array.from({length:6001},()=>feed('f')))]),/limit/)
  a.throws(()=>guard(' '.repeat(8*1024*1024+1)),/limit/)
})

test('numbering is deterministic for a large batch', () => {
  const files = [file(...Array.from({length:1000},()=>dir('Maps',feed('z'))))]
  const p=project(files)
  a.equal(p.rows.at(-1).label, 'Maps (1000)')
  a.equal(p.count,1000)
  a.equal(encode(p),encode(project(files)))
})
