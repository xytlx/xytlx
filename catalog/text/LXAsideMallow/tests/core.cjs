'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const { run } = require('../adapter/core.cjs');
const convert = (markdown, target, ids, lang) => run({markdown,target,ids,lang});
const dialects = {
  github:'  > [!TIP]\r\n  > Keep **this**\r\n  >   - α  \r\n',
  obsidian:'  > [!tip]\r\n  > Keep **this**\r\n  >   - α  \r\n',
  mkdocs:'  !!! tip\r\n      Keep **this**\r\n        - α  \r\n'
};
for (const [source, text] of Object.entries(dialects)) {
  for (const [target, expected] of Object.entries(dialects)) {
    test(source+' to '+target+' retains indentation, payload and CRLF', () => {
      const r = convert('Top\n'+text+'\r\nEnd', target);
      a.equal(r.markdown,'Top\n'+expected+'\r\nEnd');
      a.equal(r.blocks[0].source, source);
      a.equal(r.blocks[0].start, 2);
      a.equal(r.blocks[0].end, 4);
      a.equal(r.changed,source===target ? 0 : 1);
      a.deepEqual(r.losses, []);
    });
  }
}
test('folding and localized loss report, title never discarded', () => {
  for (const [fold,prefix] of [['+','???+'],['-','???']]) {
    const ob = '> [!warning]'+fold+' 复查 Δ\n> **结论**\n>\n>   details';
    const mk = prefix+' warning "复查 Δ"\n    **结论**\n\n      details';
    a.equal(convert(ob,'mkdocs').markdown,mk);
    a.equal(convert(mk,'obsidian').markdown,ob);
    const r=convert(ob,'github',undefined,'zh-CN');
    a.equal(r.markdown,'> [!WARNING]\n> 复查 Δ\n>\n> **结论**\n>\n>   details');
    a.deepEqual(r.losses.map(x=>x.code).sort(),['fold','title']);
    a.match(r.losses[0].message,/[\u4e00-\u9fff]/);
    a.equal(r.losses[0].line,1);
  }
});
test('unknown types, metadata and nested regions kept and identified',()=>{
  const markdown='> [!nebula] Stars\n> data\n\n> [!note|sky] A\n> b\n\n> [!tip] Parent\n> > [!note]\n> > x\n\n!!! note\n    !!! tip\n        nested';
  const r=convert(markdown,'github');
  a.equal(r.markdown,markdown);
  a.deepEqual(r.blocks.map(b=>b.reason),['unknown','metadata','nested','nested']);
  a.equal(r.losses.length,0);
});
test('backticks, tildes, quoted and unclosed fences are protected',()=>{
  const md='````md\n> [!TIP]\n```\n!!! note\n````\n> ~~~\n> [!note] Hidden\n> ~~~\n> [!TIP]\n> `inside`\n\n~~~text\n> [!NOTE]';
  const r=convert(md,'mkdocs');
  a.equal(r.blocks.length,1);
  a.equal(r.fences.length,3);
  a.equal(r.fences.at(-1).closed,false);
  a.equal(r.markdown,md.replace('> [!TIP]\n> `inside`','!!! tip\n    `inside`'));
});
test('fenced examples in a block are payload, not nesting',()=>{
  const md='> [!tip] Code\n> ```md\n> !!! note\n> > [!TIP]\n> ```';
  const r=convert(md,'mkdocs');
  a.equal(r.markdown,'!!! tip "Code"\n    ```md\n    !!! note\n    > [!TIP]\n    ```');
  a.equal(r.fences.length,1);
});
test('explicit selection, adjacent headers, BOM, tabs and end-of-file',()=>{
  const md='\uFEFF> [!TIP]\r\n> ok\r\n> [!NOTE]\r\n> hi\r\n\r\n!!! tip\r\n\tlast';
  a.equal(convert(md,'mkdocs',[1]).markdown,md.replace('> [!TIP]\r\n> ok','!!! tip\r\n    ok'));
  a.equal(convert(md,'github',[3]).markdown,md.replace('!!! tip\r\n\tlast','> [!TIP]\r\n> last'));
  a.equal(convert(md,'obsidian',[]).markdown,md);
  a.throws(()=>convert(md,'github',[4]));
  a.throws(()=>convert(md,'github',[1,1]));
});
test('unknown names are not properties, mappings disclosed, suppression warned',()=>{
  const r=convert('!!! constructor\n    x\n\n!!! danger ""\n    y','github');
  a.equal(r.blocks[0].reason,'unknown');
  a.match(r.markdown,/CAUTION/);
  a.deepEqual(r.losses.map(x=>x.code).sort(),['hidden','type']);
});
test('title quote fallback reports loss and keeps raw title',()=>{
  const r=convert('> [!note] Call "A"\n> b','mkdocs');
  a.ok(r.markdown.includes('Call "A"'));
  a.equal(r.losses[0].code,'title');
});
test('empty, inert HTML, no final newline, title only and payload caps',()=>{
  for (const markdown of ['', 'just text\n', '<script>alert(1)</script>', '\r\n\r\n']) {
    a.equal(convert(markdown,'github').markdown,markdown);
  }
  a.equal(convert('> [!tip] One','github').markdown,'> [!TIP]\n> One');
  for(const markdown of ['a'.repeat(262145),'\n'.repeat(12001),'> [!TIP]\n'.repeat(501),'a\0b']) {
    a.throws(()=>convert(markdown,'github'));
  }
  a.throws(()=>convert('x','pdf'));
});
test('an ordinary outer quotation also protects a nested marker',()=>{
  const md='> A quote\n> > [!TIP]\n> > Keep\n\n> [!NOTE]\n> Convert this';
  const r=convert(md,'mkdocs');
  a.equal(r.blocks[0].reason,'nested');
  a.equal(r.blocks[1].start,5);
  a.equal(r.markdown,md.replace('> [!NOTE]\n> Convert this','!!! note\n    Convert this'));
});
test('pathological indentation cannot multiply blank lines in output',()=>{
  const pad=' '.repeat(2048);
  const md=pad+'!!! tip\n'+'\n'.repeat(260)+pad+'    last';
  const r=convert(md,'github');
  a.equal(r.blocks[0].reason,'indent');
  a.equal(r.markdown.length,md.length);
});
test('indented nested quoted blocks with different spacing remain together',()=>{
  const md='> [!TIP]\n> First\n  > > [!NOTE]\n  > > nested';
  const r=convert(md,'mkdocs');
  a.equal(r.blocks[0].reason,'nested');
  a.equal(r.markdown,md);
});
test('blank lines and inner code block in a MkDocs note',()=>{
  const md='!!! note "Demo"\n\n    ~~~md\n    > [!TIP]\n    ~~~\n\n    tail\n\nAfter';
  const r=convert(md,'obsidian');
  a.equal(r.markdown,'> [!note] Demo\n>\n> ~~~md\n> > [!TIP]\n> ~~~\n>\n> tail\n\nAfter');
  a.equal(r.fences.length,1);
});
