const {test} = require('node:test')
const assert = require('node:assert/strict')
const {key,parse,compare,csv,report} = require('../src/core.js')
const doi = '10.5555/ink.2'
const web = 'https://journal.example/Ink?v=1&ref=B#s'
const sources = () => parse('Library.csv', 'Title,DOI,URL\nInk,10.5555/Ink.1,\nInk,DOI:10.5555/Ink.2,'+web+'\nInk,,')
test('DOI wrappers and ASCII case fold without throwing away suffixes', () => {
  assert.equal(typeof key,'function')
  for (const input of ['doi: 10.5555/Ink.2','DOI：10.5555/INK.2','https://DOI.ORG/10.5555/ink%2E2',
    'http://dx.doi.org/10.5555/Ink.2',' doi.org/10.5555/ink.2 ']) assert.equal(key(input),doi)
  assert.equal(key('10.1234/Ä(AB)/X;2'),'10.1234/Ä(ab)/x;2')
  assert.notEqual(key(doi+'.'),doi)
  assert.notEqual(key('https://doi.org/'+doi+'?v=3'),doi)
})
test('URL comparison keeps path, query order, fragments, schemes and version numbers', () => {
  assert.equal(key('HTTPS://Journal.Example/Ink?v=1&ref=B#s'),web)
  for(const item of ['ink?v=1&ref=B#s','Ink?v=2&ref=B#s','Ink?ref=B&v=1#s','Ink?v=1&ref=B','Ink/?v=1&ref=B#s'])
    assert.notEqual(key('https://journal.example/'+item),web)
  assert.notEqual(key(web.replace('https','http')),web)
})
test('reject incomplete, ambiguous, credential-bearing and malformed identifiers', () => {
  for (const item of ['Ink', '', '10.1234/', '10.12/a', '10.1234/x y', 'https://doi.org/abc','http:/abc',
    'https://', 'javascript:alert(1)','https://a:b@site.example','https://s.example/%zz','https://s.example/a b','http:///missing'])
    assert.equal(key(item),null,item)
})
test('BOM, localized headings, separators, doubled quotes and embedded newlines', () => {
  const rows=parse('本地.CSV','\uFEFF题名;DOI;网址\r\n"冬;""日""\r\n刊";;'+web+'\r\n')
  assert.equal(rows[0].title,'冬;"日"\n刊')
  assert.equal(rows[0].number,1)
  assert.deepEqual(rows[0].ids,[web])
  assert.equal(parse('x.csv','Title\tDOI\nInk\t'+doi)[0].ids[0],doi)
})
test('RIS uses repeated URL fields and keeps missing records', () => {
  const rows=parse('x.ris','TY  - JOUR\nTI  - Ink\nDO  - '+doi+'\nUR  - '+web+'\nUR  - https://other.example\nER  -\nTY  - BOOK\nT1  - Notes\nER  -')
  assert.equal(rows.length,2)
  assert.deepEqual(rows[0].ids,[doi,web,'https://other.example'])
  assert.equal(rows[1].title,'Notes')
  assert.deepEqual(rows[1].ids,[])
})
test('BibTeX balances braces, quotes, comments and parentheses', () => {
  const rows=parse('x.bib','% preface\n@comment{skip {this}}\n@Article{a,\n title = {An {Ink}, v2}, DOI="'+doi+'", year=2024}\n@misc(b,title="Ink",url={'+web+'},)')
  assert.equal(rows[0].title,'An {Ink}, v2')
  assert.equal(rows[0].ids[0],doi)
  assert.equal(rows[1].ids[0],web)
})
test('unsupported structures fail explicitly instead of silently losing entries', () => {
  for(const [name,text] of [['x.bib','@misc{a,title={missing}'],['x.csv','DOI,Title\n"broken,one'],
    ['x.csv','Title,URL\nx,y,z'],['x.ris','TY  - JOUR\nTI  - Ink'],['x.csv','x,y\n1,2'],
    ['x.bib','@misc{k,doi=macro}'],['x.csv','Title\n'],['x.txt','stuff']])
    assert.throws(()=>parse(name,text),/^(Error: )?(format|empty|columns|syntax)$/)
})
test('match by identifier only and retain every input, source and ordinal', () => {
  const library=[...sources(),...parse('2.ris','TY  - JOUR\nDO  - '+doi+'\nER  -')]
  const r=compare(library,'DOI: '+doi+'\n\nInk\n10.5555/ink.3\n'+web+'\n'+doi)
  assert.deepEqual(r.rows.map(i=>i.status),['found','unknown','miss','found','found'])
  assert.deepEqual(r.rows.map(i=>i.line),[1,3,4,5,6])
  assert.equal(r.rows[0].raw,'DOI: '+doi)
  assert.deepEqual(r.rows[0].hits.map(h=>[h.file,h.number]),[['Library.csv',2],['2.ris',1]])
  assert.deepEqual(r.missing.map(h=>h.number),[3])
  assert.equal(r.rows[3].hits.length,1)
})
test('an export with no usable identifiers cannot support negative evidence', () => {
  assert.equal(compare(parse('a.csv','Title\nInk'),doi).rows[0].status,'unknown')
})
test('reports preserve evidence and neutralize spreadsheet formulas', () => {
  const r=compare([...sources(),...parse('=1.csv','Title,DOI\n=3+1,'+doi)],doi+'\n   =2+3\n'+web)
  const labels={found:'IN',miss:'OUT',unknown:'?',input:'Q',evidence:'E',missing:'M',snapshot:'SNAP',headers:'Kind|Result|Line|Input|Key|File|File order|Record|Title|Identifiers|Scope'}
  labels.source = 'Source'
  const out=report(r,labels)
  assert.ok(out.includes('"Source"'))
  assert.ok(out.startsWith('\uFEFF"Kind","Result","Line","Input","Key","File","File order","Record","Title","Identifiers","Scope"\r\n'))
  for(const part of ['SNAP',doi,web,'Library.csv',"'=3+1","'=1.csv","'   =2+3",'"M"']) assert.ok(out.includes(part),part)
  assert.equal(csv(['x"y','a,b','@x']),'"x""y","a,b","\'@x"')
})
test('repeated input does not multiply evidence export size quadratically', () => {
  const r=compare(parse('x.csv','DOI\n'+(doi+'\n').repeat(500)),(doi+'\n').repeat(500))
  assert.equal(r.rows[499].hits.length,500)
  assert.equal(r.rows[0].hits,r.rows[499].hits)
})

test('oversized source files stop during parsing for each supported format', () => {
  for (const [name,data] of [
    ['full.csv','Title\n'+'a\n'.repeat(20001)],
    ['full.ris','TY  - JOUR\nER  -\n'.repeat(20001)],
    ['full.bib','@misc{x,title={a}}\n'.repeat(20001)]])
    assert.throws(()=>parse(name,data),/size/)
})
test('malformed resolver identifiers and multiple pasted keys stay uncertain', () => {
  for (const value of ['https://doi.org/?v=1','https://doi.org/not-a-doi#review',
    '10.5555/alpha,10.5555/beta','doi:https://unrelated.example/paper'])
    assert.equal(key(value),null,value)
  assert.equal(key('https://doi.org/10.5555/v1?V=2&Edition=3'),'https://doi.org/10.5555/v1?V=2&Edition=3')
})
test('each report line has the same number of columns and one source per file', () => {
  const data=[...parse('a.csv','Title,DOI\nInk,'+doi,1),...parse('a.csv','Title,DOI\nInk,',2)]
  for (const labels of Object.values(require('../src/messages.json'))) {
    const output=report(compare(data,doi+'\nwater'),labels)
    const rows=output.slice(1).trimEnd().split('\r\n')
    assert.equal(rows.length,7)
    for (const row of rows) assert.equal(row.split('","').length,11)
    assert.ok(output.includes('"a.csv","2","1"'))
  }
})
